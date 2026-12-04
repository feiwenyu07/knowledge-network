import assert from 'node:assert/strict'
import test from 'node:test'
import { createGraph } from '../src/client/domain/graph.js'
import { applyNodeOffsets, layoutGraph } from '../src/client/domain/layout.js'
import { graphToMarkdown, graphToSvg } from '../src/client/domain/export.js'

const graph = createGraph({
  id: 'g',
  sessionId: 's',
  turns: [
    { turn: 0, seq: 1, prompt: 'Fix <x> & y', response: 'Done' },
    { turn: 1, seq: 5, prompt: '', response: '' },
  ],
})

test('exports a Markdown outline with both turns', () => {
  const markdown = graphToMarkdown(graph)
  assert.match(markdown, /## Turn 0/)
  assert.match(markdown, /Fix <x> & y/)
  assert.match(markdown, /## Turn 1/)
  assert.match(markdown, /_\(empty\)_/)
  assert.match(markdown, /_\(no text\)_/)
})

test('exports a standalone SVG with escaped text and all edges', () => {
  const layout = layoutGraph(graph)
  const svg = graphToSvg(graph, layout)
  assert.match(svg, /^<svg /)
  assert.match(svg, /viewBox="0 0 /)
  assert.match(svg, /Fix &lt;x&gt; &amp; y/)
  assert.equal((svg.match(/<path /g) ?? []).length, 1)
  assert.equal((svg.match(/<rect x=/g) ?? []).length, 3)
})

test('expands the SVG frame to include manually dragged nodes', () => {
  const layout = layoutGraph(graph)
  const moved = applyNodeOffsets(layout, { 'turn:0': { dx: -260, dy: -30 } })
  const svg = graphToSvg(graph, moved)
  const viewBox = svg.match(/viewBox="([^"]+)"/)

  assert.ok(viewBox)
  const [x, y, width, height] = viewBox[1].split(' ').map(Number)
  assert.ok(x < 0, 'dragged node sits left of the layout box')
  assert.ok(y < 0, 'dragged node sits above the layout box')
  assert.ok(width > layout.width)
  assert.ok(height >= layout.height)
  assert.match(svg, /<rect x="-/)
})
