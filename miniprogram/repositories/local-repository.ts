import type { CarbyDayRepository } from './repository'
import type {
  AppMeta,
  CustomFood,
  CustomFoodsCollection,
  FoodRecord,
  InitialSetupBundle,
  MacroRules,
  Profile,
  RecordsMonth,
  WeekSchedule,
  WeeklyPlan,
} from '../types/domain'
import { mapStorageError } from '../storage/errors'
import { migrateStoredValue } from '../storage/migrations'
import { STORAGE_KEYS } from '../storage/keys'

interface StorageSnapshot {
  key: string
  exists: boolean
  value?: unknown
}

function isMissingKeyError(error: WechatMiniprogram.GeneralCallbackResult): boolean {
  return /data not found|not found/i.test(error.errMsg || '')
}

function readStorage<T>(key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    wx.getStorage({
      key,
      success: (result) => resolve(result.data as T),
      fail: (error) => {
        if (isMissingKeyError(error)) {
          resolve(null)
          return
        }
        reject(mapStorageError(error, '读取'))
      },
    })
  })
}

function writeStorage(key: string, data: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    wx.setStorage({
      key,
      data,
      success: () => resolve(),
      fail: (error) => reject(mapStorageError(error, '写入')),
    })
  })
}

function removeStorage(key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    wx.removeStorage({
      key,
      success: () => resolve(),
      fail: (error) => {
        if (isMissingKeyError(error)) {
          resolve()
          return
        }
        reject(mapStorageError(error, '删除'))
      },
    })
  })
}

async function snapshotStorage(key: string): Promise<StorageSnapshot> {
  const value = await readStorage<unknown>(key)
  return value === null ? { key, exists: false } : { key, exists: true, value }
}

async function restoreSnapshot(snapshot: StorageSnapshot): Promise<void> {
  if (snapshot.exists) {
    await writeStorage(snapshot.key, snapshot.value)
    return
  }
  await removeStorage(snapshot.key)
}

async function readVersionedStorage<T extends { schemaVersion: number }>(key: string): Promise<T | null> {
  const raw = await readStorage<unknown>(key)
  if (raw === null) return null
  try {
    const result = migrateStoredValue<T>(raw, key)
    if (result.migrated) await writeStorage(key, result.value)
    return result.value
  } catch (error) {
    throw mapStorageError(error, '读取')
  }
}

export class WxLocalRepository implements CarbyDayRepository {
  async getMeta(): Promise<AppMeta | null> {
    return readVersionedStorage<AppMeta>(STORAGE_KEYS.meta)
  }

  async getProfile(): Promise<Profile | null> {
    return readVersionedStorage<Profile>(STORAGE_KEYS.profile)
  }

  async getMacroRules(): Promise<MacroRules | null> {
    return readVersionedStorage<MacroRules>(STORAGE_KEYS.macroRules)
  }

  async getSchedule(): Promise<WeekSchedule | null> {
    return readVersionedStorage<WeekSchedule>(STORAGE_KEYS.schedule)
  }

  async getWeeklyPlan(weekId: string): Promise<WeeklyPlan | null> {
    const key = STORAGE_KEYS.plan(weekId)
    return readVersionedStorage<WeeklyPlan>(key)
  }

  async saveWeeklyPlan(plan: WeeklyPlan): Promise<void> {
    await writeStorage(STORAGE_KEYS.plan(plan.weekId), plan)
  }

  async getDynamicPlan(weekId: string): Promise<WeeklyPlan | null> {
    const key = STORAGE_KEYS.dynamicPlan(weekId)
    return readVersionedStorage<WeeklyPlan>(key)
  }

  async saveDynamicPlan(plan: WeeklyPlan): Promise<void> {
    if (plan.source !== 'dynamic') throw new Error('只能写入动态计划版本')
    await writeStorage(STORAGE_KEYS.dynamicPlan(plan.weekId), plan)
  }

