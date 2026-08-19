import assert from 'node:assert/strict'
import test from 'node:test'
import { completeInitialSetup } from '../miniprogram/application/initial-setup'
import { saveNewFoodRecord } from '../miniprogram/application/food-record-service'
import { loadTodayState } from '../miniprogram/application/load-today'
import { RECOMMENDED_SCHEDULE } from '../miniprogram/domain/plan-generator'
import type { CarbyDayRepository } from '../miniprogram/repositories/repository'
import type {
  AppMeta,
  FoodRecord,
  InitialSetupBundle,
  MacroRules,
  Profile,
  WeekSchedule,
  WeeklyPlan,
} from '../miniprogram/types/domain'

class MemoryRepository implements CarbyDayRepository {
  meta: AppMeta | null = null
  profile: Profile | null = null
  rules: MacroRules | null = null
  schedule: WeekSchedule | null = null
  plans = new Map<string, WeeklyPlan>()
  records: FoodRecord[] = []

  async getMeta() { return this.meta }
  async getProfile() { return this.profile }
  async getMacroRules() { return this.rules }
  async getSchedule() { return this.schedule }
  async getWeeklyPlan(weekId: string) { return this.plans.get(weekId) ?? null }
  async saveWeeklyPlan(plan: WeeklyPlan) { this.plans.set(plan.weekId, plan) }
  async getFoodRecordsByMonth(yearMonth: string) {
    return this.records.filter((record) => record.date.startsWith(yearMonth))
  }
  async saveFoodRecord(record: FoodRecord) {
    const index = this.records.findIndex((item) => item.id === record.id)
    if (index >= 0) this.records[index] = record
    else this.records.push(record)
  }
  async saveInitialSetup(bundle: InitialSetupBundle) {
    this.meta = bundle.meta
    this.profile = bundle.profile
    this.rules = bundle.macroRules
    this.schedule = bundle.schedule
    this.plans.set(bundle.plan.weekId, bundle.plan)
  }
}

test('首次设置后可从仓储重新读取今日目标', async () => {
  const repository = new MemoryRepository()
  const referenceDate = new Date(2026, 7, 19, 9)
  await completeInitialSetup(repository, {
    weightKg: 59,
    carbGramsPerKg: 2,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
    schedule: RECOMMENDED_SCHEDULE,
  }, referenceDate)

  const state = await loadTodayState(repository, new Date(2026, 7, 19, 18))
  assert.ok(state)
  assert.equal(state.plan.source, 'baseline')
  assert.equal(state.today.dayType, 'low')
  assert.deepEqual(state.today.targets, {
    carbGrams: 62,
    proteinGrams: 71,
    fatGrams: 83,
    calories: 1279,
  })
})

test('未完成首次设置时今日状态为空', async () => {
  const state = await loadTodayState(new MemoryRepository(), new Date(2026, 7, 19))
  assert.equal(state, null)
})

test('新增实际记录后今日状态从事实记录派生进度', async () => {
  const repository = new MemoryRepository()
  const referenceDate = new Date(2026, 7, 19, 9)
  await completeInitialSetup(repository, {
    weightKg: 59,
    carbGramsPerKg: 2,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
    schedule: RECOMMENDED_SCHEDULE,
  }, referenceDate)
  const before = await loadTodayState(repository, referenceDate)
  assert.ok(before)
  await saveNewFoodRecord(repository, {
    kind: 'manual', carbGrams: 20, proteinGrams: 10, fatGrams: 5,
  }, before.today.targets, new Date(2026, 7, 19, 12))

  const after = await loadTodayState(repository, new Date(2026, 7, 19, 18))
  assert.ok(after)
  assert.equal(after.summary.activeRecords.length, 1)
  assert.equal(after.summary.progress.carb.consumed, 20)
  assert.equal(after.summary.progress.carb.remaining, 42)
  assert.equal(after.summary.totals.calories, 165)
})
