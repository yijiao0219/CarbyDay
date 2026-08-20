import {
  confirmPlanAdjustment,
  previewPlanAdjustment,
} from '../../application/plan-adjustment-service'
import { loadTodayState } from '../../application/load-today'
import type { PlanAdjustmentPreview } from '../../domain/plan-adjustment'
import type { AdjustmentStrategy, DayPlan, DayType } from '../../types/domain'
import { getWeekdayLabel } from '../../utils/date'

const TYPE_VIEW: Record<DayType, { label: string; note: string }> = {
  high: { label: '高碳日', note: '提高碳水，降低脂肪' },
  mid: { label: '中碳日', note: '平衡碳水与脂肪' },
  low: { label: '低碳日', note: '降低碳水，提高脂肪' },
}

const STRATEGIES: Array<{ key: AdjustmentStrategy; title: string; copy: string; badge: string }> = [
  { key: 'redistribute', title: '重新分配剩余周预算', copy: '把今天的变化平滑分配到未来日期', badge: '推荐' },
  { key: 'swap', title: '与未来同类型碳日交换', copy: '周预算不变，只交换两个日期的目标', badge: '最直观' },
  { key: 'today-only', title: '只改今天，不补偿', copy: '未来计划不变，适合临时变化', badge: '温和' },
]

let pendingPreview: PlanAdjustmentPreview | null = null

function macroLine(day: DayPlan): string {
  return `碳水 ${day.targets.carbGrams}g · 蛋白质 ${day.targets.proteinGrams}g · 脂肪 ${day.targets.fatGrams}g`
}

function dateLabel(day: DayPlan): string {
  const [, month, date] = day.date.split('-').map(Number)
  return `${month}月${date}日 · ${getWeekdayLabel(day.weekday)}`
}

function signed(value: number): string {
  if (value === 0) return '不变'
  return `${value > 0 ? '+' : ''}${value}g`
}

