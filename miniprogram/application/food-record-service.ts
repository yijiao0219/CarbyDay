import {
  createFoodRecord,
  restoreFoodRecord,
  softDeleteFoodRecord,
  updateFoodRecord,
} from '../domain/food-records'
import type { FoodRecordDraftInput } from '../domain/food-records'
import type { CarbyDayRepository } from '../repositories/repository'
import type { FoodRecord, MacroTargets } from '../types/domain'

export async function saveNewFoodRecord(
  repository: CarbyDayRepository,
  draft: FoodRecordDraftInput,
  targetSnapshot: MacroTargets,
  referenceDate = new Date(),
): Promise<FoodRecord> {
  const record = createFoodRecord(draft, targetSnapshot, referenceDate)
  await repository.saveFoodRecord(record)
  return record
}

export async function saveEditedFoodRecord(
  repository: CarbyDayRepository,
  existing: FoodRecord,
  draft: FoodRecordDraftInput,
  now = Date.now(),
  recordedAt = existing.recordedAt,
): Promise<FoodRecord> {
  const record = updateFoodRecord(existing, draft, now, recordedAt)
  await repository.saveFoodRecord(record)
  return record
}

export async function deleteFoodRecord(
  repository: CarbyDayRepository,
  existing: FoodRecord,
  now = Date.now(),
): Promise<FoodRecord> {
  const record = softDeleteFoodRecord(existing, now)
  await repository.saveFoodRecord(record)
  return record
}

export async function undoDeleteFoodRecord(
  repository: CarbyDayRepository,
  existing: FoodRecord,
  now = Date.now(),
): Promise<FoodRecord> {
  const record = restoreFoodRecord(existing, now)
  await repository.saveFoodRecord(record)
  return record
}
