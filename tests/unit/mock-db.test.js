/**
 * Mock 数据库：时间平移、写入持久化、运行时记录不平移、重置。
 */
const seed = require('../../miniprogram/mock-data/index')

const DAY = 86400e3
const ANCHOR = seed.meta.anchor
const AT_10 = ANCHOR + 10 * 3600e3

function fresh() {
  jest.resetModules()
  return {
    db: require('../../miniprogram/adapters/mock/db'),
    demoState: require('../../miniprogram/utils/demo-state')
  }
}

/** 模拟"真实的今天"（数据跟随今天平移时用） */
const realToday = (ts) => jest.spyOn(Date, 'now').mockReturnValue(ts)

beforeEach(() => {
  global.__wxReset()
})

afterEach(() => {
  jest.restoreAllMocks()
})

test('数据日期固定在锚点日：与种子完全一致', () => {
  const { db, demoState } = fresh()
  demoState.set({ rebaseMode: 'anchor' })
  expect(db.get('activities', 'a_01').startAt).toBe(seed.activities[0].startAt)
})

test('跟随今天：锚点日 3 天后打开，所有时间字段平移 3 天，嵌套字段也平移', () => {
  realToday(AT_10 + 3 * DAY)
  const { db } = fresh()
  expect(db.get('activities', 'a_01').startAt).toBe(seed.activities[0].startAt + 3 * DAY)
  const pet = db.get('pets', 'pet_0001')
  expect(pet.vaccines[0].nextAt).toBe(seed.pets[0].vaccines[0].nextAt + 3 * DAY)
  expect(pet.birthday).toBe(seed.pets[0].birthday) // birthday 不属于时间平移字段
})

test('时间穿越只拨业务时钟，不平移数据', () => {
  realToday(AT_10)
  const { db, demoState } = fresh()
  demoState.set({ fixedNow: AT_10 + 3 * DAY })
  expect(db.get('activities', 'a_01').startAt).toBe(seed.activities[0].startAt)
})

test('写入后持久化，第二天重新打开仍在；运行时新建的记录不参与平移', () => {
  realToday(AT_10)
  let { db } = fresh()
  db.update('orders', seed.orders[0]._id, { status: 'cancelled' })
  const rec = db.insert('notes', { title: '演示新笔记', status: 'reviewing' })
  expect(rec.__runtime).toBe(true)

  // 模拟第二天重新打开小程序
  realToday(AT_10 + DAY)
  ;({ db } = fresh())
  expect(db.get('orders', seed.orders[0]._id).status).toBe('cancelled')
  expect(db.get('orders', seed.orders[0]._id).createdAt).toBe(seed.orders[0].createdAt + DAY)
  expect(db.get('notes', rec._id).createdAt).toBe(rec.createdAt)
})

test('resetAll 清空写入，回到种子', () => {
  const { db, demoState } = fresh()
  demoState.set({ rebaseMode: 'anchor' })
  db.remove('places', 'p_001')
  expect(db.get('places', 'p_001')).toBeNull()
  expect(db.resetAll()).toBe(1)
  expect(db.get('places', 'p_001')).not.toBeNull()
})

test('不存在的集合直接报错', () => {
  const { db } = fresh()
  expect(() => db.all('nope')).toThrow(/不存在/)
})
