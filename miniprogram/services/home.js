const request = require('./request')
const location = require('./location')

module.exports = {
  overview: async () => {
    const loc = await location.getCurrent()
    return request.call('home', 'overview', { origin: { lat: loc.lat, lng: loc.lng } })
  }
}
