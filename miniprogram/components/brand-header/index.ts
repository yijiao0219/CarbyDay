interface BrandHeaderLayout {
  containerStyle: string
  rowStyle: string
}

const FALLBACK_ROW_HEIGHT_PX = 30
const FALLBACK_STATUS_GAP_PX = 6

function fallbackLayout(): BrandHeaderLayout {
  let statusBarHeight = 0

  try {
    statusBarHeight = wx.getWindowInfo().statusBarHeight || 0
  } catch {
    // CSS safe-area-inset-top remains the final fallback on older runtimes.
  }

  return {
    containerStyle: statusBarHeight
      ? `padding-top:${statusBarHeight + FALLBACK_STATUS_GAP_PX}px;padding-bottom:${FALLBACK_STATUS_GAP_PX}px;`
      : '',
    rowStyle: `height:${FALLBACK_ROW_HEIGHT_PX}px;`,
  }
}

function resolveLayout(): BrandHeaderLayout {
  try {
    const windowInfo = wx.getWindowInfo()
    const menuButton = wx.getMenuButtonBoundingClientRect()
    const statusBarHeight = windowInfo.statusBarHeight || 0
    const hasValidMenuButton = menuButton.top > 0 && menuButton.bottom > menuButton.top && menuButton.height > 0

    if (!hasValidMenuButton) return fallbackLayout()

    const naturalRowHeight = windowInfo.windowWidth * 60 / 750
    const rowHeight = Math.max(28, Math.min(34, naturalRowHeight))
    const rowTop = menuButton.top + (menuButton.height - rowHeight) / 2
    const systemGap = Math.max(menuButton.top - statusBarHeight, 4)
    const headerBottom = menuButton.bottom + systemGap
    const paddingBottom = Math.max(headerBottom - rowTop - rowHeight, 0)

    return {
      containerStyle: `padding-top:${rowTop.toFixed(2)}px;padding-bottom:${paddingBottom.toFixed(2)}px;`,
      rowStyle: `height:${rowHeight.toFixed(2)}px;`,
    }
  } catch {
    return fallbackLayout()
  }
}

Component({
  options: {
    styleIsolation: 'isolated',
  },
  data: {
    containerStyle: '',
    rowStyle: `height:${FALLBACK_ROW_HEIGHT_PX}px;`,
  },
  lifetimes: {
    attached() {
      this.syncLayout()
    },
  },
  pageLifetimes: {
    show() {
      this.syncLayout()
    },
    resize() {
      this.syncLayout()
    },
  },
  methods: {
    syncLayout() {
      this.setData(resolveLayout())
    },
  },
})
