/** 地理计算（GCJ-02 坐标下的近似球面距离，城市尺度误差可忽略） */
const EARTH_RADIUS_M = 6371008.8

function toRad(deg) {
  return (deg * Math.PI) / 180
}

/** 两点间距离（米）；a、b 形如 { lat, lng } */
function distanceMeters(a, b) {
  if (!a || !b) return null
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** 350m / 2.3km / 18km */
function formatDistance(meters) {
  if (meters === null || meters === undefined || isNaN(meters)) return ''
  if (meters < 1000) return `${Math.round(meters)}m`
  if (meters < 10000) return `${(meters / 1000).toFixed(1)}km`
  return `${Math.round(meters / 1000)}km`
}

function withinRadius(a, b, radiusM) {
  const d = distanceMeters(a, b)
  return d !== null && d <= radiusM
}

module.exports = { distanceMeters, formatDistance, withinRadius }
