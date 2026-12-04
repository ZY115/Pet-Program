/**
 * 内容审核管理（报价表 #49）：审核队列、敏感词命中高亮、通过 / 驳回 / 违规下架、操作留痕、敏感词库。
 * 演示环境：审核结果保存在本浏览器（localStorage），与小程序端的 Mock 数据互不相通；
 * 正式版两端共用云数据库，审核结果实时生效。
 */
(function () {
  const { data, el } = AdminApp
  const KEY = 'admin:review'
  const WORDS_KEY = 'admin:sensitive-words'
  const DEFAULT_WORDS = ['加V私聊', '高价收狗', '代办犬证', '私下交易']
  const TABS = [
    ['reviewing', '待审核'],
    ['published', '已通过'],
    ['rejected', '已驳回'],
    ['removed', '已下架']
  ]
  const STATUS_TEXT = { reviewing: '待审核', published: '已通过', rejected: '已驳回', removed: '已下架' }
  let tab = 'reviewing'
  let openId = null

  const userName = {}
  data.users.forEach((u) => {
    userName[u._id] = u.nickname
  })

  const load = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) || d
    } catch (e) {
      return d
    }
  }
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v))
  const state = () => load(KEY, { overrides: {}, log: [] })
  const words = () => load(WORDS_KEY, DEFAULT_WORDS)

  function notes() {
    const ov = state().overrides
    const ws = words()
    return data.notes.map((n) => {
      const o = ov[n._id]
      const text = n.title + n.content
      return Object.assign({}, n, o ? { status: o.status, rejectReason: o.reason } : {}, { hits: ws.filter((w) => text.indexOf(w) >= 0) })
    })
  }

  function act(note, status, reason) {
    const s = state()
    s.overrides[note._id] = { status, reason: reason || '', at: Date.now() }
    s.log.unshift({ at: Date.now(), noteId: note._id, title: note.title, from: STATUS_TEXT[note.status], to: STATUS_TEXT[status], reason: reason || '', role: localStorage.getItem('admin:role') || 'admin' })
    s.log = s.log.slice(0, 50)
    save(KEY, s)
    AdminApp.rerender()
  }

  /** 正文里把命中的敏感词标红（全部用文本节点拼接，不用 innerHTML） */
  function highlighted(text, hits) {
    if (!hits.length) return [document.createTextNode(text)]
    const re = new RegExp(`(${hits.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g')
    return text.split(re).filter(Boolean).map((part) => (hits.indexOf(part) >= 0 ? el('mark', { class: 'hit', text: part }) : document.createTextNode(part)))
  }

  function render(root) {
    root.textContent = ''
    const all = notes()
    const count = (st) => all.filter((n) => n.status === st).length
    const today = state().log.filter((l) => Date.now() - l.at < 86400e3).length

    root.appendChild(el('div', { class: 'tiles tiles--4' }, [
      ['待审核', count('reviewing')],
      ['敏感词命中', all.filter((n) => n.status === 'reviewing' && n.hits.length).length],
      ['今日已处理', today],
      ['累计下架', count('removed')]
    ].map(([label, value]) => el('div', { class: 'tile' }, [el('div', { class: 'tile-label', text: label }), el('div', { class: 'tile-value', text: String(value) })]))))

    root.appendChild(el('div', { class: 'info-note', text: '演示环境：审核结果只保存在本浏览器，与小程序端的演示数据互不相通；正式版两端共用云数据库，审核后实时生效。' }))

    root.appendChild(el('div', { class: 'filters' }, [
      el('div', { class: 'seg', role: 'tablist' }, TABS.map(([k, label]) => el('button', { class: k === tab ? 'on' : '', role: 'tab', 'aria-selected': String(k === tab), text: `${label} ${count(k)}`, onclick: () => { tab = k; openId = null; AdminApp.rerender() } })))
    ]))

    const list = all.filter((n) => n.status === tab).sort((a, b) => b.hits.length - a.hits.length || b.createdAt - a.createdAt)
    const rows = list.map((n) => {
      const actions = el('td', { class: 'actions' })
      if (n.status !== 'published') actions.appendChild(el('button', { class: 'btn-s ok', text: '通过', onclick: (e) => { e.stopPropagation(); act(n, 'published') } }))
      if (n.status === 'reviewing') {
        actions.appendChild(el('button', { class: 'btn-s', text: '驳回', onclick: (e) => {
          e.stopPropagation()
          const reason = window.prompt('驳回原因（将通知作者）', n.hits.length ? `命中敏感词：${n.hits.join('、')}` : '内容与携宠出行无关')
          if (reason !== null) act(n, 'rejected', reason)
        } }))
      }
      if (n.status !== 'removed') {
        actions.appendChild(el('button', { class: 'btn-s danger', text: '下架', onclick: (e) => {
          e.stopPropagation()
          const reason = window.prompt('下架原因', '违规内容')
          if (reason !== null) act(n, 'removed', reason)
        } }))
      }
      const tr = el('tr', { class: 'row-click', onclick: () => { openId = openId === n._id ? null : n._id; AdminApp.rerender() } }, [
        el('td', null, [el('div', { class: 'cell-title', text: n.title }), n.rejectReason ? el('div', { class: 'cell-sub', text: n.rejectReason }) : null]),
        el('td', { text: userName[n.authorId] || n.authorId }),
        el('td', null, n.hits.length ? n.hits.map((h) => el('span', { class: 'hit-tag', text: h })) : [el('span', { class: 'muted-s', text: '—' })]),
        el('td', { class: 'num', text: AdminApp.fmt.fullDate(n.createdAt) }),
        actions
      ])
      const out = [tr]
      if (openId === n._id) {
        out.push(el('tr', { class: 'detail-row' }, [el('td', { colspan: '5' }, [el('div', { class: 'detail-text' }, highlighted(n.content, n.hits)), el('div', { class: 'cell-sub', text: `图片 ${n.images.length} 张${n.video ? ' · 含视频' : ''} · 话题 ${n.topics.join(' ')}` })])]))
      }
      return out
    })

    const table = el('table', { class: 'queue' }, [
      el('thead', null, el('tr', null, ['内容', '作者', '敏感词', '发布时间', '操作'].map((h, i) => el('th', { class: i === 3 ? 'num' : '', text: h })))),
      el('tbody', null, rows.length ? [].concat.apply([], rows) : [el('tr', null, el('td', { colspan: '5', class: 'empty', text: '暂无内容' }))])
    ])
    const left = el('div', { class: 'card' }, [el('h3', { text: '审核队列' }), el('div', { class: 'sub', text: '点击一行展开正文，命中的敏感词标红' }), el('div', { class: 'table-wrap tall' }, table)])

    const wordInput = el('input', { class: 'input', placeholder: '新增敏感词' })
    const right = el('div', { class: 'side-col' }, [
      el('div', { class: 'card' }, [
        el('h3', { text: '敏感词库' }),
        el('div', { class: 'word-list' }, words().map((w) => el('span', { class: 'word', text: w }, [el('button', { class: 'word-x', 'aria-label': `删除 ${w}`, text: '×', onclick: () => { save(WORDS_KEY, words().filter((x) => x !== w)); AdminApp.rerender() } })]))),
        el('div', { class: 'word-add' }, [wordInput, el('button', { class: 'btn-s ok', text: '添加', onclick: () => {
          const v = wordInput.value.trim()
          if (v && words().indexOf(v) < 0) {
            save(WORDS_KEY, words().concat(v))
            AdminApp.rerender()
          }
        } })])
      ]),
      el('div', { class: 'card' }, [
        el('h3', { text: '操作日志' }),
        el('div', { class: 'log' }, state().log.length ? state().log.slice(0, 12).map((l) => el('div', { class: 'log-item' }, [
          el('div', { text: `${l.from} → ${l.to}：${l.title}` }),
          el('div', { class: 'cell-sub', text: `${new Date(l.at).toLocaleString('zh-CN', { hour12: false })} · ${l.role}${l.reason ? ' · ' + l.reason : ''}` })
        ])) : [el('div', { class: 'cell-sub', text: '暂无操作' })]),
        el('button', { class: 'btn-s', text: '重置演示审核数据', onclick: () => { localStorage.removeItem(KEY); localStorage.removeItem(WORDS_KEY); AdminApp.rerender() } })
      ])
    ])
    root.appendChild(el('div', { class: 'review-grid' }, [left, right]))
  }

  AdminApp.pages.review = { title: '内容审核', render }
})()
