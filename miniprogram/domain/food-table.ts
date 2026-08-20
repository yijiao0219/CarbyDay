import { hasCompleteMacroNutrition, LOCAL_FOOD_DATABASE } from '../data/food-database'
import type { FoodDatabaseRecord } from '../types/domain'

export type FoodMacroCategory = 'all' | 'carb' | 'protein' | 'fat'

export interface MacroCategoryInput {
  carbGrams: number
  proteinGrams: number
  fatGrams: number
}

export interface MacroCategorizedItem {
  macroCategory: Exclude<FoodMacroCategory, 'all'>
}

export const FOOD_MACRO_CATEGORY_LABELS: Record<FoodMacroCategory, string> = {
  all: '全部',
  carb: '碳水',
  protein: '蛋白质',
  fat: '脂肪',
}

function chooseCommonFoodRecords(records: readonly FoodDatabaseRecord[]): FoodDatabaseRecord[] {
  const preferredByName = new Map<string, FoodDatabaseRecord>()
  for (const record of records) {
    if (!hasCompleteMacroNutrition(record)) continue
    const existing = preferredByName.get(record.name.zh)
    if (!existing || record.source.dataset === 'personal') {
      preferredByName.set(record.name.zh, record)
    }
  }
  return [...preferredByName.values()]
}

export const COMMON_FOOD_TABLE_RECORDS = chooseCommonFoodRecords(LOCAL_FOOD_DATABASE)

export function classifyMacroValues(values: MacroCategoryInput): Exclude<FoodMacroCategory, 'all'> {
  const candidates = [
    { category: 'carb' as const, grams: values.carbGrams },
    { category: 'protein' as const, grams: values.proteinGrams },
    { category: 'fat' as const, grams: values.fatGrams },
  ]
  return candidates.reduce((dominant, candidate) => (
    candidate.grams > dominant.grams ? candidate : dominant
  )).category
}

export function classifyDatabaseFood(record: FoodDatabaseRecord): Exclude<FoodMacroCategory, 'all'> {
  const tag = record.classification.primaryMacroTag.toLowerCase()
  if (tag.includes('protein')) return 'protein'
  if (tag.includes('carb')) return 'carb'
  if (tag === 'fat' || tag.startsWith('fat/')) return 'fat'
  return classifyMacroValues({
    carbGrams: record.nutrients.carbGrams ?? 0,
    proteinGrams: record.nutrients.proteinGrams ?? 0,
    fatGrams: record.nutrients.fatGrams ?? 0,
  })
}

export function filterFoodsByMacro<T extends MacroCategorizedItem>(
  foods: readonly T[],
  category: FoodMacroCategory,
): T[] {
  return category === 'all'
    ? [...foods]
    : foods.filter((food) => food.macroCategory === category)
}

export function countFoodsByMacro<T extends MacroCategorizedItem>(foods: readonly T[]) {
  return {
    all: foods.length,
    carb: foods.filter((food) => food.macroCategory === 'carb').length,
    protein: foods.filter((food) => food.macroCategory === 'protein').length,
    fat: foods.filter((food) => food.macroCategory === 'fat').length,
  }
}
