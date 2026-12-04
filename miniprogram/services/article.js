const request = require('./request')

module.exports = {
  /** { kind: wiki|policy|emergency|civility, stage, size, topic, keyword, page, pageSize } */
  list: (params) => request.call('article', 'list', params || {}),
  detail: (id) => request.call('article', 'detail', { id })
}
