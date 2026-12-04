import assert from 'node:assert/strict'
import test from 'node:test'
import { createGraph } from '../src/client/domain/graph.js'
import { applyNodeOffsets, contentBounds, DEFAULT_METRICS, layoutGraph, layoutGrid } from '../src/client/domain/layout.js'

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

test('applies manual node offsets and redraws connected edges', () => {
  const graph = createGraph({ id: 'g', sessionId: 's1', turns })
  const base = layoutGraph(graph)
  const before = base.edges[0].path
  const moved = applyNodeOffsets(base, { 'turn:2': { dx: 30, dy: -12 } })

  const node = moved.nodes.find(item => item.id === 'turn:2')
  assert.equal(node.x, base.nodes[1].x + 30)
  assert.equal(node.y, base.nodes[1].y - 12)
  assert.notEqual(moved.edges[0].path, before)
  assert.equal(moved.nodes[0], base.nodes[0])
  assert.equal(applyNodeOffsets(base, {}), base)
})

test('bounds follow nodes dragged outside the automatic layout box', () => {
  const graph = createGraph({ id: 'g', sessionId: 's1', turns })
  const base = layoutGraph(graph)
  const moved = applyNodeOffsets(base, {
    'turn:1': { dx: -320, dy: -40 },
    'turn:3': { dx: 480, dy: 120 },
  })
  const first = moved.nodes.find(node => node.id === 'turn:1')
  const last = moved.nodes.find(node => node.id === 'turn:3')
  const bounds = contentBounds(moved)

  assert.equal(bounds.x, first.x)
  assert.equal(bounds.y, first.y)
  assert.equal(bounds.x + bounds.width, last.x + last.width)
  assert.equal(bounds.y + bounds.height, last.y + last.height)
  assert.ok(bounds.width > base.width)
  assert.ok(bounds.height > base.height)

  // Without offsets the bounds are exactly the node extents of the layout.
  const own = contentBounds(base)
  assert.equal(own.x, Math.min(...base.nodes.map(node => node.x)))
  assert.equal(own.y, Math.min(...base.nodes.map(node => node.y)))
  assert.equal(own.width, base.width - DEFAULT_METRICS.padding * 2)
  assert.equal(own.height, base.height - DEFAULT_METRICS.padding * 2)

  const padded = contentBounds(moved, 10)
  assert.equal(padded.x, bounds.x - 10)
  assert.equal(padded.y, bounds.y - 10)
  assert.equal(padded.width, bounds.width + 20)
  assert.equal(padded.height, bounds.height + 20)
  assert.deepEqual(
    contentBounds({ nodes: [], edges: [], width: 0, height: 0 }),
    { x: 0, y: 0, width: 0, height: 0 },
  )
})

test('lays out a grid with a fixed column count', () => {
  const graph = createGraph({ id: 'g', sessionId: 's1', turns })
  const layout = layoutGrid(graph, {}, 2)
  assert.equal(layout.nodes.length, 3)
  assert.equal(layout.nodes[1].x, layout.nodes[0].x + DEFAULT_METRICS.nodeWidth + DEFAULT_METRICS.horizontalGap)
  assert.equal(layout.nodes[2].y, layout.nodes[0].y + DEFAULT_METRICS.nodeHeight + DEFAULT_METRICS.verticalGap)
  assert.equal(layout.edges.length, 2)
})

