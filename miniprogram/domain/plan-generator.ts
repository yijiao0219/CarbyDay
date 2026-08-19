import { calculateMacroTargets } from './macro-calculator'
import type {
  DayType,
  MacroRules,
  Profile,
  WeekSchedule,
  WeeklyPlan,
} from '../types/domain'
import { SCHEMA_VERSION } from '../types/domain'
import { getLocalWeekDates, getWeekId, toLocalDateKey } from '../utils/date'
import { createId } from '../utils/id'

export const RECOMMENDED_SCHEDULE: DayType[] = [
  'mid',
  'high',
  'low',
  'high',
  'low',
  'mid',
  'mid',
]

export interface GeneratePlanInput {
  profile: Profile
  macroRules: MacroRules
  schedule: WeekSchedule
  referenceDate: Date
  now?: number
}

export function generateBaselineWeekPlan(input: GeneratePlanInput): WeeklyPlan {
  const timestamp = input.now ?? Date.now()
  const orderedDays = [...input.schedule.days].sort((left, right) => left.weekday - right.weekday)
  const calculation = calculateMacroTargets({
    weightKg: input.profile.weightKg,
    carbGramsPerKg: input.macroRules.carbGramsPerKg,
    proteinGramsPerKg: input.macroRules.proteinGramsPerKg,
    fatGramsPerKg: input.macroRules.fatGramsPerKg,
    carbShares: input.macroRules.carbShares,
    fatShares: input.macroRules.fatShares,
    schedule: orderedDays.map((day) => day.dayType),
  })
  const weekDates = getLocalWeekDates(input.referenceDate)

  return {
    id: createId('plan', timestamp),
    schemaVersion: SCHEMA_VERSION,
    revision: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    weekId: getWeekId(input.referenceDate),
    source: 'baseline',
    versionNo: 1,
    status: 'active',
    days: orderedDays.map((scheduleDay, index) => ({
      date: toLocalDateKey(weekDates[index]),
      weekday: scheduleDay.weekday,
      dayType: scheduleDay.dayType,
      targets: calculation.targets[scheduleDay.dayType],
    })),
  }
}
