/**
 * Mock 数据自检：唯一性、引用完整性、坐标范围、状态覆盖、边界样本是否齐全。
 * 改了 mock/generate.js 之后跑一遍，防止演示数据"缺角"。
 */
const d = require('../../miniprogram/mock-data/index')

const ids = (arr) => new Set(arr.map((x) => x._id))

test('各集合 _id 唯一', () => {
  Object.entries(d).forEach(([name, arr]) => {
    if (!Array.isArray(arr)) return
    expect({ name, size: ids(arr).size }).toEqual({ name, size: arr.length })
  })
})

test('引用完整：宠物主人、笔记作者、订单场所、评论笔记、活动场所都存在', () => {
  const users = ids(d.users)
  const places = ids(d.places)
  const notes = ids(d.notes)
  d.pets.forEach((p) => expect(users.has(p.ownerId)).toBe(true))
  d.notes.forEach((n) => expect(users.has(n.authorId)).toBe(true))
  d.orders.forEach((o) => expect(places.has(o.placeId)).toBe(true))
  d.comments.forEach((c) => expect(notes.has(c.noteId)).toBe(true))
  d.activities.forEach((a) => expect(places.has(a.placeId)).toBe(true))
  d.routes.forEach((r) => r.timeline.filter((t) => t.placeId).forEach((t) => expect(places.has(t.placeId)).toBe(true)))
})

test('坐标都在邛崃市域附近', () => {
  d.places.forEach((p) => {
    expect(p.location.lat).toBeGreaterThan(30.2)
    expect(p.location.lat).toBeLessThan(30.6)
    expect(p.location.lng).toBeGreaterThan(103.1)
    expect(p.location.lng).toBeLessThan(103.65)
  })
})

test('6 类场所齐全，准入 4 个等级都有样本', () => {
  const cats = new Set(d.places.map((p) => p.category))
  expect(cats.size).toBe(6)
  const levels = new Set(d.places.map((p) => p.access.level))
  expect([...levels].sort()).toEqual(['allowed', 'conditional', 'forbidden', 'outdoor_only'])
})

test('老用户订单覆盖全部 6 种状态', () => {
  const statuses = new Set(d.orders.filter((o) => o.userId === 'u_0001').map((o) => o.status))
  expect(statuses.size).toBe(6)
})

test('演示身份齐全，新用户没有任何关联数据', () => {
  Object.values(d.meta.personas).forEach((id) => expect(d.users.find((u) => u._id === id)).toBeDefined())
  expect(d.pets.filter((p) => p.ownerId === 'u_new')).toHaveLength(0)
  expect(d.orders.filter((o) => o.userId === 'u_new')).toHaveLength(0)
  expect(d.notes.filter((n) => n.authorId === 'u_new')).toHaveLength(0)
})

test('边界样本齐全', () => {
  expect(d.places.some((p) => p.name.length > 25)).toBe(true) // 超长名称
  expect(d.places.some((p) => p.images.length === 0)).toBe(true) // 无图
  expect(d.places.some((p) => p.ratingCount === 0)).toBe(true) // 0 评价
  expect(d.places.some((p) => p.status === 'offline')).toBe(true) // 已下架
  expect(d.places.some((p) => p.openHours.some((h) => h.close < h.open))).toBe(true) // 跨午夜
  expect(d.notes.some((n) => n.images.length === 9)).toBe(true)
  expect(d.notes.some((n) => n.sensitiveHits.length > 0)).toBe(true)
  expect(new Set(d.notes.map((n) => n.status))).toEqual(new Set(['published', 'reviewing', 'rejected', 'removed']))
  expect(d.activities.some((a) => a.enrolled >= a.capacity)).toBe(true) // 满员
  expect(d.coupons.some((c) => c.validTo < d.meta.anchor)).toBe(true) // 过期券
  expect(d.products.some((p) => p.stock === 0)).toBe(true) // 已兑完
})

test('路线 1 关联的是报名中的活动', () => {
  const a = d.activities.find((x) => x._id === d.routes[0].activityId)
  expect(a).toBeDefined()
  expect(a.enrollDeadline).toBeGreaterThan(d.meta.anchor)
})

test('种子数据里"已发生"的时间都早于锚点日 0 点（演示时新发布的内容排在最前）', () => {
  const PAST = ['createdAt', 'publishedAt', 'lostAt', 'receivedAt', 'paidAt', 'verifiedAt', 'cancelledAt', 'refundAppliedAt', 'refundedAt']
  const future = []
  Object.entries(d).forEach(([name, arr]) => {
    if (!Array.isArray(arr)) return
    arr.forEach((row) => PAST.forEach((k) => {
      if (typeof row[k] === 'number' && row[k] > d.meta.anchor) future.push(`${name}.${row._id}.${k}`)
    }))
  })
  expect(future).toEqual([])
})
