import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import test from 'node:test'

test('我的营养基准使用与食物表一致的紧凑双行列表', async () => {
  const [mineWxml, mineWxss] = await Promise.all([
    fs.readFile(new URL('../miniprogram/pages/mine/index.wxml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/mine/index.wxss', import.meta.url), 'utf8'),
  ])

  assert.match(mineWxml, /class="settings-card" role="list"/)
  assert.match(mineWxml, /class="setting-row-head"/)
  assert.match(mineWxml, /class="setting-detail"/)
  assert.match(mineWxss, /\.settings-card\{[^}]*border:2rpx solid var\(--line\)[^}]*border-radius:20rpx[^}]*background:var\(--white\)/)
  assert.match(mineWxss, /\.setting-row\{[^}]*min-height:116rpx[^}]*padding:18rpx 22rpx/)
  assert.match(mineWxss, /\.setting-name\{[^}]*font-size:26rpx[^}]*font-weight:700/)
  assert.match(mineWxss, /\.setting-detail\{[^}]*margin-top:10rpx[^}]*font-size:20rpx/)
})

test('今日总热量超过计划时同时显示红色状态和明确超出文案', async () => {
  const [todayTs, todayWxml, todayWxss] = await Promise.all([
    fs.readFile(new URL('../miniprogram/pages/today/index.ts', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/today/index.wxml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/pages/today/index.wxss', import.meta.url), 'utf8'),
  ])

  assert.match(todayTs, /const calorieExceededAmount = Math\.max\(actualCalories - targetCalories, 0\)/)
  assert.match(todayTs, /calorieExceeded: calorieExceededAmount > 0/)
  assert.match(todayWxml, /class="calorie-total \{\{calorieExceeded \? 'exceeded' : ''\}\}"/)
  assert.match(todayWxml, /已超出 \{\{calorieExceededAmount\}\} kcal/)
  assert.match(todayWxml, /class="calorie-track \{\{calorieExceeded \? 'exceeded' : ''\}\}"/)
  assert.match(todayWxss, /\.calorie-total\.exceeded b,[\s\S]*color: var\(--danger\)/)
  assert.match(todayWxss, /\.calorie-track\.exceeded \.calorie-fill[\s\S]*background: var\(--danger\)/)
})
