/**
 * 业务规则单测：距离、营业时间、准入匹配、积分、优惠券、订单状态机、活动状态、格式化。
 * 这些规则前后端共用，是最值得用单测锁死的部分。
 */
const geo = require('../../miniprogram/utils/geo')
const { isOpenAt, describe: describeHours } = require('../../miniprogram/utils/open-hours')
const { matchAccess } = require('../../miniprogram/utils/access-match')
const points = require('../../miniprogram/utils/points-rule')
const coupon = require('../../miniprogram/utils/coupon-calc')
const fsm = require('../../miniprogram/utils/order-fsm')
const { activityStatus } = require('../../miniprogram/utils/activity-status')
const format = require('../../miniprogram/utils/format')

/** 北京时间构造时间戳：cst('2026-12-15 10:00') */
const cst = (s) => Date.parse(s.replace(' ', 'T') + ':00+08:00')
const CITY = { lat: 30.4103, lng: 103.4644 }

describe('geo', () => {
  test('邛崃城区到平乐古镇约 16km', () => {
    const d = geo.distanceMeters(CITY, { lat: 30.343, lng: 103.336 })
    expect(d).toBeGreaterThan(14000)
    expect(d).toBeLessThan(16500)
  })
  test('formatDistance 分段', () => {
    expect(geo.formatDistance(350.4)).toBe('350m')
    expect(geo.formatDistance(2345)).toBe('2.3km')
    expect(geo.formatDistance(18400)).toBe('18km')
    expect(geo.formatDistance(null)).toBe('')
  })
  test('withinRadius', () => {
    expect(geo.withinRadius(CITY, { lat: 30.4130, lng: 103.4644 }, 500)).toBe(true)
    expect(geo.withinRadius(CITY, { lat: 30.4200, lng: 103.4644 }, 500)).toBe(false)
  })
})

describe('open-hours（按北京时间，与设备时区无关）', () => {
  const daily = [{ days: [1, 2, 3, 4, 5, 6, 7], open: '09:00', close: '18:00' }]
  // 2026-12-15 是周二
  test('营业中 / 未开门 / 已打烊', () => {
    expect(isOpenAt(daily, cst('2026-12-15 10:00')).open).toBe(true)
    expect(isOpenAt(daily, cst('2026-12-15 08:00')).label).toBe('未营业 · 09:00 开门')
    expect(isOpenAt(daily, cst('2026-12-15 18:00')).label).toBe('已打烊')
  })
  test('周一闭园', () => {
    const tueToSun = [{ days: [2, 3, 4, 5, 6, 7], open: '09:00', close: '18:00' }]
    expect(isOpenAt(tueToSun, cst('2026-12-14 10:00')).label).toBe('今日休息')
  })
  test('跨午夜营业 17:00–02:00', () => {
    const night = [{ days: [1, 2, 3, 4, 5, 6, 7], open: '17:00', close: '02:00' }]
    expect(isOpenAt(night, cst('2026-12-15 23:30')).open).toBe(true)
    expect(isOpenAt(night, cst('2026-12-16 01:30')).open).toBe(true)
    expect(isOpenAt(night, cst('2026-12-16 03:00')).open).toBe(false)
  })
  test('午市 + 晚市两段', () => {
    const two = [
      { days: [1, 2, 3, 4, 5, 6, 7], open: '11:00', close: '14:00' },
      { days: [1, 2, 3, 4, 5, 6, 7], open: '17:00', close: '21:30' }
    ]
    expect(isOpenAt(two, cst('2026-12-15 15:00')).label).toBe('未营业 · 17:00 开门')
  })
  test('24 小时与描述文案', () => {
    const allDay = [{ days: [1, 2, 3, 4, 5, 6, 7], open: '00:00', close: '24:00' }]
    expect(isOpenAt(allDay, cst('2026-12-15 03:00')).label).toBe('24 小时开放')
    expect(describeHours(allDay)).toBe('全天 24 小时')
    expect(describeHours([{ days: [2, 3, 4, 5, 6, 7], open: '09:00', close: '18:00' }])).toBe('周二至周日 09:00–18:00')
  })
})

