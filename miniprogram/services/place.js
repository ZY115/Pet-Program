const request = require('./request')
const location = require('./location')

async function withOrigin(params) {
  const loc = await location.getCurrent()
  return Object.assign({ origin: { lat: loc.lat, lng: loc.lng } }, params)
}

module.exports = {
  categories: () => request.call('place', 'categories'),
  /** { category, keyword, accessLevels, onlyOpen, bookable, sort, page, pageSize } */
  list: async (params) => request.call('place', 'list', await withOrigin(params || {})),
  /** 地图全部点位 { category, accessLevels } */
  markers: async (params) => request.call('place', 'markers', await withOrigin(params || {})),
  detail: async (id) => request.call('place', 'detail', await withOrigin({ id })),
  favorite: (id) => request.call('place', 'favorite', { id })
}
