import type {
  FoodDefinition,
  FoodRecord,
  MacroTargets,
  MacroValues,
} from '../types/domain'
import { SCHEMA_VERSION } from '../types/domain'
import { toLocalDateKey } from '../utils/date'
import { createId } from '../utils/id'

export interface ManualRecordDraft {
  kind: 'manual'
  carbGrams: number
  proteinGrams: number
  fatGrams: number
}

export interface FoodRecordDraft {
  kind: 'food'
  food: FoodDefinition
  amountGrams: number
}

export type FoodRecordDraftInput = ManualRecordDraft | FoodRecordDraft

export interface MacroProgress {
  consumed: number
  target: number
  remaining: number
  exceeded: number
  percent: number
}

export interface DailyRecordSummary {
  activeRecords: FoodRecord[]
  totals: MacroValues
  progress: {
    carb: MacroProgress
    protein: MacroProgress
    fat: MacroProgress
  }
}

function round1(value: number): number {
  return Math.round((value + 1e-9) * 10) / 10
}

function assertNonNegativeFinite(value: number, field: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${field}必须是大于或等于 0 的数字`)
  }
}

function assertPositiveFinite(value: number, field: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${field}必须是大于 0 的数字`)
  }
}

export function calculateCalories(values: Pick<MacroValues, 'carbGrams' | 'proteinGrams' | 'fatGrams'>): number {
  return Math.round(values.carbGrams * 4 + values.proteinGrams * 4 + values.fatGrams * 9)
}

export function calculateFoodPortion(food: FoodDefinition, amountGrams: number): MacroValues {
  assertPositiveFinite(amountGrams, '食物克数')
  const ratio = amountGrams / 100
  const macros = {
    carbGrams: round1(food.per100g.carbGrams * ratio),
    proteinGrams: round1(food.per100g.proteinGrams * ratio),
    fatGrams: round1(food.per100g.fatGrams * ratio),
  }
  return { ...macros, calories: calculateCalories(macros) }
}

function macrosFromDraft(draft: FoodRecordDraftInput): MacroValues {
  if (draft.kind === 'food') {
    return calculateFoodPortion(draft.food, draft.amountGrams)
  }

  assertNonNegativeFinite(draft.carbGrams, '碳水')
  assertNonNegativeFinite(draft.proteinGrams, '蛋白质')
  assertNonNegativeFinite(draft.fatGrams, '脂肪')
  if (draft.carbGrams + draft.proteinGrams + draft.fatGrams <= 0) {
    throw new Error('三项营养素至少填写一项大于 0 的数值')
  }
  const macros = {
    carbGrams: round1(draft.carbGrams),
    proteinGrams: round1(draft.proteinGrams),
    fatGrams: round1(draft.fatGrams),
  }
  return { ...macros, calories: calculateCalories(macros) }
}

export function createFoodRecord(
  draft: FoodRecordDraftInput,
  targetSnapshot: MacroTargets,
  referenceDate = new Date(),
): FoodRecord {
  const timestamp = referenceDate.getTime()
  const macros = macrosFromDraft(draft)
  const shared = {
    id: createId('record', timestamp),
    schemaVersion: SCHEMA_VERSION,
    revision: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    date: toLocalDateKey(referenceDate),
    recordedAt: timestamp,
    targetSnapshot: { ...targetSnapshot },
    macros,
  }

  if (draft.kind === 'manual') {
    return {
      ...shared,
      source: 'manual',
      displayName: '手动营养素',
    }
  }

  return {
    ...shared,
    source: 'food',
    displayName: draft.food.name,
    amountGrams: round1(draft.amountGrams),
    foodSnapshot: {
      foodId: draft.food.id,
      name: draft.food.name,
      source: draft.food.source,
      per100g: { ...draft.food.per100g },
    },
  }
}

export function updateFoodRecord(
  existing: FoodRecord,
  draft: FoodRecordDraftInput,
  now = Date.now(),
  recordedAt = existing.recordedAt,
): FoodRecord {
  const macros = macrosFromDraft(draft)
  const shared = {
    ...existing,
    revision: existing.revision + 1,
    updatedAt: now,
    recordedAt,
    date: toLocalDateKey(new Date(recordedAt)),
    deletedAt: undefined,
    macros,
  }

  if (draft.kind === 'manual') {
    const { amountGrams: _amount, foodSnapshot: _food, ...withoutFood } = shared
    return {
      ...withoutFood,
      source: 'manual',
      displayName: '手动营养素',
    }
  }

  return {
    ...shared,
    source: 'food',
    displayName: draft.food.name,
    amountGrams: round1(draft.amountGrams),
    foodSnapshot: {
      foodId: draft.food.id,
      name: draft.food.name,
      source: draft.food.source,
      per100g: { ...draft.food.per100g },
    },
  }
}

export function softDeleteFoodRecord(existing: FoodRecord, now = Date.now()): FoodRecord {
  return {
    ...existing,
    revision: existing.revision + 1,
    updatedAt: now,
    deletedAt: now,
  }
}

export function restoreFoodRecord(existing: FoodRecord, now = Date.now()): FoodRecord {
  const { deletedAt: _deletedAt, ...active } = existing
  return {
    ...active,
    revision: existing.revision + 1,
    updatedAt: now,
  }
}

function createProgress(consumed: number, target: number): MacroProgress {
  const delta = round1(target - consumed)
  return {
    consumed: round1(consumed),
    target,
    remaining: delta > 0 ? delta : 0,
    exceeded: delta < 0 ? round1(Math.abs(delta)) : 0,
    percent: target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0,
  }
}

export function calculateDailyRecordSummary(
  records: FoodRecord[],
  targets: MacroTargets,
): DailyRecordSummary {
  const activeRecords = records
    .filter((record) => !record.deletedAt)
    .sort((left, right) => right.recordedAt - left.recordedAt)
  const totals = activeRecords.reduce<MacroValues>((result, record) => ({
    carbGrams: round1(result.carbGrams + record.macros.carbGrams),
    proteinGrams: round1(result.proteinGrams + record.macros.proteinGrams),
    fatGrams: round1(result.fatGrams + record.macros.fatGrams),
    calories: result.calories + record.macros.calories,
  }), { carbGrams: 0, proteinGrams: 0, fatGrams: 0, calories: 0 })

  return {
    activeRecords,
    totals,
    progress: {
      carb: createProgress(totals.carbGrams, targets.carbGrams),
      protein: createProgress(totals.proteinGrams, targets.proteinGrams),
      fat: createProgress(totals.fatGrams, targets.fatGrams),
    },
  }
}
