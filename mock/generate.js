#!/usr/bin/env node
/**
 * Mock 数据生成器：npm run mock
 *
 * - 固定种子 + 固定锚点日期，任何时候生成的结果都一样；
 * - 所有时间字段用毫秒时间戳，字段名以 At / Deadline 结尾或为 validFrom / validTo，
 *   小程序和后台在读取时会把它们整体平移到"今天"（见 miniprogram/adapters/mock/db.js），
 *   所以演示时活动、优惠券等永远是"新鲜"的；
 * - 有意加入边界样本（超长名称、无图、已下架、满员、过期券、敏感词笔记……），供测试使用。
 *
 * 输出：
 *   miniprogram/mock-data/*.js   小程序使用（CommonJS）
 *   admin/data/mock-data.js      管理后台使用（window.MOCK_DATA）
 */
const fs = require('fs')
const path = require('path')
const { createRng } = require('./lib/prng')
const V = require('./lib/vocab')

const SEED = 20261215
const ANCHOR = Date.parse('2026-12-15T00:00:00+08:00') // 锚点：生成数据里的"今天 0 点"（北京时间）
const DAY = 24 * 3600 * 1000
const rng = createRng(SEED)

const at = (dayOffset, hh = 0, mm = 0) => ANCHOR + dayOffset * DAY + hh * 3600e3 + mm * 60e3
const pad = (n, len = 2) => String(n).padStart(len, '0')
const id = (prefix, n, len = 4) => `${prefix}_${pad(n, len)}`
const placeholderImages = (count) =>
  Array.from({ length: count }, () => {
    const [w, h] = rng.pick([[750, 1000], [750, 750], [1000, 750], [750, 560]])
    return { url: '', w, h }
  })

/* ------------------------------------------------------------------ 场所 */
const CATEGORY_COUNTS = { pet_park: 7, scenic: 11, park: 12, merchant: 14, medical: 8, public: 8 }
const townByName = Object.fromEntries(V.TOWNS.map((t) => [t.name, t]))

function jitter(town, spread = 0.025) {
  return {
    lat: Number((town.lat + rng.float(-spread, spread, 4)).toFixed(4)),
    lng: Number((town.lng + rng.float(-spread * 1.2, spread * 1.2, 4)).toFixed(4))
  }
}

function makeAccess(category, name) {
  const all = ['small', 'medium', 'large']
  switch (category) {
    case 'pet_park':
      return {
        level: 'allowed', species: ['dog'], sizes: all, maxWeightKg: null, maxShoulderCm: null,
        cleaningFeeFen: 0, reservation: rng.pick(['none', 'optional']), leashRequired: false,
        notes: '园区内可解绳活动，请主人全程看护'
      }
    case 'scenic': {
      const outdoor = rng.chance(0.5)
      return {
        level: outdoor ? 'outdoor_only' : 'conditional', species: ['dog', 'cat'],
        sizes: rng.chance(0.3) ? ['small', 'medium'] : all,
        maxWeightKg: null, maxShoulderCm: null, cleaningFeeFen: 0,
        reservation: rng.pick(['none', 'optional', 'required']), leashRequired: true,
        notes: outdoor ? '仅开放户外步道，展馆与室内区域禁止宠物进入' : '需全程牵引，高峰时段请使用宠物推车'
      }
    }
    case 'park':
      return {
        level: rng.chance(0.75) ? 'allowed' : 'conditional', species: ['dog', 'cat'], sizes: all,
        maxWeightKg: null, maxShoulderCm: null, cleaningFeeFen: 0, reservation: 'none', leashRequired: true,
        notes: '请文明遛犬，及时清理粪便'
      }
    case 'merchant': {
      const isStay = name.includes('民宿')
      if (isStay) {
        return {
          level: 'conditional', species: ['dog', 'cat'], sizes: ['small', 'medium'],
          maxWeightKg: 15, maxShoulderCm: 50, cleaningFeeFen: 5000, reservation: 'required', leashRequired: true,
          notes: '入住需提供疫苗证明，宠物不可上床'
        }
      }
      return {
        level: rng.pick(['conditional', 'outdoor_only', 'allowed']), species: ['dog', 'cat'],
        sizes: rng.chance(0.4) ? ['small', 'medium'] : all, maxWeightKg: rng.chance(0.3) ? 20 : null,
        maxShoulderCm: null, cleaningFeeFen: 0, reservation: 'none', leashRequired: true,
        notes: '宠物不可上桌椅，可提供饮水碗'
      }
    }
    case 'medical':
      return {
        level: 'allowed', species: ['dog', 'cat'], sizes: all, maxWeightKg: null, maxShoulderCm: null,
        cleaningFeeFen: 0, reservation: rng.pick(['optional', 'required']), leashRequired: true, notes: ''
      }
    default:
      return {
        level: 'allowed', species: ['dog', 'cat'], sizes: all, maxWeightKg: null, maxShoulderCm: null,
        cleaningFeeFen: 0, reservation: 'none', leashRequired: true, notes: ''
      }
  }
}

function makeOpenHours(category, name) {
  const everyday = [1, 2, 3, 4, 5, 6, 7]
  if (category === 'park' || category === 'public') return [{ days: everyday, open: '00:00', close: '24:00' }]
  if (category === 'pet_park') return [{ days: [2, 3, 4, 5, 6, 7], open: '09:00', close: '18:00' }] // 周一闭园
  if (category === 'scenic') return [{ days: everyday, open: '08:30', close: '17:30' }]
  if (category === 'medical') return [{ days: everyday, open: '09:00', close: '21:00' }]
  if (name.includes('民宿')) return [{ days: everyday, open: '00:00', close: '24:00' }]
  if (name.includes('茶馆') || name.includes('咖啡')) return [{ days: everyday, open: '09:00', close: '21:00' }]
  return [
    { days: everyday, open: '11:00', close: '14:00' },
    { days: everyday, open: '17:00', close: '21:30' }
  ]
}

function makeFacilities(category, name) {
  const pool = V.FACILITY_TYPES.map((f) => f.key)
  let keys = rng.pickN(pool, rng.int(2, 5))
  if (category === 'public') {
    keys = [name.includes('饮水') ? 'water' : name.includes('拾便') ? 'waste_bin' : name.includes('厕所') ? 'toilet' : 'leash_hook']
  }
  return keys.map((type) => ({ type, status: rng.weighted([['ok', 85], ['repair', 10], ['closed', 5]]) }))
}

function makePackages(category, name, placeId) {
  const pk = (n, label, priceFen, slots) => ({ id: `${placeId}_k${n}`, name: label, priceFen, stock: rng.int(10, 80), slots })
  if (category === 'pet_park') {
    return [
      pk(1, '单次入园（含 1 只犬）', 3990, ['09:00-12:00', '14:00-18:00']),
      pk(2, '亲子 + 宠物套票', 6990, ['09:00-12:00', '14:00-18:00'])
    ]
  }
  if (category === 'merchant' && name.includes('民宿')) return [pk(1, '携宠大床房（1 晚）', 32800, ['入住 14:00 后'])]
  if (category === 'medical' && (name.includes('洗护') || name.includes('美容'))) {
    return [pk(1, '小型犬洗护套餐', 8800, ['10:00', '13:00', '16:00']), pk(2, '中大型犬洗护套餐', 15800, ['10:00', '14:00'])]
  }
  if (category === 'scenic' && name.includes('露营')) return [pk(1, '携宠露营位（1 晚）', 19800, ['当日 15:00 后入场'])]
  return []
}

