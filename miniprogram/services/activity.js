const request = require('./request')
const location = require('./location')

module.exports = {
  /** { status, page, pageSize } */
  list: (params) => request.call('activity', 'list', params || {}),
  detail: (id) => request.call('activity', 'detail', { id }),
  /** 报名：{ id, petId, proofImage } */
  enroll: (params) => request.call('activity', 'enroll', params),
  mine: (params) => request.call('activity', 'mine', params || {}),
  enrollment: (id) => request.call('activity', 'enrollment', { id }),
  cancel: (id) => request.call('activity', 'cancel', { id }),
  /** 演示：模拟现场工作人员扫码核销 */
  verify: (id) => request.call('activity', 'verify', { id }),
  /** 点位打卡：带上当前定位，由服务端校验距离 */
  checkin: async (id, pointIndex) => {
    const loc = await location.getCurrent({ force: true })
    return request.call('activity', 'checkin', { id, pointIndex, location: loc.ok ? { lat: loc.lat, lng: loc.lng } : null })
  }
}
