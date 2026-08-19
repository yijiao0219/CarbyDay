import type {
  DayType,
  DayTypeTargets,
  DistributionShares,
  MacroTargets,
} from '../types/domain'

export const DEFAULT_CARB_SHARES: DistributionShares = {
  high: 0.5,
  mid: 0.35,
  low: 0.15,
}

export const DEFAULT_FAT_SHARES: DistributionShares = {
  high: 0.15,
  mid: 0.35,
  low: 0.5,
}

export interface MacroCalculationInput {
  weightKg: number
  carbGramsPerKg: number
  proteinGramsPerKg: number
  fatGramsPerKg: number
  schedule: DayType[]
  carbShares?: DistributionShares
  fatShares?: DistributionShares
}

export interface MacroCalculationResult {
  counts: Record<DayType, number>
  weeklyCarbGrams: number
  weeklyFatGrams: number
  dailyProteinGrams: number
  targets: DayTypeTargets
}

const DAY_TYPES: DayType[] = ['high', 'mid', 'low']

function assertPositiveFinite(value: number, field: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${field}必须是大于 0 的数字`)
  }
}

function calculateCalories(target: Omit<MacroTargets, 'calories'>): number {
  return Math.round(target.carbGrams * 4 + target.proteinGrams * 4 + target.fatGrams * 9)
}

export function calculateMacroTargets(input: MacroCalculationInput): MacroCalculationResult {
  assertPositiveFinite(input.weightKg, '体重')
  assertPositiveFinite(input.carbGramsPerKg, '碳水倍数')
  assertPositiveFinite(input.proteinGramsPerKg, '蛋白质倍数')
  assertPositiveFinite(input.fatGramsPerKg, '脂肪倍数')

  if (input.schedule.length !== 7) {
    throw new Error('周安排必须正好包含 7 天')
  }

  const counts: Record<DayType, number> = { high: 0, mid: 0, low: 0 }
  input.schedule.forEach((dayType) => {
    if (!DAY_TYPES.includes(dayType)) {
      throw new Error('周安排包含未知碳日类型')
    }
    counts[dayType] += 1
  })

  DAY_TYPES.forEach((dayType) => {
    if (counts[dayType] < 1) {
      throw new Error('高、中、低碳日每周至少各安排 1 天')
    }
  })

  const carbShares = input.carbShares ?? DEFAULT_CARB_SHARES
  const fatShares = input.fatShares ?? DEFAULT_FAT_SHARES
  const weeklyCarbGrams = input.weightKg * input.carbGramsPerKg * 7
  const weeklyFatGrams = input.weightKg * input.fatGramsPerKg * 7
  const dailyProteinGrams = Math.round(input.weightKg * input.proteinGramsPerKg)

  const targets = DAY_TYPES.reduce<DayTypeTargets>((result, dayType) => {
    const withoutCalories = {
      carbGrams: Math.round((weeklyCarbGrams * carbShares[dayType]) / counts[dayType]),
      proteinGrams: dailyProteinGrams,
      fatGrams: Math.round((weeklyFatGrams * fatShares[dayType]) / counts[dayType]),
    }
    result[dayType] = {
      ...withoutCalories,
      calories: calculateCalories(withoutCalories),
    }
    return result
  }, {} as DayTypeTargets)

  return {
    counts,
    weeklyCarbGrams,
    weeklyFatGrams,
    dailyProteinGrams,
    targets,
  }
}