function buildPlaces() {
  const places = []
  const usedNames = new Set()
  let n = 1
  const push = (name, category, town, loc) => {
    usedNames.add(name)
    const pid = id('p', n++, 3)
    const tags = rng.pickN(['草坪', '可下水', '有宠物餐', '停车方便', '拍照出片', '遛弯路线', '有遮阴', '24 小时'], rng.int(1, 3))
    places.push({
      _id: pid,
      name,
      category,
      town: town.name,
      address: `${town.name}·示例路 ${rng.int(1, 300)} 号`,
      location: loc || jitter(town),
      access: makeAccess(category, name),
      openHours: makeOpenHours(category, name),
      facilities: makeFacilities(category, name),
      packages: makePackages(category, name, pid),
      rating: rng.float(3.6, 4.9, 1),
      ratingCount: rng.int(3, 600),
      images: placeholderImages(rng.int(1, 6)),
      intro: `${name}位于${town.name}，是邛崃本地的${V.CATEGORIES.find((c) => c.key === category).name}。（演示文本）`,
      tags,
      tel: `028-0000-${pad(rng.int(0, 9999), 4)}`,
      emergency24h: false,
      status: 'online',
      createdAt: at(-rng.int(60, 200))
    })
  }

  for (const lm of V.LANDMARKS) push(lm.name, lm.category, townByName[lm.town])

  for (const [category, total] of Object.entries(CATEGORY_COUNTS)) {
    const have = places.filter((p) => p.category === category).length
    const parts = V.NAME_PARTS[category]
    for (let i = have; i < total; i++) {
      let name
      do {
        name = rng.pick(parts.prefix) + rng.pick(parts.suffix)
      } while (usedNames.has(name))
      push(name, category, rng.pick(V.TOWNS))
    }
  }

  // ---- 边界样本 ----
  const byCat = (c) => places.filter((p) => p.category === c)
  const longName = byCat('merchant')[0]
  longName.name = '临邛古城宠物友好主题文创街区·第二期示范点位（超长名称示例）'
  byCat('park')[1].images = [] // 无图
  const noRating = byCat('park')[2]
  noRating.rating = 0
  noRating.ratingCount = 0 // 0 评价
  byCat('merchant')[1].status = 'offline' // 已下架
  const forbidden = byCat('merchant')[2]
  forbidden.access = { ...forbidden.access, level: 'forbidden', notes: '店内禁止携宠（导盲犬除外）——边界样本' }
  const lateNight = byCat('merchant')[3]
  lateNight.openHours = [{ days: [1, 2, 3, 4, 5, 6, 7], open: '17:00', close: '02:00' }] // 跨午夜营业
  const er = byCat('medical')[0]
  er.name = '邛崃示例 24 小时宠物急诊中心'
  er.emergency24h = true
  er.openHours = [{ days: [1, 2, 3, 4, 5, 6, 7], open: '00:00', close: '24:00' }]
  const heavyLimit = byCat('scenic').find((p) => p.access.level === 'conditional') || byCat('scenic')[0]
  heavyLimit.access = { ...heavyLimit.access, level: 'conditional', maxWeightKg: 25, maxShoulderCm: 55 }

  return places
}

/* ------------------------------------------------------------------ 用户 & 宠物 */
function buildUsers() {
  const users = [
    { _id: 'u_0001', nickname: '撒欢老用户·豆豆家', role: 'user', persona: 'veteran', level: 4 },
    { _id: 'u_new', nickname: '新用户', role: 'user', persona: 'new', level: 1 },
    { _id: 'u_verifier', nickname: '森犬乐园·核销员', role: 'verifier', persona: 'verifier', level: 1 },
    { _id: 'u_reviewer', nickname: '活动审核员', role: 'reviewer', persona: 'reviewer', level: 1 }
  ].map((u) => ({
    ...u,
    avatar: '',
    gender: 'u',
    ageGroup: '25-34',
    town: '文君街道',
    points: 0,
    growth: 0,
    status: 'active',
    createdAt: u._id === 'u_new' ? at(-1, 9) : at(-120)
  }))

  for (let i = 2; i <= 47; i++) {
    users.push({
      _id: id('u', i),
      nickname: rng.pick(V.NICK_PREFIX) + rng.pick(V.NICK_SUFFIX) + (rng.chance(0.3) ? rng.int(1, 99) : ''),
      role: 'user',
      persona: null,
      level: rng.int(1, 6),
      avatar: '',
      gender: rng.weighted([['f', 58], ['m', 40], ['u', 2]]),
      ageGroup: rng.weighted([['18-24', 18], ['25-34', 42], ['35-44', 24], ['45-54', 10], ['55+', 6]]),
      town: rng.pick(V.TOWNS).name,
      points: rng.int(0, 3000),
      growth: rng.int(0, 5000),
      status: 'active',
      createdAt: at(-rng.int(1, 170))
    })
  }
  users[users.length - 1].status = 'banned' // 封禁用户（后台演示）
  return users
}

function makePet(petId, ownerId, opts = {}) {
  const species = opts.species || (rng.chance(0.78) ? 'dog' : 'cat')
  const pet = {
    _id: petId,
    ownerId,
    name: opts.name || rng.pick(V.PET_NAMES),
    species,
    gender: rng.pick(['m', 'f']),
    neutered: rng.chance(0.6),
    birthday: at(-rng.int(120, 365 * 12)),
    photos: placeholderImages(rng.int(0, 4)),
    createdAt: at(-rng.int(10, 160))
  }
  if (species === 'dog') {
    const b = opts.breed ? V.DOG_BREEDS.find((x) => x.breed === opts.breed) : rng.pick(V.DOG_BREEDS)
    pet.breed = b.breed
    pet.size = b.size
    pet.weightKg = opts.weightKg || rng.float(b.weight[0], b.weight[1], 1)
    pet.shoulderCm = rng.int(b.shoulder[0], b.shoulder[1])
  } else {
    pet.breed = opts.breed || rng.pick(V.CAT_BREEDS)
    pet.size = null
    pet.weightKg = rng.float(3, 7, 1)
    pet.shoulderCm = null
  }
  const vaccineName = species === 'dog' ? '犬四联疫苗' : '猫三联疫苗'
  const done1 = rng.int(20, 300)
  const done2 = rng.int(20, 300)
  pet.vaccines = [
    { name: '狂犬疫苗', doneAt: at(-done1), nextAt: at(365 - done1) },
    { name: vaccineName, doneAt: at(-done2), nextAt: at(365 - done2) }
  ]
  return pet
}

