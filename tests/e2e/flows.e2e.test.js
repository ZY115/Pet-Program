/**
 * 业务主链路 E2E（竞标演示的核心流程），对应需求原文第三～六节：
 *   路线详情 + 携宠路书、活动报名全流程、发布笔记与互动、积分签到与商城、百科分级与蓉城犬管入口。
 * 前置与运行方式见 smoke.e2e.test.js。
 */
const { createHarness, sleep } = require('./helpers')

const h = createHarness()
let mp

beforeAll(async () => {
  mp = await h.launch()
})

afterAll(async () => {
  await mp.restoreWxMethod('showModal').catch(() => {})
  await mp.restoreWxMethod('chooseMedia').catch(() => {})
  await h.close()
})

test('路线详情：轨迹地图与海拔就绪 → 一键生成携宠路书', async () => {
  await h.useState()
  const detail = await mp.reLaunch('/pkg-trip/pages/route-detail/route-detail?id=r_04')
  const d = await h.waitData(detail, (x) => x.routeStatus !== 'loading')
  expect(d.routeStatus).toBe('ok')
  expect(d.polyline[0].points.length).toBeGreaterThan(1)
  expect(d.route.elevation).toHaveLength(30)
  expect(d.route.timeline.some((t) => t.supplyText)).toBe(true)

  const book = await mp.reLaunch('/pkg-trip/pages/roadbook/roadbook?id=r_04')
  const b = await h.waitData(book, (x) => x.status !== 'loading', 15000)
  expect(b.status).toBe('ok')
  expect(b.poster).toBeTruthy()
})

test('活动：报名（上传疫苗证明）→ 资格审核 → 报名成功出码 → 核销 → 不在范围 → 模拟到达 → 打卡得 20 分', async () => {
  await h.useState()
  await mp.mockWxMethod('chooseMedia', { errMsg: 'chooseMedia:ok', tempFiles: [{ tempFilePath: '/assets/markers/park.png', size: 900 }] })
  await mp.mockWxMethod('showModal', { errMsg: 'showModal:ok', confirm: true, cancel: false })

  const detail = await mp.reLaunch('/pkg-order/pages/activity-detail/activity-detail?id=a_06')
  const a = await h.waitData(detail, (x) => x.activityStatus === 'ok')
  expect(a.activity.needReview).toBe(true)
  await h.callPage('openSheet')
  await h.callPage('chooseProof')
  await h.callPage('submit')
  await sleep(1500)

  const page = await mp.currentPage()
  expect(page.path).toBe('pkg-order/pages/enrollment/enrollment')
  expect((await h.waitData(page, (x) => x.enStatus === 'ok')).en.status).toBe('reviewing')
  const approved = await h.waitData(page, (x) => x.en && x.en.status === 'approved', 20000)
  expect(approved.en.qrText).toMatch(/^LSH-EN\|/)

  await h.callPage('simulateVerify')
  await h.waitData(page, (x) => x.en && x.en.status === 'verified')

  await h.callPage('checkin', { currentTarget: { dataset: { index: 0 } } })
  await sleep(800)
  let en = (await page.data()).en
  if (!en.points[0].checked) {
    // 第一次不在范围内：弹窗"模拟到达"（已打桩为确认）后再打卡
    await h.callPage('checkin', { currentTarget: { dataset: { index: 0 } } })
    en = (await h.waitData(page, (x) => x.en && x.en.points[0].checked)).en
  }
  expect(en.points[0].checked).toBe(true)

  const pts = await mp.reLaunch('/pkg-service/pages/points/points')
  const s = await h.waitData(pts, (x) => x.summaryStatus === 'ok')
  expect(s.summary.todayEarned).toBe(20)
})

