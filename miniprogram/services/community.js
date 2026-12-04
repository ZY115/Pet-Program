const request = require('./request')

module.exports = {
  topics: () => request.call('community', 'topics'),
  /** { topic, authorId, page, pageSize } */
  feed: (params) => request.call('community', 'feed', params || {}),
  detail: (id) => request.call('community', 'detail', { id })
}
