import { SCHEMA_VERSION } from '../types/domain'

interface VersionedValue {
  schemaVersion: number
}

export function assertSupportedSchema<T extends VersionedValue>(value: T, key: string): T {
  if (!Number.isInteger(value.schemaVersion)) {
    throw new Error(`${key} 缺少有效的数据版本`)
  }
  if (value.schemaVersion > SCHEMA_VERSION) {
    throw new Error(`${key} 来自更高版本，请升级小程序后重试`)
  }
  if (value.schemaVersion < SCHEMA_VERSION) {
    throw new Error(`${key} 尚未配置从 v${value.schemaVersion} 到 v${SCHEMA_VERSION} 的迁移`)
  }
  return value
}
