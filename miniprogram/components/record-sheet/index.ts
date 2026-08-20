import {
  saveEditedFoodRecord,
  saveNewFoodRecord,
} from '../../application/food-record-service'
import { loadTodayState } from '../../application/load-today'
import { calculateCalories, calculateFoodPortion } from '../../domain/food-records'
import { customFoodDefinition } from '../../domain/custom-foods'
import { searchFoodsByName } from '../../domain/food-search'
import type { FoodRecordDraftInput } from '../../domain/food-records'
import { PRESET_FOODS } from '../../domain/preset-foods'
import type { FoodDefinition, FoodRecord } from '../../types/domain'
import { formatLocalTime } from '../../utils/date'

type EditorMode = 'manual' | 'food'
type MacroField = 'carbGrams' | 'proteinGrams' | 'fatGrams'

interface MacroInputEvent {
  currentTarget: { dataset: { field: MacroField } }
  detail: { value: string }
}

interface GramsInputEvent {
  detail: { value: string }
}

interface FoodResultTapEvent {
  currentTarget: { dataset: { id: string } }
}

interface PickerChangeEvent {
  detail: { value: string | number }
}

const FIELD_LABELS: Record<MacroField, string> = {
  carbGrams: '碳水',
  proteinGrams: '蛋白质',
  fatGrams: '脂肪',
}

function parseValue(value: string): number {
  return Number.parseFloat(value)
}

function validateMacroValue(value: string, field: MacroField): string {
  const parsed = parseValue(value)
  return Number.isFinite(parsed) && parsed >= 0
    ? ''
    : `${FIELD_LABELS[field]}请输入大于或等于 0 的数字`
}

function validateGrams(value: string): string {
  const parsed = parseValue(value)
  return Number.isFinite(parsed) && parsed > 0 ? '' : '请输入大于 0 的食物克数'
}

function validateRecordTime(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return '请选择有效的记录时间'
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59
    ? ''
    : '请选择有效的记录时间'
}

function dateWithRecordTime(base: Date, value: string): Date {
  const error = validateRecordTime(value)
  if (error) throw new Error(error)
  const [hours, minutes] = value.split(':').map(Number)
  const result = new Date(base)
  result.setHours(hours, minutes, 0, 0)
  return result
}

function foodView(food: FoodDefinition) {
  return {
    ...food,
    macroLine: `每 100g · 碳水 ${food.per100g.carbGrams}g · 蛋白质 ${food.per100g.proteinGrams}g · 脂肪 ${food.per100g.fatGrams}g`,
    sourceLabel: food.source === 'custom' ? '自定义' : '常见',
  }
}

type FoodView = ReturnType<typeof foodView>

function emptyManualForm() {
  return { carbGrams: '', proteinGrams: '', fatGrams: '' }
}

function emptyManualErrors() {
  return { carbGrams: '', proteinGrams: '', fatGrams: '' }
}

function emptyPreview() {
  return {
    carb: '0',
    protein: '0',
    fat: '0',
    calories: 0,
    foodTitle: '选择食物并输入重量',
  }
}

async function availableFoods(): Promise<FoodDefinition[]> {
  const repository = getApp<IAppOption>().globalData.repository
  const customFoods = await repository.getCustomFoods()
  return [...PRESET_FOODS, ...customFoods.map(customFoodDefinition)]
}

