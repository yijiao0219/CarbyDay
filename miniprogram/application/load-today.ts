import { generateBaselineWeekPlan } from '../domain/plan-generator'
import { calculateDailyRecordSummary } from '../domain/food-records'
import type { CarbyDayRepository } from '../repositories/repository'
import type { DailyRecordSummary } from '../domain/food-records'
import type { DayPlan, Profile, WeeklyPlan } from '../types/domain'
import { getWeekId, toLocalDateKey, toLocalYearMonthKey } from '../utils/date'

export interface TodayState {
  profile: Profile
  plan: WeeklyPlan
  today: DayPlan
  summary: DailyRecordSummary
}

export async function loadTodayState(
  repository: CarbyDayRepository,
  referenceDate = new Date(),
): Promise<TodayState | null> {
  const profile = await repository.getProfile()
  if (!profile) {
    return null
  }

  const [macroRules, schedule] = await Promise.all([
    repository.getMacroRules(),
    repository.getSchedule(),
  ])
  if (!macroRules || !schedule) {
    throw new Error('本地设置不完整，请重新完成首次设置')
  }

  const weekId = getWeekId(referenceDate)
  let baselinePlan = await repository.getWeeklyPlan(weekId)
  if (!baselinePlan) {
    baselinePlan = generateBaselineWeekPlan({ profile, macroRules, schedule, referenceDate })
    await repository.saveWeeklyPlan(baselinePlan)
  }
  const plan = await repository.getDynamicPlan(weekId) ?? baselinePlan

  const dateKey = toLocalDateKey(referenceDate)
  const today = plan.days.find((day) => day.date === dateKey)
  if (!today) {
    throw new Error('当前日期不在本周计划中')
  }

  const monthRecords = await repository.getFoodRecordsByMonth(toLocalYearMonthKey(referenceDate))
  const todayRecords = monthRecords.filter((record) => record.date === dateKey)
  const summary = calculateDailyRecordSummary(todayRecords, today.targets)

  return { profile, plan, today, summary }
}
