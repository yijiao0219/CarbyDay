import type {
  AppMeta,
  CustomFood,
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
  getDynamicPlan(weekId: string): Promise<WeeklyPlan | null>
  saveDynamicPlan(plan: WeeklyPlan): Promise<void>
  savePlanSettings(profile: Profile, rules: MacroRules, plan: WeeklyPlan): Promise<void>
  getFoodRecordsByMonth(yearMonth: string): Promise<FoodRecord[]>
  saveFoodRecord(record: FoodRecord): Promise<void>
  getCustomFoods(includeDeleted?: boolean): Promise<CustomFood[]>
  saveCustomFood(food: CustomFood): Promise<void>
  saveInitialSetup(bundle: InitialSetupBundle): Promise<void>
}