describe('access-match 准入匹配', () => {
  const corgi = { name: '豆豆', species: 'dog', size: 'small', weightKg: 11, shoulderCm: 28 }
  const golden = { name: '大黄', species: 'dog', size: 'large', weightKg: 32, shoulderCm: 58 }
  const cat = { name: '年糕', species: 'cat', size: null, weightKg: 4.5 }
  const homestay = { level: 'conditional', species: ['dog', 'cat'], sizes: ['small', 'medium'], maxWeightKg: 15, maxShoulderCm: 50, cleaningFeeFen: 5000, reservation: 'required', leashRequired: true, notes: '' }

  test('小型犬可进入有条件场所，并提示清洁费与预约', () => {
    const r = matchAccess(homestay, corgi)
    expect(r.verdict).toBe('limited')
    expect(r.tips).toEqual(expect.arrayContaining(['需提前预约', '收取清洁费 ¥50']))
  })
  test('大型犬：犬型、体重、肩高三条原因都列出', () => {
    const r = matchAccess(homestay, golden)
    expect(r.verdict).toBe('denied')
    expect(r.reasons).toHaveLength(3)
  })
  test('只接待狗的场所拒绝猫', () => {
    const r = matchAccess(Object.assign({}, homestay, { species: ['dog'] }), cat)
    expect(r.verdict).toBe('denied')
    expect(r.reasons[0]).toContain('猫咪')
  })
  test('不可携宠 / 无宠物档案 / 无准入信息', () => {
    expect(matchAccess({ level: 'forbidden' }, corgi).verdict).toBe('denied')
    expect(matchAccess({ level: 'allowed', species: ['dog'] }, null).verdict).toBe('ok')
    expect(matchAccess(homestay, null).verdict).toBe('limited')
    expect(matchAccess(null, corgi).verdict).toBe('unknown')
  })
})

describe('points-rule 积分规则', () => {
  test('签到每天一次', () => {
    expect(points.evaluate('sign_in', { todayEntries: [] })).toEqual({ granted: true, points: 5, reason: '' })
    expect(points.evaluate('sign_in', { todayEntries: [{ action: 'sign_in', points: 5 }] }).granted).toBe(false)
  })
  test('发布动态每天最多 3 次', () => {
    const three = Array(3).fill({ action: 'publish_note', points: 10 })
    expect(points.evaluate('publish_note', { todayEntries: three }).reason).toContain('3 次上限')
  })
  test('每日 100 分封顶：不足时只给剩余分', () => {
    const today = [{ action: 'merchant_verify', points: 50 }, { action: 'activity_checkin', points: 20 }, { action: 'activity_checkin', points: 20 }]
    const r = points.evaluate('publish_note', { todayEntries: today })
    expect(r).toMatchObject({ granted: true, points: 10 })
    const full = today.concat([{ action: 'publish_note', points: 10 }])
    expect(points.evaluate('sign_in', { todayEntries: full }).granted).toBe(false)
  })
  test('活动打卡需在 500m 内', () => {
    const target = CITY
    expect(points.evaluate('activity_checkin', { todayEntries: [], userLocation: { lat: 30.4120, lng: 103.4644 }, targetLocation: target }).granted).toBe(true)
    const far = points.evaluate('activity_checkin', { todayEntries: [], userLocation: { lat: 30.43, lng: 103.4644 }, targetLocation: target })
    expect(far.granted).toBe(false)
    expect(far.reason).toContain('不在打卡范围内')
    expect(points.evaluate('activity_checkin', { todayEntries: [], targetLocation: target }).reason).toContain('未获取到定位')
  })
  test('核销积分：每 10 元 1 分，单日最多 50 分', () => {
    expect(points.evaluate('merchant_verify', { todayEntries: [], amountFen: 32800 }).points).toBe(32)
    expect(points.evaluate('merchant_verify', { todayEntries: [{ action: 'merchant_verify', points: 45 }], amountFen: 32800 }).points).toBe(5)
  })
  test('未知行为', () => {
    expect(points.evaluate('hack', {}).granted).toBe(false)
  })
})

