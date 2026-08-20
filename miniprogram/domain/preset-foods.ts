import {
  calculateFoodDatabaseMacroCalories,
  hasCompleteMacroNutrition,
  LOCAL_FOOD_DATABASE,
} from '../data/food-database'
import type { FoodDatabaseRecord, FoodDefinition } from '../types/domain'

function supportsCurrentGramRecorder(record: FoodDatabaseRecord): boolean {
  return record.serving.nutrientBasis.unit === 'g' && hasCompleteMacroNutrition(record)
}

function choosePresetRecords(): FoodDatabaseRecord[] {
  const preferredByName = new Map<string, FoodDatabaseRecord>()
  for (const record of LOCAL_FOOD_DATABASE) {
    if (!supportsCurrentGramRecorder(record)) continue
    const existing = preferredByName.get(record.name.zh)
    if (!existing || record.source.dataset === 'personal') {
      preferredByName.set(record.name.zh, record)
    }
  }
  return [...preferredByName.values()]
}

export const PRESET_FOOD_DATABASE_RECORDS = choosePresetRecords()

export const PRESET_FOODS: FoodDefinition[] = PRESET_FOOD_DATABASE_RECORDS.map((record) => {
  const { carbGrams, proteinGrams, fatGrams } = record.nutrients
  const macroCalories = calculateFoodDatabaseMacroCalories(record)
  return {
    id: record.id,
    name: record.name.zh,
    source: 'preset',
    per100g: {
      carbGrams: carbGrams!,
      proteinGrams: proteinGrams!,
      fatGrams: fatGrams!,
      // 饮食记录遵循产品既有 4/4/9 规则；原表标示热量仍保留在完整数据库中。
      calories: Math.round(macroCalories!),
    },
  }
})
