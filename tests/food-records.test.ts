import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateDailyRecordSummary,
  calculateFoodPortion,
  createFoodRecord,
  restoreFoodRecord,
  softDeleteFoodRecord,
  updateFoodRecord,
} from '../miniprogram/domain/food-records'
import { PRESET_FOODS } from '../miniprogram/domain/preset-foods'
import type { MacroTargets } from '../miniprogram/types/domain'

const TARGETS: MacroTargets = {
  carbGrams: 62,
  proteinGrams: 71,
  fatGrams: 83,
  calories: 1279,
}

test('手动记录保留一位小数并自动换算热量与本地时间', () => {
  const created = createFoodRecord({
    kind: 'manual',
    carbGrams: 12.34,
    proteinGrams: 8.88,
    fatGrams: 4.44,
  }, TARGETS, new Date(2026, 7, 19, 9, 26))

  assert.equal(created.date, '2026-08-19')
  assert.equal(created.displayName, '手动营养素')
  assert.deepEqual(created.macros, {
    carbGrams: 12.3,
    proteinGrams: 8.9,
    fatGrams: 4.4,
    calories: 124,
  })
  assert.deepEqual(created.targetSnapshot, TARGETS)
})

test('食物记录按每 100g 快照换算实际克数', () => {
  const rice = PRESET_FOODS.find((food) => food.name === '米饭')
  assert.ok(rice)
  assert.deepEqual(calculateFoodPortion(rice, 150), {
    carbGrams: 38.9,
    proteinGrams: 3.9,
    fatGrams: 0.5,
    calories: 176,
  })

  const created = createFoodRecord({ kind: 'food', food: rice, amountGrams: 150 }, TARGETS)
  assert.equal(created.amountGrams, 150)
  assert.deepEqual(created.foodSnapshot?.per100g, rice.per100g)
})

test('每日汇总忽略软删除记录并按时间倒序派生进度', () => {
  const earlier = createFoodRecord({
    kind: 'manual', carbGrams: 40, proteinGrams: 20, fatGrams: 10,
  }, TARGETS, new Date(2026, 7, 19, 8))
  const later = createFoodRecord({
    kind: 'manual', carbGrams: 30, proteinGrams: 12, fatGrams: 8,
  }, TARGETS, new Date(2026, 7, 19, 12))
  const deleted = softDeleteFoodRecord(createFoodRecord({
    kind: 'manual', carbGrams: 99, proteinGrams: 99, fatGrams: 99,
  }, TARGETS, new Date(2026, 7, 19, 10)), Date.now())

  const summary = calculateDailyRecordSummary([earlier, deleted, later], TARGETS)
  assert.deepEqual(summary.activeRecords.map((record) => record.id), [later.id, earlier.id])
  assert.deepEqual(summary.totals, {
    carbGrams: 70,
    proteinGrams: 32,
    fatGrams: 18,
    calories: 570,
  })
  assert.equal(summary.progress.carb.remaining, 0)
  assert.equal(summary.progress.carb.exceeded, 8)
  assert.equal(summary.progress.carb.percent, 100)
  assert.equal(summary.progress.protein.remaining, 39)
})

test('编辑保留原始时间和目标快照，删除与撤销只改变软删除状态', () => {
  const original = createFoodRecord({
    kind: 'manual', carbGrams: 10, proteinGrams: 10, fatGrams: 10,
  }, TARGETS, new Date(2026, 7, 19, 9))
  const edited = updateFoodRecord(original, {
    kind: 'manual', carbGrams: 20, proteinGrams: 10, fatGrams: 10,
  }, original.updatedAt + 100)
  assert.equal(edited.recordedAt, original.recordedAt)
  assert.deepEqual(edited.targetSnapshot, original.targetSnapshot)
  assert.equal(edited.revision, 2)

  const deleted = softDeleteFoodRecord(edited, edited.updatedAt + 100)
  assert.ok(deleted.deletedAt)
  const restored = restoreFoodRecord(deleted, deleted.updatedAt + 100)
  assert.equal(restored.deletedAt, undefined)
  assert.equal(restored.revision, 4)
})

test('编辑时可以显式更新记录时间，并同步本地日期键', () => {
  const original = createFoodRecord({
    kind: 'manual', carbGrams: 10, proteinGrams: 10, fatGrams: 10,
  }, TARGETS, new Date(2026, 7, 19, 9))
  const selectedTime = new Date(2026, 7, 20, 16, 55).getTime()
  const edited = updateFoodRecord(original, {
    kind: 'manual', carbGrams: 12, proteinGrams: 10, fatGrams: 10,
  }, original.updatedAt + 100, selectedTime)

  assert.equal(edited.recordedAt, selectedTime)
  assert.equal(edited.date, '2026-08-20')
})

test('拒绝全为零的手动记录和非正数食物重量', () => {
  assert.throws(
    () => createFoodRecord({ kind: 'manual', carbGrams: 0, proteinGrams: 0, fatGrams: 0 }, TARGETS),
    /至少填写一项/,
  )
  assert.throws(() => calculateFoodPortion(PRESET_FOODS[0], 0), /大于 0/)
})