describe('coupon-calc 优惠券', () => {
  const now = cst('2026-12-15 10:00')
  const base = { validFrom: now - 86400e3, validTo: now + 86400e3, scope: { categories: null, orderTypes: null } }
  const fr = Object.assign({ _id: 'fr', type: 'full_reduction', thresholdFen: 10000, amountFen: 2000 }, base)
  const disc = Object.assign({ _id: 'd', type: 'discount', rate: 0.85, maxOffFen: 3000 }, base)
  const free = Object.assign({ _id: 'n', type: 'no_threshold', amountFen: 500 }, base)
  const ctx = (amountFen, extra) => Object.assign({ amountFen, category: 'pet_park', orderType: 'booking', now }, extra)

  test('满减门槛', () => {
    expect(coupon.checkUsable(fr, null, ctx(9999)).reason).toBe('差 ¥0.01 可用')
    expect(coupon.calcDiscount(fr, 10000)).toBe(2000)
  })
  test('折扣封顶', () => {
    expect(coupon.calcDiscount(disc, 10000)).toBe(1500)
    expect(coupon.calcDiscount(disc, 50000)).toBe(3000)
  })
  test('抵扣后至少付 1 分', () => {
    expect(coupon.calcDiscount(free, 300)).toBe(299)
  })
  test('过期 / 未开始 / 已使用 / 适用范围', () => {
    expect(coupon.checkUsable(Object.assign({}, fr, { validTo: now - 1 }), null, ctx(20000)).reason).toBe('已过期')
    expect(coupon.checkUsable(Object.assign({}, fr, { validFrom: now + 1 }), null, ctx(20000)).reason).toBe('未到使用时间')
    expect(coupon.checkUsable(fr, { status: 'used' }, ctx(20000)).reason).toBe('已使用')
    const scoped = Object.assign({}, fr, { scope: { categories: ['medical'], orderTypes: null } })
    expect(coupon.checkUsable(scoped, null, ctx(20000)).reason).toBe('不适用于该场所')
  })
  test('自动选最优券', () => {
    const best = coupon.pickBest([{ coupon: fr }, { coupon: disc }, { coupon: free }], ctx(12000))
    expect(best.coupon._id).toBe('fr')
    expect(best.discountFen).toBe(2000)
    expect(coupon.pickBest([{ coupon: fr }], ctx(100))).toBeNull()
  })
  test('即将过期', () => {
    expect(coupon.isExpiringSoon(base, now, 3)).toBe(true)
    expect(coupon.isExpiringSoon(Object.assign({}, base, { validTo: now + 10 * 86400e3 }), now, 3)).toBe(false)
  })
})

describe('order-fsm 订单状态机', () => {
  test('主流程', () => {
    expect(fsm.next('pending_pay', 'pay')).toBe('paid')
    expect(fsm.next('paid', 'verify')).toBe('verified')
    expect(fsm.next('paid', 'apply_refund')).toBe('refunding')
    expect(fsm.next('refunding', 'approve_refund')).toBe('refunded')
    expect(fsm.next('refunding', 'reject_refund')).toBe('paid')
  })
  test('非法流转抛错', () => {
    expect(() => fsm.next('verified', 'apply_refund')).toThrow(/不允许/)
    expect(() => fsm.next('cancelled', 'pay')).toThrow()
  })
  test('每个状态都有按钮定义，终态无流转', () => {
    Object.keys(fsm.STATES).forEach((s) => expect(Array.isArray(fsm.userActions(s))).toBe(true))
    expect(Object.keys(fsm.TRANSITIONS.refunded)).toHaveLength(0)
  })
  test('支付超时', () => {
    const o = { status: 'pending_pay', payDeadlineAt: 1000 }
    expect(fsm.isPayExpired(o, 999)).toBe(false)
    expect(fsm.isPayExpired(o, 1001)).toBe(true)
    expect(fsm.isPayExpired(Object.assign({}, o, { status: 'paid' }), 1001)).toBe(false)
  })
})

describe('activity-status', () => {
  const a = { startAt: 1000, endAt: 2000, enrollDeadline: 900, capacity: 10, enrolled: 3 }
  test('五种状态', () => {
    expect(activityStatus(a, 800)).toBe('enrolling')
    expect(activityStatus(Object.assign({}, a, { enrolled: 10 }), 800)).toBe('full')
    expect(activityStatus(a, 950)).toBe('closed')
    expect(activityStatus(a, 1500)).toBe('ongoing')
    expect(activityStatus(a, 2001)).toBe('ended')
  })
})

describe('format', () => {
  test('金额', () => {
    expect(format.price(3990)).toBe('¥39.9')
    expect(format.price(3905)).toBe('¥39.05')
    expect(format.price(32800)).toBe('¥328')
    expect(format.price(0)).toBe('免费')
  })
  test('日期按北京时间', () => {
    expect(format.date(cst('2026-12-15 09:05'), 'YYYY-MM-DD HH:mm')).toBe('2026-12-15 09:05')
  })
  test('相对时间', () => {
    const now = cst('2026-12-15 10:00')
    expect(format.relative(now - 30e3, now)).toBe('刚刚')
    expect(format.relative(now - 5 * 60e3, now)).toBe('5 分钟前')
    expect(format.relative(now - 3 * 3600e3, now)).toBe('3 小时前')
    expect(format.relative(cst('2026-12-14 20:00'), now)).toBe('昨天')
    expect(format.relative(cst('2026-12-01 20:00'), now)).toBe('12-01')
  })
  test('计数', () => {
    expect(format.count(12800)).toBe('1.3w')
    expect(format.count(999)).toBe('999')
  })
})
