import {
  DEFAULT_CARB_SHARES,
  DEFAULT_FAT_SHARES,
  calculateMacroTargets,
} from '../domain/macro-calculator'
import { assertMacroSettingsInput } from '../domain/macro-input'
import { generateBaselineWeekPlan } from '../domain/plan-generator'
import type { CarbyDayRepository } from '../repositories/repository'
import type { DayType, InitialSetupBundle, MacroRules, Profile, WeekSchedule } from '../types/domain'
import { SCHEMA_VERSION } from '../types/domain'
import { createId } from '../utils/id'
import { toLocalDateKey } from '../utils/date'

export interface InitialSetupInput {
  weightKg: number
  carbGramsPerKg: number
  proteinGramsPerKg: number
  fatGramsPerKg: number
  schedule: DayType[]
}

export async function completeInitialSetup(
  repository: CarbyDayRepository,
  input: InitialSetupInput,
  referenceDate = new Date(),
): Promise<InitialSetupBundle> {
  assertMacroSettingsInput(input)
  calculateMacroTargets(input)
  const timestamp = referenceDate.getTime()
  const entityMeta = (prefix: string) => ({
    id: createId(prefix, timestamp),
    schemaVersion: SCHEMA_VERSION,
    revision: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  const profile: Profile = {
    ...entityMeta('profile'),
    weightKg: input.weightKg,
  }
  const macroRules: MacroRules = {
    ...entityMeta('rules'),
    effectiveFrom: toLocalDateKey(referenceDate),
    carbGramsPerKg: input.carbGramsPerKg,
    proteinGramsPerKg: input.proteinGramsPerKg,
    fatGramsPerKg: input.fatGramsPerKg,
    carbShares: DEFAULT_CARB_SHARES,
    fatShares: DEFAULT_FAT_SHARES,
  }
  const schedule: WeekSchedule = {
    ...entityMeta('schedule'),
    weekStartsOn: 1,
    days: input.schedule.map((dayType, index) => ({
      weekday: index + 1,
      dayType,
    })),
  }
  const plan = generateBaselineWeekPlan({
    profile,
    macroRules,
    schedule,
    referenceDate,
    now: timestamp,
  })
  const bundle: InitialSetupBundle = {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      installedAt: timestamp,
      setupCompletedAt: timestamp,
    },
    profile,
    macroRules,
    schedule,
    plan,
  }

  await repository.saveInitialSetup(bundle)
  return bundle
}
