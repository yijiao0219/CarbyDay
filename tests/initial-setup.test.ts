import assert from 'node:assert/strict'
import test from 'node:test'
import { completeInitialSetup } from '../miniprogram/application/initial-setup'
import { saveNewFoodRecord } from '../miniprogram/application/food-record-service'
import { loadTodayState } from '../miniprogram/application/load-today'
import {
  confirmPlanAdjustment,
  previewPlanAdjustment,
} from '../miniprogram/application/plan-adjustment-service'
import { RECOMMENDED_SCHEDULE } from '../miniprogram/domain/plan-generator'
import type { CarbyDayRepository } from '../miniprogram/repositories/repository'
import type {
  AppMeta,
  CustomFood,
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
  dynamicPlans = new Map<string, WeeklyPlan>()
  records: FoodRecord[] = []
  foods: CustomFood[] = []

  async getMeta() { return this.meta }
  async getProfile() { return this.profile }
  async getMacroRules() { return this.rules }
  async getSchedule() { return this.schedule }
  async getWeeklyPlan(weekId: string) { return this.plans.get(weekId) ?? null }
  async saveWeeklyPlan(plan: WeeklyPlan) { this.plans.set(plan.weekId, plan) }
  async getDynamicPlan(weekId: string) { return this.dynamicPlans.get(weekId) ?? null }
  async saveDynamicPlan(plan: WeeklyPlan) { this.dynamicPlans.set(plan.weekId, plan) }
  async savePlanSettings(profile: Profile, rules: MacroRules, plan: WeeklyPlan) {
    this.profile = profile
    this.rules = rules
    this.plans.set(plan.weekId, plan)
    this.dynamicPlans.delete(plan.weekId)
  }
  async getFoodRecordsByMonth(yearMonth: string) {
    return this.records.filter((record) => record.date.startsWith(yearMonth))
  }
  async saveFoodRecord(record: FoodRecord) {
    const index = this.records.findIndex((item) => item.id === record.id)
    if (index >= 0) this.records[index] = record
    else this.records.push(record)
  }
  async getCustomFoods(includeDeleted = false) {
    return includeDeleted ? this.foods : this.foods.filter((food) => !food.deletedAt)
  }
  async saveCustomFood(food: CustomFood) {
    const index = this.foods.findIndex((item) => item.id === food.id)
    if (index >= 0) this.foods[index] = food
    else this.foods.push(food)
  }
  async saveInitialSetup(bundle: InitialSetupBundle) {
    this.meta = bundle.meta
    this.profile = bundle.profile
    this.rules = bundle.macroRules
    this.schedule = bundle.schedule
    this.plans.set(bundle.plan.weekId, bundle.plan)
    this.dynamicPlans.delete(bundle.plan.weekId)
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
    carbGrams: 83,
    proteinGrams: 71,
    fatGrams: 52,
    calories: 1084,
  })
})

test('未完成首次设置时今日状态为空', async () => {
  const state = await loadTodayState(new MemoryRepository(), new Date(2026, 7, 19))
  assert.equal(state, null)
})

test('首次设置拒绝越界参数且不产生半完成数据', async () => {
  const repository = new MemoryRepository()
  await assert.rejects(
    completeInitialSetup(repository, {
      weightKg: 300,
      carbGramsPerKg: 2,
      proteinGramsPerKg: 1.2,
      fatGramsPerKg: 0.8,
      schedule: RECOMMENDED_SCHEDULE,
    }, new Date(2026, 7, 19, 9)),
    /30–250/,
  )
  assert.equal(repository.meta, null)
  assert.equal(repository.profile, null)
  assert.equal(repository.plans.size, 0)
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
  assert.equal(after.summary.progress.carb.remaining, 63)
  assert.equal(after.summary.totals.calories, 165)
})

test('确认动态计划后今日目标同步，但既有饮食记录与基准计划保持不变', async () => {
  const repository = new MemoryRepository()
  const referenceDate = new Date(2026, 7, 19, 9)
  const setup = await completeInitialSetup(repository, {
    weightKg: 59,
    carbGramsPerKg: 2,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
    schedule: RECOMMENDED_SCHEDULE,
  }, referenceDate)
  await saveNewFoodRecord(repository, {
    kind: 'manual', carbGrams: 20, proteinGrams: 10, fatGrams: 5,
  }, setup.plan.days[2].targets, new Date(2026, 7, 19, 12))
  const originalRecord = structuredClone(repository.records[0])

  const preview = await previewPlanAdjustment(repository, {
    toType: 'high',
    reason: '训练计划提前',
    strategy: 'today-only',
  }, referenceDate)
  await confirmPlanAdjustment(repository, preview)
  const state = await loadTodayState(repository, new Date(2026, 7, 19, 18))

  assert.ok(state)
  assert.equal(state.today.dayType, 'high')
  assert.equal(state.plan.source, 'dynamic')
  assert.equal(repository.plans.get('2026-W34')?.days[2].dayType, 'low')
  assert.deepEqual(repository.records[0], originalRecord)
  assert.equal(state.summary.progress.carb.consumed, 20)
})
