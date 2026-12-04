/**
 * Node 环境下的最小 wx 桩：内存存储 + 账号信息 + 可替换的 API。
 * 单测里用 global.__wxReset() 清空存储；用 global.wx.getLocation = ... 覆盖单个 API。
 */
function createWx() {
  const store = new Map()
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)))
  return {
    __store: store,
    getStorageSync: (k) => (store.has(k) ? clone(store.get(k)) : ''),
    setStorageSync: (k, v) => {
      store.set(k, clone(v))
    },
    removeStorageSync: (k) => {
      store.delete(k)
    },
    clearStorageSync: () => store.clear(),
    getStorageInfoSync: () => ({ keys: Array.from(store.keys()), currentSize: 0, limitSize: 10240 }),
    getAccountInfoSync: () => ({ miniProgram: { appId: 'touristappid', envVersion: 'develop', version: '' } }),
    getLocation: (opts) => opts.fail && opts.fail({ errMsg: 'getLocation:fail auth deny' }),
    showToast: () => {},
    setClipboardData: (opts) => opts.success && opts.success()
  }
}

global.wx = createWx()
global.__wxReset = () => {
  global.wx = createWx()
}
