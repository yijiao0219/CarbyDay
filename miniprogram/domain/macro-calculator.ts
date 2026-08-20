import type {
  DayType,
  DayTypeTargets,
  DistributionShares,
  MacroTargets,
} from '../types/domain'

export const DEFAULT_CARB_DAY_WEIGHTS: DistributionShares = {
  high: 1.3,
  mid: 1,
  low: 0.7,
}

export const DEFAULT_FAT_DAY_WEIGHTS: DistributionShares = {
  high: 0.9,
  mid: 1,
  low: 1.1,
}

// 字段名保留 shares 以兼容现有本地数据结构；新规则中数值表示单日相对权重。
export const DEFAULT_CARB_SHARES = DEFAULT_CARB_DAY_WEIGHTS
export const DEFAULT_FAT_SHARES = DEFAULT_FAT_DAY_WEIGHTS
export const MAX_CALORIE_DEVIATION_RATIO = 0.2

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
  calorieGuardrail: {
    averageCalories: number
    maxDeviationRatio: number
    limitRatio: number
    cycleIntensity: number
    adjusted: boolean
  }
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

function scaledWeights(weights: DistributionShares, intensity: number): DistributionShares {
  return DAY_TYPES.reduce<DistributionShares>((result, type) => {
    result[type] = 1 + (weights[type] - 1) * intensity
    return result
  }, {} as DistributionShares)
}

function normalizedDailyAmount(
  weeklyAmount: number,
  weights: DistributionShares,
  counts: Record<DayType, number>,
  dayType: DayType,
): number {
  const currentWeekWeight = DAY_TYPES.reduce(
    (total, type) => total + weights[type] * counts[type],
    0,
  )
  return weeklyAmount * weights[dayType] / currentWeekWeight
}

function calculateTargets(
  weeklyCarbGrams: number,
  weeklyFatGrams: number,
  dailyProteinGrams: number,
  counts: Record<DayType, number>,
  carbWeights: DistributionShares,
  fatWeights: DistributionShares,
  intensity: number,
): DayTypeTargets {
  const activeCarbWeights = scaledWeights(carbWeights, intensity)
  const activeFatWeights = scaledWeights(fatWeights, intensity)
  return DAY_TYPES.reduce<DayTypeTargets>((result, dayType) => {
    const withoutCalories = {
      carbGrams: Math.round(normalizedDailyAmount(
        weeklyCarbGrams,
        activeCarbWeights,
        counts,
        dayType,
      )),
      proteinGrams: dailyProteinGrams,
      fatGrams: Math.round(normalizedDailyAmount(
        weeklyFatGrams,
        activeFatWeights,
        counts,
        dayType,
      )),
    }
    result[dayType] = {
      ...withoutCalories,
      calories: calculateCalories(withoutCalories),
    }
    return result
  }, {} as DayTypeTargets)
}

function calorieSummary(targets: DayTypeTargets, counts: Record<DayType, number>) {
  const weeklyCalories = DAY_TYPES.reduce(
    (total, type) => total + targets[type].calories * counts[type],
    0,
  )
  const averageCalories = weeklyCalories / 7
  const maxDeviationRatio = Math.max(...DAY_TYPES.map(
    (type) => Math.abs(targets[type].calories - averageCalories) / averageCalories,
  ))
  return { averageCalories, maxDeviationRatio }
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

  const carbWeights = input.carbShares ?? DEFAULT_CARB_DAY_WEIGHTS
  const fatWeights = input.fatShares ?? DEFAULT_FAT_DAY_WEIGHTS
  DAY_TYPES.forEach((type) => {
    assertPositiveFinite(carbWeights[type], `${type}日碳水权重`)
    assertPositiveFinite(fatWeights[type], `${type}日脂肪权重`)
  })
  const weeklyCarbGrams = input.weightKg * input.carbGramsPerKg * 7
  const weeklyFatGrams = input.weightKg * input.fatGramsPerKg * 7
  const dailyProteinGrams = Math.round(input.weightKg * input.proteinGramsPerKg)

  let cycleIntensity = 1
  let targets = calculateTargets(
    weeklyCarbGrams,
    weeklyFatGrams,
    dailyProteinGrams,
    counts,
    carbWeights,
    fatWeights,
    cycleIntensity,
  )
  let summary = calorieSummary(targets, counts)

  if (summary.maxDeviationRatio > MAX_CALORIE_DEVIATION_RATIO) {
    let safeIntensity = 0
    let unsafeIntensity = 1
    targets = calculateTargets(
      weeklyCarbGrams,
      weeklyFatGrams,
      dailyProteinGrams,
      counts,
      carbWeights,
      fatWeights,
      safeIntensity,
    )
    for (let iteration = 0; iteration < 24; iteration += 1) {
      const candidateIntensity = (safeIntensity + unsafeIntensity) / 2
      const candidateTargets = calculateTargets(
        weeklyCarbGrams,
        weeklyFatGrams,
        dailyProteinGrams,
        counts,
        carbWeights,
        fatWeights,
        candidateIntensity,
      )
      const candidateSummary = calorieSummary(candidateTargets, counts)
      if (candidateSummary.maxDeviationRatio <= MAX_CALORIE_DEVIATION_RATIO) {
        safeIntensity = candidateIntensity
        targets = candidateTargets
        summary = candidateSummary
      } else {
        unsafeIntensity = candidateIntensity
      }
    }
    cycleIntensity = safeIntensity
  }

  return {
    counts,
    weeklyCarbGrams,
    weeklyFatGrams,
    dailyProteinGrams,
    targets,
    calorieGuardrail: {
      averageCalories: Math.round(summary.averageCalories),
      maxDeviationRatio: summary.maxDeviationRatio,
      limitRatio: MAX_CALORIE_DEVIATION_RATIO,
      cycleIntensity: Math.round(cycleIntensity * 1000) / 1000,
      adjusted: cycleIntensity < 0.999,
    },
  }
}