Component({
  options: {
    styleIsolation: 'apply-shared',
  },

  data: {
    visible: false,
    saving: false,
    dirty: false,
    isEditing: false,
    editingRecord: null as FoodRecord | null,
    mode: 'manual' as EditorMode,
    focusedField: '',
    formError: '',
    manual: emptyManualForm(),
    manualErrors: emptyManualErrors(),
    foods: PRESET_FOODS.map(foodView),
    foodSearchQuery: '',
    foodSearchResults: [] as FoodView[],
    foodSearchOpen: false,
    foodSearchError: '',
    selectedFoodId: '',
    selectedFoodName: '',
    selectedFoodMacroLine: '',
    selectedFoodSourceLabel: '',
    grams: '100',
    gramsError: '',
    recordTime: formatLocalTime(Date.now()),
    recordTimeError: '',
    preview: emptyPreview(),
  },

  lifetimes: {
    detached() {
      if (this.data.dirty) wx.disableAlertBeforeUnload()
    },
  },

  methods: {
    async openNew(mode: EditorMode) {
      wx.disableAlertBeforeUnload()
      let definitions = PRESET_FOODS
      try {
        definitions = await availableFoods()
      } catch {
        wx.showToast({ title: '自定义食物读取失败，已显示本地预设食物', icon: 'none' })
      }
      const foodViews = definitions.map(foodView)
      this.setData({
        visible: true,
        saving: false,
        dirty: false,
        isEditing: false,
        editingRecord: null,
        mode,
        focusedField: '',
        formError: '',
        manual: emptyManualForm(),
        manualErrors: emptyManualErrors(),
        foods: foodViews,
        foodSearchQuery: '',
        foodSearchResults: [],
        foodSearchOpen: false,
        foodSearchError: '',
        selectedFoodId: '',
        selectedFoodName: '',
        selectedFoodMacroLine: '',
        selectedFoodSourceLabel: '',
        grams: mode === 'food' ? '' : '100',
        gramsError: '',
        recordTime: formatLocalTime(Date.now()),
        recordTimeError: '',
        preview: emptyPreview(),
      })
      this.refreshPreview()
    },

    async openEdit(record: FoodRecord) {
      wx.disableAlertBeforeUnload()
      let definitions = PRESET_FOODS
      try {
        definitions = await availableFoods()
      } catch {
        wx.showToast({ title: '自定义食物读取失败，已保留记录快照', icon: 'none' })
      }
      const base = {
        visible: true,
        saving: false,
        dirty: false,
        isEditing: true,
        editingRecord: record,
        focusedField: '',
        formError: '',
        manualErrors: emptyManualErrors(),
        gramsError: '',
        recordTime: formatLocalTime(record.recordedAt),
        recordTimeError: '',
      }
      if (record.source === 'manual') {
        this.setData({
          ...base,
          mode: 'manual' as EditorMode,
          manual: {
            carbGrams: String(record.macros.carbGrams),
            proteinGrams: String(record.macros.proteinGrams),
            fatGrams: String(record.macros.fatGrams),
          },
          foods: definitions.map(foodView),
          foodSearchQuery: '',
          foodSearchResults: [],
          foodSearchOpen: false,
          foodSearchError: '',
          selectedFoodId: '',
          selectedFoodName: '',
          selectedFoodMacroLine: '',
          selectedFoodSourceLabel: '',
          grams: '100',
        })
      } else {
        const snapshot = record.foodSnapshot
        if (!snapshot) {
          wx.showToast({ title: '这条记录缺少食物快照', icon: 'none' })
          return
        }
        const snapshotFood: FoodDefinition = {
          id: snapshot.foodId,
          name: snapshot.name,
          source: snapshot.source,
          per100g: snapshot.per100g,
        }
        const foods = [snapshotFood, ...definitions.filter((food) => food.id !== snapshotFood.id)]
        const foodViews = foods.map(foodView)
        const selectedFood = foodViews.find((food) => food.id === snapshotFood.id)!
        this.setData({
          ...base,
          mode: 'food' as EditorMode,
          manual: emptyManualForm(),
          foods: foodViews,
          foodSearchQuery: selectedFood.name,
          foodSearchResults: [],
          foodSearchOpen: false,
          foodSearchError: '',
          selectedFoodId: snapshotFood.id,
          selectedFoodName: selectedFood.name,
          selectedFoodMacroLine: selectedFood.macroLine,
          selectedFoodSourceLabel: selectedFood.sourceLabel,
          grams: String(record.amountGrams ?? 0),
        })
      }
      this.refreshPreview()
    },

    stopEvent() {},

    requestClose() {
      if (this.data.saving) return
      if (!this.data.dirty) {
        this.closeNow()
        return
      }
      wx.showModal({
        title: '放弃本次记录？',
        content: '未保存的输入不会保留。',
        confirmText: '放弃',
        confirmColor: '#B64A45',
        cancelText: '继续填写',
        success: ({ confirm }) => {
          if (confirm) this.closeNow()
        },
      })
    },

    closeNow() {
      wx.disableAlertBeforeUnload()
      this.setData({ visible: false, dirty: false, saving: false, focusedField: '' })
    },

    markDirty() {
      if (this.data.dirty) return
      this.setData({ dirty: true })
      wx.enableAlertBeforeUnload({ message: '放弃本次记录？未保存的输入不会保留。' })
    },

    onMacroInput(event: MacroInputEvent) {
      const field = event.currentTarget.dataset.field
      this.setData({
        [`manual.${field}`]: event.detail.value,
        [`manualErrors.${field}`]: '',
        formError: '',
      })
      this.markDirty()
      this.refreshPreview()
    },

    onMacroBlur(event: MacroInputEvent) {
      const field = event.currentTarget.dataset.field
      this.setData({
        [`manualErrors.${field}`]: validateMacroValue(event.detail.value, field),
        focusedField: this.data.focusedField === field ? '' : this.data.focusedField,
      })
    },

    onFoodSearchInput(event: GramsInputEvent) {
      const foodSearchQuery = event.detail.value
      const hasQuery = Boolean(foodSearchQuery.trim())
      const keepsSelection = Boolean(
        this.data.selectedFoodId && foodSearchQuery.trim() === this.data.selectedFoodName,
      )
      this.setData({
        foodSearchQuery,
        foodSearchResults: hasQuery
          ? searchFoodsByName(this.data.foods, foodSearchQuery, this.data.foods.length)
          : this.data.foods,
        foodSearchOpen: true,
        foodSearchError: '',
        selectedFoodId: keepsSelection ? this.data.selectedFoodId : '',
        selectedFoodName: keepsSelection ? this.data.selectedFoodName : '',
        selectedFoodMacroLine: keepsSelection ? this.data.selectedFoodMacroLine : '',
        selectedFoodSourceLabel: keepsSelection ? this.data.selectedFoodSourceLabel : '',
        formError: '',
      })
      this.markDirty()
      this.refreshPreview()
    },

    clearFoodSearch() {
      this.setData({
        foodSearchQuery: '',
        foodSearchResults: this.data.foods,
        foodSearchOpen: true,
        foodSearchError: '',
        selectedFoodId: '',
        selectedFoodName: '',
        selectedFoodMacroLine: '',
        selectedFoodSourceLabel: '',
        formError: '',
        focusedField: 'foodSearch',
      })
      this.markDirty()
      this.refreshPreview()
    },

    browseAllFoods() {
      this.setData({
        foodSearchQuery: '',
        foodSearchResults: this.data.foods,
        foodSearchOpen: true,
        foodSearchError: '',
        formError: '',
        focusedField: '',
      })
    },

    closeFoodBrowser() {
      this.setData({
        foodSearchQuery: this.data.selectedFoodName,
        foodSearchResults: [],
        foodSearchOpen: false,
        focusedField: '',
      })
    },

    selectFoodFromSearch(event: FoodResultTapEvent) {
      const selectedFood = this.data.foods.find((food) => food.id === event.currentTarget.dataset.id)
      if (!selectedFood) return
      this.setData({
        foodSearchQuery: selectedFood.name,
        foodSearchResults: [],
        foodSearchOpen: false,
        foodSearchError: '',
        selectedFoodId: selectedFood.id,
        selectedFoodName: selectedFood.name,
        selectedFoodMacroLine: selectedFood.macroLine,
        selectedFoodSourceLabel: selectedFood.sourceLabel,
        formError: '',
        focusedField: 'grams',
      })
      this.markDirty()
      this.refreshPreview()
    },

    onTimeChange(event: PickerChangeEvent) {
      const recordTime = String(event.detail.value)
      this.setData({ recordTime, recordTimeError: '', formError: '' })
      this.markDirty()
    },

    onGramsInput(event: GramsInputEvent) {
      this.setData({ grams: event.detail.value, gramsError: '', formError: '' })
      this.markDirty()
      this.refreshPreview()
    },

    onGramsBlur(event: GramsInputEvent) {
      this.setData({
        gramsError: validateGrams(event.detail.value),
        focusedField: this.data.focusedField === 'grams' ? '' : this.data.focusedField,
      })
    },

    refreshPreview() {
      try {
        if (this.data.mode === 'food') {
          const food = this.data.foods.find((item) => item.id === this.data.selectedFoodId)
          const grams = parseValue(this.data.grams)
          if (!food || validateGrams(this.data.grams)) throw new Error('preview unavailable')
          const macros = calculateFoodPortion(food, grams)
          this.setData({
            preview: {
              carb: macros.carbGrams.toFixed(1),
              protein: macros.proteinGrams.toFixed(1),
              fat: macros.fatGrams.toFixed(1),
              calories: macros.calories,
              foodTitle: `${food.name} ${grams}g`,
            },
          })
          return
        }

        const fields = this.data.manual
        const hasInvalid = (Object.keys(fields) as MacroField[])
          .some((field) => validateMacroValue(fields[field], field) !== '')
        if (hasInvalid) throw new Error('preview unavailable')
        const macros = {
          carbGrams: parseValue(fields.carbGrams),
          proteinGrams: parseValue(fields.proteinGrams),
          fatGrams: parseValue(fields.fatGrams),
        }
        this.setData({
          preview: {
            carb: macros.carbGrams.toFixed(1),
            protein: macros.proteinGrams.toFixed(1),
            fat: macros.fatGrams.toFixed(1),
            calories: calculateCalories(macros),
            foodTitle: '输入重量后查看营养',
          },
        })
      } catch {
        this.setData({ preview: emptyPreview() })
      }
    },

    buildDraft(): FoodRecordDraftInput | null {
      const recordTimeError = validateRecordTime(this.data.recordTime)
      this.setData({ recordTimeError })
      if (recordTimeError) {
        this.setData({ formError: recordTimeError })
        return null
      }
      if (this.data.mode === 'food') {
        const gramsError = validateGrams(this.data.grams)
        const food = this.data.foods.find((item) => item.id === this.data.selectedFoodId)
        const foodSearchError = food ? '' : '请搜索并选择一种食物'
        this.setData({ gramsError, foodSearchError })
        if (gramsError || !food) {
          this.setData({
            formError: foodSearchError || gramsError,
            focusedField: food ? 'grams' : 'foodSearch',
          })
          return null
        }
        return { kind: 'food', food, amountGrams: parseValue(this.data.grams) }
      }

      const fields = this.data.manual
      const errors = Object.fromEntries(
        (Object.keys(fields) as MacroField[]).map((field) => [field, validateMacroValue(fields[field], field)]),
      ) as Record<MacroField, string>
      this.setData({ manualErrors: errors })
      const firstInvalid = (Object.keys(errors) as MacroField[]).find((field) => errors[field])
      if (firstInvalid) {
        this.setData({ formError: errors[firstInvalid], focusedField: firstInvalid })
        return null
      }
      const draft: FoodRecordDraftInput = {
        kind: 'manual',
        carbGrams: parseValue(fields.carbGrams),
        proteinGrams: parseValue(fields.proteinGrams),
        fatGrams: parseValue(fields.fatGrams),
      }
      if (draft.carbGrams + draft.proteinGrams + draft.fatGrams <= 0) {
        this.setData({ formError: '三项营养素至少填写一项大于 0 的数值', focusedField: 'carbGrams' })
        return null
      }
      return draft
    },

    async saveRecord() {
      if (this.data.saving) return
      const draft = this.buildDraft()
      if (!draft) return
      this.setData({ saving: true, formError: '' })
      try {
        const repository = getApp<IAppOption>().globalData.repository
        if (this.data.editingRecord) {
          const recordedAt = dateWithRecordTime(
            new Date(this.data.editingRecord.recordedAt),
            this.data.recordTime,
          ).getTime()
          await saveEditedFoodRecord(
            repository,
            this.data.editingRecord,
            draft,
            Date.now(),
            recordedAt,
          )
        } else {
          const now = new Date()
          const currentState = await loadTodayState(repository, now)
          if (!currentState) throw new Error('请先完成首次设置')
          const recordedAt = dateWithRecordTime(now, this.data.recordTime)
          await saveNewFoodRecord(repository, draft, currentState.today.targets, recordedAt)
        }
        const successTitle = this.data.isEditing ? '已更新' : '已记录'
        this.closeNow()
        wx.showToast({ title: successTitle, icon: 'success' })
        this.triggerEvent('saved')
      } catch (error) {
        this.setData({
          saving: false,
          formError: error instanceof Error ? error.message : '保存失败，请重试',
        })
      }
    },

    requestDelete() {
      if (this.data.saving || !this.data.editingRecord) return
      this.triggerEvent('requestdelete', { id: this.data.editingRecord.id })
    },
  },
})
