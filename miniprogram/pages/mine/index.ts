import { updatePlanSettings } from '../../application/plan-settings'
import { COMMON_FOOD_TABLE_RECORDS } from '../../domain/food-table'
import { calculateMacroTargets } from '../../domain/macro-calculator'
import { validateMacroInputValue } from '../../domain/macro-input'
import type { MacroInputField } from '../../domain/macro-input'
import type { DayType, MacroRules, Profile } from '../../types/domain'

type ParamField = MacroInputField

const TYPE_LABELS: Record<DayType, string> = { high: '高碳', mid: '中碳', low: '低碳' }

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function targetView(type: DayType, targets: ReturnType<typeof calculateMacroTargets>['targets']) {
  const target = targets[type]
  return `${TYPE_LABELS[type]} ${target.carbGrams}/${target.proteinGrams}/${target.fatGrams}g · ${target.calories} kcal`
}

function parseValue(field: ParamField, value: string): number | null {
  const number = Number.parseFloat(value)
  return validateMacroInputValue(field, number) ? null : number
}

Page({
  data: {
    loading: true,
    error: '',
    hasProfile: false,
    profile: null as Profile | null,
    rules: null as MacroRules | null,
    schedule: [] as DayType[],
    weightLabel: '',
    carbLabel: '',
    proteinLabel: '',
    fatLabel: '',
    proteinTarget: 0,
    commonFoodCount: COMMON_FOOD_TABLE_RECORDS.length,
    customFoodCount: 0,
    editorVisible: false,
    dirty: false,
    saving: false,
    formError: '',
    paramForm: { weightKg: '', carbGramsPerKg: '', proteinGramsPerKg: '', fatGramsPerKg: '' },
    paramPreview: { high: '', mid: '', low: '' },
    paramGuardrailNote: '',
  },

  onShow() {
    void this.loadMine()
  },

  onUnload() {
    wx.disableAlertBeforeUnload()
  },

  async loadMine() {
    this.setData({ loading: !this.data.hasProfile, error: '' })
    try {
      const repository = getApp<IAppOption>().globalData.repository
      const [profile, rules, schedule, foods] = await Promise.all([
        repository.getProfile(),
        repository.getMacroRules(),
        repository.getSchedule(),
        repository.getCustomFoods(),
      ])
      if (!profile || !rules || !schedule) {
        wx.reLaunch({ url: '/pages/onboarding/index' })
        return
      }
      const scheduleTypes = [...schedule.days]
        .sort((left, right) => left.weekday - right.weekday)
        .map((day) => day.dayType)
      const calculation = calculateMacroTargets({
        weightKg: profile.weightKg,
        carbGramsPerKg: rules.carbGramsPerKg,
        proteinGramsPerKg: rules.proteinGramsPerKg,
        fatGramsPerKg: rules.fatGramsPerKg,
        carbShares: rules.carbShares,
        fatShares: rules.fatShares,
        schedule: scheduleTypes,
      })
      this.setData({
        loading: false,
        hasProfile: true,
        profile,
        rules,
        schedule: scheduleTypes,
        weightLabel: formatNumber(profile.weightKg),
        carbLabel: formatNumber(rules.carbGramsPerKg),
        proteinLabel: formatNumber(rules.proteinGramsPerKg),
        fatLabel: formatNumber(rules.fatGramsPerKg),
        proteinTarget: calculation.dailyProteinGrams,
        customFoodCount: foods.length,
      })
    } catch (error) {
      this.setData({ loading: false, error: error instanceof Error ? error.message : '个人设置读取失败' })
    }
  },

  openParams() {
    const { profile, rules } = this.data
    if (!profile || !rules) return
    wx.enableAlertBeforeUnload({ message: '放弃本次修改？未保存的输入不会保留。' })
    this.setData({
      editorVisible: true,
      dirty: false,
      saving: false,
      formError: '',
      paramForm: {
        weightKg: formatNumber(profile.weightKg),
        carbGramsPerKg: formatNumber(rules.carbGramsPerKg),
        proteinGramsPerKg: formatNumber(rules.proteinGramsPerKg),
        fatGramsPerKg: formatNumber(rules.fatGramsPerKg),
      },
    })
    this.refreshParamPreview()
  },

  openFoodTable() {
    wx.navigateTo({ url: '/pages/food-library/index' })
  },

  openDataManagement() {
    wx.navigateTo({ url: '/pages/data-management/index' })
  },

  onParamInput(event: { currentTarget: { dataset: { field: ParamField } }; detail: { value: string } }) {
    this.setData({
      [`paramForm.${event.currentTarget.dataset.field}`]: event.detail.value,
      dirty: true,
      formError: '',
    })
    this.refreshParamPreview()
  },

  refreshParamPreview() {
    const form = this.data.paramForm
    const values = {
      weightKg: parseValue('weightKg', form.weightKg),
      carbGramsPerKg: parseValue('carbGramsPerKg', form.carbGramsPerKg),
      proteinGramsPerKg: parseValue('proteinGramsPerKg', form.proteinGramsPerKg),
      fatGramsPerKg: parseValue('fatGramsPerKg', form.fatGramsPerKg),
    }
    if (Object.values(values).some((value) => value === null) || this.data.schedule.length !== 7) return
    try {
      const result = calculateMacroTargets({
        weightKg: values.weightKg!,
        carbGramsPerKg: values.carbGramsPerKg!,
        proteinGramsPerKg: values.proteinGramsPerKg!,
        fatGramsPerKg: values.fatGramsPerKg!,
        carbShares: this.data.rules?.carbShares,
        fatShares: this.data.rules?.fatShares,
        schedule: this.data.schedule,
      })
      this.setData({
        paramPreview: {
          high: targetView('high', result.targets),
          mid: targetView('mid', result.targets),
          low: targetView('low', result.targets),
        },
        paramGuardrailNote: result.calorieGuardrail.adjusted
          ? `热量差异保护已将循环强度收窄至 ${Math.round(result.calorieGuardrail.cycleIntensity * 100)}%`
          : `7 日平均 ${result.calorieGuardrail.averageCalories} kcal；三类日差异在上下 20% 内`,
      })
    } catch {
      this.setData({ paramPreview: { high: '', mid: '', low: '' }, paramGuardrailNote: '' })
    }
  },

  async saveParams() {
    if (this.data.saving) return
    const form = this.data.paramForm
    const rawValues = {
      weightKg: Number.parseFloat(form.weightKg),
      carbGramsPerKg: Number.parseFloat(form.carbGramsPerKg),
      proteinGramsPerKg: Number.parseFloat(form.proteinGramsPerKg),
      fatGramsPerKg: Number.parseFloat(form.fatGramsPerKg),
    }
    const firstError = (Object.keys(rawValues) as ParamField[])
      .map((field) => validateMacroInputValue(field, rawValues[field]))
      .find(Boolean)
    if (firstError) {
      this.setData({ formError: firstError })
      return
    }
    this.setData({ saving: true, formError: '' })
    try {
      await updatePlanSettings(
        getApp<IAppOption>().globalData.repository,
        rawValues,
      )
      this.closeNow()
      await this.loadMine()
      wx.showToast({ title: '未来目标已更新', icon: 'success' })
    } catch (error) {
      this.setData({ saving: false, formError: error instanceof Error ? error.message : '参数保存失败' })
    }
  },

  requestClose() {
    if (this.data.saving) return
    if (!this.data.dirty) {
      this.closeNow()
      return
    }
    wx.showModal({
      title: '放弃本次修改？',
      content: '未保存的输入不会保留。',
      confirmText: '放弃',
      confirmColor: '#B64A45',
      cancelText: '继续填写',
      success: ({ confirm }) => { if (confirm) this.closeNow() },
    })
  },

  closeNow() {
    wx.disableAlertBeforeUnload()
    this.setData({ editorVisible: false, dirty: false, saving: false, formError: '' })
  },

  stopEvent() {},
  retry() { void this.loadMine() },
})
