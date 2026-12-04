import assert from 'node:assert/strict'
import test from 'node:test'
import { createSessionGraph } from '../src/client/domain/session-graph.js'

const sessionsById = {
  root: { sessionId: 'root', displayTitle: 'Root', origin: 'user' },
  branch: { sessionId: 'branch', displayTitle: 'Branch', origin: 'user' },
  sub: { sessionId: 'sub', displayTitle: 'Sub', origin: 'subagent', parentSessionId: 'root' },
  foreign: { sessionId: 'foreign', displayTitle: 'Foreign', origin: 'user' },
}

test('builds session nodes, branch edges, and subagent lineage', () => {
  const graph = createSessionGraph({
    sessionIds: ['root', 'branch'],
    sessionsById,
    links: { branch: { parentId: 'root', atSeq: 3, turn: 1 } },
    currentSessionId: 'root',
  })
  assert.deepEqual(graph.nodes.map(node => node.sessionId).sort(), ['branch', 'root', 'sub'])
  assert.equal(graph.nodes.find(node => node.sessionId === 'root').kind, 'session')
  const kinds = graph.edges.map(edge => edge.kind).sort()
  assert.deepEqual(kinds, ['branch', 'subagent'])
  assert.equal(graph.edges.find(edge => edge.kind === 'branch').from, 'session:root')
})

test('ignores unknown sessions and self edges', () => {
  const graph = createSessionGraph({
    sessionIds: ['root', 'missing'],
    sessionsById,
    links: { root: { parentId: 'root', atSeq: 1, turn: 0 } },
    currentSessionId: 'root',
  })
  assert.deepEqual(graph.nodes.map(node => node.sessionId).sort(), ['root', 'sub'])
  assert.equal(graph.edges.length, 1)
})
