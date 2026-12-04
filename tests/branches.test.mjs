import assert from 'node:assert/strict'
import test from 'node:test'
import { createGraph } from '../src/client/domain/graph.js'
import {
  attachBranchNodes, childrenOf, normalizeBranch, normalizeLinks, splitLinks, withoutBranchNodes,
} from '../src/client/domain/branches.js'

const turns = [
  { turn: 0, seq: 1, prompt: 'one', response: 'a' },
  { turn: 1, seq: 5, prompt: 'two', response: 'b' },
  { turn: 2, seq: 9, prompt: 'three', response: 'c' },
]

test('normalizes valid branch records and drops malformed ones', () => {
  assert.deepEqual(normalizeBranch({ parentId: 'p', atSeq: 5, turn: 1, createdAt: 3 }), {
    parentId: 'p', atSeq: 5, turn: 1, createdAt: 3,
  })
  assert.equal(normalizeBranch({ parentId: 'p', atSeq: -1, turn: 1 }), null)
  assert.deepEqual(normalizeLinks({ a: { parentId: 'p', atSeq: 1, turn: 0 }, b: null }), {
    a: { parentId: 'p', atSeq: 1, turn: 0, createdAt: 0 },
  })
})

test('finds children in turn order', () => {
  const links = {
    c: { parentId: 'p', atSeq: 9, turn: 2, createdAt: 2 },
    a: { parentId: 'p', atSeq: 5, turn: 1, createdAt: 3 },
    b: { parentId: 'q', atSeq: 1, turn: 0, createdAt: 1 },
  }
  assert.deepEqual(childrenOf(links, 'p').map(child => child.childId), ['a', 'c'])
})

test('attaches branch nodes to their spawning turn and removes them again', () => {
  const graph = createGraph({ id: 'g', sessionId: 's', turns })
  const attached = attachBranchNodes(graph, [
    { childId: 'child-1', title: 'Branch one', link: { parentId: 's', atSeq: 5, turn: 1, createdAt: 1 } },
  ])
  const branch = attached.nodes.find(node => node.id === 'branch:child-1')
  assert.equal(branch.kind, 'branch')
  assert.equal(branch.branchSessionId, 'child-1')
  assert.equal(branch.parentTurn, 1)
  assert.equal(attached.edges.at(-1).from, 'turn:1')
  assert.equal(attached.edges.at(-1).kind, 'branch')
  assert.equal(attached.nodes.length, 4)

  const stripped = withoutBranchNodes(attached)
  assert.equal(stripped.nodes.length, 3)
  assert.equal(stripped.edges.length, 2)
})

test('a deleted branch session loses its node and its record', () => {
  const links = {
    kept: { parentId: 's', atSeq: 5, turn: 1, createdAt: 1 },
    deleted: { parentId: 's', atSeq: 9, turn: 2, createdAt: 2 },
    orphaned: { parentId: 'gone', atSeq: 1, turn: 0, createdAt: 3 },
  }

  // Both ends are still listed: nothing is stale, nothing is hidden.
  const listed = splitLinks(links, new Set(['s', 'kept', 'deleted']), new Set())
  assert.deepEqual(listed.stale, ['orphaned'])
  assert.deepEqual(Object.keys(listed.visible), ['kept', 'deleted'])
  assert.equal(listed.visible.kept, links.kept)

  // Deleting the forked conversation removes both the record and its node.
  const afterDelete = splitLinks(links, new Set(['s', 'kept']), new Set())
  assert.deepEqual(afterDelete.stale, ['deleted', 'orphaned'])
  const graph = attachBranchNodes(createGraph({ id: 'g', sessionId: 's', turns }), childrenOf(afterDelete.visible, 's')
    .map(({ childId, link }) => ({ childId, link })))
  assert.deepEqual(graph.nodes.filter(node => node.kind === 'branch').map(node => node.branchSessionId), ['kept'])
})

test('an archived branch session hides its node but keeps its record', () => {
  const links = { child: { parentId: 'p', atSeq: 3, turn: 1, createdAt: 1 } }
  const existing = new Set(['p', 'child'])

  const archived = splitLinks(links, existing, new Set(['child']))
  assert.deepEqual(archived.stale, [])
  assert.deepEqual(archived.visible, {})

  // Unarchiving restores the node from the record the archive kept.
  const restored = splitLinks(links, existing, new Set())
  assert.equal(restored.visible, links)

  // An archived parent hides the child's own copy of the trail just the same.
  const parentArchived = splitLinks(links, existing, new Set(['p']))
  assert.deepEqual(parentArchived.stale, [])
  assert.deepEqual(parentArchived.visible, {})
})

test('splitting keeps the map identity when every record is visible', () => {
  const links = { a: { parentId: 'p', atSeq: 1, turn: 0, createdAt: 0 } }
  const split = splitLinks(links, new Set(['a', 'p']), new Set())
  assert.equal(split.visible, links)
  assert.deepEqual(split.stale, [])
})
