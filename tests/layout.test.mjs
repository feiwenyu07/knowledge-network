import assert from 'node:assert/strict'
import test from 'node:test'
import { createGraph } from '../src/client/domain/graph.js'
import { DEFAULT_METRICS, layoutGraph } from '../src/client/domain/layout.js'

const turns = [
  { turn: 1, seq: 10, prompt: 'One', response: 'A' },
  { turn: 2, seq: 20, prompt: 'Two', response: 'B' },
  { turn: 3, seq: 30, prompt: 'Three', response: 'C' },
]

test('lays a chain out top to bottom on one column', () => {
  const graph = createGraph({ id: 'g', sessionId: 's1', turns })
  const layout = layoutGraph(graph)

  assert.equal(layout.nodes.length, 3)
  assert.deepEqual(layout.nodes.map(node => node.depth), [0, 1, 2])
  assert.equal(layout.nodes[0].x, layout.nodes[1].x)
  assert.ok(layout.nodes[0].y < layout.nodes[1].y)
  assert.ok(layout.nodes[1].y < layout.nodes[2].y)
  assert.equal(layout.edges.length, 2)
  assert.match(layout.edges[0].path, /^M /)
  assert.equal(
    layout.height,
    DEFAULT_METRICS.padding * 2 + 3 * DEFAULT_METRICS.nodeHeight + 2 * DEFAULT_METRICS.verticalGap,
  )
  assert.equal(layout.width, DEFAULT_METRICS.padding * 2 + DEFAULT_METRICS.nodeWidth)
})

test('spreads siblings across a level and keeps their parent centered', () => {
  const graph = {
    id: 'branch',
    sessionId: 's1',
    nodes: [
      { id: 'root', order: 0 },
      { id: 'left', order: 1 },
      { id: 'right', order: 2 },
    ],
    edges: [
      { id: 'e1', from: 'root', to: 'left' },
      { id: 'e2', from: 'root', to: 'right' },
    ],
    roots: ['root'],
  }
  const layout = layoutGraph(graph)
  const byId = new Map(layout.nodes.map(node => [node.id, node]))

  assert.equal(byId.get('left').depth, 1)
  assert.equal(byId.get('right').depth, 1)
  assert.ok(byId.get('left').x < byId.get('right').x)
  assert.equal(byId.get('left').y, byId.get('right').y)
  assert.ok(byId.get('root').x > byId.get('left').x)
  assert.ok(byId.get('root').x < byId.get('right').x)
  assert.ok(layout.width > DEFAULT_METRICS.padding * 2 + DEFAULT_METRICS.nodeWidth)
})

test('positions cyclic input without hanging and skips unknown edge endpoints', () => {
  const graph = {
    id: 'cycle',
    sessionId: 's1',
    nodes: [{ id: 'a', order: 0 }, { id: 'b', order: 1 }],
    edges: [
      { id: 'e1', from: 'a', to: 'b' },
      { id: 'e2', from: 'b', to: 'a' },
      { id: 'e3', from: 'a', to: 'missing' },
    ],
    roots: [],
  }
  const layout = layoutGraph(graph)
  assert.equal(layout.nodes.length, 2)
  assert.equal(layout.edges.length, 2)
  for (const node of layout.nodes) {
    assert.ok(Number.isFinite(node.x))
    assert.ok(Number.isFinite(node.y))
  }
})

test('honours spacing overrides', () => {
  const graph = createGraph({ id: 'g', sessionId: 's1', turns })
  const layout = layoutGraph(graph, { nodeWidth: 200, verticalGap: 10 })
  assert.ok(layout.nodes.every(node => node.width === 200))
  assert.equal(layout.height, 48 + 3 * DEFAULT_METRICS.nodeHeight + 2 * 10)
  assert.equal(layoutGraph(createGraph({ id: 'empty', sessionId: 's1', turns: [] })).width, 0)
})
