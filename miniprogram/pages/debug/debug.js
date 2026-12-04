/**
 * 演示控制台：切换数据源、身份、定位、时间、网络故障、审核结果，查看构建信息、重置数据。
 * 仅开发版 / 体验版可进入（"我的"页连点版本号 5 次）。改完点"应用并重启"生效。
 */
const env = require('../../config/env')
const demoState = require('../../utils/demo-state')
const mockDb = require('../../adapters/mock/db')
const { date } = require('../../utils/format')

const DOMAINS = ['home', 'place', 'route', 'community', 'user', 'order', 'activity', 'article']
const GROUP_TITLES = {
  dataSource: '数据源',
  persona: '演示身份',
  locationPreset: '定位',
  network: '网络与故障（全局）',
  reviewResult: '内容 / 报名审核结果',
  rebaseMode: '数据日期基准'
}

function pad(n) {
  return n < 10 ? `0${n}` : `${n}`
}

Page({
  data: {
    enabled: env.demoToolsEnabled,
    groups: [],
    state: {},
    faultRange: [],
    faultRows: [],
    fixed: false,
    fixedDate: '',
    fixedTime: '10:00',
    info: [],
    dirty: false
  },

  onLoad() {
    if (!env.demoToolsEnabled) return
    this.refresh()
  },

  refresh() {
    const state = demoState.get()
    const groups = Object.keys(GROUP_TITLES).map((key) => ({ key, title: GROUP_TITLES[key], options: demoState.OPTIONS[key] }))
    const faultRange = [{ value: '', label: '跟随全局' }].concat(demoState.OPTIONS.network)
    const faults = state.serviceFaults || {}
    const faultRows = DOMAINS.map((d) => {
      const idx = Math.max(0, faultRange.findIndex((o) => o.value === (faults[d] || '')))
      return { domain: d, index: idx, label: faultRange[idx].label }
    })
    const meta = mockDb.meta()
    let storage = {}
    try {
      storage = wx.getStorageInfoSync()
    } catch (e) {
      storage = {}
    }
    const account = wx.getAccountInfoSync().miniProgram
    const b = env.buildInfo
    const fixedTs = state.fixedNow
    this.setData({
      state,
      groups,
      faultRange,
      faultRows,
      fixed: typeof fixedTs === 'number',
      fixedDate: date(fixedTs || meta.anchor, 'YYYY-MM-DD'),
      fixedTime: fixedTs ? date(fixedTs, 'HH:mm') : this.data.fixedTime,
      info: [
        ['环境', account.envVersion],
        ['AppID', account.appId],
        ['版本', `${b.version}（${b.commit}）`],
        ['构建时间', b.buildTime || '本地编译'],
        ['Mock 锚点日', meta.anchorLabel],
        ['当前时间', fixedTs ? `${date(fixedTs)}（已固定）` : '真实时间'],
        ['本地存储', storage.currentSize !== undefined ? `${storage.currentSize} KB / ${storage.limitSize} KB` : '-']
      ].map((r) => ({ k: r[0], v: r[1] }))
    })
  },

  update(patch) {
    demoState.set(patch)
    this.setData({ dirty: true })
    this.refresh()
  },

  onOption(e) {
    const { key, value } = e.currentTarget.dataset
    if (key === 'dataSource' && value === 'cloud' && !env.cloudEnvId) {
      wx.showModal({ title: '云开发未开通', content: '第二阶段开通云开发并填写 config/env.js 的 cloudEnvId 后才可切换。', showCancel: false })
      return
    }
    this.update({ [key]: value })
  },

  onFault(e) {
    const domain = e.currentTarget.dataset.domain
    const opt = this.data.faultRange[Number(e.detail.value)]
    const faults = Object.assign({}, demoState.get().serviceFaults)
    if (opt.value) faults[domain] = opt.value
    else delete faults[domain]
    this.update({ serviceFaults: faults })
  },

  toggleFixed(e) {
    if (e.detail.value) this.applyFixed(this.data.fixedDate, this.data.fixedTime)
    else this.update({ fixedNow: null })
  },

  onDate(e) {
    this.setData({ fixedDate: e.detail.value })
    if (this.data.fixed) this.applyFixed(e.detail.value, this.data.fixedTime)
  },

  onTime(e) {
    this.setData({ fixedTime: e.detail.value })
    if (this.data.fixed) this.applyFixed(this.data.fixedDate, e.detail.value)
  },

  applyFixed(day, time) {
    const ts = Date.parse(`${day}T${time}:00+08:00`)
    if (!isNaN(ts)) this.update({ fixedNow: ts })
  },

  /** E2E 基准：数据日期固定在锚点日 + 时钟固定到锚点日 10:00（北京时间），结果与种子完全一致 */
  fixToAnchor() {
    const anchor = mockDb.meta().anchor
    const d = new Date(anchor + 8 * 3600e3)
    const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
    this.setData({ fixedDate: day, fixedTime: '10:00' })
    this.update({ rebaseMode: 'anchor', fixedNow: anchor + 10 * 3600e3 })
  },

  copyInfo() {
    const text = this.data.info.map((r) => `${r.k}：${r.v}`).join('\n') + `\n状态：${JSON.stringify(demoState.get())}`
    wx.setClipboardData({ data: text })
  },

  resetData() {
    wx.showModal({
      title: '重置 Mock 数据',
      content: '清空本机上所有演示操作（下单、发布、点赞等），恢复到种子数据。',
      confirmColor: '#E5484D',
      success: (res) => {
        if (!res.confirm) return
        const n = mockDb.resetAll()
        wx.showToast({ title: `已清空 ${n} 个集合`, icon: 'none' })
        this.setData({ dirty: true })
        this.refresh()
      }
    })
  },

  resetSettings() {
    demoState.reset()
    this.setData({ dirty: true })
    this.refresh()
  },

  relaunch() {
    wx.reLaunch({ url: '/pages/index/index' })
  }
})
