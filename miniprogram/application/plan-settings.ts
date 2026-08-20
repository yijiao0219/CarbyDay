import { calculateMacroTargets } from '../domain/macro-calculator'
import { assertMacroSettingsInput } from '../domain/macro-input'
import { generateBaselineWeekPlan } from '../domain/plan-generator'
import type { CarbyDayRepository } from '../repositories/repository'
import type { MacroRules, Profile, WeeklyPlan } from '../types/domain'
import { getWeekId, toLocalDateKey } from '../utils/date'

export interface PlanSettingsInput {
  weightKg: number
  carbGramsPerKg: number
  proteinGramsPerKg: number
  fatGramsPerKg: number
}

export interface UpdatedPlanSettings {
  profile: Profile
  rules: MacroRules
  plan: WeeklyPlan
}

export async function updatePlanSettings(
  repository: CarbyDayRepository,
  input: PlanSettingsInput,
  referenceDate = new Date(),
): Promise<UpdatedPlanSettings> {
  assertMacroSettingsInput(input)
  const [profile, rules, schedule] = await Promise.all([
    repository.getProfile(),
    repository.getMacroRules(),
    repository.getSchedule(),
  ])
  if (!profile || !rules || !schedule) throw new Error('本地设置不完整，请重新完成首次设置')
  const weekId = getWeekId(referenceDate)
  const plan = await repository.getWeeklyPlan(weekId) ?? generateBaselineWeekPlan({
    profile,
    macroRules: rules,
    schedule,
    referenceDate,
  })

  const calculation = calculateMacroTargets({
    ...input,
    carbShares: rules.carbShares,
    fatShares: rules.fatShares,
    schedule: [...schedule.days]
      .sort((left, right) => left.weekday - right.weekday)
      .map((day) => day.dayType),
  })
  const timestamp = referenceDate.getTime()
  const effectiveFrom = toLocalDateKey(referenceDate)
  const nextProfile: Profile = {
    ...profile,
    weightKg: input.weightKg,
    revision: profile.revision + 1,
    updatedAt: timestamp,
  }
  const nextRules: MacroRules = {
    ...rules,
    effectiveFrom,
    carbGramsPerKg: input.carbGramsPerKg,
    proteinGramsPerKg: input.proteinGramsPerKg,
    fatGramsPerKg: input.fatGramsPerKg,
    revision: rules.revision + 1,
    updatedAt: timestamp,
  }
  const nextPlan: WeeklyPlan = {
    ...plan,
    revision: plan.revision + 1,
    updatedAt: timestamp,
    days: plan.days.map((day) => day.date < effectiveFrom
      ? day
      : { ...day, targets: calculation.targets[day.dayType] }),
  }

  await repository.savePlanSettings(nextProfile, nextRules, nextPlan)
  return { profile: nextProfile, rules: nextRules, plan: nextPlan }
}
