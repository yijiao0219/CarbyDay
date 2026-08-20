import { loadHistory } from '../../application/load-history'
import type { HistoryDay } from '../../application/load-history'
import type { DayType, FoodRecord } from '../../types/domain'
import { formatLocalTime, toLocalDateKey } from '../../utils/date'

const TYPE_LABELS: Record<DayType, string> = { high: '高碳日', mid: '中碳日', low: '低碳日' }

function dateLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return '今天'
  const [, month, day] = dateKey.split('-').map(Number)
  return `${month} 月 ${day} 日`
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function recordView(record: FoodRecord) {
  return {
    id: record.id,
    time: formatLocalTime(record.recordedAt),
    title: record.source === 'food' ? `${record.displayName} ${formatNumber(record.amountGrams ?? 0)}g` : record.displayName,
    detail: `碳水 ${formatNumber(record.macros.carbGrams)}g · 蛋白质 ${formatNumber(record.macros.proteinGrams)}g · 脂肪 ${formatNumber(record.macros.fatGrams)}g · ${record.macros.calories} kcal`,
  }
}

function historyView(day: HistoryDay, index: number, todayKey: string) {
  const status = day.ongoing ? '进行中' : day.adjusted ? '已调整' : '无调整'
  return {
    ...day,
    index,
    dateLabel: dateLabel(day.date, todayKey),
    typeLabel: TYPE_LABELS[day.dayType],
    status,
    statusClass: day.ongoing ? 'ongoing' : day.adjusted ? 'adjusted' : 'plain',
    recordCount: day.summary.activeRecords.length,
    calories: day.summary.totals.calories,
    carb: formatNumber(day.summary.totals.carbGrams),
    carbTarget: day.targets.carbGrams,
    protein: formatNumber(day.summary.totals.proteinGrams),
    proteinTarget: day.targets.proteinGrams,
    fat: formatNumber(day.summary.totals.fatGrams),
    fatTarget: day.targets.fatGrams,
    macroSummary: `碳水 ${formatNumber(day.summary.totals.carbGrams)} / ${day.targets.carbGrams}g · 蛋白质 ${formatNumber(day.summary.totals.proteinGrams)} / ${day.targets.proteinGrams}g · 脂肪 ${formatNumber(day.summary.totals.fatGrams)} / ${day.targets.fatGrams}g`,
    adjustmentCopy: day.adjustmentReason ? `调整原因：${day.adjustmentReason}` : '',
    records: day.summary.activeRecords.map(recordView),
  }
}

Page({
  data: {
    loading: true,
    error: '',
    hasData: false,
    days: [] as ReturnType<typeof historyView>[],
    selected: null as ReturnType<typeof historyView> | null,
    detailVisible: false,
  },

  onShow() {
    void this.loadData()
  },

  async loadData() {
    this.setData({ loading: true, error: '' })
    try {
      const now = new Date()
      const history = await loadHistory(getApp<IAppOption>().globalData.repository, now)
      if (!history) {
        wx.reLaunch({ url: '/pages/onboarding/index' })
        return
      }
      const days = history
        .filter((day) => day.summary.activeRecords.length > 0)
        .map((day, index) => historyView(day, index, toLocalDateKey(now)))
      this.setData({ loading: false, hasData: days.length > 0, days })
    } catch (error) {
      this.setData({ loading: false, error: error instanceof Error ? error.message : '历史记录读取失败' })
    }
  },

  openDetail(event: { currentTarget: { dataset: { index: number } } }) {
    const selected = this.data.days[Number(event.currentTarget.dataset.index)]
    if (!selected) return
    this.setData({ selected, detailVisible: true })
  },

  closeDetail() {
    this.setData({ detailVisible: false })
  },

  stopEvent() {},

  retry() {
    void this.loadData()
  },

  openDataManagement() {
    wx.navigateTo({ url: '/pages/data-management/index' })
  },
})
