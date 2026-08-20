import assert from 'node:assert/strict'
import test from 'node:test'
import { assertMacroSettingsInput, validateMacroInputValue } from '../miniprogram/domain/macro-input'

test('接受产品输入边界内的体重与三项倍数', () => {
  assert.doesNotThrow(() => assertMacroSettingsInput({
    weightKg: 59,
    carbGramsPerKg: 2,
    proteinGramsPerKg: 1.2,
    fatGramsPerKg: 0.8,
  }))
})

test('拒绝明显误填的体重与倍数', () => {
  assert.match(validateMacroInputValue('weightKg', 300), /30–250/)
  assert.match(validateMacroInputValue('carbGramsPerKg', 0.2), /0.5–8/)
  assert.match(validateMacroInputValue('proteinGramsPerKg', 4), /0.6–3.5/)
  assert.match(validateMacroInputValue('fatGramsPerKg', 0), /大于 0/)
})
