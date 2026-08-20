import type { CarbyDayBackup, LatestBackupStore } from './data-management'
import { parseAndValidateBackup } from './data-management'

const LATEST_BACKUP_FILE_NAME = 'CarbyDay-latest-backup.json'

function formatFilenameDate(timestamp: number): string {
  const date = new Date(timestamp)
  const part = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${part(date.getMonth() + 1)}${part(date.getDate())}-${part(date.getHours())}${part(date.getMinutes())}${part(date.getSeconds())}`
}

export function serializeBackup(backup: CarbyDayBackup): string {
  parseAndValidateBackup(backup)
  return JSON.stringify(backup, null, 2)
}

export function parseBackupJson(json: string): CarbyDayBackup {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new Error('备份文件不是有效的 JSON')
  }
  return parseAndValidateBackup(raw)
}

function writeJsonFile(filePath: string, json: string): Promise<void> {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().writeFile({
      filePath,
      data: json,
      encoding: 'utf8',
      success: () => resolve(),
      fail: (error) => reject(new Error(error.errMsg || '备份文件写入失败')),
    })
  })
}

function readJsonFile(filePath: string, missingAsNull = false): Promise<string | null> {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: 'utf8',
      success: (result) => typeof result.data === 'string'
        ? resolve(result.data)
        : reject(new Error('备份文件编码不受支持')),
      fail: (error) => {
        if (missingAsNull && /not exist|no such file|ENOENT/i.test(error.errMsg || '')) {
          resolve(null)
          return
        }
        reject(new Error(error.errMsg || '备份文件读取失败'))
      },
    })
  })
}

export const latestBackupFileStore: LatestBackupStore = {
  async load() {
    const json = await readJsonFile(`${wx.env.USER_DATA_PATH}/${LATEST_BACKUP_FILE_NAME}`, true)
    return json ? parseBackupJson(json) : null
  },
  async save(backup) {
    await writeJsonFile(
      `${wx.env.USER_DATA_PATH}/${LATEST_BACKUP_FILE_NAME}`,
      serializeBackup(backup),
    )
  },
}

export async function writeBackupFile(backup: CarbyDayBackup): Promise<{ filePath: string; fileName: string }> {
  const fileName = `CarbyDay-backup-${formatFilenameDate(backup.exportedAt)}.json`
  const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`
  await writeJsonFile(filePath, serializeBackup(backup))
  return { filePath, fileName }
}

export function shareBackupFile(filePath: string, fileName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    wx.shareFileMessage({
      filePath,
      fileName,
      success: () => resolve(),
      fail: (error) => reject(new Error(error.errMsg || '备份文件发送失败')),
    })
  })
}

export async function chooseBackupFile(): Promise<CarbyDayBackup> {
  const selected = await new Promise<WechatMiniprogram.ChooseFile>((resolve, reject) => {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['json'],
      success: (result) => resolve(result.tempFiles[0]),
      fail: (error) => reject(new Error(error.errMsg || '未能选择备份文件')),
    })
  })
  if (!selected || selected.size > 8 * 1024 * 1024) throw new Error('备份文件不能超过 8 MB')
  const json = await readJsonFile(selected.path)
  if (!json) throw new Error('备份文件为空')
  return parseBackupJson(json)
}
