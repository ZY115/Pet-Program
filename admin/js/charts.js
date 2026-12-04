/**
 * 后台图表公共件（ECharts 配置）：单一纵轴、单序列不放图例、细柱 + 4px 圆角、值标在柱端、悬停提示。
 * 每张图配"查看数据表"（见 core.js 的 tableView）。
 */
(function () {
  const { fmt, el, escapeHtml } = AdminApp

  function tooltipBase(t) {
    return { backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink1, fontSize: 12 }, extraCssText: 'box-shadow: 0 4px 16px rgba(0,0,0,.08);' }
  }

  function barOption(t, names, values, valueFmt, horizontal) {
    const catAxis = {
      type: 'category',
      data: names,
      inverse: horizontal,
      axisLine: { lineStyle: { color: t.baseline } },
      axisTick: { show: false },
      axisLabel: { color: t.ink1, width: horizontal ? 150 : undefined, overflow: 'truncate' }
    }
    const valAxis = { type: 'value', splitLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.ink2, formatter: (v) => fmt.compact(v) } }
    return {
      animation: false,
      grid: { left: 8, right: horizontal ? 48 : 16, top: horizontal ? 8 : 24, bottom: 4, containLabel: true },
      tooltip: Object.assign(tooltipBase(t), {
        trigger: 'item',
        formatter: (p) => `<b>${escapeHtml(valueFmt(p.value))}</b><br/><span style="color:${t.ink2}">${escapeHtml(p.name)}</span>`
      }),
      xAxis: horizontal ? valAxis : catAxis,
      yAxis: horizontal ? catAxis : valAxis,
      series: [
        {
          type: 'bar',
          data: values,
          barMaxWidth: 24,
          itemStyle: { color: t.series1, borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] },
          emphasis: { itemStyle: { opacity: 0.8 } },
          label: { show: true, position: horizontal ? 'right' : 'top', color: t.ink1, fontSize: 11, formatter: (p) => valueFmt(p.value) }
        }
      ]
    }
  }

  function card(title, sub, chartClass) {
    const chartNode = el('div', { class: 'chart ' + (chartClass || '') })
    const node = el('div', { class: 'card' }, [el('h3', { text: title }), el('div', { class: 'sub', text: sub }), chartNode])
    return { node, chartNode }
  }

  AdminApp.charts = { tooltipBase, barOption, card }
})()
