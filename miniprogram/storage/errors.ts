export type LocalDataErrorCode = 'quota' | 'corrupt' | 'unsupported' | 'unavailable'

export class LocalDataError extends Error {
  constructor(
    message: string,
    readonly code: LocalDataErrorCode,
    readonly cause?: unknown,
  ) {
    super(message)
    this.name = 'LocalDataError'
  }
}

function sourceMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'errMsg' in error) {
    return String((error as { errMsg?: unknown }).errMsg ?? '')
  }
  return String(error ?? '')
}

export function mapStorageError(error: unknown, action: '读取' | '写入' | '删除'): LocalDataError {
  if (error instanceof LocalDataError) return error
  const source = sourceMessage(error)
  if (/quota|exceed|maximum|storage limit|space/i.test(source)) {
    return new LocalDataError('本地存储空间不足，请先导出备份或清理微信存储后重试', 'quota', error)
  }
  if (/higher version|更高版本|尚未配置.*迁移/i.test(source)) {
    return new LocalDataError(source || '本地数据版本暂不受支持', 'unsupported', error)
  }
  if (/数据版本|结构无效|包含不属于|checksum|校验/i.test(source)) {
    return new LocalDataError(`本地数据可能已损坏：${source}`, 'corrupt', error)
  }
  return new LocalDataError(`${action}本地数据失败，请保留当前页面并重试`, 'unavailable', error)
}
