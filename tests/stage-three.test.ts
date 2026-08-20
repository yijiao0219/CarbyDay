import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createCustomFood,
  softDeleteCustomFood,
  updateCustomFood,
} from '../miniprogram/domain/custom-foods'
import { completeInitialSetup } from '../miniprogram/application/initial-setup'
import { loadHistory } from '../miniprogram/application/load-history'
import { updatePlanSettings } from '../miniprogram/application/plan-settings'
import { saveNewFoodRecord } from '../miniprogram/application/food-record-service'
import { RECOMMENDED_SCHEDULE } from '../miniprogram/domain/plan-generator'
import { createFoodRecord } from '../miniprogram/domain/food-records'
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

const setupInput = {
  weightKg: 59,
  carbGramsPerKg: 2,
  proteinGramsPerKg: 1.2,
  fatGramsPerKg: 0.8,
  schedule: RECOMMENDED_SCHEDULE,
}

test('自定义食物编辑与软删除保留旧食物对象的营养快照', () => {
  const created = createCustomFood({
    name: '自制燕麦杯', carbGrams: 25, proteinGrams: 8, fatGrams: 5,
  }, 100)
  const record = createFoodRecord({ kind: 'food', food: created, amountGrams: 120 }, {
    carbGrams: 83, proteinGrams: 71, fatGrams: 52, calories: 1084,
  }, new Date(2026, 7, 19, 12))
  const originalSnapshot = structuredClone(created.per100g)
  const edited = updateCustomFood(created, {
    name: '新版燕麦杯', carbGrams: 22, proteinGrams: 10, fatGrams: 4,
  }, 200)
  const deleted = softDeleteCustomFood(edited, 300)

  assert.deepEqual(created.per100g, originalSnapshot)
  assert.deepEqual(record.foodSnapshot?.per100g, originalSnapshot)
  assert.equal(edited.per100g.calories, 164)
  assert.equal(edited.revision, 2)
  assert.equal(deleted.deletedAt, 300)
})

test('参数更新只重算生效日及未来计划，历史记录目标快照保持不变', async () => {
  const repository = new MemoryRepository()
  const monday = new Date(2026, 7, 17, 9)
  const setup = await completeInitialSetup(repository, setupInput, monday)
  const historicalTarget = setup.plan.days[0].targets
  await saveNewFoodRecord(repository, {
    kind: 'manual', carbGrams: 20, proteinGrams: 10, fatGrams: 5,
  }, historicalTarget, new Date(2026, 7, 17, 12))

  const updated = await updatePlanSettings(repository, {
    weightKg: 60,
    carbGramsPerKg: 2.5,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
  }, new Date(2026, 7, 19, 9))

  assert.deepEqual(updated.plan.days[0].targets, historicalTarget)
  assert.notDeepEqual(updated.plan.days[2].targets, setup.plan.days[2].targets)
  assert.deepEqual(repository.records[0].targetSnapshot, historicalTarget)
  assert.equal(updated.rules.effectiveFrom, '2026-08-19')
})

test('参数更新拒绝越界输入并保留当前有效设置', async () => {
  const repository = new MemoryRepository()
  await completeInitialSetup(repository, setupInput, new Date(2026, 7, 17, 9))
  const previousProfile = structuredClone(repository.profile)
  const previousRules = structuredClone(repository.rules)

  await assert.rejects(updatePlanSettings(repository, {
    weightKg: 59,
    carbGramsPerKg: 9,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
  }, new Date(2026, 7, 19, 9)), /0.5–8/)

  assert.deepEqual(repository.profile, previousProfile)
  assert.deepEqual(repository.rules, previousRules)
})

test('跨周后直接修改参数会自动生成新一周计划', async () => {
  const repository = new MemoryRepository()
  await completeInitialSetup(repository, setupInput, new Date(2026, 7, 17, 9))
  assert.equal(repository.plans.has('2026-W35'), false)

  const updated = await updatePlanSettings(repository, {
    weightKg: 60,
    carbGramsPerKg: 2.5,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
  }, new Date(2026, 7, 24, 9))

  assert.equal(updated.plan.weekId, '2026-W35')
  assert.equal(repository.plans.get('2026-W35')?.weekId, '2026-W35')
})

test('历史按日期倒序汇总并优先使用记录保存时的目标快照', async () => {
  const repository = new MemoryRepository()
  const referenceDate = new Date(2026, 7, 19, 9)
  const setup = await completeInitialSetup(repository, setupInput, referenceDate)
  const target = setup.plan.days[2].targets
  await saveNewFoodRecord(repository, {
    kind: 'manual', carbGrams: 30, proteinGrams: 10, fatGrams: 5,
  }, target, new Date(2026, 7, 19, 12))

  const history = await loadHistory(repository, new Date(2026, 7, 19, 18))
  assert.ok(history)
  assert.equal(history[0].date, '2026-08-19')
  assert.equal(history[0].ongoing, true)
  assert.equal(history[0].summary.activeRecords.length, 1)
  assert.deepEqual(history[0].targets, target)
})
