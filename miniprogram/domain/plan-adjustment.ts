import type {
  AdjustmentStrategy,
  DayPlan,
  DayType,
  MacroTargets,
  WeeklyPlan,
} from '../types/domain'
import { SCHEMA_VERSION } from '../types/domain'
import { createId } from '../utils/id'

export interface PlanAdjustmentInput {
  baselinePlan: WeeklyPlan
  activePlan: WeeklyPlan
  date: string
  toType: DayType
  reason: string
  strategy: AdjustmentStrategy
  now?: number
}

export interface PlanDayDifference {
  date: string
  before: DayPlan
  after: DayPlan
}

export interface PlanBudget {
  carbGrams: number
  proteinGrams: number
  fatGrams: number
  calories: number
}

export interface PlanAdjustmentPreview {
  plan: WeeklyPlan
  beforeDay: DayPlan
  afterDay: DayPlan
  differences: PlanDayDifference[]
  beforeBudget: PlanBudget
  afterBudget: PlanBudget
}

function calories(targets: Omit<MacroTargets, 'calories'>): number {
  return Math.round(targets.carbGrams * 4 + targets.proteinGrams * 4 + targets.fatGrams * 9)
}

function withCalories(targets: Omit<MacroTargets, 'calories'>): MacroTargets {
  return { ...targets, calories: calories(targets) }
}

function planBudget(days: DayPlan[]): PlanBudget {
  return days.reduce<PlanBudget>((total, day) => ({
    carbGrams: total.carbGrams + day.targets.carbGrams,
    proteinGrams: total.proteinGrams + day.targets.proteinGrams,
    fatGrams: total.fatGrams + day.targets.fatGrams,
    calories: total.calories + day.targets.calories,
  }), { carbGrams: 0, proteinGrams: 0, fatGrams: 0, calories: 0 })
}

function targetForType(plan: WeeklyPlan, type: DayType): MacroTargets {
  const day = plan.days.find((item) => item.dayType === type)
  if (!day) throw new Error('基准计划缺少目标碳日类型，请重新设置本周计划')
  return { ...day.targets }
}

function rebalance(values: number[], targetTotal: number): number[] {
  if (targetTotal < 0) throw new Error('剩余周预算不足，无法重新分配')
  if (!values.length) return []
  const currentTotal = values.reduce((sum, value) => sum + value, 0)
  const raw = values.map((value) => currentTotal > 0
    ? (value / currentTotal) * targetTotal
    : targetTotal / values.length)
  const result = raw.map(Math.floor)
  let remainder = targetTotal - result.reduce((sum, value) => sum + value, 0)
  const priorities = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index)
  for (let index = 0; index < remainder; index += 1) {
    result[priorities[index % priorities.length].index] += 1
  }
  return result
}

function sameDay(left: DayPlan, right: DayPlan): boolean {
  return left.dayType === right.dayType
    && left.targets.carbGrams === right.targets.carbGrams
    && left.targets.proteinGrams === right.targets.proteinGrams
    && left.targets.fatGrams === right.targets.fatGrams
    && left.targets.calories === right.targets.calories
}

export function buildPlanAdjustmentPreview(input: PlanAdjustmentInput): PlanAdjustmentPreview {
  const reason = input.reason.trim()
  if (!reason) throw new Error('请填写本次调整原因')
  if (reason.length > 30) throw new Error('调整原因最多填写 30 个字')
  if (input.baselinePlan.weekId !== input.activePlan.weekId) throw new Error('计划版本不属于同一周')

  const currentIndex = input.activePlan.days.findIndex((day) => day.date === input.date)
  if (currentIndex < 0) throw new Error('当前日期不在本周计划中')
  const beforeDay = input.activePlan.days[currentIndex]
  if (beforeDay.dayType === input.toType) throw new Error('请选择与当前不同的碳日类型')

  const nextDays = input.activePlan.days.map((day) => ({ ...day, targets: { ...day.targets } }))
  const standardTarget = targetForType(input.baselinePlan, input.toType)
  nextDays[currentIndex] = { ...nextDays[currentIndex], dayType: input.toType, targets: standardTarget }

  if (input.strategy === 'swap') {
    const swapIndex = nextDays.findIndex((day, index) => index > currentIndex && day.dayType === input.toType)
    if (swapIndex < 0) throw new Error('本周未来没有可交换的同类型碳日，请选择其他策略')
    const futureBefore = input.activePlan.days[swapIndex]
    nextDays[currentIndex] = {
      ...nextDays[currentIndex],
      dayType: futureBefore.dayType,
      targets: { ...futureBefore.targets },
    }
    nextDays[swapIndex] = {
      ...nextDays[swapIndex],
      dayType: beforeDay.dayType,
      targets: { ...beforeDay.targets },
    }
  }

  if (input.strategy === 'redistribute') {
    const futureIndexes = nextDays
      .map((_, index) => index)
      .filter((index) => index > currentIndex)
    if (!futureIndexes.length) throw new Error('本周已无未来日期，请选择“只改今天”')
    const beforeFutureCarb = futureIndexes.map((index) => input.activePlan.days[index].targets.carbGrams)
    const beforeFutureFat = futureIndexes.map((index) => input.activePlan.days[index].targets.fatGrams)
    const carbTarget = beforeFutureCarb.reduce((sum, value) => sum + value, 0)
      + beforeDay.targets.carbGrams - standardTarget.carbGrams
    const fatTarget = beforeFutureFat.reduce((sum, value) => sum + value, 0)
      + beforeDay.targets.fatGrams - standardTarget.fatGrams
    const futureCarb = rebalance(beforeFutureCarb, carbTarget)
    const futureFat = rebalance(beforeFutureFat, fatTarget)
    futureIndexes.forEach((dayIndex, valueIndex) => {
      const targets = nextDays[dayIndex].targets
      nextDays[dayIndex] = {
        ...nextDays[dayIndex],
        targets: withCalories({
          carbGrams: futureCarb[valueIndex],
          proteinGrams: targets.proteinGrams,
          fatGrams: futureFat[valueIndex],
        }),
      }
    })
  }

  const differences = input.activePlan.days.reduce<PlanDayDifference[]>((items, day, index) => {
    if (!sameDay(day, nextDays[index])) items.push({ date: day.date, before: day, after: nextDays[index] })
    return items
  }, [])
  const timestamp = input.now ?? Date.now()
  const plan: WeeklyPlan = {
    id: createId('dynamic-plan', timestamp),
    schemaVersion: SCHEMA_VERSION,
    revision: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    weekId: input.activePlan.weekId,
    source: 'dynamic',
    versionNo: input.activePlan.versionNo + 1,
    status: 'active',
    days: nextDays,
    adjustment: {
      id: createId('adjustment', timestamp),
      date: input.date,
      reason,
      strategy: input.strategy,
      fromType: beforeDay.dayType,
      toType: input.toType,
      affectedDates: differences.map((item) => item.date),
      createdAt: timestamp,
    },
  }

  return {
    plan,
    beforeDay,
    afterDay: nextDays[currentIndex],
    differences,
    beforeBudget: planBudget(input.activePlan.days),
    afterBudget: planBudget(nextDays),
  }
}
