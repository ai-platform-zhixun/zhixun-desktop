import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { renderComponent } from '../../zhixun-charts-classic/scripts/render-dashboard.mjs'
import { renderContextComponent, renderContextDashboard } from '../scripts/render-dashboard.mjs'

function pageWith(block) {
  return { title: '交付 <草案>', theme: 'light', sections: [{ title: '图表', blocks: [block] }] }
}

test('foldable cards preserve a visible title and support an initially collapsed state', () => {
  for (const render of [renderComponent, renderContextComponent]) {
    const card = { title: '指标卡', blocks: [{ type: 'metric', items: [{ label: '交付', value: 42 }] }] }
    assert.match(render(card), /^<section\b/)
    assert.match(render({ ...card, collapsible: true }), /^<details class="[^"]+" open><summary[^>]*><h2/)
    assert.match(render({ ...card, collapsible: true, collapsed: true }), /^<details class="[^"]+"><summary[^>]*><h2/)
  }
})

test('the complete catalog and individual blocks use identical data in both skills', () => {
  const { sections } = JSON.parse(readFileSync(new URL('../../../shared/chart-catalog/catalog.json', import.meta.url), 'utf8'))
  assert.equal(sections.length, 15)
  for (const section of sections) {
    for (const render of [renderComponent, renderContextComponent]) {
      const html = render(section)
      assert.match(html, new RegExp(section.title))
      assert.doesNotMatch(html, /<script|<svg|<main|(?:NaN|Infinity)%/)
    }
  }
})

test('catalog charts validate topology, signed axis values and dimensions', () => {
  for (const render of [renderComponent, renderContextComponent]) {
    const card = block => render({ title: '图形边界', blocks: [block] })
    for (const type of ['bar', 'line']) {
      const html = card({ type, items: [{ label: '周一', value: -1 }, { label: '周二', value: 3 }] })
      assert.match(html, /zc-zero" style="top:75%/)
      assert.match(html, /周一 -1/)
      assert.match(card({ type, items: [] }), /暂无数据/)
    }
    assert.throws(() => card({ type: 'stacked-bar', series: [{ label: '已交付', color: 'green' }],
      items: [{ label: '项目', values: [1, 2] }] }), /系列数量/)
    assert.throws(() => card({ type: 'heatmap', columns: ['一', '二'], items: [{ label: '团队', values: [1] }] }), /列数/)
    assert.throws(() => card({ type: 'radar', items: [{ label: '覆盖', value: 10 }] }), /三个维度/)
    assert.throws(() => card({ type: 'network', nodes: [{ id: 'a', label: '甲' }],
      edges: [{ from: 'a', to: 'b' }] }), /已定义节点/)
    assert.throws(() => card({ type: 'icons', items: [{ name: '<img>', label: '未知' }] }), /未知图标/)
  }
})

test('one component payload works with all five chart types in both styles', () => {
  const items = [{ label: '复核', color: 'pink', value: 8 }, { label: '归档', color: 'orange', value: 2 }]
  const cases = [
    [{ type: 'donut', items, unit: ' 项' }, ['8 项', '80%', '2 项', '20%']],
    [{ type: 'timing', items, composition: true }, ['合计分钟', '8分钟', '2分钟', '10分钟']],
    [{ type: 'capacity', items, limit: 12, threshold: 9, unit: ' 人天' }, ['9 人天', '8 人天', '83.33%', '80%']],
    [{ type: 'breakdown', unit: ' 项', items: items.map(item => ({ ...item, details: [
      { label: '子项', value: item.value },
    ] })) }, ['8 项', '80%', '2 项', '20%', '子项']],
    [{ type: 'timeline', series: items, items: [{ label: '周一', values: [8, 2], trend: 4 }],
      trendLabel: '用时', unit: ' 项', trendUnit: ' 分' }, ['周一', '用时', '10 项', '4 分']],
  ]
  for (const [block, values] of cases) {
    const card = { title: '交付概览', blocks: [block] }
    for (const render of [renderComponent, renderContextComponent]) {
      const html = render(card)
      for (const value of values) assert.ok(html.includes(value), `${render.name} ${block.type} 应显示 ${value}`)
    }
  }
})

