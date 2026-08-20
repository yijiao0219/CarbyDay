import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import test from 'node:test'
import {
  buildBackup,
  clearCarbyDayDataWithBackup,
  inspectLocalData,
  parseAndValidateBackup,
  restoreCarbyDayBackup,
  restoreLatestBackup,
} from '../miniprogram/storage/data-management'
import type { LocalDataPort } from '../miniprogram/storage/local-data-port'
import type { CarbyDayBackup, LatestBackupStore } from '../miniprogram/storage/data-management'
import { parseBackupJson, serializeBackup } from '../miniprogram/storage/backup-file'
import { STORAGE_KEYS } from '../miniprogram/storage/keys'

class MemoryDataPort implements LocalDataPort {
  values = new Map<string, unknown>()
  failWriteKey = ''
  failRemoveKey = ''

  async getInfo() {
    return { keys: [...this.values.keys()], currentSizeKb: 12, limitSizeKb: 10240 }
  }

  async read(key: string) {
    return this.values.get(key) ?? null
  }

  async write(key: string, value: unknown) {
    if (key === this.failWriteKey) throw new Error('setStorage:fail exceed storage limit')
    this.values.set(key, structuredClone(value))
  }

  async remove(key: string) {
    if (key === this.failRemoveKey) throw new Error('removeStorage:fail mock failure')
    this.values.delete(key)
  }
}

class MemoryBackupStore implements LatestBackupStore {
  value: CarbyDayBackup | null = null
  failSave = false

  async load() {
    return this.value ? structuredClone(this.value) : null
  }

  async save(backup: CarbyDayBackup) {
    if (this.failSave) throw new Error('backup file write mock failure')
    this.value = structuredClone(backup)
  }
}

function installV1Data(port: MemoryDataPort) {
  port.values.set(STORAGE_KEYS.profile, { schemaVersion: 1, weightKg: 59 })
  port.values.set(STORAGE_KEYS.foods, {
    schemaVersion: 1,
    foods: [{ id: 'food_1', schemaVersion: 1, name: '燕麦杯' }],
  })
  port.values.set(STORAGE_KEYS.records('2026-08'), {
    schemaVersion: 1,
    records: [{ id: 'record_1', schemaVersion: 1, date: '2026-08-20' }],
  })
  port.values.set('another-app.setting', 'keep')
}

test('备份包含稳定校验值，修改后会被拒绝', () => {
  const backup = buildBackup({
    [STORAGE_KEYS.profile]: { schemaVersion: 2, weightKg: 59 },
    'another-app.setting': 'ignored',
  }, 1_777_000_000_000)

  assert.deepEqual(Object.keys(backup.data), [STORAGE_KEYS.profile])
  assert.equal(parseAndValidateBackup(backup).exportedAt, 1_777_000_000_000)
  const tampered = structuredClone(backup)
  ;(tampered.data[STORAGE_KEYS.profile] as { weightKg: number }).weightKg = 60
  assert.throws(() => parseAndValidateBackup(tampered), /校验失败/)
  assert.throws(() => parseAndValidateBackup(buildBackup({}, 1_777_000_000_000)), /没有可恢复/)
})

test('JSON 备份序列化后可完整校验并读回', () => {
  const backup = buildBackup({
    [STORAGE_KEYS.profile]: { schemaVersion: 2, weightKg: 59 },
  }, 1_777_000_000_000)
  assert.deepEqual(parseBackupJson(serializeBackup(backup)), backup)
})

test('清空前保存最近备份，并可恢复及迁移 v1 数据', async () => {
  const port = new MemoryDataPort()
  const backupStore = new MemoryBackupStore()
  installV1Data(port)

  await clearCarbyDayDataWithBackup(port, backupStore)
  assert.equal(port.values.has(STORAGE_KEYS.profile), false)
  assert.equal(port.values.get('another-app.setting'), 'keep')
  assert.ok(backupStore.value)

  await restoreLatestBackup(port, backupStore)
  assert.equal((port.values.get(STORAGE_KEYS.profile) as { schemaVersion: number }).schemaVersion, 2)
  const foods = port.values.get(STORAGE_KEYS.foods) as { schemaVersion: number; foods: Array<{ schemaVersion: number }> }
  assert.equal(foods.schemaVersion, 2)
  assert.equal(foods.foods[0].schemaVersion, 2)
})

