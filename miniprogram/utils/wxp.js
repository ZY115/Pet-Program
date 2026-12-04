/** 把回调式 wx API 包成 Promise：wxp('getLocation', { type: 'gcj02' }) */
function wxp(name, options) {
  return new Promise((resolve, reject) => {
    const fn = wx[name]
    if (typeof fn !== 'function') {
      reject({ errMsg: `${name}:fail not supported` })
      return
    }
    fn(Object.assign({}, options, { success: resolve, fail: reject }))
  })
}

module.exports = { wxp }
