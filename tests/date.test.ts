import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getLocalWeekDates,
  getMondayBasedWeekday,
  getWeekId,
  toLocalDateKey,
} from '../miniprogram/utils/date'

test('业务日期使用本地日历，不通过 UTC 截断', () => {
  const localDate = new Date(2026, 7, 19, 23, 30)
  assert.equal(toLocalDateKey(localDate), '2026-08-19')
  assert.equal(getMondayBasedWeekday(localDate), 3)
})

test('自然周从周一开始并生成连续 7 天', () => {
  const dates = getLocalWeekDates(new Date(2026, 7, 19))
  assert.deepEqual(dates.map(toLocalDateKey), [
    '2026-08-17',
    '2026-08-18',
    '2026-08-19',
    '2026-08-20',
    '2026-08-21',
    '2026-08-22',
    '2026-08-23',
  ])
})

test('跨年日期使用 ISO 周编号', () => {
  assert.equal(getWeekId(new Date(2026, 11, 31)), '2026-W53')
  assert.equal(getWeekId(new Date(2027, 0, 1)), '2026-W53')
  assert.equal(getWeekId(new Date(2027, 0, 4)), '2027-W01')
})
