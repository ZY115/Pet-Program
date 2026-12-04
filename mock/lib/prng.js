/**
 * 固定种子的伪随机数生成器（mulberry32）。
 * 同一个种子每次生成完全相同的数据，截图、E2E 断言和演示剧本都可以复用。
 */
function createRng(seed) {
  let a = seed >>> 0
  function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const rng = {
    next,
    /** [min, max] 闭区间整数 */
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1))
    },
    /** [min, max) 浮点，保留 digits 位小数 */
    float(min, max, digits = 2) {
      const v = min + next() * (max - min)
      return Number(v.toFixed(digits))
    },
    chance(p) {
      return next() < p
    },
    pick(list) {
      return list[Math.floor(next() * list.length)]
    },
    /** 不重复地取 n 个 */
    pickN(list, n) {
      return rng.shuffle(list).slice(0, Math.min(n, list.length))
    },
    shuffle(list) {
      const arr = list.slice()
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        const tmp = arr[i]
        arr[i] = arr[j]
        arr[j] = tmp
      }
      return arr
    },
    /** 按权重取值：[[value, weight], ...] */
    weighted(pairs) {
      const total = pairs.reduce((s, p) => s + p[1], 0)
      let r = next() * total
      for (const [value, weight] of pairs) {
        r -= weight
        if (r < 0) return value
      }
      return pairs[pairs.length - 1][0]
    }
  }
  return rng
}

module.exports = { createRng }