  async savePlanSettings(profile: Profile, rules: MacroRules, plan: WeeklyPlan): Promise<void> {
    const writes = [
      { key: STORAGE_KEYS.profile, value: profile },
      { key: STORAGE_KEYS.macroRules, value: rules },
      { key: STORAGE_KEYS.plan(plan.weekId), value: plan },
    ]
    const dynamicKey = STORAGE_KEYS.dynamicPlan(plan.weekId)
    const snapshots = await Promise.all([...writes.map(({ key }) => key), dynamicKey].map(snapshotStorage))
    try {
      for (const write of writes) await writeStorage(write.key, write.value)
      await removeStorage(dynamicKey)
    } catch (error) {
      await Promise.allSettled(snapshots.map(restoreSnapshot))
      throw error
    }
  }

  async getFoodRecordsByMonth(yearMonth: string): Promise<FoodRecord[]> {
    const key = STORAGE_KEYS.records(yearMonth)
    const value = await readVersionedStorage<RecordsMonth>(key)
    if (!value) return []
    const aggregate = value
    if (aggregate.yearMonth !== yearMonth || !Array.isArray(aggregate.records)) {
      throw new Error(`${key} 的月份聚合结构无效`)
    }
    if (aggregate.records.some((record) => !record.date.startsWith(yearMonth))) {
      throw new Error(`${key} 包含不属于该月份的记录`)
    }
    return aggregate.records.map((record) => {
      try {
        return migrateStoredValue<FoodRecord>(record, `${key}.${record.id}`).value
      } catch (error) {
        throw mapStorageError(error, '读取')
      }
    })
  }

  async saveFoodRecord(record: FoodRecord): Promise<void> {
    const yearMonth = record.date.slice(0, 7)
    const records = await this.getFoodRecordsByMonth(yearMonth)
    const existingIndex = records.findIndex((item) => item.id === record.id)
    if (existingIndex >= 0) {
      records[existingIndex] = record
    } else {
      records.push(record)
    }
    const aggregate: RecordsMonth = {
      schemaVersion: record.schemaVersion,
      yearMonth,
      records,
    }
    await writeStorage(STORAGE_KEYS.records(yearMonth), aggregate)
  }

  async getCustomFoods(includeDeleted = false): Promise<CustomFood[]> {
    const value = await readVersionedStorage<CustomFoodsCollection>(STORAGE_KEYS.foods)
    if (!value) return []
    const aggregate = value
    if (!Array.isArray(aggregate.foods)) throw new Error('自定义食物数据结构无效')
    const foods = aggregate.foods.map((food) => {
      try {
        return migrateStoredValue<CustomFood>(food, `${STORAGE_KEYS.foods}.${food.id}`).value
      } catch (error) {
        throw mapStorageError(error, '读取')
      }
    })
    return includeDeleted ? foods : foods.filter((food) => !food.deletedAt)
  }

  async saveCustomFood(food: CustomFood): Promise<void> {
    const foods = await this.getCustomFoods(true)
    const existingIndex = foods.findIndex((item) => item.id === food.id)
    if (existingIndex >= 0) foods[existingIndex] = food
    else foods.push(food)
    const aggregate: CustomFoodsCollection = {
      schemaVersion: food.schemaVersion,
      foods,
    }
    await writeStorage(STORAGE_KEYS.foods, aggregate)
  }

  async saveInitialSetup(bundle: InitialSetupBundle): Promise<void> {
    const writes = [
      { key: STORAGE_KEYS.profile, value: bundle.profile },
      { key: STORAGE_KEYS.macroRules, value: bundle.macroRules },
      { key: STORAGE_KEYS.schedule, value: bundle.schedule },
      { key: STORAGE_KEYS.plan(bundle.plan.weekId), value: bundle.plan },
      { key: STORAGE_KEYS.meta, value: bundle.meta },
    ]
    const dynamicKey = STORAGE_KEYS.dynamicPlan(bundle.plan.weekId)
    const snapshots = await Promise.all([...writes.map(({ key }) => key), dynamicKey].map(snapshotStorage))

    try {
      for (const write of writes) {
        await writeStorage(write.key, write.value)
      }
      await removeStorage(dynamicKey)
    } catch (error) {
      await Promise.allSettled(snapshots.map(restoreSnapshot))
      throw error
    }
  }
}
