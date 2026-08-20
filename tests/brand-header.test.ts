import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import test from 'node:test'

const CUSTOM_NAV_PAGES = ['today', 'plan', 'history', 'mine', 'onboarding']

test('共享品牌头部按真机状态栏与微信胶囊坐标计算', async () => {
  const [componentTs, componentWxml, componentWxss, designSystem] = await Promise.all([
    fs.readFile(new URL('../miniprogram/components/brand-header/index.ts', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/components/brand-header/index.wxml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../miniprogram/components/brand-header/index.wxss', import.meta.url), 'utf8'),
    fs.readFile(new URL('../docs/design-system.html', import.meta.url), 'utf8'),
  ])

  assert.match(componentTs, /wx\.getWindowInfo\(\)/)
  assert.match(componentTs, /wx\.getMenuButtonBoundingClientRect\(\)/)
  assert.match(componentTs, /menuButton\.top \+ \(menuButton\.height - rowHeight\) \/ 2/)
  assert.match(componentTs, /pageLifetimes:[\s\S]*resize\(\)/)
  assert.match(componentTs, /padding-top:\$\{rowTop\.toFixed\(2\)\}px/)
  assert.match(componentWxml, /class="brand-header" style="\{\{containerStyle\}\}"/)
  assert.match(componentWxss, /padding-top: calc\(env\(safe-area-inset-top\) \+ 12rpx\)/)
  assert.match(designSystem, /品牌导航与顶部安全区/)
  assert.match(designSystem, /miniprogram\/components\/brand-header/)
})

test('所有自定义导航页面复用品牌头部且不再各自猜测顶部安全区', async () => {
  for (const page of CUSTOM_NAV_PAGES) {
    const [pageJson, pageWxml, pageWxss] = await Promise.all([
      fs.readFile(new URL(`../miniprogram/pages/${page}/index.json`, import.meta.url), 'utf8'),
      fs.readFile(new URL(`../miniprogram/pages/${page}/index.wxml`, import.meta.url), 'utf8'),
      fs.readFile(new URL(`../miniprogram/pages/${page}/index.wxss`, import.meta.url), 'utf8'),
    ])
    const config = JSON.parse(pageJson) as {
      navigationStyle: string
      usingComponents: Record<string, string>
    }

    assert.equal(config.navigationStyle, 'custom')
    assert.equal(config.usingComponents['brand-header'], '/components/brand-header/index')
    assert.match(pageWxml, /<brand-header><\/brand-header>/)
    assert.doesNotMatch(pageWxml, /class="brand-row"/)
    assert.doesNotMatch(pageWxss, /safe-area-inset-top/)
  }
})
