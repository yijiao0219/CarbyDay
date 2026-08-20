import {
  deleteFoodRecord,
  undoDeleteFoodRecord,
} from '../../application/food-record-service'
import { loadTodayState } from '../../application/load-today'
import type { MacroProgress } from '../../domain/food-records'
import type { DayType, FoodRecord } from '../../types/domain'
import { formatChineseDate, formatLocalTime, getWeekdayLabel } from '../../utils/date'

const TYPE_COPY: Record<DayType, { label: string; note: string; background: string }> = {
  high: {
    label: '高碳日',
    note: '优先补足碳水，保持蛋白质目标',
    background: '/assets/carbyday-card-bg-high-v1@3x.jpg',
  },
  mid: {
    label: '中碳日',
    note: '平衡碳水与脂肪，保持稳定节奏',
    background: '/assets/carbyday-card-bg-mid-v1@3x.jpg',
  },
  low: {
    label: '低碳日',
    note: '保持稳定记录，按恢复节奏执行',
    background: '/assets/carbyday-card-bg-low-v1@3x.jpg',
  },
}

interface RecordTapEvent {
  currentTarget: { dataset: { id: string } }
}

interface RecordSheetInstance {
  openNew(mode: 'manual' | 'food'): void
  openEdit(record: FoodRecord): void
  closeNow(): void
}

interface AdjustPlanSheetInstance {
  open(): void
}

interface SheetDeleteEvent {
  detail: { id: string }
}

let undoTimer: ReturnType<typeof setTimeout> | undefined
let deletedRecordForUndo: FoodRecord | null = null

function progressView(key: string, label: string, progress: MacroProgress) {
  const exceeded = progress.exceeded > 0
  return {
    key,
    label,
    consumed: progress.consumed.toFixed(1),
    target: progress.target,
    percent: progress.percent,
    exceeded,
    exceededAmount: progress.exceeded.toFixed(1),
    status: exceeded
      ? `已超出 ${progress.exceeded.toFixed(1)}g`
      : `剩余 ${progress.remaining.toFixed(1)}g`,
  }
}

function recordView(record: FoodRecord) {
  const amount = record.amountGrams?.toFixed(1) ?? '0.0'
  return {
    id: record.id,
    time: formatLocalTime(record.recordedAt),
    title: record.source === 'food' ? `${record.displayName} ${amount}g` : record.displayName,
    carb: record.macros.carbGrams.toFixed(1),
    protein: record.macros.proteinGrams.toFixed(1),
    fat: record.macros.fatGrams.toFixed(1),
    calories: record.macros.calories,
  }
}

function confirmDelete(displayName: string): Promise<boolean> {
  return new Promise((resolve) => {
    wx.showModal({
      title: '删除这条饮食记录？',
      content: `${displayName}将从今日合计中移除，删除后 4.5 秒内可以撤销。`,
      confirmText: '删除',
      confirmColor: '#B64A45',
      cancelText: '保留',
      success: (result) => resolve(result.confirm),
      fail: () => resolve(false),
    })
  })
}

