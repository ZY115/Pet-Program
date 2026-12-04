/**
 * 尚未实现的后台页面：说明计划内容（取自报价表）与已接入的 Mock 数据量，走查时一眼看清进度。
 */
(function () {
  const { data, el } = AdminApp
  const online = data.places.filter((p) => p.status === 'online').length

  const PLANS = {
    business: { title: '经营数据分析', ms: 'M1', items: ['用户增长与留存', '宠主画像（年龄 / 性别 / 区域）', '消费结构与趋势', '客单价与复购分析'], preview: `已接入模拟聚合：${data.aggregates.userTotal.toLocaleString()} 名用户画像口径` },
    venue: { title: '场所运营分析', ms: 'M1', items: ['场所到访热度排行', '预订量 TOP 榜', '评分分布', '时段利用率与转化漏斗'], preview: `已接入：${data.places.length} 个场所、${data.checkins.length} 条打卡、转化漏斗 5 级` },
    community: { title: '社区与活动分析', ms: 'M1', items: ['笔记发布与互动趋势', '话题热度', '打卡参与度', '活动报名与到场率'], preview: `已接入：${data.notes.length} 篇笔记、${data.comments.length} 条评论、${data.activities.length} 个活动` },
    places: { title: '场所 / 路线管理', ms: 'M2', items: ['场所增删改查', '批量导入', '上下架', '准入标签维护', '路线编辑与推荐位配置'], preview: `已接入：${data.places.length} 个场所（在线 ${online}）、${data.routes.length} 条路线` },
    orders: { title: '订单 / 预订管理', ms: 'M2', items: ['订单查询与详情', '状态手动调整', '退款审核', '核销记录'], preview: `已接入：${data.orders.length} 笔订单（覆盖全部状态）` },
    users: { title: '用户管理', ms: 'M2', items: ['用户列表与详情', '宠物档案查看', '封禁 / 解封'], preview: `已接入：${data.users.length} 名用户、${data.pets.length} 份宠物档案` },
    review: { title: '内容审核', ms: 'M2', items: ['审核队列', '敏感词命中高亮', '驳回与违规下架', '举报处理记录'], preview: `待审核 ${data.notes.filter((n) => n.status === 'reviewing').length} 篇（其中命中敏感词 ${data.notes.filter((n) => n.sensitiveHits && n.sensitiveHits.length).length} 篇）` },
    activities: { title: '活动 / 优惠券管理', ms: 'M2', items: ['活动创建与编辑', '报名名单导出', '优惠券批量生成与发放', '使用统计'], preview: `已接入：${data.activities.length} 个活动、${data.coupons.length} 种优惠券` },
    reports: { title: '数据报表导出', ms: 'M2', items: ['自定义时间区间报表', '常用报表模板', 'Excel / CSV 导出与打印排版'], preview: `可用日指标：${data.statsDaily.length} 天` },
    settings: { title: '系统设置与权限', ms: 'M2', items: ['管理员账号', '角色权限配置', '系统参数（积分规则、敏感词等）', '操作日志'], preview: '当前用右上角"当前角色"模拟三种角色的菜单权限' }
  }

  for (const [key, plan] of Object.entries(PLANS)) {
    if (AdminApp.pages[key]) continue // 已实现的页面不被占位覆盖
    AdminApp.pages[key] = {
      title: plan.title,
      render(root) {
        root.textContent = ''
        root.appendChild(el('div', { class: 'placeholder' }, [
          el('span', { class: 'tag', text: `${plan.ms} 实现` }),
          el('h3', { text: plan.title }),
          el('ul', null, plan.items.map((i) => el('li', { text: i }))),
          el('p', { text: plan.preview })
        ]))
      }
    }
  }
})()
