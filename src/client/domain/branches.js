/**
 * Pure branch relationships and their graph projection.
 *
 * A branch record is deliberately small: the parent session, the turn that
 * spawned it, and the event boundary used by `sessions.fork`. The child session
 * keeps its own turns; the parent graph only gains one branch node connected
 * to the spawning turn.
 *
 * @module domain/branches
 */

/** Node kind for a child session attached to a parent turn. */
export const BRANCH_NODE_KIND = 'branch'
/** Edge kind linking a turn to its branch. */
export const BRANCH_EDGE_KIND = 'branch'

/**
 * Validate one branch record.
 * @param {unknown} value - candidate.
 * @returns {{ parentId: string, atSeq: number, turn: number, createdAt: number } | null} normalized record.
 */
export function normalizeBranch(value) {
  if (value === null || typeof value !== 'object') return null
  const { parentId, atSeq, turn, createdAt } = value
  if (typeof parentId !== 'string' || parentId === '') return null
  if (!Number.isSafeInteger(atSeq) || atSeq < 0) return null
  if (!Number.isSafeInteger(turn) || turn < 0) return null
  return {
    parentId,
    atSeq,
    turn,
    createdAt: Number.isFinite(createdAt) ? createdAt : 0,
  }
}

/**
 * Validate a whole links map.
 * @param {unknown} value - candidate map.
 * @returns {Record<string, object>} valid links.
 */
export function normalizeLinks(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const links = {}
  for (const [childId, record] of Object.entries(value)) {
    if (typeof childId !== 'string' || childId === '') continue
    const normalized = normalizeBranch(record)
    if (normalized !== null) links[childId] = normalized
  }
  return links
}

/**
 * Children of one session, newest last.
 * @param {Record<string, { parentId: string, turn: number, createdAt: number }>} links - all branch links.
 * @param {string} sessionId - parent identity.
 * @returns {{ childId: string, link: object }[]} children.
 */
export function childrenOf(links, sessionId) {
  return Object.entries(links)
    .filter(([, link]) => link.parentId === sessionId)
    .sort((left, right) => left[1].turn - right[1].turn || left[1].createdAt - right[1].createdAt)
    .map(([childId, link]) => ({ childId, link }))
}

/**
 * Split stored branch records into what the graph may draw and what the store
 * must drop.
 *
 * A record only means something while both ends still exist: the spawning turn
 * it hangs from and the Child Session a click would open. An archived Session
 * still exists — DSH only removes it from the sidebar — so its record stays and
 * unarchiving brings the node back; a Session missing from the Host list is
 * gone for good and its record is dropped.
 *
 * The caller owns the Host snapshot: an empty or not-yet-pulled list is not
 * evidence of deletion, so only call this once membership is authoritative.
 *
 * @param {Record<string, object>} links - normalized branch links.
 * @param {ReadonlySet<string>} existingSessionIds - Sessions the Host still lists.
 * @param {ReadonlySet<string>} archivedSessionIds - Sessions away from the sidebar.
 * @returns {{ visible: Record<string, object>, stale: string[] }} drawable links and deleted Child ids.
 */
export function splitLinks(links, existingSessionIds, archivedSessionIds) {
  const visible = {}
  const stale = []
  let hidden = 0
  for (const [childId, link] of Object.entries(links)) {
    if (!existingSessionIds.has(childId) || !existingSessionIds.has(link.parentId)) {
      stale.push(childId)
      continue
    }
    if (archivedSessionIds.has(childId) || archivedSessionIds.has(link.parentId)) {
      hidden += 1
      continue
    }
    visible[childId] = link
  }
  // Keep identity when the graph shows every record: the panel memoizes on it.
  if (stale.length === 0 && hidden === 0) return { visible: links, stale }
  return { visible, stale }
}

/**
 * Attach branch session nodes to a turn graph.
 *
 * Branch order sits between the spawning turn and its next turn so the branch
 * appears beside the fork point instead of below it.
 *
 * @param {object} graph - base turn graph.
 * @param {readonly { childId: string, title?: string, link: object }[]} branches - branch sessions.
 * @returns {object} graph with branch nodes and edges.
 */
export function attachBranchNodes(graph, branches) {
  if (branches.length === 0) return graph
  const nodes = graph.nodes.slice()
  const edges = graph.edges.slice()
  const byId = new Map(nodes.map(node => [node.id, node]))
  branches.forEach((branch, index) => {
    const parent = byId.get(`turn:${branch.link.turn}`)
    if (parent === undefined) return
    const id = `branch:${branch.childId}`
    if (byId.has(id)) return
    const node = {
      id,
      kind: BRANCH_NODE_KIND,
      sessionId: graph.sessionId,
      branchSessionId: branch.childId,
      parentTurn: branch.link.turn,
      title: typeof branch.title === 'string' ? branch.title : '',
      body: '',
      hasResponse: true,
      order: (parent.order ?? 0) + 0.25 + index * 0.001,
      seq: branch.link.atSeq,
    }
    nodes.push(node)
    byId.set(id, node)
    edges.push({
      id: `branch:${branch.childId}`,
      kind: BRANCH_EDGE_KIND,
      from: parent.id,
      to: id,
    })
  })
  return { ...graph, nodes, edges }
}

/**
 * Remove branch nodes and their edges.
 * @param {object} graph - graph that may contain branch nodes.
 * @returns {object} turn-only graph.
 */
export function withoutBranchNodes(graph) {
  const branchIds = new Set(graph.nodes.filter(node => node.kind === BRANCH_NODE_KIND).map(node => node.id))
  if (branchIds.size === 0) return graph
  return {
    ...graph,
    nodes: graph.nodes.filter(node => !branchIds.has(node.id)),
    edges: graph.edges.filter(edge => !branchIds.has(edge.from) && !branchIds.has(edge.to)),
  }
}
