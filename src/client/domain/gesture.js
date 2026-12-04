/**
 * Screen-space gesture math for the network canvas.
 *
 * Pure number functions: the drag and edge-scroll behaviour can be tested
 * without a DOM, and the canvas keeps only the React wiring.
 *
 * @module domain/gesture
 */

/**
 * Distance from a canvas edge, in screen pixels, that starts an auto-scroll.
 * Matches the fit margin, so fitted content sits just outside the zone and a
 * grab inside a node does not start scrolling by accident.
 */
export const EDGE_PAN_ZONE = 32
/** Fastest auto-scroll while a node is held at the canvas edge, px/second. */
export const EDGE_PAN_SPEED = 640

/**
 * Convert a client point to graph coordinates for one viewport transform.
 *
 * @param {number} clientX - pointer x in client coordinates.
 * @param {number} clientY - pointer y in client coordinates.
 * @param {{ left: number, top: number }} rect - canvas box in client coordinates.
 * @param {{ scale: number, x: number, y: number }} view - viewport transform.
 * @returns {{ x: number, y: number }} graph point under the pointer.
 */
export function graphPointAt(clientX, clientY, rect, view) {
  return {
    x: (clientX - rect.left - view.x) / view.scale,
    y: (clientY - rect.top - view.y) / view.scale,
  }
}

/**
 * Clamp a client point into a rectangle.
 *
 * A node dragged past the panel edge would otherwise be clipped while the
 * canvas scrolls; clamping the anchor to the canvas keeps it visible at that
 * edge. Edge scrolling still uses the real pointer position.
 *
 * @param {number} clientX - pointer x in client coordinates.
 * @param {number} clientY - pointer y in client coordinates.
 * @param {{ left: number, top: number, right: number, bottom: number }} rect - canvas box.
 * @returns {{ x: number, y: number }} point inside the box.
 */
export function clampToRect(clientX, clientY, rect) {
  return {
    x: Math.min(Math.max(clientX, rect.left), rect.right),
    y: Math.min(Math.max(clientY, rect.top), rect.bottom),
  }
}

/**
 * Whether a node can be positioned by hand.
 *
 * Turn nodes and the branch nodes hanging off them live on the unbounded
 * session canvas, where a drag writes a per-session offset. Session-overview
 * nodes are a fixed index laid out per visit and have no such offset, so a drag
 * there could only look stuck.
 *
 * @param {{ kind?: string }} node - positioned graph node.
 * @returns {boolean} true when a drag may move the node.
 */
export function canDragNode(node) {
  return node.kind === 'turn' || node.kind === 'branch'
}

/**
 * Node offset that keeps the grabbed point of the node under the pointer.
 *
 * Mapping through the pointer's current graph point (instead of accumulating
 * screen deltas) means the node keeps following the cursor while the canvas
 * scrolls beneath it and while the user zooms mid-drag.
 *
 * @param {{ dx: number, dy: number }} start - offset at grab time.
 * @param {{ x: number, y: number }} startGraph - graph point under the pointer at grab time.
 * @param {{ x: number, y: number }} pointerGraph - graph point under the pointer now.
 * @returns {{ dx: number, dy: number }} new offset.
 */
export function offsetForPointerDrag(start, startGraph, pointerGraph) {
  return {
    dx: start.dx + pointerGraph.x - startGraph.x,
    dy: start.dy + pointerGraph.y - startGraph.y,
  }
}

/**
 * Signed auto-scroll speed for one axis while a node is dragged near an edge.
 *
 * The canvas is unbounded, so dragging a node towards an edge scrolls the view
 * instead of stopping the node at the edge. Speed ramps over the edge zone and
 * is capped once the pointer is outside the canvas.
 *
 * @param {number} pointer - pointer position on this axis, in client pixels.
 * @param {number} start - canvas start edge, in client pixels.
 * @param {number} end - canvas end edge, in client pixels.
 * @returns {number} signed speed; positive scrolls the content toward the start.
 */
export function edgePanSpeed(pointer, start, end) {
  const zone = Math.min(EDGE_PAN_ZONE, Math.max(1, (end - start) / 2))
  const towardsStart = start + zone - pointer
  if (towardsStart > 0) return -EDGE_PAN_SPEED * Math.min(1, towardsStart / zone)
  const towardsEnd = pointer - (end - zone)
  if (towardsEnd > 0) return EDGE_PAN_SPEED * Math.min(1, towardsEnd / zone)
  return 0
}
