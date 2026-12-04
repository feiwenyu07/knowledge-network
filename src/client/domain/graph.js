/**
 * Pure graph model for a session's conversation network.
 *
 * This module is deliberately free of React, Cordis, and DSH types: it only
 * knows nodes, edges, and roots. That keeps the model reusable by a future
 * Host-side projection, testable in Node, and cheap to extend with new node
 * kinds (for example, branch sessions) without touching the renderer.
 *
 * @module domain/graph
 */

/** Node kind for one started conversation turn. */
export const TURN_NODE_KIND = 'turn'

/** Edge kind for the ordinary "next turn in the same session" relation. */
export const SEQUENCE_EDGE_KIND = 'sequence'

/**
 * Test whether a value carries the fields a turn node needs.
 * @param {unknown} value - candidate projection entry.
 * @returns {boolean} true for a usable turn outline entry.
 */
function isTurnEntry(value) {
  if (value === null || typeof value !== 'object') return false
  const turn = value.turn
  const seq = value.seq
  return Number.isInteger(turn) && turn >= 0
    && Number.isInteger(seq) && seq >= 0
}

/**
 * Build the node for one turn outline entry.
 * @param {object} entry - normalized turn outline entry.
 * @param {number} order - position in the outline, used as a stable tiebreaker.
 * @param {string} sessionId - owning session identity.
 * @returns {object} graph node.
 */
function turnNode(entry, order, sessionId) {
  const title = typeof entry.prompt === 'string' ? entry.prompt : ''
  const body = typeof entry.response === 'string' ? entry.response : ''
  return {
    id: `turn:${entry.turn}`,
    kind: TURN_NODE_KIND,
    sessionId,
    turn: entry.turn,
    seq: entry.seq,
    title,
    body,
    hasResponse: body !== '',
    order,
  }
}

/**
 * Build an ordered chain graph from a session's turn outline.
 *
 * The current data source is linear, but the graph shape is not: nodes carry
 * their own order and edges carry explicit endpoints, so a branch-aware source
 * can return the same structure. Invalid entries are ignored rather than
 * failing the whole view.
 *
 * @param {object} input - graph input.
 * @param {string} input.id - stable graph identity.
 * @param {string} input.sessionId - owning session identity.
 * @param {readonly unknown[] | undefined} input.turns - turn outline entries.
 * @returns {{ id: string, sessionId: string, nodes: object[], edges: object[], roots: string[] }} graph.
 */
export function createGraph({ id, sessionId, turns }) {
  const entries = []
  let previousTurn = -1
  for (const entry of Array.isArray(turns) ? turns : []) {
    if (!isTurnEntry(entry) || entry.turn <= previousTurn) continue
    previousTurn = entry.turn
    entries.push(entry)
  }
  const nodes = entries.map((entry, order) => turnNode(entry, order, sessionId))
  const edges = []

  for (let index = 1; index < nodes.length; index += 1) {
    const from = nodes[index - 1]
    const to = nodes[index]
    edges.push({
      id: `sequence:${from.id}->${to.id}`,
      kind: SEQUENCE_EDGE_KIND,
      from: from.id,
      to: to.id,
    })
  }

  const targets = new Set(edges.map(edge => edge.to))
  const roots = nodes.filter(node => !targets.has(node.id)).map(node => node.id)
  return { id, sessionId, nodes, edges, roots }
}

/**
 * Count the visible graph's primary facts.
 * @param {{ nodes: readonly unknown[], edges: readonly unknown[] }} graph - graph to measure.
 * @returns {{ nodes: number, edges: number }} counts.
 */
export function graphStats(graph) {
  return { nodes: graph.nodes.length, edges: graph.edges.length }
}

/**
 * Find a node's direct neighbours in either direction.
 * @param {{ edges: readonly { from: string, to: string }[] }} graph - graph to inspect.
 * @param {string} nodeId - node whose neighbours are wanted.
 * @returns {Set<string>} neighbour identities, excluding the node itself.
 */
export function neighboursOf(graph, nodeId) {
  const neighbours = new Set()
  for (const edge of graph.edges) {
    if (edge.from === nodeId) neighbours.add(edge.to)
    else if (edge.to === nodeId) neighbours.add(edge.from)
  }
  neighbours.delete(nodeId)
  return neighbours
}
