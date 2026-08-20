import {
  clearCarbyDayDataWithBackup,
  createCarbyDayBackup,
  inspectLocalData,
  restoreCarbyDayBackup,
  restoreLatestBackup,
} from '../../storage/data-management'
import {
  chooseBackupFile,
  latestBackupFileStore,
  serializeBackup,
  shareBackupFile,
  writeBackupFile,
} from '../../storage/backup-file'
import { createWxLocalDataPort } from '../../storage/local-data-port'

const port = createWxLocalDataPort()

function formatDate(timestamp: number | null): string {
  if (!timestamp) return '暂无可恢复备份'
  const date = new Date(timestamp)
  const part = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())} ${part(date.getHours())}:${part(date.getMinutes())}`
}

function confirm(options: WechatMiniprogram.ShowModalOption): Promise<boolean> {
  return new Promise((resolve) => wx.showModal({
    ...options,
    success: (result) => resolve(result.confirm),
    fail: () => resolve(false),
  }))
}

Page({
  data: {
    loading: true,
    busyAction: '',
    error: '',
    hasData: false,
    hasBackup: false,
    dataSummary: '',
    storageSummary: '',
    storagePercent: 0,
    backupLabel: '暂无可恢复备份',
    backupError: '',
    preparedBackupPath: '',
    preparedBackupName: '',
    preparedBackupJson: '',
  },

  onShow() {
    void this.loadStatus()
  },

  async loadStatus() {
    this.setData({ loading: true, error: '' })
    try {
      let recentBackup: unknown | null = null
      let recentBackupError = ''
      try {
        recentBackup = await latestBackupFileStore.load()
      } catch (error) {
        recentBackupError = error instanceof Error ? error.message : '最近本机备份无法读取'
      }
      const status = await inspectLocalData(port, recentBackup)
      const percent = status.limitSizeKb > 0
        ? Math.min(100, Math.round(status.currentSizeKb / status.limitSizeKb * 1000) / 10)
        : 0
      this.setData({
        loading: false,
        hasData: status.businessKeyCount > 0,
        hasBackup: status.hasBackup,
        dataSummary: `${status.recordCount} 条饮食记录 · ${status.customFoodCount} 个自定义食物`,
        storageSummary: `${status.currentSizeKb} KB / ${status.limitSizeKb} KB`,
        storagePercent: percent,
        backupLabel: formatDate(status.latestBackupAt),
        backupError: recentBackupError || status.backupError,
      })
    } catch (error) {
      this.setData({
        loading: false,
        error: error instanceof Error ? error.message : '本地数据状态读取失败',
      })
    }
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.reLaunch({ url: this.data.hasData ? '/pages/mine/index' : '/pages/onboarding/index' })
  },

  async exportData() {
    if (this.data.busyAction || !this.data.hasData) return
    this.setData({ busyAction: 'export', error: '' })
    try {
      const backup = await createCarbyDayBackup(port)
      const file = await writeBackupFile(backup)
      try {
        await latestBackupFileStore.save(backup)
      } catch {
        // 已生成的时间戳文件仍是完整备份；最近本机备份失败不阻止用户继续导出。
      }
      this.setData({
        preparedBackupPath: file.filePath,
        preparedBackupName: file.fileName,
        preparedBackupJson: serializeBackup(backup),
      })
      wx.showToast({ title: '备份文件已生成', icon: 'success' })
      await this.loadStatus()
    } catch (error) {
      this.setData({ error: error instanceof Error ? error.message : '导出失败，请重试' })
    } finally {
      this.setData({ busyAction: '' })
    }
  },

  sharePreparedBackup() {
    const { preparedBackupPath, preparedBackupName } = this.data
    if (!preparedBackupPath || !preparedBackupName) return
    // shareFileMessage 必须由一次明确的用户点击直接触发；这里不能先等待其他异步任务。
    void shareBackupFile(preparedBackupPath, preparedBackupName).then(() => {
      wx.showToast({ title: '备份文件已发送', icon: 'success' })
    }).catch((shareError: unknown) => {
      const message = shareError instanceof Error ? shareError.message : '备份文件发送失败'
      if (/cancel/i.test(message)) {
        wx.showToast({ title: '已取消发送，备份仍保留', icon: 'none' })
        return
      }
      this.setData({ error: `${message}。你仍可复制 JSON 作为备用。` })
    })
  },

  copyPreparedBackup() {
    if (!this.data.preparedBackupJson) return
    wx.setClipboardData({
      data: this.data.preparedBackupJson,
      success: () => wx.showToast({ title: '备份 JSON 已复制', icon: 'success' }),
      fail: () => this.setData({ error: '复制备份 JSON 失败，请重新生成备份' }),
    })
  },

  async importData() {
    if (this.data.busyAction) return
    this.setData({ busyAction: 'import', error: '' })
    try {
      const backup = await chooseBackupFile()
      const confirmed = await confirm({
        title: '恢复这份备份？',
        content: `备份时间：${formatDate(backup.exportedAt)}。恢复会替换当前全部本地数据，当前数据会在失败时自动回滚。`,
        confirmText: '恢复',
        cancelText: '取消',
      })
      if (!confirmed) return
      if (this.data.hasData) {
        await latestBackupFileStore.save(await createCarbyDayBackup(port))
      }
      await restoreCarbyDayBackup(port, backup)
      try {
        await latestBackupFileStore.save(await createCarbyDayBackup(port, backup.exportedAt))
      } catch {
        // 外部文件已经是可恢复副本；最近本机备份写入失败不应把已完成的恢复误报为失败。
      }
      wx.showToast({ title: '数据已恢复', icon: 'success' })
      setTimeout(() => wx.reLaunch({ url: '/pages/today/index' }), 450)
    } catch (error) {
      const message = error instanceof Error ? error.message : '恢复失败，请重试'
      if (!/cancel/i.test(message)) this.setData({ error: message })
    } finally {
      this.setData({ busyAction: '' })
    }
  },

  async restoreRecent() {
    if (this.data.busyAction || !this.data.hasBackup) return
    const confirmed = await confirm({
      title: '恢复最近备份？',
      content: `${this.data.backupLabel} 的备份会替换当前全部本地数据。恢复失败时会自动回滚。`,
      confirmText: '恢复',
      cancelText: '取消',
    })
    if (!confirmed) return
    this.setData({ busyAction: 'restore', error: '' })
    try {
      await restoreLatestBackup(port, latestBackupFileStore)
      wx.showToast({ title: '数据已恢复', icon: 'success' })
      setTimeout(() => wx.reLaunch({ url: '/pages/today/index' }), 450)
    } catch (error) {
      this.setData({ error: error instanceof Error ? error.message : '最近备份恢复失败' })
    } finally {
      this.setData({ busyAction: '' })
    }
  },

  async clearData() {
    if (this.data.busyAction || !this.data.hasData) return
    const first = await confirm({
      title: '清空全部本地数据？',
      content: '饮食记录、计划、参数和自定义食物都会被清空。系统会先在本机保留一份最近备份。',
      confirmText: '继续',
      confirmColor: '#B64A45',
      cancelText: '取消',
    })
    if (!first) return
    const final = await confirm({
      title: '最后确认',
      content: '清空后将返回首次设置；你仍可从数据管理中恢复刚才的本机备份。',
      confirmText: '清空数据',
      confirmColor: '#B64A45',
      cancelText: '保留数据',
    })
    if (!final) return

    this.setData({ busyAction: 'clear', error: '' })
    try {
      await clearCarbyDayDataWithBackup(port, latestBackupFileStore)
      wx.showToast({ title: '本地数据已清空', icon: 'success' })
      setTimeout(() => wx.reLaunch({ url: '/pages/onboarding/index' }), 450)
    } catch (error) {
      this.setData({ error: error instanceof Error ? error.message : '清空失败，原数据已保留' })
    } finally {
      this.setData({ busyAction: '' })
    }
  },
})
