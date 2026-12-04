const request = require('./request')

module.exports = {
  /** { status, page, pageSize } */
  list: (params) => request.call('order', 'list', params || {}),
  detail: (id) => request.call('order', 'detail', { id })
}
