const request = require('./request')

module.exports = {
  summary: () => request.call('points', 'summary'),
  ledger: (params) => request.call('points', 'ledger', params || {}),
  signIn: () => request.call('points', 'signIn'),
  products: () => request.call('points', 'products'),
  exchange: (id) => request.call('points', 'exchange', { id })
}
