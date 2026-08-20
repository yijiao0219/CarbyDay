import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateFoodDatabaseMacroCalories,
  calculateProteinDensity,
  hasCompleteMacroNutrition,
  LOCAL_FOOD_DATABASE,
} from '../miniprogram/data/food-database'
import {
  PRESET_FOOD_DATABASE_RECORDS,
  PRESET_FOODS,
} from '../miniprogram/domain/preset-foods'

test('本地食品数据库完整保留两个来源 Sheet 的 29 条记录', () => {
  assert.equal(LOCAL_FOOD_DATABASE.length, 29)
  assert.equal(LOCAL_FOOD_DATABASE.filter((food) => food.source.dataset === 'personal').length, 11)
  assert.equal(LOCAL_FOOD_DATABASE.filter((food) => food.source.dataset === 'cn-reference').length, 18)
  assert.equal(new Set(LOCAL_FOOD_DATABASE.map((food) => food.id)).size, LOCAL_FOOD_DATABASE.length)
  assert.equal(new Set(LOCAL_FOOD_DATABASE.map((food) => `${food.source.sheet}:${food.source.sourceId}`)).size, LOCAL_FOOD_DATABASE.length)
})

test('源表空白值被显式保存为 null，待确认牛奶不会进入可选预设', () => {
  const milk = LOCAL_FOOD_DATABASE.find((food) => food.source.sourceId === 'F009')
  assert.ok(milk)
  assert.equal(milk.nutrients.energyKcal, null)
  assert.equal(milk.nutrients.proteinGrams, null)
  assert.equal(hasCompleteMacroNutrition(milk), false)
  assert.equal(PRESET_FOOD_DATABASE_RECORDS.some((food) => food.id === milk.id), false)
})

test('当前克重记录器排除每 100ml 数据，并对同名项优先使用个人库', () => {
  assert.equal(PRESET_FOOD_DATABASE_RECORDS.length, 21)
  assert.ok(PRESET_FOOD_DATABASE_RECORDS.every((food) => food.serving.nutrientBasis.unit === 'g'))
  assert.equal(new Set(PRESET_FOOD_DATABASE_RECORDS.map((food) => food.name.zh)).size, 21)

  const corn = PRESET_FOOD_DATABASE_RECORDS.find((food) => food.name.zh === '玉米')
  assert.ok(corn)
  assert.equal(corn.source.dataset, 'personal')
  assert.equal(PRESET_FOODS.length, PRESET_FOOD_DATABASE_RECORDS.length)
})

test('预设食物按 4/4/9 规则生成热量，原表标示热量仍单独保留', () => {
  const packaged = LOCAL_FOOD_DATABASE.find((food) => food.source.sourceId === 'F011')
  const preset = PRESET_FOODS.find((food) => food.id === packaged?.id)
  assert.ok(packaged)
  assert.ok(preset)
  assert.equal(packaged.nutrients.energyKcal, 395)
  assert.equal(calculateFoodDatabaseMacroCalories(packaged), 371.2)
  assert.equal(preset.per100g.calories, 371)
})

test('中文参考库蛋白质密度由字段计算，不重复硬编码公式结果', () => {
  const shrimp = LOCAL_FOOD_DATABASE.find((food) => food.source.sourceId === 'CN008')
  assert.ok(shrimp)
  assert.equal(calculateProteinDensity(shrimp), 24.2)
})
