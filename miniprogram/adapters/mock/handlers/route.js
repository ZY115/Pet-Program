const { paginate, notFound } = require('../helpers')
const { activityStatus } = require('../../../utils/activity-status')
const place = require('./place')

function summarize(r) {
  return {
    _id: r._id,
    title: r.title,
    theme: r.theme,
    themeName: r.themeName,
    days: r.days,
    distanceKm: r.distanceKm,
    climbM: r.climbM,
    difficulty: r.difficulty,
    sizes: r.sizes,
    seasons: r.seasons,
    waterOk: r.waterOk,
    cover: r.cover,
    summary: r.summary,
    costTotalFen: r.cost.totalFen,
    favoriteCount: r.favoriteCount,
    stopCount: r.timeline.filter((t) => t.kind === 'spot').length
  }
}

module.exports = {
  /**
   * payload: { theme, days: 'half'|'1'|'2', difficulty, size, season, maxDistanceKm, page, pageSize }
   */
  list(payload, ctx) {
    let rows = ctx.db.all('routes')
    if (payload.theme && payload.theme !== 'all') rows = rows.filter((r) => r.theme === payload.theme)
    if (payload.days === 'half') rows = rows.filter((r) => r.days < 1)
    else if (payload.days === '1') rows = rows.filter((r) => r.days === 1)
    else if (payload.days === '2') rows = rows.filter((r) => r.days >= 2)
    if (payload.difficulty && payload.difficulty !== 'all') rows = rows.filter((r) => r.difficulty === payload.difficulty)
    if (payload.size && payload.size !== 'all') rows = rows.filter((r) => r.sizes.indexOf(payload.size) >= 0)
    if (payload.season && payload.season !== 'all') rows = rows.filter((r) => r.seasons.indexOf(payload.season) >= 0)
    if (payload.maxDistanceKm) rows = rows.filter((r) => r.distanceKm <= payload.maxDistanceKm)
    const list = rows.slice().sort((a, b) => b.favoriteCount - a.favoriteCount).map(summarize)
    return paginate(list, payload.page, payload.pageSize || 20)
  },

  detail(payload, ctx) {
    const r = ctx.db.get('routes', payload.id)
    if (!r) throw notFound('路线')
    const placeMap = {}
    r.timeline.forEach((t) => {
      if (t.placeId) {
        const p = ctx.db.get('places', t.placeId)
        if (p) placeMap[p._id] = { _id: p._id, name: p.name, accessLevel: p.access.level, location: p.location }
      }
    })
    const activity = r.activityId ? ctx.db.get('activities', r.activityId) : null
    const cats = {}
    ctx.db.meta().categories.forEach((c) => {
      cats[c.key] = c
    })
    const nearby = r.nearbyPlaceIds
      .map((id) => ctx.db.get('places', id))
      .filter((p) => p && p.status === 'online')
      .map((p) => place.summarize(p, ctx, cats))
    return Object.assign({}, r, {
      places: placeMap,
      nearby,
      activity: activity
        ? { _id: activity._id, title: activity.title, startAt: activity.startAt, status: activityStatus(activity, ctx.now), priceFen: activity.priceFen }
        : null
    })
  },

  summarize
}
