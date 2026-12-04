/**
 * 活动：列表 / 详情 / 报名 / 资格审核 / 电子核销 / 点位打卡（需求原文第四节）
 */
const { paginate, notFound, requireUser, reviewDue, isReviewDue } = require('../helpers')
const { ApiError } = require('../../../utils/api-error')
const { activityStatus } = require('../../../utils/activity-status')
const { ACTIVITY_STATUS, ENROLL_STATUS } = require('../../../utils/labels')
const { distanceMeters, formatDistance } = require('../../../utils/geo')
const rules = require('../../../utils/points-rule')
const { award } = require('../award')

const ORDER = { enrolling: 0, full: 1, ongoing: 2, closed: 3, ended: 4 }
const ACTIVE = ['reviewing', 'approved', 'verified']

function placeBrief(ctx, id) {
  const p = ctx.db.get('places', id)
  return p ? { _id: p._id, name: p.name, location: p.location, address: p.address } : null
}

function decorate(a, ctx) {
  const place = placeBrief(ctx, a.placeId)
  const status = activityStatus(a, ctx.now)
  return Object.assign({}, a, {
    status,
    statusText: ACTIVITY_STATUS[status],
    placeName: place ? place.name : '',
    place,
    remaining: Math.max(0, a.capacity - a.enrolled)
  })
}

/** 审核到期则按演示控制台的"审核结果"出结果 */
function settle(en, ctx) {
  if (en.status === 'reviewing' && isReviewDue(en)) {
    if (ctx.reviewResult === 'approve') ctx.db.update('enrollments', en._id, { status: 'approved', reviewedAt: ctx.now })
    else ctx.db.update('enrollments', en._id, { status: 'rejected', reviewedAt: ctx.now, rejectReason: '疫苗证明不清晰，请重新上传（演示）' })
  }
  return en
}

function view(en, ctx) {
  settle(en, ctx)
  const a = ctx.db.get('activities', en.activityId)
  const pet = en.petId ? ctx.db.get('pets', en.petId) : null
  return Object.assign({}, en, {
    statusText: ENROLL_STATUS[en.status],
    activity: a ? decorate(a, ctx) : null,
    petName: pet ? pet.name : '',
    points: (a ? a.checkinPoints : []).map((pt, i) => Object.assign({ index: i, checked: en.checkedPoints.indexOf(i) >= 0 }, pt, { location: (placeBrief(ctx, pt.placeId) || {}).location || null })),
    checkinRadiusM: rules.RULES.activity_checkin.geoRadiusM
  })
}

function myEnrollment(ctx, activityId) {
  if (!ctx.user) return null
  const list = ctx.db
    .where('enrollments', (e) => e.userId === ctx.user._id && e.activityId === activityId && e.status !== 'cancelled')
    .sort((x, y) => y.createdAt - x.createdAt)
  return list.length ? view(list[0], ctx) : null
}

function getOwn(ctx, id) {
  const user = requireUser(ctx)
  const en = ctx.db.get('enrollments', id)
  if (!en || en.userId !== user._id) throw notFound('报名记录')
  return settle(en, ctx)
}

