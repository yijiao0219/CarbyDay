const ROUTES: Record<string, string> = {
  today: '/pages/today/index',
  plan: '/pages/plan/index',
  history: '/pages/history/index',
  mine: '/pages/mine/index',
}

Component({
  options: {
    styleIsolation: 'apply-shared',
  },
  properties: {
    current: { type: String, value: 'today' },
  },
  methods: {
    navigate(event: { currentTarget: { dataset: { page: string } } }) {
      const page = event.currentTarget.dataset.page
      if (!ROUTES[page] || page === this.data.current) return
      wx.redirectTo({ url: ROUTES[page] })
    },
  },
})
