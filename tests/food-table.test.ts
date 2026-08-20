import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import test from 'node:test'
import { createCustomFood } from '../miniprogram/domain/custom-foods'
import {
  classifyDatabaseFood,
  classifyMacroValues,
  COMMON_FOOD_TABLE_RECORDS,
  countFoodsByMacro,
  filterFoodsByMacro,
} from '../miniprogram/domain/food-table'
import { PRESET_FOOD_DATABASE_RECORDS } from '../miniprogram/domain/preset-foods'

test('常见食物优先使用数据库主标签归入三大营养素', () => {
  const egg = PRESET_FOOD_DATABASE_RECORDS.find((food) => food.name.zh === '鸡蛋')
  const rice = PRESET_FOOD_DATABASE_RECORDS.find((food) => food.name.zh === '米饭')
  const oliveOilLike = {
    ...PRESET_FOOD_DATABASE_RECORDS[0],
    classification: { ...PRESET_FOOD_DATABASE_RECORDS[0].classification, primaryMacroTag: 'Fat' },
  }
  assert.ok(egg)
  assert.ok(rice)
  assert.equal(classifyDatabaseFood(egg), 'protein')
  assert.equal(classifyDatabaseFood(rice), 'carb')
  assert.equal(classifyDatabaseFood(oliveOilLike), 'fat')
})

test('食物表保留完整的克与毫升常见食品，但排除营养未确认项', () => {
  assert.equal(COMMON_FOOD_TABLE_RECORDS.length, 23)
  assert.ok(COMMON_FOOD_TABLE_RECORDS.some((food) => food.name.zh === '橄榄油'))
  assert.equal(COMMON_FOOD_TABLE_RECORDS.some((food) => food.name.zh === '低脂牛奶'), false)
  assert.equal(
    classifyDatabaseFood(COMMON_FOOD_TABLE_RECORDS.find((food) => food.name.zh === '橄榄油')!),
    'fat',
  )
})

test('自定义食物按每 100g 含量最高的宏量营养素归类', () => {
  const food = createCustomFood({ name: '坚果酱', carbGrams: 18, proteinGrams: 20, fatGrams: 48 })
  assert.equal(classifyMacroValues(food.per100g), 'fat')
  assert.equal(classifyMacroValues({ carbGrams: 25, proteinGrams: 25, fatGrams: 5 }), 'carb')
})

test('营养素筛选与计数覆盖全部、碳水、蛋白质和脂肪', () => {
  const foods = [
    { id: '1', macroCategory: 'carb' as const },
    { id: '2', macroCategory: 'protein' as const },
    { id: '3', macroCategory: 'fat' as const },
    { id: '4', macroCategory: 'protein' as const },
  ]
  assert.deepEqual(countFoodsByMacro(foods), { all: 4, carb: 1, protein: 2, fat: 1 })
  assert.deepEqual(filterFoodsByMacro(foods, 'protein').map((food) => food.id), ['2', '4'])
  assert.equal(filterFoodsByMacro(foods, 'all').length, 4)
})