module.exports = {
  /** payload: { status, page, pageSize } */
  list(payload, ctx) {
    // 当前用户在每个活动上的最新报名状态（列表上显示"已报名 / 审核中"等）
    const mine = {}
    if (ctx.user) {
      ctx.db
        .where('enrollments', (e) => e.userId === ctx.user._id && e.status !== 'cancelled')
        .sort((x, y) => x.createdAt - y.createdAt)
        .forEach((e) => {
          mine[e.activityId] = settle(e, ctx).status
        })
    }
    let list = ctx.db.all('activities').map((a) => Object.assign(decorate(a, ctx), { myStatus: mine[a._id] || null, myStatusText: mine[a._id] ? ENROLL_STATUS[mine[a._id]] : '' }))
    if (payload.status && payload.status !== 'all') list = list.filter((a) => a.status === payload.status)
    list.sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.startAt - b.startAt)
    return paginate(list, payload.page, payload.pageSize || 10)
  },

  detail(payload, ctx) {
    const a = ctx.db.get('activities', payload.id)
    if (!a) throw notFound('活动')
    const d = decorate(a, ctx)
    d.checkinPoints = a.checkinPoints.map((pt) => Object.assign({}, pt, { location: (placeBrief(ctx, pt.placeId) || {}).location || null }))
    d.myEnrollment = myEnrollment(ctx, a._id)
    return d
  },

  /** 报名：{ id, petId, proofImage } */
  enroll(payload, ctx) {
    const user = requireUser(ctx)
    const a = ctx.db.get('activities', payload.id)
    if (!a) throw notFound('活动')
    const status = activityStatus(a, ctx.now)
    if (status !== 'enrolling') throw new ApiError(400, `活动${ACTIVITY_STATUS[status]}，无法报名`)
    const active = ctx.db.where('enrollments', (e) => e.userId === user._id && e.activityId === a._id && ACTIVE.indexOf(e.status) >= 0)
    if (active.length) throw new ApiError(400, '你已报名该活动')
    if (a.needReview && !payload.proofImage) throw new ApiError(400, '该活动需上传宠物疫苗证明')
    if (payload.petId) {
      const pet = ctx.db.get('pets', payload.petId)
      if (!pet || pet.ownerId !== user._id) throw new ApiError(400, '请选择你自己的宠物')
    }
    const en = ctx.db.insert('enrollments', {
      activityId: a._id,
      userId: user._id,
      petId: payload.petId || null,
      status: a.needReview ? 'reviewing' : 'approved',
      needReview: a.needReview,
      proofImage: payload.proofImage || null,
      rejectReason: '',
      payFen: a.priceFen,
      paid: a.priceFen > 0,
      verifyCode: String(10000000 + Math.floor(Math.random() * 89999999)),
      checkedPoints: [],
      reviewDueReal: a.needReview ? reviewDue() : null,
      reviewedAt: a.needReview ? null : ctx.now,
      verifiedAt: null,
      createdAt: ctx.now
    })
    ctx.db.update('activities', a._id, { enrolled: a.enrolled + 1 })
    return view(en, ctx)
  },

  mine(payload, ctx) {
    const user = requireUser(ctx)
    const list = ctx.db
      .where('enrollments', (e) => e.userId === user._id)
      .sort((x, y) => y.createdAt - x.createdAt)
      .map((e) => view(e, ctx))
    return paginate(list, payload.page, payload.pageSize || 20)
  },

  enrollment(payload, ctx) {
    return view(getOwn(ctx, payload.id), ctx)
  },

  cancel(payload, ctx) {
    const en = getOwn(ctx, payload.id)
    if (en.status !== 'reviewing' && en.status !== 'approved') throw new ApiError(400, `当前状态（${ENROLL_STATUS[en.status]}）不能取消`)
    ctx.db.update('enrollments', en._id, { status: 'cancelled' })
    const a = ctx.db.get('activities', en.activityId)
    if (a) ctx.db.update('activities', a._id, { enrolled: Math.max(0, a.enrolled - 1) })
    return view(en, ctx)
  },

  /** 电子核销（演示：现场工作人员扫码核销） */
  verify(payload, ctx) {
    const en = getOwn(ctx, payload.id)
    if (en.status !== 'approved') throw new ApiError(400, `当前状态（${ENROLL_STATUS[en.status]}）不能核销`)
    ctx.db.update('enrollments', en._id, { status: 'verified', verifiedAt: ctx.now })
    return view(en, ctx)
  },

  /**
   * 点位打卡：{ id, pointIndex, location }
   * 不在范围内返回 ok:false（不报错），便于界面展示距离与"模拟到达"。
   */
  checkin(payload, ctx) {
    const en = getOwn(ctx, payload.id)
    if (en.status !== 'verified') throw new ApiError(400, '请先完成现场核销，再到点位打卡')
    const a = ctx.db.get('activities', en.activityId)
    const point = a && a.checkinPoints[payload.pointIndex]
    if (!point) throw notFound('打卡点')
    if (en.checkedPoints.indexOf(payload.pointIndex) >= 0) throw new ApiError(400, '该点位已打卡')
    const place = ctx.db.get('places', point.placeId)
    const radius = rules.RULES.activity_checkin.geoRadiusM
    if (!payload.location) return { ok: false, reason: '未获取到定位，无法打卡', distance: null }
    const d = distanceMeters(payload.location, place.location)
    if (d > radius) return { ok: false, reason: `不在打卡范围内（距离 ${formatDistance(d)}，需在 ${radius}m 内）`, distance: d }

    ctx.db.update('enrollments', en._id, { checkedPoints: en.checkedPoints.concat(payload.pointIndex) })
    ctx.db.insert('checkins', { userId: ctx.user._id, placeId: place._id, category: place.category, source: 'activity', photo: null, createdAt: ctx.now })
    const result = award(ctx, 'activity_checkin', { userLocation: payload.location, targetLocation: place.location })
    return { ok: true, points: result.granted ? result.points : 0, reason: result.reason, enrollment: view(en, ctx) }
  }
}
