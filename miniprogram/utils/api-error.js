/** 统一的接口错误：mock 与 cloud 适配器都抛这个 */
class ApiError extends Error {
  constructor(code, msg) {
    super(msg)
    this.name = 'ApiError'
    this.code = code
    this.msg = msg
  }
}

module.exports = { ApiError }
