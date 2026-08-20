import { completeInitialSetup } from '../../application/initial-setup'
import { calculateMacroTargets } from '../../domain/macro-calculator'
import { validateMacroInputValue } from '../../domain/macro-input'
import type { MacroInputField } from '../../domain/macro-input'
import { RECOMMENDED_SCHEDULE } from '../../domain/plan-generator'
import { inspectLocalData } from '../../storage/data-management'
import { latestBackupFileStore } from '../../storage/backup-file'
import { createWxLocalDataPort } from '../../storage/local-data-port'
import type { DayType, MacroTargets } from '../../types/domain'
import { getWeekdayLabel } from '../../utils/date'

type NumericField = MacroInputField

interface NumericInputEvent {
  currentTarget: { dataset: { field: NumericField } }
  detail: { value: string }
}

interface ScheduleTapEvent {
  currentTarget: { dataset: { index: number } }
}

const TYPE_LABELS: Record<DayType, string> = {
  high: '高碳',
  mid: '中碳',
  low: '低碳',
}

const NEXT_TYPE: Record<DayType, DayType> = {
  low: 'mid',
  mid: 'high',
  high: 'low',
}

const TARGET_ORDER: DayType[] = ['high', 'mid', 'low']

const RHYTHM_LABELS = ['上肢', '下肢', '休息', '全身', '休息', '有氧', '恢复']

function toNumber(value: string): number {
  return Number.parseFloat(value)
}

function validateValue(field: NumericField, value: string): string {
  return validateMacroInputValue(field, toNumber(value))
}

function targetView(type: DayType, target: MacroTargets) {
  return {
    type,
    label: `${TYPE_LABELS[type]}日`,
    tag: TYPE_LABELS[type],
    carb: target.carbGrams,
    protein: target.proteinGrams,
    fat: target.fatGrams,
    calories: target.calories,
  }
}

Page({
  data: {
    step: 1,
    saving: false,
    formError: '',
    focusedField: '' as NumericField | '',
    form: {
      weightKg: '59',
      carbGramsPerKg: '2',
      proteinGramsPerKg: '1.2',
      fatGramsPerKg: '0.8',
    },
    errors: {
      weightKg: '',
      carbGramsPerKg: '',
      proteinGramsPerKg: '',
      fatGramsPerKg: '',
    },
    schedule: RECOMMENDED_SCHEDULE.map((dayType, index) => ({
      weekday: index + 1,
      dayLabel: getWeekdayLabel(index + 1),
      dayType,
      typeLabel: TYPE_LABELS[dayType],
      rhythmLabel: RHYTHM_LABELS[index],
    })),
    counts: { high: 2, mid: 3, low: 2 },
    weeklyCarb: 826,
    weeklyFat: 330,
    guardrailNote: '',
    targetRows: [] as ReturnType<typeof targetView>[],
    hasRecoverableBackup: false,
  },

  onLoad() {
    this.refreshPreview()
    void this.loadRecoveryStatus()
  },

  async loadRecoveryStatus() {
    try {
      const status = await inspectLocalData(
        createWxLocalDataPort(),
        await latestBackupFileStore.load(),
      )
      this.setData({ hasRecoverableBackup: status.hasBackup })
    } catch {
      this.setData({ hasRecoverableBackup: false })
    }
  },

  openDataManagement() {
    wx.navigateTo({ url: '/pages/data-management/index' })
  },

  onNumericInput(event: NumericInputEvent) {
    const field = event.currentTarget.dataset.field
    this.setData({
      [`form.${field}`]: event.detail.value,
      [`errors.${field}`]: '',
      formError: '',
    })
    this.refreshPreview()
  },

  onNumericBlur(event: NumericInputEvent) {
    const field = event.currentTarget.dataset.field
    this.setData({
      [`errors.${field}`]: validateValue(field, event.detail.value),
      focusedField: this.data.focusedField === field ? '' : this.data.focusedField,
    })
  },

  refreshPreview() {
    const values = this.data.form
    const hasInvalidValue = (Object.keys(values) as NumericField[])
      .some((field) => validateValue(field, values[field]) !== '')
    if (hasInvalidValue) {
      this.setData({ targetRows: [] })
      return
    }

    try {
      const result = calculateMacroTargets({
        weightKg: toNumber(values.weightKg),
        carbGramsPerKg: toNumber(values.carbGramsPerKg),
        proteinGramsPerKg: toNumber(values.proteinGramsPerKg),
        fatGramsPerKg: toNumber(values.fatGramsPerKg),
        schedule: this.data.schedule.map((day) => day.dayType),
      })
      this.setData({
        counts: result.counts,
        weeklyCarb: Math.round(result.weeklyCarbGrams),
        weeklyFat: Math.round(result.weeklyFatGrams),
        guardrailNote: result.calorieGuardrail.adjusted
          ? `热量差异保护已将循环强度收窄至 ${Math.round(result.calorieGuardrail.cycleIntensity * 100)}%`
          : '三类日热量均在周日均值上下 20% 的产品保护范围内',
        targetRows: TARGET_ORDER.map((type) => targetView(type, result.targets[type])),
      })
    } catch (error) {
      this.setData({
        formError: error instanceof Error ? error.message : '目标计算失败',
        targetRows: [],
      })
    }
  },

  goNext() {
    if (this.data.step === 1) {
      const errors = Object.fromEntries(
        (Object.entries(this.data.form) as [NumericField, string][])
          .map(([field, value]) => [field, validateValue(field, value)]),
      ) as Record<NumericField, string>
      this.setData({ errors })
      if (Object.values(errors).some(Boolean)) {
        const firstInvalidField = (Object.keys(errors) as NumericField[]).find((field) => errors[field])
        this.setData({
          formError: '请先完成所有基础信息',
          focusedField: firstInvalidField ?? '',
        })
        return
      }
    }

    if (this.data.step === 2 && Object.values(this.data.counts).some((count) => count < 1)) {
      this.setData({ formError: '高、中、低碳日每周至少各安排 1 天' })
      return
    }

    this.setData({ step: Math.min(this.data.step + 1, 3), formError: '' })
  },

  goBack() {
    if (this.data.saving) return
    this.setData({ step: Math.max(this.data.step - 1, 1), formError: '' })
  },

  onCycleDay(event: ScheduleTapEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const schedule = [...this.data.schedule]
    const current = schedule[index]
    const dayType = NEXT_TYPE[current.dayType]
    schedule[index] = { ...current, dayType, typeLabel: TYPE_LABELS[dayType] }
    this.setData({ schedule, formError: '' })
    this.refreshPreview()
  },

  async saveSetup() {
    if (this.data.saving) return
    this.setData({ saving: true, formError: '' })

    try {
      const form = this.data.form
      await completeInitialSetup(getApp<IAppOption>().globalData.repository, {
        weightKg: toNumber(form.weightKg),
        carbGramsPerKg: toNumber(form.carbGramsPerKg),
        proteinGramsPerKg: toNumber(form.proteinGramsPerKg),
        fatGramsPerKg: toNumber(form.fatGramsPerKg),
        schedule: this.data.schedule.map((day) => day.dayType),
      })
      wx.showToast({ title: '计划已生成', icon: 'success' })
      setTimeout(() => wx.reLaunch({ url: '/pages/today/index' }), 450)
    } catch (error) {
      this.setData({
        saving: false,
        formError: error instanceof Error ? error.message : '保存失败，请重试',
      })
    }
  },
})
