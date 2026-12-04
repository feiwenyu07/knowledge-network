import assert from 'node:assert/strict'
import test from 'node:test'
import { createGraph } from '../src/client/domain/graph.js'
import { layoutGraph } from '../src/client/domain/layout.js'

/**
 * Build a long, completed session.
 * @param {number} count - turn count.
 * @returns {object} graph.
 */
function longGraph(count) {
  const turns = Array.from({ length: count }, (_, index) => ({
    turn: index + 1,
    seq: (index + 1) * 3,
    prompt: `Question ${index + 1}`,
    response: `Answer ${index + 1}`,
  }))
  return createGraph({ id: 'long', sessionId: 's1', turns })
}

test('folds and lays out a 500-turn session without quadratic growth', () => {
  const started = performance.now()
  const graph = longGraph(500)
  const layout = layoutGraph(graph)
  const elapsed = performance.now() - started

  assert.equal(graph.nodes.length, 500)
  assert.equal(graph.edges.length, 499)
  assert.equal(layout.nodes.length, 500)
  assert.equal(layout.edges.length, 499)
  assert.ok(Number.isFinite(layout.width))
  assert.ok(Number.isFinite(layout.height))
  // Generous bound: guards against accidental O(n²) work, not a benchmark.
  assert.ok(elapsed < 2000, `layout took ${elapsed.toFixed(1)} ms`)
})

test('positions a 1000-turn graph deterministically', () => {
  const first = layoutGraph(longGraph(1000))
  const second = layoutGraph(longGraph(1000))
  assert.deepEqual(
    first.nodes.map(node => [node.id, node.x, node.y]),
    second.nodes.map(node => [node.id, node.x, node.y]),
  )
  assert.equal(first.nodes[0].depth, 0)
  assert.equal(first.nodes[999].depth, 999)
})
