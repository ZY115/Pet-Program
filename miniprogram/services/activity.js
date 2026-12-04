const request = require('./request')

module.exports = {
  /** { status, page, pageSize } */
  list: (params) => request.call('activity', 'list', params || {}),
  detail: (id) => request.call('activity', 'detail', { id })
}
