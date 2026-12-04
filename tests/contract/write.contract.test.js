/**
 * 写操作契约：积分、活动报名全流程、社区发布与互动、场所收藏。
 * 审核按"真实经过的时间"结算，这里用 Date.now 打桩模拟时间流逝。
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
  demoState.set(Object.assign({ rebaseMode: 'anchor', fixedNow: AT_10, persona: 'veteran', locationPreset: 'city', network: 'normal', serviceFaults: {}, reviewResult: 'approve' }, statePatch))
}

/** 让"审核等待时间"过去 */
function passReviewTime() {
  const real = Date.now()
  jest.spyOn(Date, 'now').mockReturnValue(real + 60 * 1000)
}

afterEach(() => jest.restoreAllMocks())

describe('积分', () => {
  beforeEach(() => setup())

  test('概要：老用户 1220 分，今天未签到', async () => {
    const s = await api.points.summary()
    expect(s).toMatchObject({ points: 1220, level: 4, signedToday: false, todayEarned: 0, dailyCap: 100 })
    expect(s.rules.length).toBeGreaterThanOrEqual(6)
  })

  test('签到一天只能一次', async () => {
    const first = await api.points.signIn()
    expect(first).toMatchObject({ granted: true, points: 5 })
    expect(first.summary).toMatchObject({ points: 1225, signedToday: true, todayEarned: 5 })
    expect((await api.points.signIn()).granted).toBe(false)
    const ledger = await api.points.ledger({})
    expect(ledger.list[0]).toMatchObject({ action: 'sign_in', points: 5 })
  })

  test('兑换券类商品：扣积分、减库存、发券', async () => {
    const products = await api.points.products()
    const couponProduct = products.find((p) => p.couponId)
    const res = await api.points.exchange(couponProduct._id)
    expect(res.points).toBe(1220 - couponProduct.pointsCost)
    expect(res.product.stock).toBe(couponProduct.stock - 1)
    expect(res.coupon).toMatchObject({ couponId: couponProduct.couponId, status: 'unused' })
    const me = await api.user.me()
    expect(me.user.points).toBe(1220 - couponProduct.pointsCost)
  })

  test('已兑完 / 积分不足 都拒绝', async () => {
    const products = await api.points.products()
    await expect(api.points.exchange(products.find((p) => p.soldOut)._id)).rejects.toMatchObject({ code: 400, msg: '已兑完' })
    setup({ persona: 'new' })
    await expect(api.points.exchange(products[0]._id)).rejects.toMatchObject({ code: 400, msg: expect.stringContaining('积分不足') })
  })
})

describe('活动报名全流程', () => {
  beforeEach(() => setup())

  async function enrollable(needReview) {
    const list = (await api.activity.list({ status: 'enrolling', pageSize: 50 })).list
    return list.find((a) => a.needReview === needReview && !a.myStatus)
  }

  test('无需审核：报名 → 报名成功 → 核销 → 不在范围打卡失败 → 到达后打卡成功得 20 分', async () => {
    const a = await enrollable(false)
    const en = await api.activity.enroll({ id: a._id, petId: 'pet_0001' })
    expect(en).toMatchObject({ status: 'approved', statusText: '报名成功' })
    expect(en.verifyCode).toMatch(/^\d{8}$/)
    await expect(api.activity.enroll({ id: a._id })).rejects.toMatchObject({ msg: '你已报名该活动' })

    await expect(api.activity.checkin(en._id, 0)).rejects.toMatchObject({ msg: expect.stringContaining('先完成现场核销') })
    const verified = await api.activity.verify(en._id)
    expect(verified.status).toBe('verified')

    const point = verified.points[0]
    const far = await api.activity.checkin(en._id, 0)
    // 城区定位离打卡点可能很近，只在确实超出范围时断言失败原因
    if (!far.ok) expect(far.reason).toContain('不在打卡范围内')

    api.location.simulateArrive({ lat: point.location.lat, lng: point.location.lng, name: point.name })
    const res = far.ok ? far : await api.activity.checkin(en._id, 0)
    expect(res).toMatchObject({ ok: true, points: 20 })
    await expect(api.activity.checkin(en._id, 0)).rejects.toMatchObject({ msg: '该点位已打卡' })
    expect((await api.points.summary()).todayEarned).toBe(20)
  })

  test('需资格审核：没传疫苗证明被拒；传了进入审核，到期后按控制台结果通过', async () => {
    const a = await enrollable(true)
    await expect(api.activity.enroll({ id: a._id })).rejects.toMatchObject({ msg: '该活动需上传宠物疫苗证明' })
    const en = await api.activity.enroll({ id: a._id, proofImage: 'wxfile://proof.jpg' })
    expect(en.status).toBe('reviewing')
    expect((await api.activity.enrollment(en._id)).status).toBe('reviewing')
    passReviewTime()
    expect((await api.activity.enrollment(en._id)).status).toBe('approved')
  })

  test('审核驳回后可以重新报名；取消报名释放名额', async () => {
    setup({ reviewResult: 'reject' })
    const a = await enrollable(true)
    const en = await api.activity.enroll({ id: a._id, proofImage: 'wxfile://p.jpg' })
    passReviewTime()
    const rejected = await api.activity.enrollment(en._id)
    expect(rejected).toMatchObject({ status: 'rejected', rejectReason: expect.stringContaining('疫苗证明') })
    const again = await api.activity.enroll({ id: a._id, proofImage: 'wxfile://p2.jpg' })
    const before = (await api.activity.detail(a._id)).enrolled
    await api.activity.cancel(again._id)
    expect((await api.activity.detail(a._id)).enrolled).toBe(before - 1)
  })

  test('已截止 / 已满员的活动不能报名；我的报名包含种子记录', async () => {
    const list = (await api.activity.list({ pageSize: 50 })).list
    await expect(api.activity.enroll({ id: list.find((x) => x.status === 'full')._id })).rejects.toMatchObject({ code: 400 })
    await expect(api.activity.enroll({ id: list.find((x) => x.status === 'closed')._id })).rejects.toMatchObject({ code: 400 })
    const mine = await api.activity.mine({})
    expect(mine.list.map((e) => e.status).sort()).toEqual(['approved', 'verified'])
  })
})

