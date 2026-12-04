import assert from 'node:assert/strict'
import test from 'node:test'
import { matchingNodeIds, nodeMatches, normalizeQuery } from '../src/client/domain/search.js'

const nodes = [
  { id: 'turn:1', title: 'Fix the parser', body: 'The tokenizer was wrong.' },
  { id: 'turn:2', title: 'Write docs', body: 'Parser reference and examples.' },
  { id: 'turn:3', title: '', body: 'Unrelated answer' },
]

test('normalizes case and whitespace', () => {
  assert.equal(normalizeQuery('  PARSER  '), 'parser')
  assert.equal(normalizeQuery(undefined), '')
})

test('matches title or answer body', () => {
  assert.equal(nodeMatches(nodes[0], 'parser'), true)
  assert.equal(nodeMatches(nodes[1], 'parser'), true)
  assert.equal(nodeMatches(nodes[2], 'parser'), false)
  assert.equal(nodeMatches(nodes[2], ''), true)
})

test('returns null for an inactive query and a Set of ids otherwise', () => {
  assert.equal(matchingNodeIds(nodes, '   '), null)
  const matches = matchingNodeIds(nodes, 'PARSER')
  assert.deepEqual([...matches].sort(), ['turn:1', 'turn:2'])
  assert.equal(matchingNodeIds(nodes, 'missing').size, 0)
})