function buildPets(users) {
  const pets = [
    makePet('pet_0001', 'u_0001', { species: 'dog', name: '豆豆', breed: '柯基' }),
    makePet('pet_0002', 'u_0001', { species: 'dog', name: '大黄', breed: '金毛', weightKg: 32 }),
    makePet('pet_0003', 'u_0001', { species: 'cat', name: '年糕', breed: '布偶' })
  ]
  // 让"豆豆"的狂犬疫苗 10 天后到期，用于演示提醒
  pets[0].vaccines[0] = { name: '狂犬疫苗', doneAt: at(-355), nextAt: at(10) }
  const owners = users.filter((u) => !u.persona)
  for (let i = 4; i <= 80; i++) pets.push(makePet(id('pet', i), rng.pick(owners)._id))
  return pets
}

/* ------------------------------------------------------------------ 路线 */
const ROUTE_SPECS = [
  { title: '崃撒欢 4.6 公里徒步环线', theme: 'half_day', days: 0.5, distanceKm: 4.6, climbM: 60, difficulty: 'easy', sizes: ['small', 'medium', 'large'], seasons: ['spring', 'summer', 'autumn', 'winter'], waterOk: false, surface: '绿道 + 石板路', towns: ['文君街道', '临邛街道'] },
  { title: '古城文脉半日游', theme: 'half_day', days: 0.5, distanceKm: 5.8, climbM: 40, difficulty: 'easy', sizes: ['small', 'medium', 'large'], seasons: ['spring', 'autumn', 'winter'], waterOk: false, surface: '石板路 + 柏油路', towns: ['临邛街道', '文君街道'] },
  { title: '平乐古镇携宠一日游', theme: 'one_day', days: 1, distanceKm: 9.5, climbM: 120, difficulty: 'medium', sizes: ['small', 'medium', 'large'], seasons: ['spring', 'summer', 'autumn'], waterOk: true, surface: '古镇石板 + 江边步道', towns: ['平乐镇'] },
  { title: '天台山森林徒步', theme: 'one_day', days: 1, distanceKm: 12, climbM: 680, difficulty: 'hard', sizes: ['medium', 'large'], seasons: ['spring', 'summer', 'autumn'], waterOk: true, surface: '山间步道 + 栈道', towns: ['天台山镇'] },
  { title: '茶园乡野慢游', theme: 'rural', days: 1, distanceKm: 7, climbM: 150, difficulty: 'easy', sizes: ['small', 'medium', 'large'], seasons: ['spring', 'autumn'], waterOk: false, surface: '乡村水泥路 + 土路', towns: ['火井镇', '夹关镇'] },
  { title: '白沫江畔星空露营微度假', theme: 'weekend', days: 2, distanceKm: 10.5, climbM: 90, difficulty: 'medium', sizes: ['small', 'medium', 'large'], seasons: ['spring', 'summer', 'autumn'], waterOk: true, surface: '江边步道 + 草地', towns: ['平乐镇'] },
  { title: '夹关—平乐两日乡村游', theme: 'rural', days: 2, distanceKm: 16, climbM: 260, difficulty: 'medium', sizes: ['medium', 'large'], seasons: ['spring', 'autumn'], waterOk: true, surface: '乡道 + 古镇石板', towns: ['夹关镇', '平乐镇'] },
  { title: '南河绿道夏夜遛弯', theme: 'half_day', days: 0.5, distanceKm: 3.2, climbM: 10, difficulty: 'easy', sizes: ['small', 'medium', 'large'], seasons: ['summer'], waterOk: false, surface: '塑胶绿道', towns: ['文君街道'] }
]

function elevationProfile(distanceKm, climbM, base) {
  const n = 30
  const p1 = rng.float(0, Math.PI * 2)
  const p2 = rng.float(0, Math.PI * 2)
  const raw = Array.from({ length: n }, (_, i) => {
    const x = i / (n - 1)
    return Math.sin(x * Math.PI) * 0.7 + Math.sin(x * 6 + p1) * 0.2 + Math.sin(x * 13 + p2) * 0.1
  })
  const min = Math.min(...raw)
  const max = Math.max(...raw)
  return raw.map((v, i) => ({
    d: Number(((distanceKm * i) / (n - 1)).toFixed(2)),
    h: Math.round(base + ((v - min) / (max - min || 1)) * climbM)
  }))
}

function buildRoutes(places) {
  return ROUTE_SPECS.map((spec, idx) => {
    const rid = id('r', idx + 1, 2)
    const pool = places.filter((p) => spec.towns.includes(p.town) && p.status === 'online')
    const spots = pool.filter((p) => ['scenic', 'park', 'pet_park'].includes(p.category))
    const meals = pool.filter((p) => p.category === 'merchant' && !p.name.includes('民宿'))
    const stays = pool.filter((p) => p.name.includes('民宿') || p.name.includes('露营'))
    const supplies = pool.filter((p) => p.category === 'public')
    const stopCount = spec.days >= 2 ? 6 : spec.days >= 1 ? 4 : 3
    const chosen = rng.pickN(spots.length ? spots : pool, stopCount)
    const segDist = spec.distanceKm / (chosen.length + 1)
    let minute = spec.title.includes('夏夜') ? 19 * 60 : 9 * 60
    const timeline = [{ time: hhmm(minute), kind: 'start', title: `出发：${spec.towns[0]}集合点`, placeId: null, distanceKm: 0, durationMin: 0, desc: '检查牵引绳、拾便袋、饮水', supplies: [] }]
    chosen.forEach((p, i) => {
      minute += Math.round(segDist * 18) + 10
      timeline.push({ time: hhmm(minute), kind: 'spot', title: p.name, placeId: p._id, distanceKm: Number(segDist.toFixed(1)), durationMin: rng.int(30, 90), desc: '（演示）停留游览，注意查看准入标签', supplies: rng.pickN(['water', 'toilet', 'medical'], rng.int(0, 2)) })
      minute += timeline[timeline.length - 1].durationMin
      if (i === Math.floor(chosen.length / 2) && meals.length) {
        const m = rng.pick(meals)
        timeline.push({ time: hhmm(minute), kind: 'meal', title: `午餐：${m.name}`, placeId: m._id, distanceKm: 0.5, durationMin: 60, desc: '宠物友好餐厅，可提供饮水碗', supplies: ['water', 'toilet'] })
        minute += 60
      }
      if (supplies.length && rng.chance(0.4)) {
        const s = rng.pick(supplies)
        timeline.push({ time: hhmm(minute), kind: 'supply', title: `补给：${s.name}`, placeId: s._id, distanceKm: 0.3, durationMin: 10, desc: '补水、拾便', supplies: ['water'] })
      }
      if (spec.days >= 2 && i === 2 && stays.length) {
        const st = rng.pick(stays)
        timeline.push({ time: '第 1 晚', kind: 'stay', title: `住宿：${st.name}`, placeId: st._id, distanceKm: 0, durationMin: 0, desc: '入住需提供疫苗证明', supplies: [] })
        minute = 9 * 60
      }
    })
    timeline.push({ time: hhmm(minute + 20), kind: 'end', title: '结束，返程', placeId: null, distanceKm: Number(segDist.toFixed(1)), durationMin: 0, desc: '返程后检查毛发与脚垫', supplies: [] })

    const track = timeline
      .filter((t) => t.placeId)
      .map((t) => places.find((p) => p._id === t.placeId).location)
    const ticketFen = spec.theme === 'half_day' ? 0 : rng.pick([0, 3000, 6000])
    const mealFen = Math.round(spec.days * 2) * 6000 || 4000
    const stayFen = spec.days >= 2 ? 32800 : 0
    return {
      _id: rid,
      ...spec,
      themeName: { half_day: '半日撒欢', one_day: '携宠一日游', weekend: '周末微度假', rural: '携宠游乡村' }[spec.theme],
      cover: { url: '', w: 750, h: 420 },
      summary: `${spec.title}，全程约 ${spec.distanceKm} 公里，累计爬升 ${spec.climbM} 米。（演示数据）`,
      timeline,
      elevation: elevationProfile(spec.distanceKm, spec.climbM, spec.towns.includes('天台山镇') ? 900 : 480),
      track,
      tips: rng.pickN(V.ROUTE_TIPS, rng.int(2, 3)).concat(spec.waterOk ? [] : [V.ROUTE_TIPS.find((t) => t.type === 'water')]).filter((v, i, a) => a.indexOf(v) === i),
      cost: { ticketFen, mealFen, stayFen, totalFen: ticketFen + mealFen + stayFen },
      nearbyPlaceIds: meals.concat(stays).slice(0, 4).map((p) => p._id),
      activityId: null,
      favoriteCount: rng.int(20, 800),
      checkinCount: rng.int(10, 500),
      createdAt: at(-rng.int(30, 120))
    }
  })
}