test('both styles accept the same data table cells, empty tables, and key-value rows', () => {
  const rows = [[0, '<待验收>', { badge: { label: '复核中', status: 'wait' } }]]
  const data = { type: 'table', columns: ['数量', '事项', '状态'], rows }
  for (const render of [renderComponent, renderContextComponent]) {
    const card = blocks => render({ title: '表格验收', blocks })
    const html = card([data, { type: 'facts', items: [{ label: '缺失数', value: 0 }] }])
    assert.match(html, /&lt;待验收&gt;/)
    assert.match(html, /<th scope="col"[^>]*>数量<\/th>/)
    assert.match(html, /<td(?: [^>]*)?>0<\/td>/)
    assert.match(html, /复核中/)
    assert.match(html, /<dt(?: [^>]*)?>缺失数<\/dt>/)
    assert.match(card([{ ...data, rows: [] }]), /colspan="3"[^>]*>暂无数据/)
    assert.throws(() => card([{ ...data, rows: [[0]] }]), /列数/)
    assert.throws(() => card([{ ...data, columns: [], rows: [] }]), /至少一列/)
  }
})

test('five chart types handle no data and zero values, and capacity preserves actual overage', () => {
  const zero = { label: '未发生', color: 'slate', value: 0 }
  for (const render of [renderComponent, renderContextComponent]) {
    const card = block => render({ title: '边界验收', blocks: [block] })
    for (const items of [[], [zero]]) {
      assert.doesNotMatch(card({ type: 'donut', items }), /conic-gradient/)
      assert.match(card({ type: 'timing', items }), /暂无.*耗时/)
      assert.match(card({ type: 'capacity', items, limit: 10 }), /0%/)
    }
    assert.doesNotMatch(card({ type: 'breakdown', items: [] }), /<details/)
    assert.match(card({ type: 'capacity', items: [{ ...zero, value: 15 }], limit: 10, threshold: 10 }), /150%/)
    assert.match(card({ type: 'timeline', items: [], series: [zero], trendLabel: '时长' }), /暂无时间线数据/)
    assert.doesNotMatch(card({ type: 'timeline', items: [{ label: '周一', values: [0], trend: 0 }],
      series: [zero], trendLabel: '时长' }), /(?:NaN|Infinity)/)
  }
})

test('ring reserves a gap between segments without changing their displayed proportions', () => {
  const items = [{ label: '完成', color: 'green', value: 7 }, { label: '待办', color: 'amber', value: 3 }]
  const html = renderContextDashboard(pageWith({ type: 'donut', items }))
  assert.match(html, /交付 &lt;草案&gt;/)
  assert.match(html, /transparent 0% 0\.25%/)
  assert.match(html, /69\.75%.*70\.25%/)
  assert.match(html, /class="context-share">70%/)
  assert.doesNotMatch(renderContextDashboard(pageWith({ type: 'donut', items: [items[0]] })), /conic-gradient\([^\n]*transparent/)
})

test('rejects invalid theme, scale, data and palette values', () => {
  assert.throws(() => renderContextDashboard({ title: '示例', theme: 'auto' }), /主题/)
  assert.throws(() => renderContextDashboard(pageWith({ type: 'capacity', limit: 0, items: [] })), /容量/)
  for (const item of [{ label: '试验', color: 'blue', value: -1 }, { label: '试验', color: 'foreign', value: 1 }]) {
    assert.throws(() => renderContextDashboard(pageWith({ type: 'donut', items: [item] })), /非负数|颜色/)
  }
  assert.throws(() => renderContextDashboard(pageWith({ type: 'timeline', trendLabel: '耗时', series: [
    { label: '完成', color: 'green' },
  ], items: [{ label: '周一', values: [1, 2], trend: 1 }] })), /系列/)
})
