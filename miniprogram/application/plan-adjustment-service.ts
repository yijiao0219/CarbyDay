import { buildPlanAdjustmentPreview } from '../domain/plan-adjustment'
import type { PlanAdjustmentInput, PlanAdjustmentPreview } from '../domain/plan-adjustment'
import type { CarbyDayRepository } from '../repositories/repository'
import type { AdjustmentStrategy, DayType, WeeklyPlan } from '../types/domain'
import { getWeekId, toLocalDateKey } from '../utils/date'

export interface PreviewAdjustmentInput {
  toType: DayType
  reason: string
  strategy: AdjustmentStrategy
}

export interface PlanVersions {
  baseline: WeeklyPlan
  dynamic: WeeklyPlan | null
  active: WeeklyPlan
}

export async function loadPlanVersions(
  repository: CarbyDayRepository,
  referenceDate = new Date(),
): Promise<PlanVersions> {
  const weekId = getWeekId(referenceDate)
  const [baseline, dynamic] = await Promise.all([
    repository.getWeeklyPlan(weekId),
    repository.getDynamicPlan(weekId),
  ])
  if (!baseline) throw new Error('本周基准计划不存在，请先打开今日页重新生成')
  return { baseline, dynamic, active: dynamic ?? baseline }
}

export async function previewPlanAdjustment(
  repository: CarbyDayRepository,
  input: PreviewAdjustmentInput,
  referenceDate = new Date(),
): Promise<PlanAdjustmentPreview> {
  const versions = await loadPlanVersions(repository, referenceDate)
  const adjustmentInput: PlanAdjustmentInput = {
    baselinePlan: versions.baseline,
    activePlan: versions.active,
    date: toLocalDateKey(referenceDate),
    toType: input.toType,
    reason: input.reason,
    strategy: input.strategy,
  }
  return buildPlanAdjustmentPreview(adjustmentInput)
}

export async function confirmPlanAdjustment(
  repository: CarbyDayRepository,
  preview: PlanAdjustmentPreview,
): Promise<WeeklyPlan> {
  await repository.saveDynamicPlan(preview.plan)
  return preview.plan
}