function hhmm(minute) {
  const m = ((minute % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

/* ------------------------------------------------------------------ 活动 */
function buildActivities(places, routes) {
  // [开始日偏移, 报名截止偏移, 持续天数, 特殊标记]
  const plans = [
    [-30, -32, 1], [-10, -12, 1], [-1, -3, 3], [3, 1, 1], [5, 3, 1, 'full'], [7, 5, 1, 'review'],
    [2, -1, 1], [14, 12, 2], [20, 18, 1, 'review'], [10, 8, 1], [30, 27, 1], [45, 40, 2]
  ]
  const venues = places.filter((p) => ['pet_park', 'scenic', 'park'].includes(p.category) && p.status === 'online')
  return plans.map(([start, deadline, len, flag], i) => {
    const type = V.ACTIVITY_TYPES[i % V.ACTIVITY_TYPES.length]
    const place = rng.pick(venues)
    const capacity = rng.pick([30, 50, 80, 120, 200])
    const needReview = flag === 'review' || type.key === 'contest' || type.key === 'adoption'
    const activity = {
      _id: id('a', i + 1, 2),
      title: `${place.name}·${type.name}${i === 1 ? '（已结束示例）' : ''}`,
      type: type.key,
      typeName: type.name,
      placeId: place._id,
      startAt: at(start, 9, 30),
      endAt: at(start + len - 1, 17, 0),
      enrollDeadline: at(deadline, 23, 59),
      capacity,
      enrolled: flag === 'full' ? capacity : rng.int(0, Math.floor(capacity * 0.9)),
      priceFen: rng.pick([0, 0, 2990, 5990]),
      needReview,
      reviewRequirement: needReview ? '需上传宠物疫苗证明，审核通过后方可参加' : '',
      checkinPoints: rng.pickN(venues, 2).map((p) => ({ placeId: p._id, name: p.name })),
      cover: { url: '', w: 750, h: 420 },
      desc: `（演示）${type.name}活动介绍：适合各类携宠家庭参与，请遵守文明养犬规范。`,
      routeId: type.key === 'hiking' ? routes[0]._id : null,
      createdAt: Math.min(at(start - 20), at(-1))
    }
    return activity
  })
}

/* ------------------------------------------------------------------ 优惠券 */
function buildCoupons() {
  const c = (n, title, type, o) => ({
    _id: id('c', n, 2), title, type,
    thresholdFen: 0, amountFen: 0, rate: null, maxOffFen: null,
    scope: { categories: null, orderTypes: null },
    validFrom: at(-30), validTo: at(30), totalStock: 1000, claimed: rng.int(50, 600), perUserLimit: 1,
    source: 'claim',
    ...o
  })
  return [
    c(1, '满 100 减 20', 'full_reduction', { thresholdFen: 10000, amountFen: 2000 }),
    c(2, '宠物乐园满 50 减 10', 'full_reduction', { thresholdFen: 5000, amountFen: 1000, scope: { categories: ['pet_park'], orderTypes: ['booking'] } }),
    c(3, '洗护 85 折（最高减 30）', 'discount', { rate: 0.85, maxOffFen: 3000, scope: { categories: ['medical'], orderTypes: ['booking'] } }),
    c(4, '无门槛 5 元', 'no_threshold', { amountFen: 500, validTo: at(2, 23, 59) }), // 即将过期
    c(5, '民宿满 200 减 50', 'full_reduction', { thresholdFen: 20000, amountFen: 5000, scope: { categories: ['merchant'], orderTypes: ['booking'] } }),
    c(6, '活动报名 9 折', 'discount', { rate: 0.9, maxOffFen: 2000, scope: { categories: null, orderTypes: ['activity'] } }),
    c(7, '满 30 减 5（已过期示例）', 'full_reduction', { thresholdFen: 3000, amountFen: 500, validFrom: at(-40), validTo: at(-5) }),
    c(8, '新年满 80 减 15（未开始示例）', 'full_reduction', { thresholdFen: 8000, amountFen: 1500, validFrom: at(3), validTo: at(40) }),
    c(9, '满 300 减 60', 'full_reduction', { thresholdFen: 30000, amountFen: 6000 }),
    c(10, '积分兑换·无门槛 10 元', 'no_threshold', { amountFen: 1000, source: 'points' })
  ]
}

function buildUserCoupons() {
  const uc = (n, couponId, status, extra = {}) => ({ _id: id('uc', n, 3), userId: 'u_0001', couponId, status, receivedAt: at(-rng.int(1, 20)), usedAt: null, orderId: null, ...extra })
  return [
    uc(1, 'c_01', 'unused'),
    uc(2, 'c_02', 'unused'),
    uc(3, 'c_04', 'unused'),
    uc(4, 'c_09', 'unused'),
    uc(5, 'c_07', 'unused'), // 模板已过期 → 运行时显示"已过期"
    uc(6, 'c_03', 'used', { usedAt: at(-6, 15) })
  ]
}

/* ------------------------------------------------------------------ 订单 */
function buildOrders(places, activities, users) {
  const bookable = places.filter((p) => p.packages.length && p.status === 'online')
  const orders = []
  let n = 1
  const mk = (userId, status, dayOffset) => {
    const isActivity = rng.chance(0.25)
    const createdAt = at(dayOffset, rng.int(8, 21), rng.int(0, 59))
    const o = { _id: id('o', n++), userId, status, createdAt, paidAt: null, verifiedAt: null, cancelledAt: null, refundAppliedAt: null, refundedAt: null, payDeadlineAt: createdAt + 15 * 60e3 }
    if (isActivity) {
      // 活动订单的活动要与订单状态相符：已核销 → 已开始的活动；待支付 / 待使用 / 退款中 → 未开始的活动
      const paidActs = activities.filter((x) => x.priceFen > 0)
      const fits = paidActs.filter((x) => (status === 'verified' ? x.startAt < ANCHOR : ['pending_pay', 'paid', 'refunding'].includes(status) ? x.startAt > ANCHOR : true))
      const a = rng.pick(fits.length ? fits : paidActs)
      Object.assign(o, { type: 'activity', activityId: a._id, placeId: a.placeId, title: a.title, packageName: '活动报名（1 人 1 宠）', priceFen: a.priceFen, quantity: 1, visitDate: a.startAt, slot: '全天' })
    } else {
      const p = rng.pick(bookable)
      const k = rng.pick(p.packages)
      const qty = rng.int(1, 2)
      Object.assign(o, { type: 'booking', placeId: p._id, packageId: k.id, title: p.name, packageName: k.name, priceFen: k.priceFen, quantity: qty, visitDate: at(dayOffset + rng.int(1, 5)), slot: rng.pick(k.slots) })
    }
    o.amountFen = o.priceFen * o.quantity
    o.couponId = null
    o.discountFen = 0
    if (rng.chance(0.3) && o.amountFen >= 10000) {
      o.couponId = 'c_01'
      o.discountFen = 2000
    }
    o.payFen = o.amountFen - o.discountFen
    o.verifyCode = String(rng.int(10000000, 99999999))
    o.contactName = rng.pick(['张', '李', '王', '刘', '陈', '杨']) + '*'
    o.contactPhone = `138****${pad(rng.int(0, 9999), 4)}`
    if (status !== 'pending_pay' && status !== 'cancelled') o.paidAt = createdAt + rng.int(1, 10) * 60e3
    if (status === 'verified') o.verifiedAt = o.visitDate + 10 * 3600e3
    if (status === 'cancelled') o.cancelledAt = createdAt + rng.int(2, 14) * 60e3
    if (status === 'refunding' || status === 'refunded') o.refundAppliedAt = o.paidAt + DAY / 2
    if (status === 'refunded') o.refundedAt = o.refundAppliedAt + DAY
    if (status === 'pending_pay') o.payDeadlineAt = at(2, 23, 59) // 演示：种子里的待支付订单把截止延长到 2 天后，避免一打开就超时取消
    orders.push(o)
  }

  const veteranPlan = { pending_pay: 2, paid: 6, verified: 10, cancelled: 5, refunding: 3, refunded: 4 }
  for (const [status, count] of Object.entries(veteranPlan)) {
    for (let i = 0; i < count; i++) {
      const offset = status === 'pending_pay' ? -1 : status === 'paid' ? -rng.int(1, 3) : -rng.int(4, 90)
      mk('u_0001', status, offset)
    }
  }
  const others = users.filter((u) => !u.persona)
  for (let i = 0; i < 120; i++) {
    mk(rng.pick(others)._id, rng.weighted([['verified', 60], ['paid', 12], ['cancelled', 14], ['refunded', 8], ['refunding', 3], ['pending_pay', 3]]), -rng.int(1, 170))
  }
  return orders
}

/* ------------------------------------------------------------------ 社区 */
const SENSITIVE_SAMPLES = ['加V私聊', '高价收狗', '代办犬证包过']

function buildNotes(users, pets, places) {
  const notes = []
  const authors = users.filter((u) => !u.persona || u.persona === 'veteran')
  const onlinePlaces = places.filter((p) => p.status === 'online')
  for (let i = 1; i <= 120; i++) {
    const author = i <= 8 ? users[0] : rng.pick(authors)
    const authorPets = pets.filter((p) => p.ownerId === author._id)
    const pet = authorPets.length ? rng.pick(authorPets) : null
    const place = rng.chance(0.7) ? rng.pick(onlinePlaces) : null
    const title = rng.pick(V.NOTE_TITLES).replace('{pet}', pet ? pet.name : '毛孩子').replace('{place}', place ? place.name : '南河绿道')
    const isVideo = rng.chance(0.1)
    notes.push({
      _id: id('n', i),
      authorId: author._id,
      petId: pet ? pet._id : null,
      title,
      content: `${title}。（演示文本）今天天气不错，${pet ? pet.name : '狗狗'}玩得很开心，记得带好拾便袋和饮水。`,
      images: isVideo ? [] : placeholderImages(rng.int(1, 6)),
      video: isVideo ? { url: '', cover: { url: '', w: 750, h: 1000 }, durationSec: rng.int(8, 58) } : null,
      topics: rng.pickN(V.TOPICS, rng.int(1, 2)),
      placeId: place ? place._id : null,
      likeCount: rng.int(0, 900),
      commentCount: 0,
      favoriteCount: rng.int(0, 300),
      status: 'published',
      rejectReason: '',
      sensitiveHits: [],
      createdAt: at(-rng.int(1, 60), rng.int(7, 22), rng.int(0, 59))
    })
  }
  // ---- 边界样本 ----
  notes[6].status = 'reviewing'
  notes[7].status = 'rejected'
  notes[7].rejectReason = '图片与宠物出行无关（演示）'
  notes[10].images = [] // 纯文字
  notes[11].images = placeholderImages(9) // 9 图
  notes[12].content = '（超长文本示例）' + '今天带狗狗去了很多地方，沿途有饮水点和拾便箱，体验非常好。'.repeat(12)
  for (let k = 0; k < 4; k++) {
    const note = notes[20 + k]
    note.status = 'reviewing'
    note.sensitiveHits = [SENSITIVE_SAMPLES[k % SENSITIVE_SAMPLES.length]]
    note.content += ` ${note.sensitiveHits[0]}`
  }
  notes[30].status = 'removed'
  notes[30].rejectReason = '违规内容下架（演示）'
  notes[31].status = 'removed'
  notes[31].rejectReason = '用户举报核实（演示）'
  return notes
}

function buildComments(notes, users) {
  const published = notes.filter((n) => n.status === 'published')
  const commenters = users.filter((u) => !u.persona || u.persona === 'veteran')
  const comments = []
  for (let i = 1; i <= 400; i++) {
    const note = rng.pick(published)
    note.commentCount += 1
    comments.push({
      _id: id('cm', i),
      noteId: note._id,
      authorId: rng.pick(commenters)._id,
      content: rng.pick(V.COMMENT_TEXTS),
      parentId: null,
      likeCount: rng.int(0, 30),
      status: 'published',
      createdAt: Math.min(note.createdAt + rng.int(1, 72) * 3600e3, at(0) - 60e3)
    })
  }
  return comments
}

function buildRelations(users, notes, places, routes) {
  const rels = []
  let n = 1
  const add = (userId, type, targetId) => rels.push({ _id: id('rel', n++), userId, type, targetId, createdAt: at(-rng.int(0, 60)) })
  const published = notes.filter((x) => x.status === 'published' && x.authorId !== 'u_0001')
  rng.pickN(published, 15).forEach((x) => add('u_0001', 'like_note', x._id))
  rng.pickN(published, 6).forEach((x) => add('u_0001', 'fav_note', x._id))
  rng.pickN(places.filter((p) => p.status === 'online'), 5).forEach((x) => add('u_0001', 'fav_place', x._id))
  rng.pickN(routes, 2).forEach((x) => add('u_0001', 'fav_route', x._id))
  rng.pickN(users.filter((u) => !u.persona), 8).forEach((x) => add('u_0001', 'follow_user', x._id))
  rng.pickN(users.filter((u) => !u.persona), 12).forEach((x) => add(x._id, 'follow_user', 'u_0001'))
  return rels
}

/* ------------------------------------------------------------------ 百科 / 政策 / 应急 / 文明宣导 */
const WIKI_TITLES = {
  喂养: ['{stage}每天喂几次合适？', '{stage}可以吃哪些人类食物？'],
  驱虫防疫: ['{stage}驱虫时间表', '狂犬疫苗多久打一次？'],
  绝育: ['绝育的合适时间', '绝育后的护理要点'],
  行为训练: ['{stage}随行训练入门', '如何减少外出乱叫'],
  常见病急救: ['中暑的识别与急救', '外伤止血的基本步骤'],
  误食处理: ['误食巧克力怎么办', '误食异物的应急处理'],
  夏季防暑: ['夏季遛狗的时间选择', '{size}夏季防暑要点'],
  冬季保暖: ['{stage}冬季保暖要点', '冬季洗澡注意事项']
}
const STAGE_LABEL = { puppy: '幼犬', adult: '成犬', senior: '老年犬' }
const SIZE_LABEL = { small: '小型犬', medium: '中型犬', large: '大型犬' }
const DEMO_BODY = [
  { type: 'p', text: '【演示文本】本文为占位内容，正式文章将由合作兽医审核后发布，请勿作为诊疗依据。' },
  { type: 'h', text: '要点' },
  { type: 'p', text: '（占位）这里将分点说明适用对象、操作步骤与注意事项。' },
  { type: 'h', text: '什么时候需要就医' },
  { type: 'p', text: '（占位）出现异常情况请及时前往附近宠物医院。' }
]

function buildArticles() {
  const list = []
  let n = 1
  const add = (kind, title, extra = {}) =>
    list.push({ _id: id('w', n++, 3), kind, title, summary: `${title}（演示摘要）`, content: DEMO_BODY, topic: null, stages: [], sizes: [], species: ['dog'], readCount: rng.int(50, 5000), externalLink: null, publishedAt: at(-rng.int(1, 120)), ...extra })

  for (const topic of V.WIKI_TOPICS) {
    for (const tpl of WIKI_TITLES[topic]) {
      const stages = rng.pickN(['puppy', 'adult', 'senior'], rng.int(1, 2))
      const sizes = rng.pickN(['small', 'medium', 'large'], rng.int(1, 3))
      add('wiki', tpl.replace('{stage}', STAGE_LABEL[stages[0]]).replace('{size}', SIZE_LABEL[sizes[0]]), { topic, stages, sizes })
    }
  }
  // 补足 40 篇
  while (list.length < 40) {
    const topic = rng.pick(V.WIKI_TOPICS)
    const stage = rng.pick(['puppy', 'adult', 'senior'])
    add('wiki', `${STAGE_LABEL[stage]}${topic}常见问题 ${list.length + 1}`, { topic, stages: [stage], sizes: ['small', 'medium', 'large'], species: rng.chance(0.25) ? ['cat'] : ['dog'] })
  }
  const policies = [
    '《成都市养犬管理条例》要点解读（演示占位）', '邛崃市文明养犬公约（演示占位）', '犬只免疫与登记办理指引（演示占位）',
    '宠物防疫政策问答（演示占位）', '公共场所携犬出行规范（演示占位）', '重点管理犬只说明（演示占位）',
    '宠物经济动态：携宠游路线发布（演示）', '宠物经济动态：萌宠嘉年华回顾（演示）', '宠物友好商户认定标准（征求意见·演示）', '宠物医疗机构名录（演示）'
  ]
  policies.forEach((t) => add('policy', t))
  ;['24 小时宠物急诊联系方式', '中暑急救流程', '被咬伤后的处理流程', '误食处理流程', '宠物走失后第一时间做什么', '附近宠物医院导航'].forEach((t) => add('emergency', t))
  ;['出门遛狗四件套', '电梯与公共场所礼仪', '拾便从我做起'].forEach((t) => add('civility', t))
  add('civility', '蓉城犬管办理入口', { externalLink: { type: 'pending', label: '跳转方式待甲方确认（小程序 / H5）' } })
  return list
}

/* ------------------------------------------------------------------ 打卡 / 徽章 / 挑战 / 积分 / 消息 / 商城 / 寻宠 / 结伴 */
const BADGES = [
  { key: 'first', name: '初次撒欢', desc: '完成第 1 次打卡', rule: { type: 'count', n: 1 } },
  { key: 'ten', name: '十处足迹', desc: '累计打卡 10 个场所', rule: { type: 'count', n: 10 } },
  { key: 'scenic3', name: '古城漫步者', desc: '打卡 3 个景区', rule: { type: 'category', category: 'scenic', n: 3 } },
  { key: 'park5', name: '公园达人', desc: '打卡 5 个公园绿地', rule: { type: 'category', category: 'park', n: 5 } },
  { key: 'all6', name: '全域探索家', desc: '6 类场所全部打卡', rule: { type: 'allCategories' } }
]

function buildCheckins(users, places) {
  const list = []
  let n = 1
  const online = places.filter((p) => p.status === 'online')
  const add = (userId, place, dayOffset) => list.push({ _id: id('ck', n++), userId, placeId: place._id, category: place.category, source: rng.pick(['manual', 'activity']), photo: null, createdAt: at(dayOffset, rng.int(8, 19), rng.int(0, 59)) })
  // 老用户：覆盖 5 类（缺"公共服务"），便于演示"全域探索家"差一步
  const cats = ['pet_park', 'scenic', 'scenic', 'scenic', 'park', 'park', 'park', 'merchant', 'merchant', 'medical', 'park', 'scenic', 'pet_park', 'merchant', 'park', 'scenic', 'merchant', 'pet_park']
  cats.forEach((c, i) => add('u_0001', rng.pick(online.filter((p) => p.category === c)), -(i * 3 + 1)))
  const others = users.filter((u) => !u.persona)
  while (list.length < 200) add(rng.pick(others)._id, rng.pick(online), -rng.int(1, 120))
  return list
}

function buildChallenges(routes, places) {
  const r1 = routes[0]
  const points = r1.timeline.filter((t) => t.placeId).map((t) => t.placeId)
  return [
    { _id: 'ch_01', title: '崃撒欢 4.6 公里徒步环线挑战', routeId: r1._id, placeIds: points, startAt: at(-20), endAt: at(40), participants: 368, reward: '完成可得「环线挑战者」徽章 + 50 积分', status: 'ongoing' },
    { _id: 'ch_02', title: '古城文脉打卡周', routeId: routes[1]._id, placeIds: routes[1].timeline.filter((t) => t.placeId).map((t) => t.placeId), startAt: at(5), endAt: at(12), participants: 0, reward: '完成可得 30 积分', status: 'upcoming' },
    { _id: 'ch_03', title: '秋日公园巡游（已结束）', routeId: null, placeIds: places.filter((p) => p.category === 'park').slice(0, 4).map((p) => p._id), startAt: at(-60), endAt: at(-30), participants: 512, reward: '20 积分', status: 'ended' }
  ]
}

function buildPointsLedger(users) {
  const list = []
  let n = 1
  const add = (userId, action, points, dayOffset, note) => list.push({ _id: id('pt', n++), userId, action, points, note, createdAt: at(dayOffset, rng.int(8, 21), rng.int(0, 59)) })
  // 老用户近 30 天流水；刻意不含"今天"，今天的签到/发布等由演示现场产生
  for (let d = -30; d <= -1; d++) {
    if (rng.chance(0.8)) add('u_0001', 'sign_in', 5, d, '每日签到')
    if (rng.chance(0.3)) add('u_0001', 'publish_note', 10, d, '发布携宠动态')
    if (rng.chance(0.5)) add('u_0001', 'comment_like', rng.int(1, 8), d, '评论点赞')
    if (rng.chance(0.15)) add('u_0001', 'activity_checkin', 20, d, '活动打卡')
    if (rng.chance(0.1)) add('u_0001', 'merchant_verify', rng.int(3, 20), d, '商户消费核销')
  }
  add('u_0001', 'exchange', -200, -8, '兑换：积分兑换·无门槛 10 元')
  const others = users.filter((u) => !u.persona)
  while (list.length < 300) add(rng.pick(others)._id, rng.pick(['sign_in', 'publish_note', 'comment_like']), rng.pick([1, 5, 10]), -rng.int(1, 60), '（演示）')
  const veteranTotal = list.filter((x) => x.userId === 'u_0001').reduce((s, x) => s + x.points, 0)
  users[0].points = veteranTotal + 900 // 900 为 30 天前的历史积分
  users[0].growth = 2680
  return list
}

function buildMessages() {
  const t = [
    ['order', '预订成功', '你预订的「单次入园」已支付成功，凭核销码入园。'],
    ['order', '退款进度', '你的退款申请已提交，预计 1–3 个工作日原路退回。'],
    ['activity', '报名审核通过', '你报名的「宠物技能大赛」已通过资格审核。'],
    ['activity', '活动提醒', '你报名的活动将于明天 09:30 开始，请准时参加。'],
    ['interaction', '收到点赞', '「文君街铲屎官」赞了你的笔记。'],
    ['interaction', '新的评论', '「南河的狗子」评论了你的笔记：请问大型犬可以进吗？'],
    ['interaction', '新的关注', '「古城一家」关注了你。'],
    ['system', '疫苗提醒', '豆豆的狂犬疫苗将于 10 天后到期，记得按时接种。'],
    ['system', '欢迎来到崃撒欢', '完善宠物档案，即可获得专属携宠护照。（演示）']
  ]
  return Array.from({ length: 15 }, (_, i) => {
    const [type, title, content] = t[i % t.length]
    return { _id: id('m', i + 1, 3), userId: 'u_0001', type, title, content, read: i > 4, createdAt: at(-Math.floor(i / 2) - 1, 20 - (i % 10), 0) }
  })
}

function buildProducts() {
  const p = (n, name, kind, pointsCost, stock, extra = {}) => ({ _id: id('g', n, 2), name, kind, pointsCost, stock, cover: { url: '', w: 600, h: 600 }, desc: `${name}（演示商品）`, couponId: null, ...extra })
  return [
    p(1, '积分兑换·无门槛 10 元', 'coupon', 200, 999, { couponId: 'c_10' }),
    p(2, '森犬乐园门票 8 折券', 'coupon', 150, 300),
    p(3, '活动优先报名资格（1 次）', 'privilege', 300, 100),
    p(4, '小型犬免费洗护体验', 'service', 800, 20),
    p(5, '宠物基础体检券', 'service', 1200, 10),
    p(6, '崃撒欢 IP 徽章（占位）', 'goods', 500, 50),
    p(7, '崃撒欢帆布袋（占位）', 'goods', 600, 30),
    p(8, '限量冰箱贴（已兑完示例）', 'goods', 400, 0)
  ]
}

function buildLostPets(users) {
  const others = users.filter((u) => !u.persona)
  return Array.from({ length: 8 }, (_, i) => {
    const town = rng.pick(V.TOWNS)
    const dog = rng.chance(0.7)
    return {
      _id: id('lp', i + 1, 2),
      ownerId: rng.pick(others)._id,
      petName: rng.pick(V.PET_NAMES),
      species: dog ? 'dog' : 'cat',
      breed: dog ? rng.pick(V.DOG_BREEDS).breed : rng.pick(V.CAT_BREEDS),
      lostAt: at(-rng.int(1, 20), rng.int(6, 22)),
      town: town.name,
      location: jitter(town, 0.01),
      description: '（演示）走失时佩戴红色项圈，性格温顺，怕生。',
      images: placeholderImages(rng.int(1, 3)),
      clueCount: rng.int(0, 12),
      status: i < 2 ? 'found' : 'searching',
      contactMasked: `139****${pad(rng.int(0, 9999), 4)}`,
      createdAt: at(-rng.int(0, 20))
    }
  })
}

function buildPartners(users, routes) {
  const others = users.filter((u) => !u.persona)
  return Array.from({ length: 6 }, (_, i) => {
    const capacity = rng.int(3, 8)
    const members = rng.pickN(others, rng.int(0, capacity)).map((u) => u._id)
    return {
      _id: id('tm', i + 1, 2),
      initiatorId: rng.pick(others)._id,
      routeId: rng.pick(routes)._id,
      title: `周末一起走${rng.pick(routes).title}`,
      departAt: at(rng.int(1, 20), 9),
      sizes: rng.pickN(['small', 'medium', 'large'], rng.int(1, 3)),
      capacity,
      memberIds: members,
      needApproval: rng.chance(0.5),
      status: members.length >= capacity ? 'full' : 'open',
      desc: '（演示）自驾出发，可拼车，狗狗需已接种疫苗。',
      createdAt: at(-rng.int(0, 10))
    }
  })
}

/* ------------------------------------------------------------------ 后台：日指标与模拟聚合 */
function buildStatsDaily() {
  const days = 180
  const list = []
  for (let i = days - 1; i >= 0; i--) {
    const date = at(-i)
    const d = new Date(date + 8 * 3600e3)
    const weekday = d.getUTCDay()
    const month = d.getUTCMonth() + 1
    const dom = d.getUTCDate()
    const growth = 1 + (days - i) / days // 线性增长
    let k = (weekday === 0 || weekday === 6 ? 1.45 : 1) * growth
    if (month === 10 && dom <= 7) k *= 2.1 // 国庆
    const noise = () => rng.float(0.85, 1.15, 3)
    const row = {
      date,
      newUsers: Math.round(38 * k * noise()),
      dau: Math.round(820 * k * noise()),
      orders: Math.round(46 * k * noise()),
      gmvFen: Math.round(46 * k * noise() * rng.int(6800, 9800)),
      notes: Math.round(25 * k * noise()),
      checkins: Math.round(120 * k * noise()),
      enrollments: Math.round(14 * k * noise())
    }
    list.push(row)
  }
  // 异常样本：38 天前订单与 GMV 骤降（演示"指标异常预警"）
  const anomaly = list[list.length - 1 - 38]
  anomaly.orders = Math.round(anomaly.orders * 0.18)
  anomaly.gmvFen = Math.round(anomaly.gmvFen * 0.15)
  return list
}

function buildAggregates() {
  return {
    note: '以下为模拟聚合口径（演示），用于展示宠主画像等大样本图表',
    userTotal: 12860,
    petTotal: 15230,
    ageGroups: { '18-24': 2210, '25-34': 5420, '35-44': 3080, '45-54': 1390, '55+': 760 },
    genders: { 女: 7480, 男: 5160, 未知: 220 },
    towns: Object.fromEntries(V.TOWNS.map((t) => [t.name, rng.int(400, 3200)])),
    species: { 犬: 11630, 猫: 3410, 其他: 190 },
    dogSizes: { 小型犬: 5120, 中型犬: 4080, 大型犬: 2430 },
    consumption: { 乐园门票: 38, 洗护美容: 21, 携宠住宿: 17, 活动报名: 14, 餐饮: 10 },
    funnel: [
      { stage: '浏览场所详情', value: 48200 },
      { stage: '点击预订', value: 9600 },
      { stage: '提交订单', value: 5100 },
      { stage: '完成支付', value: 4380 },
      { stage: '到店核销', value: 3920 }
    ]
  }
}

/* ------------------------------------------------------------------ 组装与输出 */
/**
 * 活动报名记录（老用户）。状态流：
 *   reviewing 待资格审核 → approved 报名成功（待核销）| rejected 未通过
 *   approved → verified 已核销（可到点位打卡）；approved → cancelled 已取消
 * 另外留几个"报名中"的活动不报名，供现场演示完整流程。
 */
function buildEnrollments(activities) {
  const r = createRng(SEED + 101) // 独立随机流：新增集合不影响其他数据（含后台日指标）
  const byId = Object.fromEntries(activities.map((a) => [a._id, a]))
  const mk = (n, activityId, status, extra) => {
    const a = byId[activityId]
    return {
      _id: id('en', n, 3),
      activityId,
      userId: 'u_0001',
      petId: 'pet_0001',
      status,
      needReview: a.needReview,
      proofImage: null,
      rejectReason: '',
      payFen: a.priceFen,
      paid: a.priceFen > 0,
      verifyCode: String(r.int(10000000, 99999999)),
      checkedPoints: [],
      reviewAt: null,
      reviewedAt: null,
      verifiedAt: null,
      createdAt: a.createdAt + 2 * DAY,
      ...extra
    }
  }
  const ended = activities.find((a) => a.endAt < ANCHOR && a.title.includes('已结束示例'))
  const upcoming = activities.find((a) => a._id === 'a_04')
  return [
    mk(1, upcoming._id, 'approved', { reviewedAt: upcoming.createdAt + 2 * DAY }),
    mk(2, ended._id, 'verified', { verifiedAt: ended.startAt + 30 * 60e3, checkedPoints: [0, 1] })
  ]
}

function main() {
  const places = buildPlaces()
  const users = buildUsers()
  const pets = buildPets(users)
  const routes = buildRoutes(places)
  const activities = buildActivities(places, routes)
  routes[0].activityId = (activities.find((a) => a.type === 'hiking' && a.enrollDeadline > ANCHOR) || {})._id || null
  const coupons = buildCoupons()
  const userCoupons = buildUserCoupons()
  const orders = buildOrders(places, activities, users)
  const notes = buildNotes(users, pets, places)
  const comments = buildComments(notes, users)
  const relations = buildRelations(users, notes, places, routes)
  const articles = buildArticles()
  const checkins = buildCheckins(users, places)
  const challenges = buildChallenges(routes, places)
  const pointsLedger = buildPointsLedger(users)
  const messages = buildMessages()
  const products = buildProducts()
  const lostPets = buildLostPets(users)
  const partners = buildPartners(users, routes)
  // 新增集合用独立随机流生成（见 buildEnrollments），已有数据保持不变
  const enrollments = buildEnrollments(activities)

  const meta = {
    version: 1,
    seed: SEED,
    anchor: ANCHOR,
    anchorLabel: '2026-12-15（北京时间）',
    categories: V.CATEGORIES,
    facilityTypes: V.FACILITY_TYPES,
    badges: BADGES,
    personas: { veteran: 'u_0001', new: 'u_new', verifier: 'u_verifier', reviewer: 'u_reviewer' }
  }

  // 小程序端只放"演示身份"自己的订单与积分流水；其他用户的只给管理后台用，控制代码包体积
  const personaIds = new Set(Object.values(meta.personas))
  const collections = {
    places, routes, activities, users, pets,
    orders: orders.filter((o) => personaIds.has(o.userId)),
    coupons, userCoupons, notes, comments,
    relations, articles, checkins, challenges,
    pointsLedger: pointsLedger.filter((p) => personaIds.has(p.userId)),
    messages, products, lostPets, partners, enrollments
  }

  const root = path.resolve(__dirname, '..')
  const mpDir = path.join(root, 'miniprogram/mock-data')
  fs.mkdirSync(mpDir, { recursive: true })
  const header = '// 自动生成，请勿手改。修改 mock/generate.js 后执行 npm run mock\n'
  const rows = (arr) => '[\n' + arr.map((r) => '  ' + JSON.stringify(r)).join(',\n') + '\n]'

  fs.writeFileSync(path.join(mpDir, 'meta.js'), header + 'module.exports = ' + JSON.stringify(meta, null, 2) + '\n')
  for (const [name, arr] of Object.entries(collections)) {
    fs.writeFileSync(path.join(mpDir, `${name}.js`), header + 'module.exports = ' + rows(arr) + '\n')
  }
  const index =
    header +
    'module.exports = {\n' +
    ["  meta: require('./meta')"].concat(Object.keys(collections).map((n) => `  ${n}: require('./${n}')`)).join(',\n') +
    '\n}\n'
  fs.writeFileSync(path.join(mpDir, 'index.js'), index)

  const adminDir = path.join(root, 'admin/data')
  fs.mkdirSync(adminDir, { recursive: true })
  const adminData = {
    meta,
    places,
    routes,
    activities,
    users,
    pets,
    orders,
    notes,
    comments,
    coupons,
    checkins,
    statsDaily: buildStatsDaily(),
    aggregates: buildAggregates()
  }
  fs.writeFileSync(path.join(adminDir, 'mock-data.js'), '/* 自动生成，请勿手改：npm run mock */\nwindow.MOCK_DATA = ' + JSON.stringify(adminData) + '\n')

  const sizeKb = fs.readdirSync(mpDir).reduce((s, f) => s + fs.statSync(path.join(mpDir, f)).size, 0) / 1024
  console.log('[mock] 生成完成：')
  for (const [name, arr] of Object.entries(collections)) console.log(`  ${name.padEnd(14)} ${arr.length}`)
  console.log(`  小程序 mock-data 体积：${sizeKb.toFixed(1)} KB`)
}

main()
