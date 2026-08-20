import { SCHEMA_VERSION } from '../types/domain'

interface VersionedValue {
  schemaVersion: number
}

export interface MigrationResult<T> {
  value: T
  migrated: boolean
  fromVersion: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function migrateNestedEntities(value: Record<string, unknown>): Record<string, unknown> {
  if (Array.isArray(value.records)) {
    return {
      ...value,
      records: value.records.map((record) => isRecord(record)
        ? { ...record, schemaVersion: SCHEMA_VERSION }
        : record),
    }
  }
  if (Array.isArray(value.foods)) {
    return {
      ...value,
      foods: value.foods.map((food) => isRecord(food)
        ? { ...food, schemaVersion: SCHEMA_VERSION }
        : food),
    }
  }
  return value
}

function migrateV1ToV2(value: Record<string, unknown>): Record<string, unknown> {
  return {
    ...migrateNestedEntities(value),
    schemaVersion: 2,
  }
}

const MIGRATIONS: Record<number, (value: Record<string, unknown>) => Record<string, unknown>> = {
  1: migrateV1ToV2,
}

export function migrateStoredValue<T extends VersionedValue>(raw: unknown, key: string): MigrationResult<T> {
  if (!isRecord(raw) || !Number.isInteger(raw.schemaVersion)) {
    throw new Error(`${key} 缺少有效的数据版本`)
  }
  if ((raw.schemaVersion as number) > SCHEMA_VERSION) {
    throw new Error(`${key} 来自更高版本，请升级小程序后重试`)
  }

  const fromVersion = raw.schemaVersion as number
  let value = raw
  while ((value.schemaVersion as number) < SCHEMA_VERSION) {
    const migration = MIGRATIONS[value.schemaVersion as number]
    if (!migration) {
      throw new Error(`${key} 尚未配置从 v${value.schemaVersion} 到 v${SCHEMA_VERSION} 的迁移`)
    }
    value = migration(value)
  }

  return {
    value: value as unknown as T,
    migrated: fromVersion !== SCHEMA_VERSION,
    fromVersion,
  }
}

export function assertSupportedSchema<T extends VersionedValue>(value: T, key: string): T {
  return migrateStoredValue<T>(value, key).value
}
