const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function toLocalYearMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

export function getMondayBasedWeekday(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay()
}

export function getWeekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[weekday - 1] ?? ''
}

export function startOfLocalWeek(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  result.setDate(result.getDate() - (getMondayBasedWeekday(result) - 1))
  return result
}

export function getWeekId(date: Date): string {
  const localDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  localDate.setDate(localDate.getDate() + 4 - getMondayBasedWeekday(localDate))
  const weekYear = localDate.getFullYear()
  const firstThursday = new Date(weekYear, 0, 4)
  firstThursday.setDate(firstThursday.getDate() + 4 - getMondayBasedWeekday(firstThursday))
  const weekNumber = 1 + Math.round((localDate.getTime() - firstThursday.getTime()) / 604_800_000)
  return `${weekYear}-W${pad2(weekNumber)}`
}

export function getLocalWeekDates(date: Date): Date[] {
  const monday = startOfLocalWeek(date)
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday)
    day.setDate(monday.getDate() + index)
    return day
  })
}

export function formatChineseDate(date: Date): string {
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

export function formatLocalTime(timestamp: number): string {
  const date = new Date(timestamp)
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}
