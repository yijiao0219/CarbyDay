import assert from 'node:assert/strict'
import test from 'node:test'
import { completeInitialSetup } from '../miniprogram/application/initial-setup'
import { saveNewFoodRecord } from '../miniprogram/application/food-record-service'
import { RECOMMENDED_SCHEDULE } from '../miniprogram/domain/plan-generator'
import { WxLocalRepository } from '../miniprogram/repositories/local-repository'
import { STORAGE_KEYS } from '../miniprogram/storage/keys'
import type { Profile } from '../miniprogram/types/domain'

interface StorageMock {
  store: Map<string, unknown>
  setFailKey(key: string | null): void
}

function installStorageMock(): StorageMock {
  const store = new Map<string, unknown>()
  let failKey: string | null = null
  const wxMock = {
    getStorage(options: WechatMiniprogram.GetStorageOption) {
      if (store.has(options.key)) {
        options.success?.({ data: store.get(options.key), errMsg: 'getStorage:ok' })
      } else {
        options.fail?.({ errMsg: 'getStorage:fail data not found' })
      }
    },
    setStorage(options: WechatMiniprogram.SetStorageOption) {
      if (options.key === failKey) {
        options.fail?.({ errMsg: 'setStorage:fail mock failure' })
        return
      }
      store.set(options.key, options.data)
      options.success?.({ errMsg: 'setStorage:ok' })
    },
    removeStorage(options: WechatMiniprogram.RemoveStorageOption) {
      store.delete(options.key)
      options.success?.({ errMsg: 'removeStorage:ok' })
    },
  }

  ;(globalThis as typeof globalThis & { wx: WechatMiniprogram.Wx }).wx =
    wxMock as unknown as WechatMiniprogram.Wx
  return {
    store,
    setFailKey(key) {
      failKey = key
    },
  }
}

const DEFAULT_INPUT = {
  weightKg: 59,
  carbGramsPerKg: 2,
  proteinGramsPerKg: 1.2,
  fatGramsPerKg: 0.8,
  schedule: RECOMMENDED_SCHEDULE,
}

test('微信异步仓储可在新实例中恢复首次设置', async () => {
  installStorageMock()
  await completeInitialSetup(new WxLocalRepository(), DEFAULT_INPUT, new Date(2026, 7, 19, 9))

  const reopenedRepository = new WxLocalRepository()
  const [profile, plan] = await Promise.all([
    reopenedRepository.getProfile(),
    reopenedRepository.getWeeklyPlan('2026-W34'),
  ])
  assert.equal(profile?.weightKg, 59)
  assert.equal(plan?.days.length, 7)
})

test('读取 v1 数据时迁移到当前版本并回写', async () => {
  const storage = installStorageMock()
  storage.store.set(STORAGE_KEYS.profile, {
    id: 'profile_v1',
    schemaVersion: 1,
    revision: 1,
    createdAt: 1,
    updatedAt: 1,
    weightKg: 59,
  })

  const profile = await new WxLocalRepository().getProfile()
  assert.equal(profile?.schemaVersion, 2)
  assert.equal((storage.store.get(STORAGE_KEYS.profile) as Profile).schemaVersion, 2)
})

test('首次设置聚合写入失败时恢复上一份有效数据', async () => {
  const storage = installStorageMock()
  const previousProfile: Profile = {
    id: 'profile_previous',
    schemaVersion: 1,
    revision: 1,
    createdAt: 1,
    updatedAt: 1,
    weightKg: 62,
  }
  storage.store.set(STORAGE_KEYS.profile, previousProfile)
  storage.setFailKey(STORAGE_KEYS.schedule)

  await assert.rejects(
    completeInitialSetup(new WxLocalRepository(), DEFAULT_INPUT, new Date(2026, 7, 19, 9)),
    /写入本地数据失败/,
  )

  assert.deepEqual(storage.store.get(STORAGE_KEYS.profile), previousProfile)
  assert.equal(storage.store.has(STORAGE_KEYS.macroRules), false)
  assert.equal(storage.store.has(STORAGE_KEYS.meta), false)
})

test('饮食记录按月聚合保存并可在仓储新实例中恢复', async () => {
  installStorageMock()
  const repository = new WxLocalRepository()
  const setup = await completeInitialSetup(repository, DEFAULT_INPUT, new Date(2026, 7, 19, 9))
  await saveNewFoodRecord(repository, {
    kind: 'manual', carbGrams: 12, proteinGrams: 8, fatGrams: 4,
  }, setup.plan.days[2].targets, new Date(2026, 7, 19, 12))
  await saveNewFoodRecord(repository, {
    kind: 'manual', carbGrams: 20, proteinGrams: 10, fatGrams: 5,
  }, setup.plan.days[2].targets, new Date(2026, 8, 1, 12))

  const reopened = new WxLocalRepository()
  const august = await reopened.getFoodRecordsByMonth('2026-08')
  const september = await reopened.getFoodRecordsByMonth('2026-09')
  assert.equal(august.length, 1)
  assert.equal(august[0].macros.carbGrams, 12)
  assert.equal(september.length, 1)
  assert.equal(september[0].macros.carbGrams, 20)
})

test('动态计划使用独立存储键，写入后不覆盖基准计划', async () => {
  installStorageMock()
  const repository = new WxLocalRepository()
  const setup = await completeInitialSetup(repository, DEFAULT_INPUT, new Date(2026, 7, 19, 9))
  const dynamic = {
    ...structuredClone(setup.plan),
    id: 'dynamic_plan',
    source: 'dynamic' as const,
    versionNo: 2,
    revision: 1,
  }
  await repository.saveDynamicPlan(dynamic)

  const reopened = new WxLocalRepository()
  const [baseline, savedDynamic] = await Promise.all([
    reopened.getWeeklyPlan('2026-W34'),
    reopened.getDynamicPlan('2026-W34'),
  ])
  assert.equal(baseline?.source, 'baseline')
  assert.equal(baseline?.versionNo, 1)
  assert.equal(savedDynamic?.source, 'dynamic')
  assert.equal(savedDynamic?.versionNo, 2)
})
