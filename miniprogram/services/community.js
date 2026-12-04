const request = require('./request')

module.exports = {
  topics: () => request.call('community', 'topics'),
  /** { topic, authorId, page, pageSize } */
  feed: (params) => request.call('community', 'feed', params || {}),
  detail: (id) => request.call('community', 'detail', { id }),
  /** { title, content, images, topics, placeId, petId } */
  publish: (params) => request.call('community', 'publish', params),
  like: (id) => request.call('community', 'like', { id }),
  favorite: (id) => request.call('community', 'favorite', { id }),
  comment: (id, content) => request.call('community', 'comment', { id, content })
}
