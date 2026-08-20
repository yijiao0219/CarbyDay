import { calculateDailyRecordSummary } from '../domain/food-records'
import type { DailyRecordSummary } from '../domain/food-records'
import type { CarbyDayRepository } from '../repositories/repository'
import type { DayType, FoodRecord, MacroTargets } from '../types/domain'
import { getWeekId, toLocalDateKey, toLocalYearMonthKey } from '../utils/date'

export interface HistoryDay {
  date: string
  dayType: DayType
  adjusted: boolean
  adjustmentReason?: string
  ongoing: boolean
  targets: MacroTargets
  summary: DailyRecordSummary
}

function parseLocalDate(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export async function loadHistory(
  repository: CarbyDayRepository,
  referenceDate = new Date(),
): Promise<HistoryDay[] | null> {
  const profile = await repository.getProfile()
  if (!profile) return null
  const previousMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1)
  const monthKeys = [toLocalYearMonthKey(referenceDate), toLocalYearMonthKey(previousMonth)]
  const records = (await Promise.all(monthKeys.map((key) => repository.getFoodRecordsByMonth(key)))).flat()
  const byDate = records.reduce<Map<string, FoodRecord[]>>((result, record) => {
    const items = result.get(record.date) ?? []
    items.push(record)
    result.set(record.date, items)
    return result
  }, new Map())
  const todayKey = toLocalDateKey(referenceDate)
  if (!byDate.has(todayKey)) byDate.set(todayKey, [])

  const days: HistoryDay[] = []
  for (const [date, dateRecords] of byDate) {
    const activeRecords = dateRecords.filter((record) => !record.deletedAt)
    if (!activeRecords.length && date !== todayKey) continue
    const weekId = getWeekId(parseLocalDate(date))
    const plan = await repository.getDynamicPlan(weekId) ?? await repository.getWeeklyPlan(weekId)
    const planDay = plan?.days.find((day) => day.date === date)
    const snapshot = activeRecords[0]?.targetSnapshot
    const isAdjustedDate = plan?.source === 'dynamic'
      && Boolean(plan.adjustment?.affectedDates.includes(date))
    const targets = isAdjustedDate ? planDay?.targets : snapshot ?? planDay?.targets
    if (!targets) continue
    days.push({
      date,
      dayType: planDay?.dayType ?? 'mid',
      adjusted: isAdjustedDate,
      adjustmentReason: isAdjustedDate ? plan?.adjustment?.reason : undefined,
      ongoing: date === todayKey,
      targets,
      summary: calculateDailyRecordSummary(dateRecords, targets),
    })
  }
  return days.sort((left, right) => right.date.localeCompare(left.date))
}
