import {
  deleteCustomFood,
  saveEditedCustomFood,
  saveNewCustomFood,
  undoDeleteCustomFood,
} from '../../application/custom-food-service'
import { updatePlanSettings } from '../../application/plan-settings'
import { calculateMacroTargets } from '../../domain/macro-calculator'
import type { CustomFoodInput } from '../../domain/custom-foods'
import type { CustomFood, DayType, MacroRules, Profile } from '../../types/domain'

type ParamField = 'weightKg' | 'carbGramsPerKg' | 'proteinGramsPerKg' | 'fatGramsPerKg'
type FoodField = 'name' | 'carbGrams' | 'proteinGrams' | 'fatGrams'

const TYPE_LABELS: Record<DayType, string> = { high: '高碳', mid: '中碳', low: '低碳' }
let deletedFoodForUndo: CustomFood | null = null
let undoTimer: ReturnType<typeof setTimeout> | undefined

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function foodView(food: CustomFood) {
  return {
    id: food.id,
    name: food.name,
    calories: food.per100g.calories,
    detail: `每 100g · 碳水 ${formatNumber(food.per100g.carbGrams)}g · 蛋白质 ${formatNumber(food.per100g.proteinGrams)}g · 脂肪 ${formatNumber(food.per100g.fatGrams)}g`,
  }
}

function targetView(type: DayType, targets: ReturnType<typeof calculateMacroTargets>['targets']) {
  const target = targets[type]
  return `${TYPE_LABELS[type]} ${target.carbGrams}/${target.proteinGrams}/${target.fatGrams}g · ${target.calories} kcal`
}

