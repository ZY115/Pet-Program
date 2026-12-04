const { paginate, notFound } = require('../helpers')
const { activityStatus } = require('../../../utils/activity-status')

const ORDER = { enrolling: 0, full: 1, ongoing: 2, closed: 3, ended: 4 }

function decorate(a, ctx) {
  const place = ctx.db.get('places', a.placeId)
  return Object.assign({}, a, {
    status: activityStatus(a, ctx.now),
    placeName: place ? place.name : '',
    remaining: Math.max(0, a.capacity - a.enrolled)
  })
}

module.exports = {
  /** payload: { status, page, pageSize } */
  list(payload, ctx) {
    let list = ctx.db.all('activities').map((a) => decorate(a, ctx))
    if (payload.status && payload.status !== 'all') list = list.filter((a) => a.status === payload.status)
    list.sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.startAt - b.startAt)
    return paginate(list, payload.page, payload.pageSize || 10)
  },

  detail(payload, ctx) {
    const a = ctx.db.get('activities', payload.id)
    if (!a) throw notFound('活动')
    return decorate(a, ctx)
  }
}