test('食物表页面已注册，并从我的页面以子页面方式进入', async () => {
  const [appJson, mineTs, mineWxml, mineWxss, foodWxml] = await Promise.all([
    fs.readFile(new URL('../miniprogram/app.json', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/mine/index.ts', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/mine/index.wxml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/mine/index.wxss', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/food-library/index.wxml', import.meta.url), 'utf8'),
  ])
  const app = JSON.parse(appJson) as { pages: string[] }
  assert.ok(app.pages.includes('pages/food-library/index'))
  assert.match(mineTs, /wx\.navigateTo\(\{ url: '\/pages\/food-library\/index' \}\)/)
  assert.match(mineWxml, /bindtap="openFoodTable"/)
  assert.match(mineWxml, /<view class="app-action app-action--primary \{\{saving \? 'disabled' : ''\}\}"/)
  assert.doesNotMatch(mineWxml, /<button class="app-action/)
  assert.match(mineWxss, /@import "\.\.\/\.\.\/styles\/action-buttons\.wxss"/)
  assert.match(foodWxml, /class="source-switch"/)
  assert.match(foodWxml, /class="macro-chip/)
})

test('常见食物只读，自定义食物保留新增、编辑、删除与撤销入口', async () => {
  const [pageTs, pageWxml] = await Promise.all([
    fs.readFile(new URL('../miniprogram/pages/food-library/index.ts', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/food-library/index.wxml', import.meta.url), 'utf8'),
  ])
  assert.match(pageTs, /editable: false/)
  assert.match(pageTs, /editable: true/)
  assert.match(pageWxml, /bindtap="openAddFood"/)
  assert.match(pageWxml, /bindtap="requestDeleteFood"/)
  assert.match(pageWxml, /bindtap="undoDelete"/)
})

test('食物表使用原生导航、等宽筛选、底部新增与全宽弹层操作', async () => {
  const [pageJson, pageWxml, pageWxss, actionButtonsWxss, sheetActionsWxss, recordSheetWxss, designSystem] = await Promise.all([
    fs.readFile(new URL('../miniprogram/pages/food-library/index.json', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/food-library/index.wxml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/food-library/index.wxss', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/styles/action-buttons.wxss', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/styles/sheet-actions.wxss', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/components/record-sheet/index.wxss', import.meta.url), 'utf8'),
    fs.readFile(new URL('../docs/design-system.html', import.meta.url), 'utf8'),
  ])
  const config = JSON.parse(pageJson) as { navigationStyle: string; navigationBarTitleText: string }
  assert.equal(config.navigationStyle, 'default')
  assert.equal(config.navigationBarTitleText, '食物表')
  assert.doesNotMatch(pageWxml, /class="page-topbar"/)
  assert.doesNotMatch(pageWxml, /class="food-hero"/)
  assert.match(pageWxml, /class="macro-icon"/)
  assert.match(pageWxml, /class="macro-chip-body"/)
  assert.match(pageWxml, /class="food-detail-row"/)
  assert.doesNotMatch(pageWxml, /class="macro-values"/)
  assert.doesNotMatch(pageWxml, /class="list-heading"/)
  assert.doesNotMatch(pageWxml, /当前显示/)
  assert.match(pageWxml, /activeSource === 'custom' && !editorVisible && !undoVisible/)
  assert.match(pageWxml, /class="food-bottom-action"/)
  assert.match(pageWxml, /class="app-action app-action--primary" bindtap="openAddFood"/)
  assert.match(pageWxml, /<view class="sheet-actions">/)
  assert.match(pageWxml, /<view class="sheet-action primary \{\{saving \? 'disabled' : ''\}\}"/)
  assert.doesNotMatch(pageWxml, /<button class="save-action"/)
  assert.match(pageWxss, /\.source-tab\.active\{[^}]*border-bottom-color:var\(--apple-deep\)/)
  assert.match(pageWxss, /@import "\.\.\/\.\.\/styles\/sheet-actions\.wxss"/)
  assert.match(pageWxss, /\.macro-filter\{display:flex/)
  assert.match(pageWxss, /\.macro-chip\{[^}]*flex:1[^}]*width:0;min-width:0[^}]*min-height:88rpx/)
  assert.match(pageWxss, /\.macro-chip-body\{[^}]*width:100%[^}]*min-height:62rpx[^}]*font-size:26rpx/)
  assert.match(pageWxss, /\.food-bottom-action\{[^}]*position:fixed[^}]*bottom:0[^}]*z-index:40/)
  assert.match(recordSheetWxss, /@import "\.\.\/\.\.\/styles\/sheet-actions\.wxss"/)
  assert.match(sheetActionsWxss, /\.sheet-actions\s*\{[^}]*width: 100%/)
  assert.match(sheetActionsWxss, /@import "\.\/action-buttons\.wxss"/)
  assert.match(actionButtonsWxss, /\.sheet-action\s*\{[^}]*width: 100%/)
  assert.match(actionButtonsWxss, /\.app-action--danger/)
  assert.match(actionButtonsWxss, /transform: scale\(0\.97\)/)
  assert.match(pageWxss, /\.food-item\{[^}]*min-height:116rpx/)
  assert.match(pageWxss, /\.food-name\{[^}]*font-size:26rpx/)
  assert.match(pageWxss, /\.food-detail-row\{[^}]*font-size:20rpx/)
  assert.match(designSystem, /主操作必须占满操作容器/)
  assert.match(designSystem, /miniprogram\/styles\/action-buttons\.wxss/)
  assert.match(designSystem, /\.app-action/)
  assert.match(designSystem, /flex:1; width:0; min-width:0/)
})
