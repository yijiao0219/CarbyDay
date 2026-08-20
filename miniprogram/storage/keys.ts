export const STORAGE_KEYS = {
  meta: 'carbyday.meta',
  profile: 'carbyday.profile',
  macroRules: 'carbyday.macroRules',
  schedule: 'carbyday.schedule',
  foods: 'carbyday.foods',
  settings: 'carbyday.settings',
  backupLatest: 'carbyday.backup.latest',
  plan: (weekId: string) => `carbyday.plan.${weekId}`,
  dynamicPlan: (weekId: string) => `carbyday.plan.dynamic.${weekId}`,
  records: (yearMonth: string) => `carbyday.records.${yearMonth}`,
} as const
