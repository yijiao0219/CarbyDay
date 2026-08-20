import {
  deleteCustomFood,
  saveEditedCustomFood,
  saveNewCustomFood,
  undoDeleteCustomFood,
} from '../../application/custom-food-service'
import { calculateFoodDatabaseMacroCalories } from '../../data/food-database'
import type { CustomFoodInput } from '../../domain/custom-foods'
import {
  classifyDatabaseFood,
  classifyMacroValues,
  COMMON_FOOD_TABLE_RECORDS,
  countFoodsByMacro,
  filterFoodsByMacro,
  FOOD_MACRO_CATEGORY_LABELS,
} from '../../domain/food-table'
import type { FoodMacroCategory } from '../../domain/food-table'
import type { CustomFood, FoodDatabaseRecord } from '../../types/domain'

type FoodField = 'name' | 'carbGrams' | 'proteinGrams' | 'fatGrams'
type FoodTableSource = 'common' | 'custom'

interface FoodTableView {
  id: string
  name: string
  editable: boolean
  macroCategory: Exclude<FoodMacroCategory, 'all'>
  macroCategoryLabel: string
  carbLabel: string
  proteinLabel: string
  fatLabel: string
  calories: number
  basisLabel: string
  role: 'button' | 'listitem'
  ariaLabel: string
  hoverClass: 'food-item-pressed' | 'none'
}

let deletedFoodForUndo: CustomFood | null = null
let undoTimer: ReturnType<typeof setTimeout> | undefined

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function commonFoodView(record: FoodDatabaseRecord): FoodTableView {
  const macroCategory = classifyDatabaseFood(record)
  const carbLabel = formatNumber(record.nutrients.carbGrams ?? 0)
  const proteinLabel = formatNumber(record.nutrients.proteinGrams ?? 0)
  const fatLabel = formatNumber(record.nutrients.fatGrams ?? 0)
  const calories = Math.round(calculateFoodDatabaseMacroCalories(record) ?? 0)
  const basisLabel = `100${record.serving.nutrientBasis.unit}`
  return {
    id: record.id,
    name: record.name.zh,
    editable: false,
    macroCategory,
    macroCategoryLabel: FOOD_MACRO_CATEGORY_LABELS[macroCategory],
    carbLabel,
    proteinLabel,
    fatLabel,
    calories,
    basisLabel,
    role: 'listitem',
    ariaLabel: `${record.name.zh}，每 ${basisLabel}，碳水 ${carbLabel} 克，蛋白质 ${proteinLabel} 克，脂肪 ${fatLabel} 克，${calories} 千卡`,
    hoverClass: 'none',
  }
}

function customFoodView(food: CustomFood): FoodTableView {
  const macroCategory = classifyMacroValues(food.per100g)
  const carbLabel = formatNumber(food.per100g.carbGrams)
  const proteinLabel = formatNumber(food.per100g.proteinGrams)
  const fatLabel = formatNumber(food.per100g.fatGrams)
  return {
    id: food.id,
    name: food.name,
    editable: true,
    macroCategory,
    macroCategoryLabel: FOOD_MACRO_CATEGORY_LABELS[macroCategory],
    carbLabel,
    proteinLabel,
    fatLabel,
    calories: food.per100g.calories,
    basisLabel: '100g',
    role: 'button',
    ariaLabel: `编辑 ${food.name}，每 100 克，碳水 ${carbLabel} 克，蛋白质 ${proteinLabel} 克，脂肪 ${fatLabel} 克，${food.per100g.calories} 千卡`,
    hoverClass: 'food-item-pressed',
  }
}

const COMMON_FOODS = COMMON_FOOD_TABLE_RECORDS.map(commonFoodView)

function sourceOptions(commonCount: number, customCount: number) {
  return [
    { key: 'common' as const, label: '常见食物', count: commonCount },
    { key: 'custom' as const, label: '自定义食物', count: customCount },
  ]
}

