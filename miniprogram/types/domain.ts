export const SCHEMA_VERSION = 2 as const

export type DayType = 'high' | 'mid' | 'low'

export interface EntityMeta {
  id: string
  schemaVersion: number
  revision: number
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export interface Profile extends EntityMeta {
  weightKg: number
}

export interface DistributionShares {
  high: number
  mid: number
  low: number
}

export interface MacroRules extends EntityMeta {
  effectiveFrom: string
  carbGramsPerKg: number
  proteinGramsPerKg: number
  fatGramsPerKg: number
  carbShares: DistributionShares
  fatShares: DistributionShares
}

export interface ScheduleDay {
  weekday: number
  dayType: DayType
}

export interface WeekSchedule extends EntityMeta {
  weekStartsOn: 1
  days: ScheduleDay[]
}

export interface MacroTargets {
  carbGrams: number
  proteinGrams: number
  fatGrams: number
  calories: number
}

export interface MacroValues {
  carbGrams: number
  proteinGrams: number
  fatGrams: number
  calories: number
}

export type FoodDatabaseDataset = 'personal' | 'cn-reference'
export type FoodDatabaseSourceSheet = '02_FoodDatabase' | '02A_CN_FoodCalorieDB'
export type FoodNutrientUnit = 'g' | 'ml'
export type FoodWeightType =
  | 'unspecified'
  | 'raw'
  | 'cooked'
  | 'edible'
  | 'edible-raw'
  | 'edible-cooked'
  | 'packaged'
  | 'liquid'

export type FoodDataQualityStatus =
  | 'package-label-verified'
  | 'general-estimate'
  | 'pending-package-label'
  | 'prototype-reference'

export interface FoodDatabaseRecord {
  id: string
  source: {
    dataset: FoodDatabaseDataset
    sheet: FoodDatabaseSourceSheet
    row: number
    sourceId: string
  }
  name: {
    zh: string
    en: string | null
  }
  classification: {
    category: string | null
    foodGroup: string
    primaryMacroTag: string
    secondaryMacroTag: string | null
    brandOrSource: string | null
  }
  serving: {
    nutrientBasis: {
      amount: 100
      unit: FoodNutrientUnit
    }
    defaultAmount: number
    defaultUnit: FoodNutrientUnit
    originalLabel: string
    weightType: FoodWeightType
  }
  nutrients: {
    energyKcal: number | null
    proteinGrams: number | null
    carbGrams: number | null
    fatGrams: number | null
    fiberGrams: number | null
  }
  evaluation: {
    gi: number | null
    glycemicLoad: number | null
    satietyScore: number | null
    fatLossGrade: string | null
  } | null
  quality: {
    status: FoodDataQualityStatus
    statusLabel: string
    note: string
  }
}

export interface FoodDefinition {
  id: string
  name: string
  per100g: MacroValues
  source: 'preset' | 'custom'
}

export interface CustomFood extends EntityMeta {
  name: string
  per100g: MacroValues
  source: 'custom'
}

export interface CustomFoodsCollection {
  schemaVersion: number
  foods: CustomFood[]
}

export interface FoodSnapshot {
  foodId: string
  name: string
  per100g: MacroValues
  source: 'preset' | 'custom'
}

export interface FoodRecord extends EntityMeta {
  date: string
  recordedAt: number
  source: 'manual' | 'food'
  displayName: string
  amountGrams?: number
  macros: MacroValues
  foodSnapshot?: FoodSnapshot
  targetSnapshot: MacroTargets
}

export interface RecordsMonth {
  schemaVersion: number
  yearMonth: string
  records: FoodRecord[]
}

export interface DayTypeTargets {
  high: MacroTargets
  mid: MacroTargets
  low: MacroTargets
}

export interface DayPlan {
  date: string
  weekday: number
  dayType: DayType
  targets: MacroTargets
}

export type AdjustmentStrategy = 'redistribute' | 'swap' | 'today-only'

export interface PlanAdjustment {
  id: string
  date: string
  reason: string
  strategy: AdjustmentStrategy
  fromType: DayType
  toType: DayType
  affectedDates: string[]
  createdAt: number
}

export interface WeeklyPlan extends EntityMeta {
  weekId: string
  source: 'baseline' | 'dynamic'
  versionNo: number
  status: 'active' | 'superseded'
  days: DayPlan[]
  adjustment?: PlanAdjustment
}

export interface AppMeta {
  schemaVersion: number
  installedAt: number
  setupCompletedAt: number
}

export interface InitialSetupBundle {
  meta: AppMeta
  profile: Profile
  macroRules: MacroRules
  schedule: WeekSchedule
  plan: WeeklyPlan
}