Component({
  data: {
    visible: false,
    loading: false,
    saving: false,
    step: 'form' as 'form' | 'preview',
    currentType: 'mid' as DayType,
    currentTypeLabel: '',
    candidates: [] as Array<{ type: DayType; label: string; note: string }>,
    selectedType: '' as DayType | '',
    reason: '',
    reasonCount: 0,
    formError: '',
    strategy: 'redistribute' as AdjustmentStrategy,
    pendingVersion: 2,
    strategies: STRATEGIES,
    previewError: '',
    todayBefore: null as null | { type: DayType; label: string; macros: string; calories: number },
    todayAfter: null as null | { type: DayType; label: string; macros: string; calories: number },
    budget: null as null | {
      carbBefore: number; carbAfter: number; carbDelta: string
      fatBefore: number; fatAfter: number; fatDelta: string
    },
    affectedDays: [] as Array<{
      date: string; beforeType: string; afterType: string; beforeMacros: string; afterMacros: string
    }>,
    actualLine: '',
  },

  methods: {
    async open() {
      pendingPreview = null
      this.setData({
        visible: true,
        loading: true,
        saving: false,
        step: 'form',
        selectedType: '',
        reason: '',
        reasonCount: 0,
        formError: '',
        previewError: '',
        strategy: 'redistribute',
        pendingVersion: 2,
        todayBefore: null,
        todayAfter: null,
        budget: null,
        affectedDays: [],
        actualLine: '',
      })
      try {
        const state = await loadTodayState(getApp<IAppOption>().globalData.repository, new Date())
        if (!state) throw new Error('请先完成首次设置')
        const currentType = state.today.dayType
        const candidates = (Object.keys(TYPE_VIEW) as DayType[])
          .filter((type) => type !== currentType)
          .map((type) => ({ type, ...TYPE_VIEW[type] }))
        this.setData({
          loading: false,
          currentType,
          currentTypeLabel: TYPE_VIEW[currentType].label,
          candidates,
          actualLine: `今天已记录：碳水 ${state.summary.totals.carbGrams.toFixed(1)}g · 蛋白质 ${state.summary.totals.proteinGrams.toFixed(1)}g · 脂肪 ${state.summary.totals.fatGrams.toFixed(1)}g`,
        })
      } catch (error) {
        this.setData({
          loading: false,
          formError: error instanceof Error ? error.message : '调整信息读取失败',
        })
      }
    },

    selectType(event: WechatMiniprogram.TouchEvent) {
      const selectedType = event.currentTarget.dataset.type as DayType
      this.setData({ selectedType, formError: '' })
    },

    onReasonInput(event: WechatMiniprogram.Input) {
      const reason = event.detail.value.slice(0, 30)
      this.setData({ reason, reasonCount: reason.length, formError: '' })
    },

    async showPreview() {
      if (!this.data.selectedType) {
        this.setData({ formError: '请选择要调整为哪一种碳日' })
        return
      }
      if (!this.data.reason.trim()) {
        this.setData({ formError: '请填写本次调整原因' })
        return
      }
      this.setData({ step: 'preview', previewError: '' })
      await this.refreshPreview(this.data.strategy)
    },

    async selectStrategy(event: WechatMiniprogram.TouchEvent) {
      if (this.data.loading || this.data.saving) return
      const strategy = event.currentTarget.dataset.strategy as AdjustmentStrategy
      this.setData({ strategy })
      await this.refreshPreview(strategy)
    },

    async refreshPreview(strategy: AdjustmentStrategy) {
      pendingPreview = null
      this.setData({ loading: true, previewError: '', budget: null, affectedDays: [] })
      try {
        const preview = await previewPlanAdjustment(
          getApp<IAppOption>().globalData.repository,
          { toType: this.data.selectedType as DayType, reason: this.data.reason, strategy },
          new Date(),
        )
        pendingPreview = preview
        this.setData({
          loading: false,
          todayBefore: {
            type: preview.beforeDay.dayType,
            label: TYPE_VIEW[preview.beforeDay.dayType].label,
            macros: macroLine(preview.beforeDay),
            calories: preview.beforeDay.targets.calories,
          },
          todayAfter: {
            type: preview.afterDay.dayType,
            label: TYPE_VIEW[preview.afterDay.dayType].label,
            macros: macroLine(preview.afterDay),
            calories: preview.afterDay.targets.calories,
          },
          budget: {
            carbBefore: preview.beforeBudget.carbGrams,
            carbAfter: preview.afterBudget.carbGrams,
            carbDelta: signed(preview.afterBudget.carbGrams - preview.beforeBudget.carbGrams),
            fatBefore: preview.beforeBudget.fatGrams,
            fatAfter: preview.afterBudget.fatGrams,
            fatDelta: signed(preview.afterBudget.fatGrams - preview.beforeBudget.fatGrams),
          },
          pendingVersion: preview.plan.versionNo,
          affectedDays: preview.differences.map((difference) => ({
            date: dateLabel(difference.before),
            beforeType: TYPE_VIEW[difference.before.dayType].label,
            afterType: TYPE_VIEW[difference.after.dayType].label,
            beforeMacros: macroLine(difference.before),
            afterMacros: macroLine(difference.after),
          })),
        })
      } catch (error) {
        this.setData({
          loading: false,
          previewError: error instanceof Error ? error.message : '调整预览生成失败',
        })
      }
    },

    backToForm() {
      if (this.data.saving) return
      pendingPreview = null
      this.setData({ step: 'form', previewError: '' })
    },

    async confirmAdjustment() {
      if (!pendingPreview || this.data.loading || this.data.saving) return
      this.setData({ saving: true, previewError: '' })
      try {
        const plan = await confirmPlanAdjustment(
          getApp<IAppOption>().globalData.repository,
          pendingPreview,
        )
        pendingPreview = null
        this.setData({ visible: false, saving: false })
        this.triggerEvent('saved', { weekId: plan.weekId, versionNo: plan.versionNo })
      } catch (error) {
        this.setData({
          saving: false,
          previewError: error instanceof Error ? error.message : '动态计划保存失败',
        })
      }
    },

    requestClose() {
      if (this.data.saving) return
      if (!this.data.reason.trim() && !this.data.selectedType && this.data.step === 'form') {
        this.closeNow()
        return
      }
      wx.showModal({
        title: '放弃本次调整？',
        content: '尚未确认的类型、原因和预览不会保存。',
        confirmText: '放弃',
        confirmColor: '#B64A45',
        cancelText: '继续编辑',
        success: ({ confirm }) => { if (confirm) this.closeNow() },
      })
    },

    closeNow() {
      pendingPreview = null
      this.setData({ visible: false, saving: false })
    },

    stopEvent() {},
  },
})