Page({
  data: {
    loading: true,
    error: '',
    hasPlan: false,
    dateLabel: '',
    weekdayLabel: '',
    type: 'mid' as DayType,
    typeLabel: '',
    typeNote: '',
    heroBackground: '',
    weekId: '',
    calories: 0,
    actualCalories: 0,
    caloriePercent: 0,
    calorieExceeded: false,
    calorieExceededAmount: 0,
    progressRows: [] as ReturnType<typeof progressView>[],
    records: [] as ReturnType<typeof recordView>[],
    recordEntities: [] as FoodRecord[],
    recordActionBusyId: '',
    undoVisible: false,
    undoBusy: false,
  },

  onShow() {
    void this.loadToday()
  },

  onUnload() {
    if (undoTimer) clearTimeout(undoTimer)
    undoTimer = undefined
    deletedRecordForUndo = null
  },

  async loadToday() {
    this.setData({ loading: !this.data.hasPlan, error: '' })
    try {
      const now = new Date()
      const state = await loadTodayState(getApp<IAppOption>().globalData.repository, now)
      if (!state) {
        wx.reLaunch({ url: '/pages/onboarding/index' })
        return
      }
      const copy = TYPE_COPY[state.today.dayType]
      const targetCalories = state.today.targets.calories
      const actualCalories = state.summary.totals.calories
      const calorieExceededAmount = Math.max(actualCalories - targetCalories, 0)
      this.setData({
        loading: false,
        hasPlan: true,
        dateLabel: formatChineseDate(now),
        weekdayLabel: getWeekdayLabel(state.today.weekday),
        type: state.today.dayType,
        typeLabel: copy.label,
        typeNote: copy.note,
        heroBackground: copy.background,
        weekId: state.plan.weekId,
        calories: targetCalories,
        actualCalories,
        caloriePercent: targetCalories > 0
          ? Math.min(100, Math.round((actualCalories / targetCalories) * 1000) / 10)
          : 0,
        calorieExceeded: calorieExceededAmount > 0,
        calorieExceededAmount,
        progressRows: [
          progressView('carb', '碳水', state.summary.progress.carb),
          progressView('protein', '蛋白质', state.summary.progress.protein),
          progressView('fat', '脂肪', state.summary.progress.fat),
        ],
        records: state.summary.activeRecords.map(recordView),
        recordEntities: state.summary.activeRecords,
        recordActionBusyId: '',
      })
    } catch (error) {
      this.setData({
        loading: false,
        error: error instanceof Error ? error.message : '今日计划读取失败',
      })
    }
  },

  openAddRecord() {
    wx.showActionSheet({
      itemList: ['手动输入营养素', '按食物克数记录'],
      success: ({ tapIndex }) => {
        const mode = tapIndex === 1 ? 'food' : 'manual'
        const sheet = this.selectComponent('#recordSheet') as unknown as RecordSheetInstance
        sheet.openNew(mode)
      },
    })
  },

  onAdjustToday() {
    const sheet = this.selectComponent('#adjustPlanSheet') as unknown as AdjustPlanSheetInstance
    sheet.open()
  },

  onManageRecord(event: RecordTapEvent) {
    const record = this.data.recordEntities.find((item) => item.id === event.currentTarget.dataset.id)
    if (!record || this.data.recordActionBusyId) return
    wx.showActionSheet({
      itemList: ['编辑记录', '删除记录'],
      success: ({ tapIndex }) => {
        if (tapIndex === 0) {
          const sheet = this.selectComponent('#recordSheet') as unknown as RecordSheetInstance
          sheet.openEdit(record)
          return
        }
        if (this.data.undoVisible) {
          wx.showToast({ title: '请先撤销或等待上一条删除结束', icon: 'none' })
          return
        }
        void this.performDelete(record)
      },
    })
  },

  async performDelete(record: FoodRecord, skipConfirmation = false) {
    if (!skipConfirmation) {
      const confirmed = await confirmDelete(`${formatLocalTime(record.recordedAt)} · ${record.displayName}`)
      if (!confirmed) return
    }
    this.setData({ recordActionBusyId: record.id })
    try {
      const deleted = await deleteFoodRecord(getApp<IAppOption>().globalData.repository, record)
      deletedRecordForUndo = deleted
      await this.loadToday()
      this.showUndo()
    } catch (error) {
      this.setData({ recordActionBusyId: '' })
      wx.showToast({
        title: error instanceof Error ? error.message : '删除失败，请重试',
        icon: 'none',
      })
    }
  },

  showUndo() {
    if (undoTimer) clearTimeout(undoTimer)
    this.setData({ undoVisible: true, undoBusy: false })
    undoTimer = setTimeout(() => {
      deletedRecordForUndo = null
      this.setData({ undoVisible: false, undoBusy: false })
    }, 4500)
  },

  async undoDelete() {
    if (!deletedRecordForUndo || this.data.undoBusy) return
    if (undoTimer) clearTimeout(undoTimer)
    this.setData({ undoBusy: true })
    try {
      await undoDeleteFoodRecord(
        getApp<IAppOption>().globalData.repository,
        deletedRecordForUndo,
      )
      deletedRecordForUndo = null
      this.setData({ undoVisible: false, undoBusy: false })
      await this.loadToday()
      wx.showToast({ title: '已撤销删除', icon: 'success' })
    } catch (error) {
      this.setData({ undoBusy: false })
      wx.showToast({
        title: error instanceof Error ? error.message : '撤销失败，请重试',
        icon: 'none',
      })
    }
  },

  retry() {
    void this.loadToday()
  },

  openDataManagement() {
    wx.navigateTo({ url: '/pages/data-management/index' })
  },

  onRecordSaved() {
    void this.loadToday()
  },

  async onPlanAdjusted() {
    await this.loadToday()
    wx.showToast({ title: '动态计划已生成', icon: 'success' })
    setTimeout(() => {
      wx.navigateTo({ url: '/pages/plan/index?version=dynamic' })
    }, 450)
  },

  async onSheetDelete(event: SheetDeleteEvent) {
    const record = this.data.recordEntities.find((item) => item.id === event.detail.id)
    if (!record || this.data.recordActionBusyId) return
    if (this.data.undoVisible) {
      wx.showToast({ title: '请先撤销或等待上一条删除结束', icon: 'none' })
      return
    }
    const confirmed = await confirmDelete(`${formatLocalTime(record.recordedAt)} · ${record.displayName}`)
    if (!confirmed) return
    const sheet = this.selectComponent('#recordSheet') as unknown as RecordSheetInstance
    sheet.closeNow()
    await this.performDelete(record, true)
  },
})
