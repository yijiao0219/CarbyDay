import assert from 'node:assert/strict'
import test from 'node:test'
import { migrateStoredValue } from '../miniprogram/storage/migrations'

test('v1 个人数据可单向迁移到当前版本', () => {
  const result = migrateStoredValue<{ schemaVersion: number; weightKg: number }>({
    schemaVersion: 1,
    weightKg: 59,
  }, 'carbyday.profile')

  assert.equal(result.migrated, true)
  assert.equal(result.fromVersion, 1)
  assert.equal(result.value.schemaVersion, 2)
  assert.equal(result.value.weightKg, 59)
})

test('v1 月记录聚合迁移时同步升级内部记录版本', () => {
  const result = migrateStoredValue<{
    schemaVersion: number
    records: Array<{ id: string; schemaVersion: number }>
  }>({
    schemaVersion: 1,
    records: [{ id: 'record_1', schemaVersion: 1 }],
  }, 'carbyday.records.2026-08')

  assert.equal(result.value.schemaVersion, 2)
  assert.equal(result.value.records[0].schemaVersion, 2)
})

test('拒绝损坏版本和更高版本数据', () => {
  assert.throws(() => migrateStoredValue({}, 'carbyday.profile'), /缺少有效的数据版本/)
  assert.throws(
    () => migrateStoredValue({ schemaVersion: 99 }, 'carbyday.profile'),
    /来自更高版本/,
  )
})
