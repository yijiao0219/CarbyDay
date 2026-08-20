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
import { assertSupportedSchema } from '../storage/migrations'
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
        reject(new Error(error.errMsg || `读取 ${key} 失败`))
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
      fail: (error) => reject(new Error(error.errMsg || `写入 ${key} 失败`)),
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
        reject(new Error(error.errMsg || `恢复 ${key} 失败`))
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

export class WxLocalRepository implements CarbyDayRepository {
  async getMeta(): Promise<AppMeta | null> {
    return readStorage<AppMeta>(STORAGE_KEYS.meta)
  }

  async getProfile(): Promise<Profile | null> {
    const value = await readStorage<Profile>(STORAGE_KEYS.profile)
    return value ? assertSupportedSchema(value, STORAGE_KEYS.profile) : null
  }

  async getMacroRules(): Promise<MacroRules | null> {
    const value = await readStorage<MacroRules>(STORAGE_KEYS.macroRules)
    return value ? assertSupportedSchema(value, STORAGE_KEYS.macroRules) : null
  }

  async getSchedule(): Promise<WeekSchedule | null> {
    const value = await readStorage<WeekSchedule>(STORAGE_KEYS.schedule)
    return value ? assertSupportedSchema(value, STORAGE_KEYS.schedule) : null
  }

  async getWeeklyPlan(weekId: string): Promise<WeeklyPlan | null> {
    const key = STORAGE_KEYS.plan(weekId)
    const value = await readStorage<WeeklyPlan>(key)
    return value ? assertSupportedSchema(value, key) : null
  }

  async saveWeeklyPlan(plan: WeeklyPlan): Promise<void> {
    await writeStorage(STORAGE_KEYS.plan(plan.weekId), plan)
  }

  async getDynamicPlan(weekId: string): Promise<WeeklyPlan | null> {
    const key = STORAGE_KEYS.dynamicPlan(weekId)
    const value = await readStorage<WeeklyPlan>(key)
    return value ? assertSupportedSchema(value, key) : null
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
    const value = await readStorage<RecordsMonth>(key)
    if (!value) return []
    const aggregate = assertSupportedSchema(value, key)
    if (aggregate.yearMonth !== yearMonth || !Array.isArray(aggregate.records)) {
      throw new Error(`${key} 的月份聚合结构无效`)
    }
    if (aggregate.records.some((record) => !record.date.startsWith(yearMonth))) {
      throw new Error(`${key} 包含不属于该月份的记录`)
    }
    return aggregate.records.map((record) => assertSupportedSchema(record, `${key}.${record.id}`))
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
    const value = await readStorage<CustomFoodsCollection>(STORAGE_KEYS.foods)
    if (!value) return []
    const aggregate = assertSupportedSchema(value, STORAGE_KEYS.foods)
    if (!Array.isArray(aggregate.foods)) throw new Error('自定义食物数据结构无效')
    const foods = aggregate.foods.map((food) => assertSupportedSchema(food, `${STORAGE_KEYS.foods}.${food.id}`))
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