test('宠友圈：发布（2 图 + 话题）→ 审核中仅自己可见 → 通过后置顶 → 点赞评论，共得 12 分', async () => {
  await h.useState()
  await mp.mockWxMethod('chooseMedia', {
    errMsg: 'chooseMedia:ok',
    type: 'image',
    tempFiles: [
      { tempFilePath: '/assets/markers/park.png', width: 56, height: 68 },
      { tempFilePath: '/assets/markers/pet_park.png', width: 56, height: 68 }
    ]
  })
  await mp.reLaunch('/pkg-community/pages/publish/publish')
  await sleep(1200)
  await mp.evaluate(() => {
    const p = getCurrentPages().pop()
    p.setData({ title: 'E2E：周末带豆豆去南河绿道', content: '一路都有饮水点。' })
    p.toggleTopic({ currentTarget: { dataset: { topic: p.data.topics[0] } } })
  })
  await h.callPage('addMedia')
  await h.callPage('submit')
  await sleep(1500)

  const page = await mp.currentPage()
  expect(page.path).toBe('pkg-community/pages/note-detail/note-detail')
  const n0 = await h.waitData(page, (x) => x.noteStatus === 'ok')
  expect(n0.note.status).toBe('reviewing')
  expect(n0.note.images).toHaveLength(2)
  await h.waitData(page, (x) => x.note && x.note.status === 'published', 20000)

  await h.callPage('like')
  await mp.evaluate(() => getCurrentPages().pop().setData({ draft: '下周一起去！' }))
  await h.callPage('send')
  const n1 = await h.waitData(page, (x) => x.note && x.note.commentCount === 1)
  expect(n1.note.liked).toBe(true)

  const feed = await mp.reLaunch('/pages/community/community')
  const f = await h.waitData(feed, (x) => x.status === 'ok')
  expect(f.left[0].title).toBe('E2E：周末带豆豆去南河绿道')

  const pts = await mp.reLaunch('/pkg-service/pages/points/points')
  const s = await h.waitData(pts, (x) => x.summaryStatus === 'ok')
  expect(s.summary.todayEarned).toBe(12) // 发布 10 + 点赞 1 + 评论 1
})

test('积分：签到一次 → 商城兑换券类商品扣 200 分', async () => {
  await h.useState()
  await mp.mockWxMethod('showModal', { errMsg: 'showModal:ok', confirm: true, cancel: false })
  const pts = await mp.reLaunch('/pkg-service/pages/points/points')
  await h.waitData(pts, (x) => x.summaryStatus === 'ok')
  await h.callPage('signIn')
  const s = await h.waitData(pts, (x) => x.summary && x.summary.signedToday)
  expect(s.summary.points).toBe(1225)

  const mall = await mp.reLaunch('/pkg-service/pages/mall/mall')
  await h.waitData(mall, (x) => x.productsStatus === 'ok')
  await h.callPage('exchange', { currentTarget: { dataset: { id: 'g_01' } } })
  await h.waitData(mall, (x) => x.points === 1025)
})

test('百科：按老年犬 + 大型犬筛选；文明宣导里的蓉城犬管入口可打开', async () => {
  await h.useState()
  const wiki = await mp.reLaunch('/pkg-service/pages/wiki/wiki?kind=wiki')
  await h.waitData(wiki, (x) => x.articlesStatus !== 'loading')
  await h.callPage('onStage', { currentTarget: { dataset: { value: 'senior' } } })
  await h.callPage('onSize', { currentTarget: { dataset: { value: 'large' } } })
  const w = await h.waitData(wiki, (x) => x.articlesStatus !== 'loading' && x.size === 'large')
  expect(['ok', 'empty']).toContain(w.articlesStatus)
  if (w.articlesStatus === 'ok') w.articles.list.forEach((a) => expect(a.stages).toContain('senior'))

  const civ = await mp.reLaunch('/pkg-service/pages/wiki/wiki?kind=civility')
  const c = await h.waitData(civ, (x) => x.articlesStatus === 'ok')
  const entry = c.articles.list.find((a) => a.externalLink)
  expect(entry).toBeTruthy()
  await h.callPage('openArticle', { currentTarget: { dataset: { id: entry._id } } })
  await sleep(1000)
  expect((await mp.currentPage()).path).toBe('pkg-service/pages/external/external')
})
