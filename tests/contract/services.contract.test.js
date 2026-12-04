/**
 * 接口契约测试：锁定 services 的入参与返回结构。
 * 现在对 mock 适配器跑；接入云函数后，同一套用例对 cloud 适配器再跑一遍，两边都通过才切换数据源。
 */
const seed = require('../../miniprogram/mock-data/index')

const AT_10 = seed.meta.anchor + 10 * 3600e3
let api
let demoState

function setup(statePatch) {
  global.__wxReset()
  jest.resetModules()
  demoState = require('../../miniprogram/utils/demo-state')
  require('../../miniprogram/adapters/mock/index').configure({ latency: false })
  api = require('../../miniprogram/services/index')
  // 数据日期与时钟都固定在锚点日：结果确定，不受运行当天影响
  demoState.set(Object.assign({ rebaseMode: 'anchor', fixedNow: AT_10, persona: 'veteran', locationPreset: 'city', network: 'normal', serviceFaults: {} }, statePatch))
}

const PAGE_SHAPE = { list: expect.any(Array), total: expect.any(Number), page: expect.any(Number), pageSize: expect.any(Number), hasMore: expect.any(Boolean) }

describe('place', () => {
  beforeEach(() => setup())

  test('list：分页结构 + 必备字段 + 按距离升序', async () => {
    const res = await api.place.list({ pageSize: 10 })
    expect(res).toMatchObject(PAGE_SHAPE)
    expect(res.total).toBe(59) // 60 个场所，1 个已下架
    res.list.forEach((p) =>
      expect(p).toMatchObject({ _id: expect.any(String), name: expect.any(String), category: expect.any(String), accessLevel: expect.any(String), distance: expect.any(Number), openStatus: { open: expect.any(Boolean), label: expect.any(String) } })
    )
    const ds = res.list.map((p) => p.distance)
    expect(ds).toEqual(ds.slice().sort((a, b) => a - b))
  })

  test('list：分类、关键词、准入等级筛选', async () => {
    const parks = await api.place.list({ category: 'park', pageSize: 50 })
    expect(parks.list.every((p) => p.category === 'park')).toBe(true)
    const kw = await api.place.list({ keyword: '平乐' })
    expect(kw.list.some((p) => p.name === '平乐古镇')).toBe(true)
    const allowed = await api.place.list({ accessLevels: ['allowed'], pageSize: 50 })
    expect(allowed.list.every((p) => p.accessLevel === 'allowed')).toBe(true)
  })

  test('detail：含准入、设施名称、营业时间文案', async () => {
    const d = await api.place.detail('p_001')
    expect(d.access).toMatchObject({ level: expect.any(String), species: expect.any(Array) })
    expect(d.facilities[0]).toMatchObject({ type: expect.any(String), name: expect.any(String), status: expect.any(String) })
    expect(typeof d.openHoursText).toBe('string')
  })

  test('detail：已下架场所返回 404', async () => {
    const offline = seed.places.find((p) => p.status === 'offline')
    await expect(api.place.detail(offline._id)).rejects.toMatchObject({ code: 404 })
  })

  test('markers：一次返回全部在线点位', async () => {
    expect(await api.place.markers({})).toHaveLength(59)
  })
})

describe('route', () => {
  beforeEach(() => setup())

  test('犬型与季节筛选', async () => {
    const small = await api.route.list({ size: 'small' })
    expect(small.list.every((r) => r.sizes.includes('small'))).toBe(true)
    const summer = await api.route.list({ season: 'summer' })
    expect(summer.list.some((r) => r.title.includes('夏夜'))).toBe(true)
    const winterHard = await api.route.list({ season: 'winter', difficulty: 'hard' })
    expect(winterHard.total).toBe(0)
  })

  test('detail：时间轴、海拔、关联场所', async () => {
    const r = await api.route.detail('r_01')
    expect(r.timeline.length).toBeGreaterThan(2)
    expect(r.elevation).toHaveLength(30)
    expect(Object.keys(r.places).length).toBeGreaterThan(0)
  })
})

describe('community', () => {
  beforeEach(() => setup())

  test('feed 只出已发布笔记，按时间倒序', async () => {
    const res = await api.community.feed({ pageSize: 50 })
    expect(res.list.every((n) => n.status === 'published')).toBe(true)
    const ts = res.list.map((n) => n.createdAt)
    expect(ts).toEqual(ts.slice().sort((a, b) => b - a))
  })

  test('作者本人能看到自己审核中 / 未通过的笔记', async () => {
    const mine = await api.community.feed({ authorId: 'u_0001', pageSize: 50 })
    expect(mine.list.some((n) => n.status === 'reviewing')).toBe(true)
    expect(mine.list.some((n) => n.status === 'rejected')).toBe(true)
  })

  test('他人审核中的笔记详情不可见', async () => {
    const other = seed.notes.find((n) => n.status === 'reviewing' && n.authorId !== 'u_0001')
    await expect(api.community.detail(other._id)).rejects.toMatchObject({ code: 404 })
  })
})

