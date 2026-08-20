import { loadTodayState } from '../../application/load-today'
import type { AdjustmentStrategy, DayPlan, DayType, WeeklyPlan } from '../../types/domain'
import { getWeekdayLabel, toLocalDateKey } from '../../utils/date'

const TYPE_VIEW: Record<DayType, { label: string; short: string; note: string }> = {
  high: { label: '高碳日', short: '高碳', note: '优先补足碳水，保持蛋白质目标' },
  mid: { label: '中碳日', short: '中碳', note: '平衡碳水与脂肪，保持稳定节奏' },
  low: { label: '低碳日', short: '低碳', note: '保持稳定记录，按恢复节奏执行' },
}

const STRATEGY_LABELS: Record<AdjustmentStrategy, string> = {
  redistribute: '重新分配剩余周预算',
  swap: '与未来同类型碳日交换',
  'today-only': '只改今天，不补偿',
}

function dayNumber(dateKey: string): string {
  return String(Number(dateKey.slice(-2)))
}

function formatPlanDay(day: DayPlan, index: number, todayKey: string, affectedDates: string[] = []) {
  const copy = TYPE_VIEW[day.dayType]
  return {
    ...day,
    index,
    weekdayLabel: getWeekdayLabel(day.weekday).replace('周', ''),
    dateLabel: dayNumber(day.date),
    typeLabel: copy.short,
    isToday: day.date === todayKey,
    isAdjusted: affectedDates.includes(day.date),
    carb: day.targets.carbGrams,
    protein: day.targets.proteinGrams,
    fat: day.targets.fatGrams,
    calories: day.targets.calories,
  }
}

Page({
  data: {
    loading: true,
    error: '',
    hasPlan: false,
    weekId: '',
    weekDays: [] as ReturnType<typeof formatPlanDay>[],
    selectedIndex: 0,
    selectedDay: null as (ReturnType<typeof formatPlanDay> & { typeNote?: string; typeLongLabel?: string }) | null,
    countSummary: '',
    baselinePlan: null as WeeklyPlan | null,
    dynamicPlan: null as WeeklyPlan | null,
    selectedVersion: 'baseline' as 'baseline' | 'dynamic',
    preferredVersion: 'active' as 'active' | 'baseline' | 'dynamic',
    hasDynamic: false,
    dynamicVersionLabel: '未生成',
    versionSubtitle: '教练基准版本',
    versionTitle: '教练基准计划',
    versionBadge: '不可覆盖',
    versionCopy: '',
  },

  onLoad(options: { version?: string }) {
    if (options.version === 'dynamic') this.setData({ preferredVersion: 'dynamic' })
  },

  onShow() {
    void this.loadPlan()
  },

  async loadPlan() {
    this.setData({ loading: !this.data.hasPlan, error: '' })
    try {
      const now = new Date()
      const repository = getApp<IAppOption>().globalData.repository
      const state = await loadTodayState(repository, now)
      if (!state) {
        wx.reLaunch({ url: '/pages/onboarding/index' })
        return
      }
      const [baselinePlan, dynamicPlan] = await Promise.all([
        repository.getWeeklyPlan(state.plan.weekId),
        repository.getDynamicPlan(state.plan.weekId),
      ])
      if (!baselinePlan) throw new Error('本周基准计划读取失败')
      const selectedVersion = this.data.hasPlan
        ? this.data.selectedVersion
        : (this.data.preferredVersion === 'dynamic' || dynamicPlan ? 'dynamic' : 'baseline')
      this.setData({
        loading: false,
        hasPlan: true,
        baselinePlan,
        dynamicPlan,
        hasDynamic: Boolean(dynamicPlan),
        dynamicVersionLabel: dynamicPlan ? `V${dynamicPlan.versionNo}` : '未生成',
      })
      this.renderVersion(selectedVersion === 'dynamic' && dynamicPlan ? 'dynamic' : 'baseline')
    } catch (error) {
      this.setData({
        loading: false,
        error: error instanceof Error ? error.message : '本周计划读取失败',
      })
    }
  },

  renderVersion(version: 'baseline' | 'dynamic') {
    const plan = version === 'dynamic' ? this.data.dynamicPlan : this.data.baselinePlan
    if (!plan) return
    const todayKey = toLocalDateKey(new Date())
    const affectedDates = version === 'dynamic' ? plan.adjustment?.affectedDates ?? [] : []
    const weekDays = plan.days.map((day, index) => formatPlanDay(day, index, todayKey, affectedDates))
    const selectedIndex = Math.max(0, weekDays.findIndex((day) => day.isToday))
    const counts = weekDays.reduce<Record<DayType, number>>((result, day) => {
      result[day.dayType] += 1
      return result
    }, { high: 0, mid: 0, low: 0 })
    const adjustment = plan.adjustment
    this.setData({
      selectedVersion: version,
      weekId: plan.weekId,
      weekDays,
      selectedIndex,
      selectedDay: this.enrichSelectedDay(weekDays[selectedIndex]),
      countSummary: `${counts.high} 高 / ${counts.mid} 中 / ${counts.low} 低`,
      versionSubtitle: version === 'dynamic' ? `动态调整版本 V${plan.versionNo}` : '教练基准版本',
      versionTitle: version === 'dynamic' ? `动态计划 V${plan.versionNo}` : '教练基准计划',
      versionBadge: version === 'dynamic' ? '当前生效' : '不可覆盖',
      versionCopy: version === 'dynamic' && adjustment
        ? `因“${adjustment.reason}”采用「${STRATEGY_LABELS[adjustment.strategy]}」，影响 ${adjustment.affectedDates.length} 天；教练基准仍单独保留。`
        : `本周总预算按 ${counts.high} 高 / ${counts.mid} 中 / ${counts.low} 低分配；后续动态版本会与本基准并列保留。`,
    })
  },

  enrichSelectedDay(day: ReturnType<typeof formatPlanDay>) {
    return {
      ...day,
      typeLongLabel: TYPE_VIEW[day.dayType].label,
      typeNote: TYPE_VIEW[day.dayType].note,
    }
  },

  selectDay(event: { currentTarget: { dataset: { index: number } } }) {
    const selectedIndex = Number(event.currentTarget.dataset.index)
    const day = this.data.weekDays[selectedIndex]
    if (!day) return
    this.setData({ selectedIndex, selectedDay: this.enrichSelectedDay(day) })
  },

  showBaseline() {
    this.renderVersion('baseline')
  },

  showDynamicInfo() {
    if (!this.data.dynamicPlan) {
      wx.showToast({ title: '确认调整后才会生成动态版本', icon: 'none' })
      return
    }
    this.renderVersion('dynamic')
  },

  retry() {
    void this.loadPlan()
  },

  openDataManagement() {
    wx.navigateTo({ url: '/pages/data-management/index' })
  },
})
