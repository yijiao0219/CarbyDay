import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import test from 'node:test'
import { searchFoodsByName } from '../miniprogram/domain/food-search'

const FOODS = [
  { name: '鸡蛋' },
  { name: '去皮鸡腿肉' },
  { name: '玉米' },
  { name: '零脂零乳糖希腊酸奶' },
  { name: '盒马豆浆' },
]

test('食物名称搜索支持完整、片段和顺序模糊匹配', () => {
  assert.deepEqual(searchFoodsByName(FOODS, '玉米').map((food) => food.name), ['玉米'])
  assert.deepEqual(searchFoodsByName(FOODS, '乳糖').map((food) => food.name), ['零脂零乳糖希腊酸奶'])
  assert.deepEqual(searchFoodsByName(FOODS, '鸡肉').map((food) => food.name), ['去皮鸡腿肉'])
  assert.deepEqual(searchFoodsByName(FOODS, ' 零 脂 ').map((food) => food.name), ['零脂零乳糖希腊酸奶'])
  assert.deepEqual(searchFoodsByName(FOODS, ''), [])
})

test('按食材记录同时支持即时搜索和浏览全部食材，不再调用系统选择器', async () => {
  const [componentTs, componentWxml, componentWxss] = await Promise.all([
    fs.readFile(new URL('../miniprogram/components/record-sheet/index.ts', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/components/record-sheet/index.wxml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/components/record-sheet/index.wxss', import.meta.url), 'utf8'),
  ])
  assert.doesNotMatch(componentWxml, /<picker mode="selector"/)
  assert.match(componentWxml, /bindinput="onFoodSearchInput"/)
  assert.match(componentWxml, /bindtap="browseAllFoods"/)
  assert.match(componentWxml, /浏览全部食材/)
  assert.match(componentWxml, /catchtap="closeFoodBrowser"/)
  assert.match(componentWxml, /bindtap="selectFoodFromSearch"/)
  assert.match(componentWxml, /没有找到“\{\{foodSearchQuery\}\}”/)
  assert.match(componentTs, /searchFoodsByName\(this\.data\.foods, foodSearchQuery, this\.data\.foods\.length\)/)
  assert.match(componentTs, /foodSearchResults: this\.data\.foods/)
  assert.match(componentTs, /const foodSearchError = food \? '' : '请搜索并选择一种食物'/)
  assert.match(componentWxss, /\.food-search-result\s*\{[^}]*min-height: 112rpx/)
  assert.match(componentWxss, /\.browse-food-trigger\s*\{[^}]*min-height: 96rpx/)
})
