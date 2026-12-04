const geo = require('../../../utils/geo')
const openHours = require('../../../utils/open-hours')
const { paginate, notFound, requireUser, toggleRelation } = require('../helpers')

function categoryMap(ctx) {
  const map = {}
  ctx.db.meta().categories.forEach((c) => {
    map[c.key] = c
  })
  return map
}

/** 列表用的精简字段 + 距离 + 营业状态 */
function summarize(place, ctx, cats) {
  const distance = ctx.origin ? geo.distanceMeters(ctx.origin, place.location) : null
  const cat = cats[place.category] || {}
  return {
    _id: place._id,
    name: place.name,
    category: place.category,
    categoryName: cat.name,
    categoryColor: cat.color,
    town: place.town,
    location: place.location,
    accessLevel: place.access.level,
    rating: place.rating,
    ratingCount: place.ratingCount,
    tags: place.tags,
    cover: place.images[0] || null,
    bookable: place.packages.length > 0,
    minPriceFen: place.packages.length ? Math.min.apply(null, place.packages.map((k) => k.priceFen)) : null,
    distance,
    distanceText: geo.formatDistance(distance),
    openStatus: openHours.isOpenAt(place.openHours, ctx.now)
  }
}

module.exports = {
  categories(payload, ctx) {
    const online = ctx.db.where('places', (p) => p.status === 'online')
    return ctx.db.meta().categories.map((c) => Object.assign({}, c, { count: online.filter((p) => p.category === c.key).length }))
  },

  /**
   * payload: { origin, category, keyword, accessLevels[], onlyOpen, bookable, sort: distance|rating|default, page, pageSize }
   */
  list(payload, ctx) {
    const cats = categoryMap(ctx)
    const kw = (payload.keyword || '').trim()
    let rows = ctx.db.where('places', (p) => p.status === 'online')
    if (payload.category && payload.category !== 'all') rows = rows.filter((p) => p.category === payload.category)
    if (kw) rows = rows.filter((p) => p.name.indexOf(kw) >= 0 || p.address.indexOf(kw) >= 0 || p.tags.some((t) => t.indexOf(kw) >= 0))
    if (payload.accessLevels && payload.accessLevels.length) rows = rows.filter((p) => payload.accessLevels.indexOf(p.access.level) >= 0)
    if (payload.bookable) rows = rows.filter((p) => p.packages.length > 0)
    if (payload.emergency24h) rows = rows.filter((p) => p.emergency24h)
    let list = rows.map((p) => summarize(p, ctx, cats))
    if (payload.onlyOpen) list = list.filter((p) => p.openStatus.open)
    const sort = payload.sort || (ctx.origin ? 'distance' : 'default')
    if (sort === 'distance' && ctx.origin) list.sort((a, b) => a.distance - b.distance)
    else if (sort === 'rating') list.sort((a, b) => b.rating - a.rating)
    return paginate(list, payload.page, payload.pageSize || 20)
  },

  /** 地图一次拿全部点位（字段更少） */
  markers(payload, ctx) {
    const cats = categoryMap(ctx)
    let rows = ctx.db.where('places', (p) => p.status === 'online')
    if (payload.category && payload.category !== 'all') rows = rows.filter((p) => p.category === payload.category)
    if (payload.accessLevels && payload.accessLevels.length) rows = rows.filter((p) => payload.accessLevels.indexOf(p.access.level) >= 0)
    return rows.map((p) => summarize(p, ctx, cats))
  },

  detail(payload, ctx) {
    const place = ctx.db.get('places', payload.id)
    if (!place || place.status !== 'online') throw notFound('场所')
    const cats = categoryMap(ctx)
    const facilityNames = {}
    ctx.db.meta().facilityTypes.forEach((f) => {
      facilityNames[f.key] = f.name
    })
    const favorited = ctx.user ? ctx.db.where('relations', (r) => r.userId === ctx.user._id && r.type === 'fav_place' && r.targetId === place._id).length > 0 : false
    return Object.assign({}, place, summarize(place, ctx, cats), {
      openHoursText: openHours.describe(place.openHours),
      facilities: place.facilities.map((f) => Object.assign({ name: facilityNames[f.type] || f.type }, f)),
      checkinCount: ctx.db.where('checkins', (c) => c.placeId === place._id).length,
      favorited
    })
  },

  favorite(payload, ctx) {
    requireUser(ctx)
    const place = ctx.db.get('places', payload.id)
    if (!place || place.status !== 'online') throw notFound('场所')
    return { favorited: toggleRelation(ctx, 'fav_place', place._id) }
  },

  summarize
}
