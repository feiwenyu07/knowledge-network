import assert from 'node:assert/strict'
import test from 'node:test'
import { createGraph, graphStats, neighboursOf } from '../src/client/domain/graph.js'

test('builds one node per valid turn and a sequence edge between neighbours', () => {
  const graph = createGraph({
    id: 'session:s1',
    sessionId: 's1',
    turns: [
      { turn: 1, seq: 10, prompt: 'First question', response: 'First answer' },
      { turn: 2, seq: 20, prompt: 'Second question', response: '' },
      { turn: 3, seq: 30, prompt: 'Third question', response: 'Third answer' },
    ],
  })

  assert.equal(graph.nodes.length, 3)
  assert.equal(graph.edges.length, 2)
  assert.deepEqual(graph.roots, ['turn:1'])
  assert.equal(graph.nodes[0].title, 'First question')
  assert.equal(graph.nodes[1].hasResponse, false)
  assert.equal(graph.edges[0].from, 'turn:1')
  assert.equal(graph.edges[0].to, 'turn:2')
  assert.deepEqual(graphStats(graph), { nodes: 3, edges: 2 })
  assert.deepEqual([...neighboursOf(graph, 'turn:2')].sort(), ['turn:1', 'turn:3'])
})

test('drops malformed entries instead of failing the view', () => {
  const graph = createGraph({
    id: 'session:s1',
    sessionId: 's1',
    turns: [
      null,
      { turn: 1, seq: 10, prompt: 'ok', response: 'ok' },
      { turn: '2', seq: 20, prompt: 'bad', response: '' },
      { turn: 3, seq: -1, prompt: 'bad', response: '' },
    ],
  })

  assert.equal(graph.nodes.length, 1)
  assert.equal(graph.edges.length, 0)
})

test('accepts a missing outline as an empty graph', () => {
  const graph = createGraph({ id: 'session:s1', sessionId: 's1', turns: undefined })
  assert.deepEqual(graph.nodes, [])
  assert.deepEqual(graph.edges, [])
  assert.deepEqual(graph.roots, [])
})

test('keeps one node per strictly increasing turn', () => {
  const graph = createGraph({
    id: 'session:s1',
    sessionId: 's1',
    turns: [
      { turn: 1, seq: 10, prompt: 'one', response: '' },
      { turn: 1, seq: 11, prompt: 'duplicate', response: '' },
      { turn: 2, seq: 20, prompt: 'two', response: '' },
    ],
  })
  assert.deepEqual(graph.nodes.map(node => node.id), ['turn:1', 'turn:2'])
  assert.equal(graph.edges.length, 1)
})
