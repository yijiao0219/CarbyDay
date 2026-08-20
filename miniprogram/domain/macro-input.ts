export type MacroInputField = 'weightKg' | 'carbGramsPerKg' | 'proteinGramsPerKg' | 'fatGramsPerKg'

export interface MacroSettingsInput {
  weightKg: number
  carbGramsPerKg: number
  proteinGramsPerKg: number
  fatGramsPerKg: number
}

interface InputRule {
  label: string
  min: number
  max: number
  unit: string
}

export const MACRO_INPUT_RULES: Record<MacroInputField, InputRule> = {
  weightKg: { label: '体重', min: 30, max: 250, unit: 'kg' },
  carbGramsPerKg: { label: '碳水倍数', min: 0.5, max: 8, unit: 'g/kg' },
  proteinGramsPerKg: { label: '蛋白质倍数', min: 0.6, max: 3.5, unit: 'g/kg' },
  fatGramsPerKg: { label: '脂肪倍数', min: 0.3, max: 2.5, unit: 'g/kg' },
}

export function validateMacroInputValue(field: MacroInputField, value: number): string {
  const rule = MACRO_INPUT_RULES[field]
  if (!Number.isFinite(value) || value <= 0) return `${rule.label}必须是大于 0 的数字`
  if (value < rule.min || value > rule.max) {
    return `${rule.label}可输入 ${rule.min}–${rule.max} ${rule.unit}`
  }
  return ''
}

export function assertMacroSettingsInput(input: MacroSettingsInput): void {
  const fields = Object.keys(MACRO_INPUT_RULES) as MacroInputField[]
  for (const field of fields) {
    const error = validateMacroInputValue(field, input[field])
    if (error) throw new Error(error)
  }
}
