import { calculateCalories } from './food-records'
import type { CustomFood, FoodDefinition, MacroValues } from '../types/domain'
import { SCHEMA_VERSION } from '../types/domain'
import { createId } from '../utils/id'

export interface CustomFoodInput {
  name: string
  carbGrams: number
  proteinGrams: number
  fatGrams: number
}

function round1(value: number): number {
  return Math.round((value + 1e-9) * 10) / 10
}

function validateInput(input: CustomFoodInput): MacroValues {
  const name = input.name.trim()
  if (!name) throw new Error('请填写食物名称')
  if (name.length > 24) throw new Error('食物名称不能超过 24 个字')
  const values = [input.carbGrams, input.proteinGrams, input.fatGrams]
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error('三项营养素必须是大于或等于 0 的数字')
  }
  if (values.every((value) => value === 0)) {
    throw new Error('三项营养素至少填写一项大于 0 的数值')
  }
  if (values.some((value) => value > 100) || values.reduce((sum, value) => sum + value, 0) > 100) {
    throw new Error('每 100g 的三项营养素合计不能超过 100g')
  }
  const macros = {
    carbGrams: round1(input.carbGrams),
    proteinGrams: round1(input.proteinGrams),
    fatGrams: round1(input.fatGrams),
  }
  return { ...macros, calories: calculateCalories(macros) }
}

export function createCustomFood(input: CustomFoodInput, now = Date.now()): CustomFood {
  return {
    id: createId('food', now),
    schemaVersion: SCHEMA_VERSION,
    revision: 1,
    createdAt: now,
    updatedAt: now,
    name: input.name.trim(),
    source: 'custom',
    per100g: validateInput(input),
  }
}

export function updateCustomFood(
  existing: CustomFood,
  input: CustomFoodInput,
  now = Date.now(),
): CustomFood {
  return {
    ...existing,
    revision: existing.revision + 1,
    updatedAt: now,
    deletedAt: undefined,
    name: input.name.trim(),
    per100g: validateInput(input),
  }
}

export function softDeleteCustomFood(existing: CustomFood, now = Date.now()): CustomFood {
  return {
    ...existing,
    revision: existing.revision + 1,
    updatedAt: now,
    deletedAt: now,
  }
}

export function restoreCustomFood(existing: CustomFood, now = Date.now()): CustomFood {
  const { deletedAt: _deletedAt, ...active } = existing
  return {
    ...active,
    revision: existing.revision + 1,
    updatedAt: now,
  }
}

export function customFoodDefinition(food: CustomFood): FoodDefinition {
  return {
    id: food.id,
    name: food.name,
    source: 'custom',
    per100g: { ...food.per100g },
  }
}
