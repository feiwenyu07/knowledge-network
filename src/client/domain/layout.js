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
 * Build the cubic path from one positioned node's bottom edge to another's
 * top edge. Positions carry their own width and height, so offsets can reuse
 * this without recomputing the whole layout.
 * @param {{ x: number, y: number, width: number, height: number }} source - positioned parent node.
 * @param {{ x: number, y: number }} target - positioned child node.
 * @returns {string} SVG path data.
 */
export function edgePathBetween(source, target) {
  const x1 = source.x + source.width / 2
  const y1 = source.y + source.height
  const x2 = target.x + target.width / 2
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
    edges.push({ ...edge, path: edgePathBetween(source, target) })
  }

  const height = metrics.padding * 2 + levelCount * metrics.nodeHeight + (levelCount - 1) * metrics.verticalGap
  return { nodes: positioned, edges, width: contentWidth, height }
}

/**
 * Position nodes in a fixed-column grid.
 *
 * Used by the session overview and as the alternate turn layout: it keeps
 * labels readable instead of shrinking a wide multi-root row to fit.
 *
 * @param {{ nodes: readonly object[], edges: readonly object[] }} graph - graph to lay out.
 * @param {Partial<typeof DEFAULT_METRICS>} [overrides] - geometry overrides.
 * @param {number} [columns] - fixed column count.
 * @returns {{ nodes: object[], edges: object[], width: number, height: number }} positioned graph.
 */
export function layoutGrid(graph, overrides = {}, columns = 2) {
  const metrics = { ...DEFAULT_METRICS, ...overrides }
  if (graph.nodes.length === 0) return { nodes: [], edges: [], width: 0, height: 0 }
  const count = Math.max(1, Math.min(Math.trunc(columns), graph.nodes.length))
  const rows = Math.ceil(graph.nodes.length / count)
  const width = metrics.padding * 2 + count * metrics.nodeWidth + (count - 1) * metrics.horizontalGap
  const height = metrics.padding * 2 + rows * metrics.nodeHeight + (rows - 1) * metrics.verticalGap
  const nodes = graph.nodes.map((node, index) => ({
    ...node,
    x: metrics.padding + (index % count) * (metrics.nodeWidth + metrics.horizontalGap),
    y: metrics.padding + Math.floor(index / count) * (metrics.nodeHeight + metrics.verticalGap),
    width: metrics.nodeWidth,
    height: metrics.nodeHeight,
    depth: Math.floor(index / count),
    order: index,
  }))
  const byId = new Map(nodes.map(node => [node.id, node]))
  const edges = graph.edges.flatMap((edge) => {
    const source = byId.get(edge.from)
    const target = byId.get(edge.to)
    return source === undefined || target === undefined
      ? []
      : [{ ...edge, path: edgePathBetween(source, target) }]
  })
  return { nodes, edges, width, height }
}

/**
 * Apply user drag offsets to positioned nodes and redraw the affected edges.
 * Offsets are in graph units (already divided by the viewport scale by the
 * caller). Empty offsets return the original layout so untouched graphs keep
 * identity and memoized rows stay still.
 *
 * @param {{ nodes: readonly object[], edges: readonly object[], width: number, height: number }} layout - base layout.
 * @param {Readonly<Record<string, { dx: number, dy: number }>>} offsets - node id to drag offset.
 * @returns {object} layout with offsets applied.
 */
export function applyNodeOffsets(layout, offsets) {
  const entries = Object.entries(offsets)
  if (entries.length === 0) return layout

  const nodes = layout.nodes.map((node) => {
    const offset = offsets[node.id]
    return offset === undefined ? node : { ...node, x: node.x + offset.dx, y: node.y + offset.dy }
  })
  const byId = new Map(nodes.map(node => [node.id, node]))
  const edges = layout.edges.map((edge) => {
    const source = byId.get(edge.from)
    const target = byId.get(edge.to)
    return source === undefined || target === undefined
      ? edge
      : { ...edge, path: edgePathBetween(source, target) }
  })
  return { ...layout, nodes, edges }
}

/**
 * Bounding box of the positioned nodes, including manually dragged ones.
 *
 * The automatic layout no longer limits where a node can be dragged, so the
 * viewport fit, the minimap, and exports derive their extents from the nodes
 * themselves instead of the layout size. An empty layout keeps its own box;
 * callers that draw an empty graph guard on `nodes.length` first.
 *
 * @param {{ nodes: readonly object[], width: number, height: number }} layout - positioned graph.
 * @param {number} [padding] - extra graph units on every side.
 * @returns {{ x: number, y: number, width: number, height: number }} content bounds.
 */
export function contentBounds(layout, padding = 0) {
  if (layout.nodes.length === 0) {
    return { x: 0, y: 0, width: Math.max(0, layout.width), height: Math.max(0, layout.height) }
  }
  const pad = Number.isFinite(padding) ? Math.max(0, padding) : 0
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const node of layout.nodes) {
    minX = Math.min(minX, node.x)
    minY = Math.min(minY, node.y)
    maxX = Math.max(maxX, node.x + node.width)
    maxY = Math.max(maxY, node.y + node.height)
  }
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  }
}