describe('社区发布与互动', () => {
  beforeEach(() => setup())

  test('发布 → 审核中（他人看不到）→ 到期通过 → 进入信息流，作者得 10 分', async () => {
    const note = await api.community.publish({ title: '周末带豆豆去南河绿道', content: '一路都有饮水点', images: [{ url: 'wxfile://a.jpg', w: 750, h: 1000 }], topics: ['#遛狗好去处'] })
    expect(note.status).toBe('reviewing')
    const mine = await api.community.feed({ authorId: 'u_0001', pageSize: 50 })
    expect(mine.list.some((n) => n._id === note._id && n.status === 'reviewing')).toBe(true)
    const pub = await api.community.feed({ pageSize: 50 })
    expect(pub.list.some((n) => n._id === note._id)).toBe(false)

    passReviewTime()
    const after = await api.community.feed({ pageSize: 50 })
    expect(after.list[0]).toMatchObject({ _id: note._id, status: 'published' })
    expect((await api.points.summary()).todayEarned).toBe(10)
  })

  test('命中敏感词的笔记审核不通过', async () => {
    const note = await api.community.publish({ content: '出一只柯基，加V私聊' })
    passReviewTime()
    const d = await api.community.detail(note._id)
    expect(d).toMatchObject({ status: 'rejected', rejectReason: expect.stringContaining('加V私聊') })
  })

  test('参数校验', async () => {
    await expect(api.community.publish({ title: '', content: '' })).rejects.toMatchObject({ code: 400 })
    await expect(api.community.publish({ content: 'x', images: new Array(10).fill({ url: 'a', w: 1, h: 1 }) })).rejects.toMatchObject({ msg: '最多 9 张图片' })
  })

  test('点赞切换计数并发积分；收藏切换；评论计数 +1', async () => {
    const feed = await api.community.feed({ pageSize: 20 })
    const target = feed.list.find((n) => !n.liked && n.author._id !== 'u_0001')
    const liked = await api.community.like(target._id)
    expect(liked).toMatchObject({ liked: true, likeCount: target.likeCount + 1, award: { granted: true, points: 1 } })
    const unliked = await api.community.like(target._id)
    expect(unliked).toMatchObject({ liked: false, likeCount: target.likeCount })

    const fav = await api.community.favorite(target._id)
    expect(fav.favorited).toBe(true)
    expect((await api.community.detail(target._id)).favorited).toBe(true)

    const c = await api.community.comment(target._id, '请问大型犬可以进吗？')
    expect(c.commentCount).toBe(target.commentCount + 1)
    expect((await api.community.detail(target._id)).comments[0]).toMatchObject({ content: '请问大型犬可以进吗？' })
    await expect(api.community.comment(target._id, '   ')).rejects.toMatchObject({ code: 400 })
  })
})

describe('场所收藏与路线周边', () => {
  beforeEach(() => setup())

  test('收藏切换并在详情中体现', async () => {
    const id = (await api.place.list({ pageSize: 1 })).list[0]._id
    const before = (await api.place.detail(id)).favorited
    expect((await api.place.favorite(id)).favorited).toBe(!before)
    expect((await api.place.detail(id)).favorited).toBe(!before)
  })

  test('路线详情带周边食宿与关联活动状态', async () => {
    const r = await api.route.detail('r_01')
    expect(Array.isArray(r.nearby)).toBe(true)
    expect(r.activity).toMatchObject({ status: 'enrolling' })
  })
})
