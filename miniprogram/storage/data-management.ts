import { LocalDataError, mapStorageError } from './errors'
import type { LocalDataPort } from './local-data-port'
import { migrateStoredValue } from './migrations'
import { STORAGE_KEYS } from './keys'
import { SCHEMA_VERSION } from '../types/domain'

export const BACKUP_FORMAT = 'carbyday-local-backup'
export const BACKUP_VERSION = 1
const DATA_PREFIX = 'carbyday.'

export interface CarbyDayBackup {
  format: typeof BACKUP_FORMAT
  backupVersion: number
  schemaVersion: number
  exportedAt: number
  data: Record<string, unknown>
  checksum: string
}

export interface LocalDataStatus {
  businessKeyCount: number
  recordCount: number
  customFoodCount: number
  currentSizeKb: number
  limitSizeKb: number
  hasBackup: boolean
  latestBackupAt: number | null
  backupError: string
}

export interface LatestBackupStore {
  load(): Promise<unknown | null>
  save(backup: CarbyDayBackup): Promise<void>
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isBusinessDataKey(key: string): boolean {
  return key.startsWith(DATA_PREFIX)
    && key !== STORAGE_KEYS.backupLatest
    && !key.startsWith('carbyday.reset.')
}

function isVersionedDataKey(key: string): boolean {
  return key === STORAGE_KEYS.meta
    || key === STORAGE_KEYS.profile
    || key === STORAGE_KEYS.macroRules
    || key === STORAGE_KEYS.schedule
    || key === STORAGE_KEYS.foods
    || key.startsWith('carbyday.plan.')
    || key.startsWith('carbyday.records.')
}

function checksumSource(backup: Omit<CarbyDayBackup, 'checksum'>): string {
  return JSON.stringify(backup)
}

export function calculateBackupChecksum(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function buildBackup(data: Record<string, unknown>, exportedAt = Date.now()): CarbyDayBackup {
  const sortedData = Object.keys(data)
    .filter(isBusinessDataKey)
    .sort()
    .reduce<Record<string, unknown>>((result, key) => {
      result[key] = data[key]
      return result
    }, {})
  const withoutChecksum = {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    data: sortedData,
  } as const
  return {
    ...withoutChecksum,
    checksum: calculateBackupChecksum(checksumSource(withoutChecksum)),
  }
}

export function parseAndValidateBackup(raw: unknown): CarbyDayBackup {
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT || raw.backupVersion !== BACKUP_VERSION) {
    throw new LocalDataError('所选文件不是可识别的碳寻备份', 'corrupt')
  }
  if (!Number.isInteger(raw.schemaVersion)
    || (raw.schemaVersion as number) < 1
    || (raw.schemaVersion as number) > SCHEMA_VERSION) {
    throw new LocalDataError('备份来自更高版本，请升级小程序后重试', 'unsupported')
  }
  if (!Number.isFinite(raw.exportedAt)
    || (raw.exportedAt as number) <= 0
    || !isObject(raw.data)
    || typeof raw.checksum !== 'string') {
    throw new LocalDataError('备份文件结构不完整', 'corrupt')
  }
  const dataKeys = Object.keys(raw.data)
  if (dataKeys.length === 0) {
    throw new LocalDataError('备份文件没有可恢复的业务数据', 'corrupt')
  }
  if (dataKeys.some((key) => !isBusinessDataKey(key))) {
    throw new LocalDataError('备份包含不属于碳寻的数据键', 'corrupt')
  }
  const backup = raw as unknown as CarbyDayBackup
  const { checksum, ...withoutChecksum } = backup
  if (calculateBackupChecksum(checksumSource(withoutChecksum)) !== checksum) {
    throw new LocalDataError('备份校验失败，文件可能不完整或已被修改', 'corrupt')
  }
  return backup
}

async function readBusinessData(port: LocalDataPort): Promise<Record<string, unknown>> {
  const info = await port.getInfo()
  const keys = info.keys.filter(isBusinessDataKey).sort()
  const entries = await Promise.all(keys.map(async (key) => [key, await port.read(key)] as const))
  return Object.fromEntries(entries)
}

export async function createCarbyDayBackup(
  port: LocalDataPort,
  exportedAt = Date.now(),
): Promise<CarbyDayBackup> {
  return buildBackup(await readBusinessData(port), exportedAt)
}

function migratedBackupData(backup: CarbyDayBackup): Record<string, unknown> {
  return Object.entries(backup.data).reduce<Record<string, unknown>>((result, [key, value]) => {
    result[key] = isVersionedDataKey(key)
      ? migrateStoredValue<{ schemaVersion: number }>(value, key).value
      : value
    return result
  }, {})
}

async function replaceBusinessData(
  port: LocalDataPort,
  data: Record<string, unknown>,
): Promise<void> {
  const info = await port.getInfo()
  const currentKeys = info.keys.filter(isBusinessDataKey)
  const targetKeys = Object.keys(data)
  for (const key of currentKeys) {
    if (!targetKeys.includes(key)) await port.remove(key)
  }
  for (const key of targetKeys) await port.write(key, data[key])
}

export async function restoreCarbyDayBackup(
  port: LocalDataPort,
  rawBackup: unknown,
): Promise<void> {
  const backup = parseAndValidateBackup(rawBackup)
  let nextData: Record<string, unknown>
  try {
    nextData = migratedBackupData(backup)
  } catch (error) {
    throw mapStorageError(error, '读取')
  }
  const previousData = await readBusinessData(port)
  try {
    await replaceBusinessData(port, nextData)
  } catch (error) {
    try {
      await replaceBusinessData(port, previousData)
    } catch (rollbackError) {
      throw new LocalDataError('恢复失败，且未能完整回滚；请保留备份文件并重新打开小程序', 'unavailable', rollbackError)
    }
    throw mapStorageError(error, '写入')
  }
}

export async function restoreLatestBackup(
  port: LocalDataPort,
  backupStore: LatestBackupStore,
): Promise<void> {
  const backup = await backupStore.load()
  if (!backup) throw new LocalDataError('本机没有可恢复的最近备份', 'unavailable')
  await restoreCarbyDayBackup(port, backup)
}

export async function clearCarbyDayDataWithBackup(
  port: LocalDataPort,
  backupStore: LatestBackupStore,
): Promise<CarbyDayBackup> {
  const backup = await createCarbyDayBackup(port)
  if (Object.keys(backup.data).length === 0) {
    throw new LocalDataError('当前没有可清空的本地数据', 'unavailable')
  }
  await backupStore.save(backup)
  try {
    for (const key of Object.keys(backup.data)) await port.remove(key)
    // 旧实现曾把完整备份放进 Storage；文件备份成功后清理它，避免业务容量被翻倍占用。
    if ((await port.getInfo()).keys.includes(STORAGE_KEYS.backupLatest)) {
      await port.remove(STORAGE_KEYS.backupLatest)
    }
  } catch (error) {
    try {
      await replaceBusinessData(port, backup.data)
    } catch (rollbackError) {
      throw new LocalDataError('清空失败，且未能完整恢复原数据；请不要继续操作', 'unavailable', rollbackError)
    }
    throw mapStorageError(error, '删除')
  }
  return backup
}

export async function inspectLocalData(
  port: LocalDataPort,
  latestBackupRaw: unknown | null = null,
): Promise<LocalDataStatus> {
  const info = await port.getInfo()
  const businessKeys = info.keys.filter(isBusinessDataKey)
  let recordCount = 0
  let customFoodCount = 0
  for (const key of businessKeys) {
    if (key.startsWith('carbyday.records.')) {
      const value = await port.read(key)
      if (isObject(value) && Array.isArray(value.records)) {
        recordCount += value.records.filter((record) => isObject(record) && !record.deletedAt).length
      }
    }
    if (key === STORAGE_KEYS.foods) {
      const value = await port.read(key)
      if (isObject(value) && Array.isArray(value.foods)) {
        customFoodCount = value.foods.filter((food) => isObject(food) && !food.deletedAt).length
      }
    }
  }

  let hasBackup = false
  let latestBackupAt: number | null = null
  let backupError = ''
  const backupCandidate = latestBackupRaw ?? (
    info.keys.includes(STORAGE_KEYS.backupLatest)
      ? await port.read(STORAGE_KEYS.backupLatest)
      : null
  )
  if (backupCandidate) {
    try {
      const backup = parseAndValidateBackup(backupCandidate)
      hasBackup = true
      latestBackupAt = backup.exportedAt
    } catch (error) {
      backupError = error instanceof Error ? error.message : '最近备份无法读取'
    }
  }

  return {
    businessKeyCount: businessKeys.length,
    recordCount,
    customFoodCount,
    currentSizeKb: info.currentSizeKb,
    limitSizeKb: info.limitSizeKb,
    hasBackup,
    latestBackupAt,
    backupError,
  }
}
