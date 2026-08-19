import type { FoodDefinition } from '../types/domain'

// TODO-T06：正式预设食物范围、营养来源与审核口径尚未确认。
// 本轮仅用少量演示值验证“每 100g 快照 → 实际克数换算”的产品闭环。
export const PRESET_FOODS: FoodDefinition[] = [
  {
    id: 'preset_demo_rice',
    name: '熟米饭（演示）',
    source: 'preset',
    per100g: { carbGrams: 25.9, proteinGrams: 2.6, fatGrams: 0.3, calories: 117 },
  },
  {
    id: 'preset_demo_chicken',
    name: '鸡胸肉（演示）',
    source: 'preset',
    per100g: { carbGrams: 0, proteinGrams: 31, fatGrams: 3.6, calories: 156 },
  },
  {
    id: 'preset_demo_avocado',
    name: '牛油果（演示）',
    source: 'preset',
    per100g: { carbGrams: 8.5, proteinGrams: 2, fatGrams: 14.7, calories: 174 },
  },
]
