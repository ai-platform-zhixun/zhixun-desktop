
const test = require('node:test')
const assert = require('node:assert')
const React = require('react')
const { renderToString } = require('react-dom/server')
const { registry } = require("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\.tmp-test\\registry.cjs")

test('render smoke: every component renders sample and empty data', () => {
  for (const def of registry.all()) {
    const sample = def.sample()
    const data = def.prepare({ rows: sample.rows, mapping: sample.mapping, fields: Object.keys(sample.rows[0]) }, {})
    const props = {
      data, config: {}, style: {}, width: 480, height: 260,
      emit: () => {}, filter: {}, clearFilter: () => {},
    }
    const html = renderToString(React.createElement(def.render, props))
    assert.ok(typeof html === 'string' && html.length > 0, def.id + ' renders')
    const empty = def.prepare({ rows: [], mapping: sample.mapping, fields: [] }, {})
    renderToString(React.createElement(def.render, { ...props, data: empty }))
  }
})
