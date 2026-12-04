/**
 * Session-level graph for the cross-session overview.
 *
 * This is the P3 sibling of the turn graph: each node is a whole session, and
 * edges come from the durable branch store (fork children) plus the Host's
 * subagent parent pointer. It deliberately does not load other sessions' turn
 * outlines.
 *
 * @module domain/session-graph
 */

/** Node kind for a whole-session overview node. */
export const SESSION_NODE_KIND = 'session'

/**
 * Build a session graph.
 * @param {object} input - graph input.
 * @param {readonly string[]} input.sessionIds - workspace session ids.
 * @param {Record<string, object>} input.sessionsById - session summaries.
 * @param {Record<string, object>} input.links - branch links.
 * @param {string} input.currentSessionId - current session.
 * @returns {object} graph ready for layout.
 */
export function createSessionGraph({ sessionIds, sessionsById, links, currentSessionId }) {
  const ids = new Set()
  for (const id of sessionIds) if (sessionsById[id] !== undefined) ids.add(id)

  // Include subagent children of any visible session. They may not be listed in
  // the workspace, but their parent pointer is durable and makes the lineage
  // meaningful.
  let changed = true
  while (changed) {
    changed = false
    for (const [id, summary] of Object.entries(sessionsById)) {
      if (ids.has(id)) continue
      if (summary?.origin !== 'subagent') continue
      if (typeof summary.parentSessionId === 'string' && ids.has(summary.parentSessionId)) {
        ids.add(id)
        changed = true
      }
    }
  }

  const ordered = [...ids]
  const nodes = ordered.map((id, order) => {
    const summary = sessionsById[id]
    return {
      id: `session:${id}`,
      kind: SESSION_NODE_KIND,
      sessionId: id,
      title: typeof summary?.displayTitle === 'string' ? summary.displayTitle : '',
      body: id === currentSessionId ? 'current' : '',
      current: id === currentSessionId,
      hasResponse: true,
      order,
    }
  })
  const nodeBySession = new Map(nodes.map(node => [node.sessionId, node]))
  const edges = []
  const addEdge = (fromId, toId, kind) => {
    const from = nodeBySession.get(fromId)
    const to = nodeBySession.get(toId)
    if (from === undefined || to === undefined || from.id === to.id) return
    edges.push({ id: `${kind}:${from.id}->${to.id}`, kind, from: from.id, to: to.id })
  }

  for (const [childId, link] of Object.entries(links)) {
    addEdge(link.parentId, childId, 'branch')
  }
  for (const id of ordered) {
    const summary = sessionsById[id]
    if (summary?.origin === 'subagent' && typeof summary.parentSessionId === 'string') {
      addEdge(summary.parentSessionId, id, 'subagent')
    }
  }

  const targets = new Set(edges.map(edge => edge.to))
  const roots = nodes.filter(node => !targets.has(node.id)).map(node => node.id)
  return { id: 'session-overview', sessionId: currentSessionId, nodes, edges, roots }
}
