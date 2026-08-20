import {
  createCustomFood,
  restoreCustomFood,
  softDeleteCustomFood,
  updateCustomFood,
} from '../domain/custom-foods'
import type { CustomFoodInput } from '../domain/custom-foods'
import type { CarbyDayRepository } from '../repositories/repository'
import type { CustomFood } from '../types/domain'

export async function saveNewCustomFood(
  repository: CarbyDayRepository,
  input: CustomFoodInput,
): Promise<CustomFood> {
  const food = createCustomFood(input)
  await repository.saveCustomFood(food)
  return food
}

export async function saveEditedCustomFood(
  repository: CarbyDayRepository,
  existing: CustomFood,
  input: CustomFoodInput,
): Promise<CustomFood> {
  const food = updateCustomFood(existing, input)
  await repository.saveCustomFood(food)
  return food
}

export async function deleteCustomFood(
  repository: CarbyDayRepository,
  existing: CustomFood,
): Promise<CustomFood> {
  const food = softDeleteCustomFood(existing)
  await repository.saveCustomFood(food)
  return food
}

export async function undoDeleteCustomFood(
  repository: CarbyDayRepository,
  existing: CustomFood,
): Promise<CustomFood> {
  const food = restoreCustomFood(existing)
  await repository.saveCustomFood(food)
  return food
}
