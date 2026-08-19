import { completeInitialSetup } from '../../application/initial-setup'
import { calculateMacroTargets } from '../../domain/macro-calculator'
import { RECOMMENDED_SCHEDULE } from '../../domain/plan-generator'
import type { DayType, MacroTargets } from '../../types/domain'
import { getWeekdayLabel } from '../../utils/date'

type NumericField = 'weightKg' | 'carbGramsPerKg' | 'proteinGramsPerKg' | 'fatGramsPerKg'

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

function validateValue(value: string): string {
  const parsed = toNumber(value)
  return Number.isFinite(parsed) && parsed > 0 ? '' : '请输入大于 0 的数字'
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
    targetRows: [] as ReturnType<typeof targetView>[],
  },

  onLoad() {
    this.refreshPreview()
  },

  onNumericInput(event: NumericInputEvent) {
    const field = event.currentTarget.dataset.field
    this.setData({
      [`form.${field}`]: event.detail.value,
      [`errors.${field}`]: '',
      focusedField: '',
      formError: '',
    })
    this.refreshPreview()
  },

  onNumericBlur(event: NumericInputEvent) {
    const field = event.currentTarget.dataset.field
    this.setData({ [`errors.${field}`]: validateValue(event.detail.value) })
  },

  refreshPreview() {
    const values = this.data.form
    const hasInvalidValue = Object.values(values).some((value) => validateValue(value) !== '')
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
        Object.entries(this.data.form).map(([field, value]) => [field, validateValue(value)]),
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

  exitSetup() {
    if (this.data.saving) return
    wx.reLaunch({ url: '/pages/today/index' })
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
