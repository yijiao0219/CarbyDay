import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPlanAdjustmentPreview } from '../miniprogram/domain/plan-adjustment'
import { generateBaselineWeekPlan, RECOMMENDED_SCHEDULE } from '../miniprogram/domain/plan-generator'
import type { MacroRules, Profile, WeekSchedule, WeeklyPlan } from '../miniprogram/types/domain'

const timestamp = new Date(2026, 7, 17, 9).getTime()
const meta = { schemaVersion: 1, revision: 1, createdAt: timestamp, updatedAt: timestamp }
const profile: Profile = { ...meta, id: 'profile', weightKg: 59 }
const rules: MacroRules = {
  ...meta,
  id: 'rules',
  effectiveFrom: '2026-08-17',
  carbGramsPerKg: 2,
  proteinGramsPerKg: 1.2,
  fatGramsPerKg: 0.8,
  carbShares: { high: 0.5, mid: 0.35, low: 0.15 },
  fatShares: { high: 0.15, mid: 0.35, low: 0.5 },
}
const schedule: WeekSchedule = {
  ...meta,
  id: 'schedule',
  weekStartsOn: 1,
  days: RECOMMENDED_SCHEDULE.map((dayType, index) => ({ weekday: index + 1, dayType })),
}

function baseline(): WeeklyPlan {
  return generateBaselineWeekPlan({
    profile,
    macroRules: rules,
    schedule,
    referenceDate: new Date(2026, 7, 19, 9),
    now: timestamp,
  })
}

function budget(plan: WeeklyPlan, key: 'carbGrams' | 'fatGrams'): number {
  return plan.days.reduce((total, day) => total + day.targets[key], 0)
}

test('重新分配保持周碳水与脂肪预算，且不改变今天之前的计划', () => {
  const plan = baseline()
  const preview = buildPlanAdjustmentPreview({
    baselinePlan: plan,
    activePlan: plan,
    date: '2026-08-19',
    toType: 'high',
    reason: '今天改为下肢训练',
    strategy: 'redistribute',
    now: timestamp + 1,
  })
  assert.equal(preview.afterDay.dayType, 'high')
  assert.equal(budget(preview.plan, 'carbGrams'), budget(plan, 'carbGrams'))
  assert.equal(budget(preview.plan, 'fatGrams'), budget(plan, 'fatGrams'))
  assert.deepEqual(preview.plan.days.slice(0, 2), plan.days.slice(0, 2))
  assert.ok(preview.plan.days.every((day, index) => day.targets.proteinGrams === plan.days[index].targets.proteinGrams))
  assert.equal(preview.plan.source, 'dynamic')
  assert.equal(preview.plan.versionNo, 2)
})

test('交换策略只交换今天与未来同类型日期，周预算保持不变', () => {
  const plan = baseline()
  const preview = buildPlanAdjustmentPreview({
    baselinePlan: plan,
    activePlan: plan,
    date: '2026-08-19',
    toType: 'mid',
    reason: '恢复状态良好',
    strategy: 'swap',
    now: timestamp + 1,
  })
  assert.deepEqual(preview.plan.days[2].targets, plan.days[5].targets)
  assert.deepEqual(preview.plan.days[5].targets, plan.days[2].targets)
  assert.deepEqual(preview.beforeBudget, preview.afterBudget)
  assert.deepEqual(preview.plan.adjustment?.affectedDates, ['2026-08-19', '2026-08-22'])
})

test('只改今天不会连带改动未来日期', () => {
  const plan = baseline()
  const preview = buildPlanAdjustmentPreview({
    baselinePlan: plan,
    activePlan: plan,
    date: '2026-08-19',
    toType: 'high',
    reason: '临时聚餐',
    strategy: 'today-only',
    now: timestamp + 1,
  })
  assert.equal(preview.differences.length, 1)
  assert.deepEqual(preview.plan.days.slice(3), plan.days.slice(3))
  assert.notEqual(preview.afterBudget.carbGrams, preview.beforeBudget.carbGrams)
})

test('拒绝当前类型、空原因和不存在未来交换日', () => {
  const plan = baseline()
  assert.throws(() => buildPlanAdjustmentPreview({
    baselinePlan: plan, activePlan: plan, date: '2026-08-19', toType: 'low', reason: '休息', strategy: 'today-only',
  }), /不同/)
  assert.throws(() => buildPlanAdjustmentPreview({
    baselinePlan: plan, activePlan: plan, date: '2026-08-19', toType: 'high', reason: ' ', strategy: 'today-only',
  }), /原因/)
  assert.throws(() => buildPlanAdjustmentPreview({
    baselinePlan: plan, activePlan: plan, date: '2026-08-21', toType: 'high', reason: '调整训练', strategy: 'swap',
  }), /没有可交换/)
})
