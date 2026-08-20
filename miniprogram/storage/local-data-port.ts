import { mapStorageError } from './errors'

export interface LocalStorageInfo {
  keys: string[]
  currentSizeKb: number
  limitSizeKb: number
}

export interface LocalDataPort {
  getInfo(): Promise<LocalStorageInfo>
  read(key: string): Promise<unknown>
  write(key: string, value: unknown): Promise<void>
  remove(key: string): Promise<void>
}

function isMissingKeyError(error: unknown): boolean {
  const message = typeof error === 'object' && error !== null && 'errMsg' in error
    ? String((error as { errMsg?: unknown }).errMsg ?? '')
    : String(error ?? '')
  return /data not found|not found/i.test(message)
}

export function createWxLocalDataPort(): LocalDataPort {
  return {
    getInfo: () => new Promise((resolve, reject) => {
      wx.getStorageInfo({
        success: (result) => resolve({
          keys: result.keys,
          currentSizeKb: result.currentSize,
          limitSizeKb: result.limitSize,
        }),
        fail: (error) => reject(mapStorageError(error, '读取')),
      })
    }),
    read: (key) => new Promise((resolve, reject) => {
      wx.getStorage({
        key,
        success: (result) => resolve(result.data),
        fail: (error) => {
          if (isMissingKeyError(error)) {
            resolve(null)
            return
          }
          reject(mapStorageError(error, '读取'))
        },
      })
    }),
    write: (key, value) => new Promise((resolve, reject) => {
      wx.setStorage({
        key,
        data: value,
        success: () => resolve(),
        fail: (error) => reject(mapStorageError(error, '写入')),
      })
    }),
    remove: (key) => new Promise((resolve, reject) => {
      wx.removeStorage({
        key,
        success: () => resolve(),
        fail: (error) => {
          if (isMissingKeyError(error)) {
            resolve()
            return
          }
          reject(mapStorageError(error, '删除'))
        },
      })
    }),
  }
}
