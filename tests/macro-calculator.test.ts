import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateMacroTargets } from '../miniprogram/domain/macro-calculator'
import { RECOMMENDED_SCHEDULE } from '../miniprogram/domain/plan-generator'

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
    carbGrams: 207,
    proteinGrams: 71,
    fatGrams: 25,
    calories: 1337,
  })
  assert.deepEqual(result.targets.mid, {
    carbGrams: 96,
    proteinGrams: 71,
    fatGrams: 39,
    calories: 1019,
  })
  assert.deepEqual(result.targets.low, {
    carbGrams: 62,
    proteinGrams: 71,
    fatGrams: 83,
    calories: 1279,
  })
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