function tableViewPatch(
  activeSource: FoodTableSource,
  activeMacro: FoodMacroCategory,
  commonFoods: FoodTableView[],
  customFoods: FoodTableView[],
) {
  const sourceFoods = activeSource === 'common' ? commonFoods : customFoods
  const counts = countFoodsByMacro(sourceFoods)
  return {
    activeSource,
    activeMacro,
    visibleFoods: filterFoodsByMacro(sourceFoods, activeMacro),
    sourceOptions: sourceOptions(commonFoods.length, customFoods.length),
    macroFilters: (Object.keys(FOOD_MACRO_CATEGORY_LABELS) as FoodMacroCategory[]).map((key) => ({
      key,
      label: FOOD_MACRO_CATEGORY_LABELS[key],
      count: counts[key],
    })),
    emptyTitle: sourceFoods.length === 0 ? '还没有自定义食物' : `没有${FOOD_MACRO_CATEGORY_LABELS[activeMacro]}类食物`,
    emptyCopy: sourceFoods.length === 0
      ? '新增后会同步出现在饮食记录的食物选择中。'
      : '可以切换其他营养素分类继续查看。',
    showEmptyAdd: activeSource === 'custom' && sourceFoods.length === 0,
  }
}

function parseNonNegative(value: string): number | null {
  const number = Number.parseFloat(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

Page({
  data: {
    loadingCustom: true,
    error: '',
    commonFoods: COMMON_FOODS,
    customFoods: [] as FoodTableView[],
    customFoodEntities: [] as CustomFood[],
    visibleFoods: COMMON_FOODS,
    activeSource: 'common' as FoodTableSource,
    activeMacro: 'all' as FoodMacroCategory,
    sourceOptions: sourceOptions(COMMON_FOODS.length, 0),
    macroFilters: tableViewPatch('common', 'all', COMMON_FOODS, []).macroFilters,
    emptyTitle: '',
    emptyCopy: '',
    showEmptyAdd: false,
    showCustomLoading: false,
    editorVisible: false,
    editingFoodId: '',
    dirty: false,
    saving: false,
    formError: '',
    foodForm: { name: '', carbGrams: '', proteinGrams: '', fatGrams: '' },
    foodPreviewCalories: 0,
    undoVisible: false,
    undoBusy: false,
  },

  onShow() {
    void this.loadCustomFoods()
  },

  onUnload() {
    if (undoTimer) clearTimeout(undoTimer)
    undoTimer = undefined
    deletedFoodForUndo = null
    wx.disableAlertBeforeUnload()
  },

  async loadCustomFoods() {
    this.setData({
      loadingCustom: true,
      showCustomLoading: this.data.activeSource === 'custom',
      error: '',
    })
    try {
      const foods = await getApp<IAppOption>().globalData.repository.getCustomFoods()
      const customFoods = foods.map(customFoodView)
      this.setData({
        loadingCustom: false,
        showCustomLoading: false,
        customFoodEntities: foods,
        customFoods,
        ...tableViewPatch(
          this.data.activeSource,
          this.data.activeMacro,
          this.data.commonFoods,
          customFoods,
        ),
      })
    } catch (error) {
      this.setData({
        loadingCustom: false,
        showCustomLoading: false,
        error: error instanceof Error ? error.message : '自定义食物读取失败',
      })
    }
  },

  selectSource(event: { currentTarget: { dataset: { source: FoodTableSource } } }) {
    const activeSource = event.currentTarget.dataset.source
    if (!['common', 'custom'].includes(activeSource) || activeSource === this.data.activeSource) return
    this.setData(tableViewPatch(
      activeSource,
      this.data.activeMacro,
      this.data.commonFoods,
      this.data.customFoods,
    ))
    this.setData({ showCustomLoading: activeSource === 'custom' && this.data.loadingCustom })
  },

  selectMacro(event: { currentTarget: { dataset: { macro: FoodMacroCategory } } }) {
    const activeMacro = event.currentTarget.dataset.macro
    if (!Object.keys(FOOD_MACRO_CATEGORY_LABELS).includes(activeMacro) || activeMacro === this.data.activeMacro) return
    this.setData(tableViewPatch(
      this.data.activeSource,
      activeMacro,
      this.data.commonFoods,
      this.data.customFoods,
    ))
  },

  resetMacro() {
    this.setData(tableViewPatch(
      this.data.activeSource,
      'all',
      this.data.commonFoods,
      this.data.customFoods,
    ))
  },

  openAddFood() {
    wx.enableAlertBeforeUnload({ message: '放弃本次修改？未保存的输入不会保留。' })
    this.setData({
      editorVisible: true,
      editingFoodId: '',
      dirty: false,
      saving: false,
      formError: '',
      foodForm: { name: '', carbGrams: '', proteinGrams: '', fatGrams: '' },
      foodPreviewCalories: 0,
    })
  },

  onFoodTap(event: { currentTarget: { dataset: { id: string } } }) {
    const food = this.data.customFoodEntities.find((item) => item.id === event.currentTarget.dataset.id)
    if (!food) return
    wx.enableAlertBeforeUnload({ message: '放弃本次修改？未保存的输入不会保留。' })
    this.setData({
      editorVisible: true,
      editingFoodId: food.id,
      dirty: false,
      saving: false,
      formError: '',
      foodForm: {
        name: food.name,
        carbGrams: formatNumber(food.per100g.carbGrams),
        proteinGrams: formatNumber(food.per100g.proteinGrams),
        fatGrams: formatNumber(food.per100g.fatGrams),
      },
      foodPreviewCalories: food.per100g.calories,
    })
  },

  onFoodInput(event: { currentTarget: { dataset: { field: FoodField } }; detail: { value: string } }) {
    this.setData({
      [`foodForm.${event.currentTarget.dataset.field}`]: event.detail.value,
      dirty: true,
      formError: '',
    })
    this.refreshFoodPreview()
  },

  refreshFoodPreview() {
    const form = this.data.foodForm
    const carb = parseNonNegative(form.carbGrams) ?? 0
    const protein = parseNonNegative(form.proteinGrams) ?? 0
    const fat = parseNonNegative(form.fatGrams) ?? 0
    this.setData({ foodPreviewCalories: Math.round(carb * 4 + protein * 4 + fat * 9) })
  },

  buildFoodInput(): CustomFoodInput | null {
    const form = this.data.foodForm
    const carbGrams = parseNonNegative(form.carbGrams)
    const proteinGrams = parseNonNegative(form.proteinGrams)
    const fatGrams = parseNonNegative(form.fatGrams)
    if (!form.name.trim()) {
      this.setData({ formError: '请填写食物名称' })
      return null
    }
    if (carbGrams === null || proteinGrams === null || fatGrams === null) {
      this.setData({ formError: '三项营养素必须是大于或等于 0 的数字' })
      return null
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
      await this.loadCustomFoods()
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
      confirmText: '删除',
      confirmColor: '#B64A45',
      cancelText: '保留',
      success: (result) => resolve(result.confirm),
      fail: () => resolve(false),
    }))
    if (!confirmed) return
    this.setData({ saving: true })
    try {
      deletedFoodForUndo = await deleteCustomFood(getApp<IAppOption>().globalData.repository, food)
      this.closeNow()
      await this.loadCustomFoods()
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
      await this.loadCustomFoods()
      wx.showToast({ title: '已恢复食物', icon: 'success' })
    } catch (error) {
      this.setData({ undoBusy: false })
      wx.showToast({ title: error instanceof Error ? error.message : '恢复失败', icon: 'none' })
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
    this.setData({
      editorVisible: false,
      editingFoodId: '',
      dirty: false,
      saving: false,
      formError: '',
    })
  },

  stopEvent() {},
  retry() { void this.loadCustomFoods() },
})
