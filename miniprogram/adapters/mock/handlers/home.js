const place = require('./place')
const route = require('./route')
const activity = require('./activity')

module.exports = {
  /** 首页聚合接口：推荐路线、近期活动、附近场所、进行中的挑战 */
  overview(payload, ctx) {
    const routes = route.list({ pageSize: 3 }, ctx).list
    const activities = activity.list({ pageSize: 20 }, ctx).list.filter((a) => a.status === 'enrolling' || a.status === 'full').slice(0, 3)
    const nearby = place.list({ pageSize: 5, sort: 'distance' }, ctx).list
    const challenge = ctx.db.where('challenges', (c) => ctx.now >= c.startAt && ctx.now <= c.endAt)[0] || null
    return { routes, activities, nearby, challenge }
  }
}
