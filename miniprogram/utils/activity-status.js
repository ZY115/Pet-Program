/** 活动状态由时间与名额实时计算，不在数据里存死 */
function activityStatus(activity, now) {
  if (now > activity.endAt) return 'ended'
  if (now >= activity.startAt) return 'ongoing'
  if (now > activity.enrollDeadline) return 'closed'
  if (activity.enrolled >= activity.capacity) return 'full'
  return 'enrolling'
}

module.exports = { activityStatus }