describe('user / order（身份与时间）', () => {
  test('老用户：订单 30 笔，覆盖全部状态', async () => {
    setup()
    const me = await api.user.me()
    const total = Object.values(me.stats.orderCounts).reduce((a, b) => a + b, 0)
    expect(total).toBe(30)
    expect(me.stats.petCount).toBe(3)
  })

  test('新用户：全部为空', async () => {
    setup({ persona: 'new' })
    const me = await api.user.me()
    expect(me.stats.petCount).toBe(0)
    expect(Object.values(me.stats.orderCounts).every((n) => n === 0)).toBe(true)
    expect((await api.order.list({})).total).toBe(0)
  })

  test('待支付订单超过截止时间后自动变为已取消', async () => {
    setup()
    expect((await api.order.list({ status: 'pending_pay' })).total).toBe(2)
    setup({ fixedNow: AT_10 + 3 * 86400e3 })
    expect((await api.order.list({ status: 'pending_pay' })).total).toBe(0)
    expect((await api.order.list({ status: 'cancelled' })).total).toBe(7)
  })
})

describe('activity', () => {
  test('锚点日五种状态都有', async () => {
    setup()
    const res = await api.activity.list({ pageSize: 50 })
    expect(new Set(res.list.map((a) => a.status))).toEqual(new Set(['enrolling', 'full', 'closed', 'ongoing', 'ended']))
  })
})

describe('home / article', () => {
  beforeEach(() => setup())

  test('首页聚合：3 条路线、最多 3 个可报名活动、5 个附近场所', async () => {
    const h = await api.home.overview()
    expect(h.routes).toHaveLength(3)
    expect(h.activities.length).toBeLessThanOrEqual(3)
    expect(h.activities.every((a) => a.status === 'enrolling' || a.status === 'full')).toBe(true)
    expect(h.nearby).toHaveLength(5)
    expect(h.challenge).toMatchObject({ title: expect.stringContaining('4.6') })
  })

  test('百科按犬龄筛选；文明宣导含"蓉城犬管"待确认入口', async () => {
    const senior = await api.article.list({ kind: 'wiki', stage: 'senior', pageSize: 50 })
    expect(senior.total).toBeGreaterThan(0)
    expect(senior.list.every((a) => a.stages.includes('senior'))).toBe(true)
    const civility = await api.article.list({ kind: 'civility' })
    expect(civility.list.some((a) => a.externalLink && a.externalLink.type === 'pending')).toBe(true)
    const detail = await api.article.detail(senior.list[0]._id)
    expect(detail.content[0].text).toContain('演示文本')
  })
})

describe('演示控制台：故障注入', () => {
  test('全局 500', async () => {
    setup({ network: 'error' })
    await expect(api.route.list({})).rejects.toMatchObject({ name: 'ApiError', code: 500 })
  })

  test('全局空数据', async () => {
    setup({ network: 'empty' })
    expect(await api.route.list({})).toMatchObject({ list: [], total: 0 })
  })

  test('只让 place 域超时，其余正常', async () => {
    setup({ serviceFaults: { place: 'timeout' } })
    await expect(api.place.list({})).rejects.toMatchObject({ code: 504 })
    expect((await api.route.list({})).total).toBeGreaterThan(0)
  })

  test('定位失败时回落到城区中心，仍可计算距离', async () => {
    setup({ locationPreset: 'fail' })
    const loc = await api.location.getCurrent()
    expect(loc).toMatchObject({ ok: false, lat: 30.4103, lng: 103.4644 })
    expect((await api.place.list({})).list[0].distance).toEqual(expect.any(Number))
  })

  test('真实定位被拒时回落', async () => {
    setup({ locationPreset: 'real' })
    const loc = await api.location.getCurrent()
    expect(loc).toMatchObject({ ok: false, source: 'fallback' })
  })

  test('云开发未配置时给出明确错误', async () => {
    setup({ dataSource: 'cloud' })
    global.wx.cloud = {}
    await expect(api.route.list({})).rejects.toMatchObject({ code: -2 })
  })
})
