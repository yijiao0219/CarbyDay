import type {
  AppMeta,
  FoodRecord,
  InitialSetupBundle,
  MacroRules,
  Profile,
  WeekSchedule,
  WeeklyPlan,
} from '../types/domain'

export interface CarbyDayRepository {
  getMeta(): Promise<AppMeta | null>
  getProfile(): Promise<Profile | null>
  getMacroRules(): Promise<MacroRules | null>
  getSchedule(): Promise<WeekSchedule | null>
  getWeeklyPlan(weekId: string): Promise<WeeklyPlan | null>
  saveWeeklyPlan(plan: WeeklyPlan): Promise<void>
  getFoodRecordsByMonth(yearMonth: string): Promise<FoodRecord[]>
  saveFoodRecord(record: FoodRecord): Promise<void>
  saveInitialSetup(bundle: InitialSetupBundle): Promise<void>
}
