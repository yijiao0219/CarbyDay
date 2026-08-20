import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateMacroTargets } from '../miniprogram/domain/macro-calculator'
import { RECOMMENDED_SCHEDULE } from '../miniprogram/domain/plan-generator'
import type { DayType } from '../miniprogram/types/domain'

test('按产品规格计算 59kg 默认周目标', () => {
  const result = calculateMacroTargets({
    weightKg: 59,
    carbGramsPerKg: 2,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
    schedule: RECOMMENDED_SCHEDULE,
  })

  assert.deepEqual(result.counts, { high: 2, mid: 3, low: 2 })
  assert.equal(result.weeklyCarbGrams, 826)
  assert.equal(Math.round(result.weeklyFatGrams), 330)
  assert.deepEqual(result.targets.high, {
    carbGrams: 153,
    proteinGrams: 71,
    fatGrams: 42,
    calories: 1274,
  })
  assert.deepEqual(result.targets.mid, {
    carbGrams: 118,
    proteinGrams: 71,
    fatGrams: 47,
    calories: 1179,
  })
  assert.deepEqual(result.targets.low, {
    carbGrams: 83,
    proteinGrams: 71,
    fatGrams: 52,
    calories: 1084,
  })
  assert.equal(result.calorieGuardrail.adjusted, false)
  assert.equal(result.calorieGuardrail.averageCalories, 1179)
})

test('排期为 3 高 3 中 1 低时按单日权重归一化，不把周脂肪集中到唯一低碳日', () => {
  const result = calculateMacroTargets({
    weightKg: 59,
    carbGramsPerKg: 2,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
    schedule: ['high', 'high', 'high', 'mid', 'mid', 'mid', 'low'],
  })

  assert.deepEqual(result.counts, { high: 3, mid: 3, low: 1 })
  assert.deepEqual(result.targets.high, {
    carbGrams: 141,
    proteinGrams: 71,
    fatGrams: 44,
    calories: 1244,
  })
  assert.deepEqual(result.targets.mid, {
    carbGrams: 109,
    proteinGrams: 71,
    fatGrams: 49,
    calories: 1161,
  })
  assert.deepEqual(result.targets.low, {
    carbGrams: 76,
    proteinGrams: 71,
    fatGrams: 53,
    calories: 1065,
  })

  const roundedWeeklyCarb = result.targets.high.carbGrams * 3
    + result.targets.mid.carbGrams * 3
    + result.targets.low.carbGrams
  const roundedWeeklyFat = result.targets.high.fatGrams * 3
    + result.targets.mid.fatGrams * 3
    + result.targets.low.fatGrams
  assert.ok(Math.abs(roundedWeeklyCarb - result.weeklyCarbGrams) <= 2)
  assert.ok(Math.abs(roundedWeeklyFat - result.weeklyFatGrams) <= 2)
})

test('极端基准参数触发热量差异保护，自动收窄循环强度', () => {
  const result = calculateMacroTargets({
    weightKg: 59,
    carbGramsPerKg: 5,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.2,
    schedule: ['high', 'mid', 'low', 'low', 'low', 'low', 'low'],
  })

  assert.equal(result.calorieGuardrail.adjusted, true)
  assert.ok(result.calorieGuardrail.cycleIntensity < 1)
  assert.ok(result.calorieGuardrail.maxDeviationRatio <= 0.2)
  assert.ok(result.targets.high.calories > result.targets.mid.calories)
  assert.ok(result.targets.mid.calories > result.targets.low.calories)
})

test('所有合法碳日数量组合都保持高碳日热量高于中碳日、低碳日', () => {
  for (let high = 1; high <= 5; high += 1) {
    for (let mid = 1; mid <= 6 - high; mid += 1) {
      const low = 7 - high - mid
      if (low < 1) continue
      const schedule = [
        ...Array<DayType>(high).fill('high'),
        ...Array<DayType>(mid).fill('mid'),
        ...Array<DayType>(low).fill('low'),
      ]
      const result = calculateMacroTargets({
        weightKg: 59,
        carbGramsPerKg: 2,
        proteinGramsPerKg: 1.2,
        fatGramsPerKg: 0.8,
        schedule,
      })
      assert.ok(result.targets.high.calories > result.targets.mid.calories)
      assert.ok(result.targets.mid.calories > result.targets.low.calories)
      assert.ok(result.calorieGuardrail.maxDeviationRatio <= 0.2)
    }
  }
})

test('拒绝缺少任意一种碳日的周安排', () => {
  assert.throws(
    () =>
      calculateMacroTargets({
        weightKg: 59,
        carbGramsPerKg: 2,
        proteinGramsPerKg: 1.2,
        fatGramsPerKg: 0.8,
        schedule: ['high', 'high', 'high', 'mid', 'mid', 'mid', 'mid'],
      }),
    /至少各安排 1 天/,
  )
})

test('拒绝非正数基础参数', () => {
  assert.throws(
    () =>
      calculateMacroTargets({
        weightKg: 0,
        carbGramsPerKg: 2,
        proteinGramsPerKg: 1.2,
        fatGramsPerKg: 0.8,
        schedule: RECOMMENDED_SCHEDULE,
      }),
    /体重必须是大于 0 的数字/,
  )
})
