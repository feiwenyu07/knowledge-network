/**
 * Deterministic layered layout for the conversation graph.
 *
 * The layout is a pure function of the graph and a small metrics object. It has
 * no DOM dependency, so the renderer only applies the returned coordinates and
 * a future layout (radial, force-directed, branch columns) can be selected
 * without changing components.
 *
 * @module domain/layout
 */

/** Default geometry, in unscaled CSS pixels. */
export const DEFAULT_METRICS = Object.freeze({
  nodeWidth: 252,
  nodeHeight: 116,
  horizontalGap: 28,
  verticalGap: 52,
  padding: 24,
})

/**
 * Choose how far each node sits from the graph's roots.
 *
 * Breadth-first relaxation handles a tree, a chain, and a DAG. The depth guard
 * and the visited pass keep a malformed cyclic edge from looping forever or
 * leaving a node unpositioned.
 *
 * @param {{ nodes: readonly object[], edges: readonly { from: string, to: string }[] }} graph - graph to measure.
 * @returns {Map<string, number>} depth by node id.
 */
function depthsOf(graph) {
  const byId = new Map(graph.nodes.map(node => [node.id, node]))
  const children = new Map()
  const incoming = new Set()
  for (const edge of graph.edges) {
    if (!byId.has(edge.from) || !byId.has(edge.to)) continue
    const list = children.get(edge.from) ?? []
    list.push(edge.to)
    children.set(edge.from, list)
    incoming.add(edge.to)
  }

  const depths = new Map()
  const queue = []
  const seed = (nodeId) => {
    if (depths.has(nodeId)) return
    depths.set(nodeId, 0)
    queue.push(nodeId)
  }
  const drain = () => {
    for (let head = 0; head < queue.length; head += 1) {
      const from = queue[head]
      const depth = depths.get(from) ?? 0
      for (const to of children.get(from) ?? []) {
        const next = depth + 1
        // The guard bounds pathological cycles: no node may sit deeper than
        // the graph is wide.
        if (next >= graph.nodes.length) continue
        if (next <= (depths.get(to) ?? -1)) continue
        depths.set(to, next)
        queue.push(to)
      }
    }
    queue.length = 0
  }

  for (const node of graph.nodes) {
    if (!incoming.has(node.id)) seed(node.id)
  }
  drain()

  // A disconnected cycle has no root, but it still needs every node
  // positioned; seeding one node at depth zero is the only stable answer.
  for (const node of graph.nodes) {
    if (depths.has(node.id)) continue
    seed(node.id)
    drain()
  }
  return depths
}

/**
 * Build the cubic path from one node's bottom edge to another's top edge.
 * @param {{ x: number, y: number }} source - positioned parent node.
 * @param {{ x: number, y: number }} target - positioned child node.
 * @param {{ nodeWidth: number, nodeHeight: number }} metrics - resolved geometry.
 * @returns {string} SVG path data.
 */
function edgePath(source, target, metrics) {
  const x1 = source.x + metrics.nodeWidth / 2
  const y1 = source.y + metrics.nodeHeight
  const x2 = target.x + metrics.nodeWidth / 2
  const y2 = target.y
  const middle = (y1 + y2) / 2
  return `M ${x1} ${y1} C ${x1} ${middle}, ${x2} ${middle}, ${x2} ${y2}`
}

/**
 * Position every node and edge of a graph.
 *
 * @param {{ nodes: readonly object[], edges: readonly object[] }} graph - graph to lay out.
 * @param {Partial<typeof DEFAULT_METRICS>} [overrides] - geometry overrides.
 * @returns {{ nodes: object[], edges: object[], width: number, height: number }} positioned graph.
 */
export function layoutGraph(graph, overrides = {}) {
  const metrics = { ...DEFAULT_METRICS, ...overrides }
  if (graph.nodes.length === 0) return { nodes: [], edges: [], width: 0, height: 0 }

  const depths = depthsOf(graph)
  const levels = new Map()
  for (const node of graph.nodes) {
    const depth = depths.get(node.id) ?? 0
    const level = levels.get(depth) ?? []
    level.push(node)
    levels.set(depth, level)
  }

  // Stable order inside a level: the data source's order, then identity.
  for (const level of levels.values()) {
    level.sort((left, right) => (left.order ?? 0) - (right.order ?? 0) || left.id.localeCompare(right.id))
  }

  const rowWidthOf = level => level.length * metrics.nodeWidth + (level.length - 1) * metrics.horizontalGap
  let widest = 0
  let levelCount = 0
  for (const [depth, level] of levels) {
    widest = Math.max(widest, rowWidthOf(level))
    levelCount = Math.max(levelCount, depth + 1)
  }
  const contentWidth = widest + metrics.padding * 2

  const positioned = []
  const byId = new Map()
  for (const [depth, level] of [...levels.entries()].sort((left, right) => left[0] - right[0])) {
    const rowWidth = level.length * metrics.nodeWidth + (level.length - 1) * metrics.horizontalGap
    const startX = metrics.padding + (widest - rowWidth) / 2
    level.forEach((node, index) => {
      const placed = {
        ...node,
        x: startX + index * (metrics.nodeWidth + metrics.horizontalGap),
        y: metrics.padding + depth * (metrics.nodeHeight + metrics.verticalGap),
        width: metrics.nodeWidth,
        height: metrics.nodeHeight,
        depth,
      }
      positioned.push(placed)
      byId.set(node.id, placed)
    })
  }

  const edges = []
  for (const edge of graph.edges) {
    const source = byId.get(edge.from)
    const target = byId.get(edge.to)
    if (source === undefined || target === undefined) continue
    edges.push({ ...edge, path: edgePath(source, target, metrics) })
  }

  const height = metrics.padding * 2 + levelCount * metrics.nodeHeight + (levelCount - 1) * metrics.verticalGap
  return { nodes: positioned, edges, width: contentWidth, height }
}