function parsePositive(value: string): number | null {
  const number = Number.parseFloat(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

function parseNonNegative(value: string): number | null {
  const number = Number.parseFloat(value)
  return Number.isFinite(number) && number >= 0 ? number : null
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
    customFoods: [] as ReturnType<typeof foodView>[],
    customFoodEntities: [] as CustomFood[],
    editor: '' as '' | 'params' | 'food',
    editingFoodId: '',
    dirty: false,
    saving: false,
    formError: '',
    paramForm: { weightKg: '', carbGramsPerKg: '', proteinGramsPerKg: '', fatGramsPerKg: '' },
    paramPreview: { high: '', mid: '', low: '' },
    foodForm: { name: '', carbGrams: '', proteinGrams: '', fatGrams: '' },
    foodPreviewCalories: 0,
    undoVisible: false,
    undoBusy: false,
  },

  onShow() {
    void this.loadMine()
  },

  onUnload() {
    if (undoTimer) clearTimeout(undoTimer)
    undoTimer = undefined
    deletedFoodForUndo = null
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
      const scheduleTypes = [...schedule.days].sort((left, right) => left.weekday - right.weekday).map((day) => day.dayType)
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
        customFoods: foods.map(foodView),
        customFoodEntities: foods,
      })
    } catch (error) {
      this.setData({ loading: false, error: error instanceof Error ? error.message : '个人设置读取失败' })
    }
  },

  openParams() {
    const { profile, rules } = this.data
    if (!profile || !rules) return
    this.setData({
      editor: 'params', dirty: false, saving: false, formError: '',
      paramForm: {
        weightKg: formatNumber(profile.weightKg),
        carbGramsPerKg: formatNumber(rules.carbGramsPerKg),
        proteinGramsPerKg: formatNumber(rules.proteinGramsPerKg),
        fatGramsPerKg: formatNumber(rules.fatGramsPerKg),
      },
    })
    this.refreshParamPreview()
  },

  openAddFood() {
    this.setData({
      editor: 'food', editingFoodId: '', dirty: false, saving: false, formError: '',
      foodForm: { name: '', carbGrams: '', proteinGrams: '', fatGrams: '' },
      foodPreviewCalories: 0,
    })
  },

  openEditFood(event: { currentTarget: { dataset: { id: string } } }) {
    const food = this.data.customFoodEntities.find((item) => item.id === event.currentTarget.dataset.id)
    if (!food) return
    this.setData({
      editor: 'food', editingFoodId: food.id, dirty: false, saving: false, formError: '',
      foodForm: {
        name: food.name,
        carbGrams: formatNumber(food.per100g.carbGrams),
        proteinGrams: formatNumber(food.per100g.proteinGrams),
        fatGrams: formatNumber(food.per100g.fatGrams),
      },
      foodPreviewCalories: food.per100g.calories,
    })
  },

  onParamInput(event: { currentTarget: { dataset: { field: ParamField } }; detail: { value: string } }) {
    this.setData({ [`paramForm.${event.currentTarget.dataset.field}`]: event.detail.value, dirty: true, formError: '' })
    this.refreshParamPreview()
  },

  onFoodInput(event: { currentTarget: { dataset: { field: FoodField } }; detail: { value: string } }) {
    this.setData({ [`foodForm.${event.currentTarget.dataset.field}`]: event.detail.value, dirty: true, formError: '' })
    this.refreshFoodPreview()
  },

  refreshParamPreview() {
    const form = this.data.paramForm
    const values = {
      weightKg: parsePositive(form.weightKg),
      carbGramsPerKg: parsePositive(form.carbGramsPerKg),
      proteinGramsPerKg: parsePositive(form.proteinGramsPerKg),
      fatGramsPerKg: parsePositive(form.fatGramsPerKg),
    }
    if (Object.values(values).some((value) => value === null) || this.data.schedule.length !== 7) return
    try {
      const result = calculateMacroTargets({
        weightKg: values.weightKg!, carbGramsPerKg: values.carbGramsPerKg!,
        proteinGramsPerKg: values.proteinGramsPerKg!, fatGramsPerKg: values.fatGramsPerKg!,
        schedule: this.data.schedule,
      })
      this.setData({ paramPreview: {
        high: targetView('high', result.targets), mid: targetView('mid', result.targets), low: targetView('low', result.targets),
      } })
    } catch {
      this.setData({ paramPreview: { high: '', mid: '', low: '' } })
    }
  },

  refreshFoodPreview() {
    const form = this.data.foodForm
    const carb = parseNonNegative(form.carbGrams) ?? 0
    const protein = parseNonNegative(form.proteinGrams) ?? 0
    const fat = parseNonNegative(form.fatGrams) ?? 0
    this.setData({ foodPreviewCalories: Math.round(carb * 4 + protein * 4 + fat * 9) })
  },

  async saveParams() {
    if (this.data.saving) return
    const form = this.data.paramForm
    const values = {
      weightKg: parsePositive(form.weightKg), carbGramsPerKg: parsePositive(form.carbGramsPerKg),
      proteinGramsPerKg: parsePositive(form.proteinGramsPerKg), fatGramsPerKg: parsePositive(form.fatGramsPerKg),
    }
    if (Object.values(values).some((value) => value === null)) {
      this.setData({ formError: '体重和三项倍数都必须是大于 0 的数字' })
      return
    }
    this.setData({ saving: true, formError: '' })
    try {
      await updatePlanSettings(getApp<IAppOption>().globalData.repository, values as Record<ParamField, number>)
      this.closeNow()
      await this.loadMine()
      wx.showToast({ title: '未来目标已更新', icon: 'success' })
    } catch (error) {
      this.setData({ saving: false, formError: error instanceof Error ? error.message : '参数保存失败' })
    }
  },

  buildFoodInput(): CustomFoodInput | null {
    const form = this.data.foodForm
    const carbGrams = parseNonNegative(form.carbGrams)
    const proteinGrams = parseNonNegative(form.proteinGrams)
    const fatGrams = parseNonNegative(form.fatGrams)
    if (!form.name.trim()) { this.setData({ formError: '请填写食物名称' }); return null }
    if (carbGrams === null || proteinGrams === null || fatGrams === null) {
      this.setData({ formError: '三项营养素必须是大于或等于 0 的数字' }); return null
    }
    return { name: form.name, carbGrams, proteinGrams, fatGrams }
  },

  async saveFood() {
    if (this.data.saving) return
    const input = this.buildFoodInput()
    if (!input) return
    this.setData({ saving: true, formError: '' })
    try {
      const repository = getApp<IAppOption>().globalData.repository
      const existing = this.data.customFoodEntities.find((item) => item.id === this.data.editingFoodId)
      if (existing) await saveEditedCustomFood(repository, existing, input)
      else await saveNewCustomFood(repository, input)
      const title = existing ? '食物已更新' : '食物已新增'
      this.closeNow()
      await this.loadMine()
      wx.showToast({ title, icon: 'success' })
    } catch (error) {
      this.setData({ saving: false, formError: error instanceof Error ? error.message : '食物保存失败' })
    }
  },

  async requestDeleteFood() {
    const food = this.data.customFoodEntities.find((item) => item.id === this.data.editingFoodId)
    if (!food || this.data.saving) return
    const confirmed = await new Promise<boolean>((resolve) => wx.showModal({
      title: '删除这个自定义食物？',
      content: '之后新增记录将不能再选择它；已经保存的历史饮食仍保留原始营养快照。',
      confirmText: '删除', confirmColor: '#B64A45', cancelText: '保留',
      success: (result) => resolve(result.confirm), fail: () => resolve(false),
    }))
    if (!confirmed) return
    this.setData({ saving: true })
    try {
      deletedFoodForUndo = await deleteCustomFood(getApp<IAppOption>().globalData.repository, food)
      this.closeNow()
      await this.loadMine()
      this.showUndo()
    } catch (error) {
      this.setData({ saving: false, formError: error instanceof Error ? error.message : '删除失败' })
    }
  },

  showUndo() {
    if (undoTimer) clearTimeout(undoTimer)
    this.setData({ undoVisible: true, undoBusy: false })
    undoTimer = setTimeout(() => {
      deletedFoodForUndo = null
      this.setData({ undoVisible: false, undoBusy: false })
    }, 4500)
  },

  async undoDelete() {
    if (!deletedFoodForUndo || this.data.undoBusy) return
    if (undoTimer) clearTimeout(undoTimer)
    this.setData({ undoBusy: true })
    try {
      await undoDeleteCustomFood(getApp<IAppOption>().globalData.repository, deletedFoodForUndo)
      deletedFoodForUndo = null
      this.setData({ undoVisible: false, undoBusy: false })
      await this.loadMine()
      wx.showToast({ title: '已恢复食物', icon: 'success' })
    } catch (error) {
      this.setData({ undoBusy: false })
      wx.showToast({ title: error instanceof Error ? error.message : '恢复失败', icon: 'none' })
    }
  },

  requestClose() {
    if (this.data.saving) return
    if (!this.data.dirty) { this.closeNow(); return }
    wx.showModal({ title: '放弃本次修改？', content: '未保存的输入不会保留。', confirmText: '放弃', confirmColor: '#B64A45', cancelText: '继续填写', success: ({ confirm }) => { if (confirm) this.closeNow() } })
  },

  closeNow() {
    this.setData({ editor: '', editingFoodId: '', dirty: false, saving: false, formError: '' })
  },

  stopEvent() {},
  retry() { void this.loadMine() },
})