test('清空中途失败会恢复原业务数据', async () => {
  const port = new MemoryDataPort()
  const backupStore = new MemoryBackupStore()
  installV1Data(port)
  port.failRemoveKey = STORAGE_KEYS.foods

  await assert.rejects(clearCarbyDayDataWithBackup(port, backupStore), /删除本地数据失败/)
  assert.ok(port.values.has(STORAGE_KEYS.profile))
  assert.ok(port.values.has(STORAGE_KEYS.foods))
  assert.equal(port.values.get('another-app.setting'), 'keep')
})

test('备份写入失败时阻止清空', async () => {
  const port = new MemoryDataPort()
  const backupStore = new MemoryBackupStore()
  installV1Data(port)
  backupStore.failSave = true

  await assert.rejects(clearCarbyDayDataWithBackup(port, backupStore), /backup file write/)
  assert.ok(port.values.has(STORAGE_KEYS.profile))
  assert.ok(port.values.has(STORAGE_KEYS.records('2026-08')))
})

test('外部备份恢复失败时不覆盖当前数据', async () => {
  const port = new MemoryDataPort()
  port.values.set(STORAGE_KEYS.profile, { schemaVersion: 2, weightKg: 61 })
  const backup = buildBackup({
    [STORAGE_KEYS.profile]: { schemaVersion: 99, weightKg: 59 },
  })

  await assert.rejects(restoreCarbyDayBackup(port, backup), /更高版本/)
  assert.equal((port.values.get(STORAGE_KEYS.profile) as { weightKg: number }).weightKg, 61)
})

test('状态检查统计有效记录、自定义食物和最近备份', async () => {
  const port = new MemoryDataPort()
  const backupStore = new MemoryBackupStore()
  installV1Data(port)
  const backup = buildBackup(Object.fromEntries(port.values), 1_777_000_000_000)
  await backupStore.save(backup)

  const status = await inspectLocalData(port, await backupStore.load())
  assert.equal(status.recordCount, 1)
  assert.equal(status.customFoodCount, 1)
  assert.equal(status.hasBackup, true)
  assert.equal(status.latestBackupAt, 1_777_000_000_000)
})

test('数据管理使用原生导航且卡片操作使用共享全宽按钮契约', async () => {
  const [pageJson, pageWxml, pageWxss, actionButtonsWxss] = await Promise.all([
    fs.readFile(new URL('../miniprogram/pages/data-management/index.json', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/data-management/index.wxml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/data-management/index.wxss', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/styles/action-buttons.wxss', import.meta.url), 'utf8'),
  ])

  const config = JSON.parse(pageJson) as { navigationStyle: string; navigationBarTitleText: string }
  assert.equal(config.navigationStyle, 'default')
  assert.equal(config.navigationBarTitleText, '数据管理')
  assert.doesNotMatch(pageWxml, /class="topbar"/)
  assert.match(pageWxss, /\.action-row\{[^}]*width:100%[^}]*max-width:none[^}]*margin:0/)
  assert.match(pageWxss, /@import "\.\.\/\.\.\/styles\/action-buttons\.wxss"/)
  assert.doesNotMatch(pageWxml, /<button class="action-row/)
  assert.match(pageWxml, /<view class="action-row[^>]*role="button"/)
  assert.match(pageWxml, /class="app-action app-action--primary export-action"/)
  assert.match(pageWxml, /class="app-action app-action--danger danger-button/)
  assert.match(actionButtonsWxss, /\.app-action[^}]*width: 100%/)
  assert.match(actionButtonsWxss, /min-height: 104rpx/)
})
