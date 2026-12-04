const request = require('./request')

module.exports = {
  me: () => request.call('user', 'me'),
  pets: () => request.call('user', 'pets')
}
