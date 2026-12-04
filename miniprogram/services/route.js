const request = require('./request')

module.exports = {
  /** { theme, days: half|1|2, difficulty, size, season, maxDistanceKm, page, pageSize } */
  list: (params) => request.call('route', 'list', params || {}),
  detail: (id) => request.call('route', 'detail', { id })
}
