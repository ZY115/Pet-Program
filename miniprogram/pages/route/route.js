const api = require('../../services/index')
const { load, comingSoon } = require('../../utils/loader')
const { syncTabBar } = require('../../utils/tabbar')
const { price } = require('../../utils/format')
const { DIFFICULTY, SIZE, SEASON } = require('../../utils/labels')

const GROUPS = [
  { key: 'theme', options: [['all', '全部主题'], ['half_day', '半日撒欢'], ['one_day', '携宠一日游'], ['weekend', '周末微度假'], ['rural', '携宠游乡村']] },
  { key: 'size', options: [['all', '不限犬型'], ['small', '小型犬'], ['medium', '中型犬'], ['large', '大型犬']] },
  { key: 'difficulty', options: [['all', '不限难度'], ['easy', '轻松'], ['medium', '适中'], ['hard', '较难']] },
  { key: 'season', options: [['all', '不限季节'], ['spring', '春'], ['summer', '夏'], ['autumn', '秋'], ['winter', '冬']] }
].map((g) => ({ key: g.key, options: g.options.map((o) => ({ value: o[0], label: o[1] })) }))

function daysText(d) {
  if (d < 1) return '半天'
  return `${d} 天`
}

Page({
  data: {
    groups: GROUPS,
    filters: { theme: 'all', size: 'all', difficulty: 'all', season: 'all' },
    routes: null,
    routesStatus: 'loading',
    routesError: ''
  },

  onLoad() {
    this.load()
  },

  onShow() {
    syncTabBar(this, 2)
  },

  async onPullDownRefresh() {
    await this.load()
    wx.stopPullDownRefresh()
  },

  load() {
    return load(this, 'routes', async () => {
      const res = await api.route.list(this.data.filters)
      res.list = res.list.map((r) =>
        Object.assign(r, {
          metaText: `${r.distanceKm}km · 爬升 ${r.climbM}m · ${DIFFICULTY[r.difficulty]} · ${daysText(r.days)}`,
          sizeText: r.sizes.length === 3 ? '大中小型犬均可' : r.sizes.map((s) => SIZE[s]).join('、'),
          seasonText: r.seasons.length === 4 ? '四季皆宜' : r.seasons.map((s) => SEASON[s]).join('/') + '季',
          costText: price(r.costTotalFen, { zero: '基本免费' })
        })
      )
      return res
    })
  },

  onFilter(e) {
    const { key, value } = e.currentTarget.dataset
    this.setData({ [`filters.${key}`]: value })
    this.load()
  },

  openRoute(e) {
    wx.navigateTo({ url: `/pkg-trip/pages/route-detail/route-detail?id=${e.currentTarget.dataset.id}` })
  },

  openPlanner() {
    comingSoon('智能行程生成')
  }
})
