/** Miniature graph overview with the current viewport rectangle. */
import { contentBounds } from '../domain/layout.js'
import { h, useReact } from '../runtime.js'

/** Breathing room around the nodes inside the map, in graph units. */
const MINIMAP_PADDING = 18

/**
 * Clamp a value to an interval.
 * @param {number} value - value.
 * @param {number} min - lower bound.
 * @param {number} max - upper bound.
 * @returns {number} bounded value.
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/**
 * Render the minimap and let a click or drag recentre the canvas.
 * @param {object} props - minimap props.
 * @param {{ nodes: readonly object[], edges: readonly object[], width: number, height: number }} props.layout - positioned graph.
 * @param {{ scale: number, x: number, y: number }} props.view - canvas transform.
 * @param {{ width: number, height: number }} props.size - canvas size.
 * @param {string | null} props.selectedId - selected node.
 * @param {string | null} props.runningNodeId - running node.
 * @param {Set<string> | null} props.matchingIds - search matches.
 * @param {(graphX: number, graphY: number) => void} props.onCenter - centre the canvas on a graph point.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} minimap element.
 */
export function Minimap({
  layout, view, size, selectedId, runningNodeId, matchingIds, onCenter, t,
}) {
  const React = useReact()
  const svgRef = React.useRef(null)
  const dragging = React.useRef(false)
  // The map frames the nodes themselves, so a node dragged outside the
  // automatic layout box still appears (and can be reached) here.
  const bounds = React.useMemo(() => contentBounds(layout, MINIMAP_PADDING), [layout])

  const edgeLines = React.useMemo(() => {
    const byId = new Map(layout.nodes.map(node => [node.id, node]))
    return layout.edges.map((edge) => {
      const from = byId.get(edge.from)
      const to = byId.get(edge.to)
      if (from === undefined || to === undefined) return null
      return (
        <line
          key={edge.id}
          x1={from.x + from.width / 2}
          y1={from.y + from.height / 2}
          x2={to.x + to.width / 2}
          y2={to.y + to.height / 2}
          vectorEffect="non-scaling-stroke"
        />
      )
    })
  }, [layout])

  const nodeDots = React.useMemo(() => layout.nodes.map((node) => {
    const dimmed = matchingIds !== null && !matchingIds.has(node.id)
    const selected = node.id === selectedId
    const running = node.id === runningNodeId
    return (
      <span
        key={node.id}
        className={`kn-minimap-dot${selected ? ' is-selected' : ''}${running ? ' is-running' : ''}${dimmed ? ' is-dimmed' : ''}`}
        style={{
          left: `${(((node.x + node.width / 2) - bounds.x) / bounds.width) * 100}%`,
          top: `${(((node.y + node.height / 2) - bounds.y) / bounds.height) * 100}%`,
        }}
      />
    )
  }), [bounds, layout, matchingIds, runningNodeId, selectedId])

  // Intersection of the visible canvas with the framed content, in graph units.
  const contentRight = bounds.x + bounds.width
  const contentBottom = bounds.y + bounds.height
  const viewLeft = -view.x / view.scale
  const viewTop = -view.y / view.scale
  const left = clamp(viewLeft, bounds.x, contentRight)
  const top = clamp(viewTop, bounds.y, contentBottom)
  const width = Math.max(0, Math.min(viewLeft + size.width / view.scale, contentRight) - left)
  const height = Math.max(0, Math.min(viewTop + size.height / view.scale, contentBottom) - top)

  /**
   * Centre the canvas on the pointer's graph coordinate.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer event.
   * @returns {void}
   */
  const centerAt = (event) => {
    const svg = svgRef.current
    if (svg === null) return
    const rect = svg.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const x = bounds.x + ((event.clientX - rect.left) / rect.width) * bounds.width
    const y = bounds.y + ((event.clientY - rect.top) / rect.height) * bounds.height
    onCenter(clamp(x, bounds.x, bounds.x + bounds.width), clamp(y, bounds.y, bounds.y + bounds.height))
  }

  const onPointerDown = (event) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragging.current = true
    centerAt(event)
  }

  const onPointerMove = (event) => {
    if (!dragging.current) return
    centerAt(event)
  }

  const onPointerUp = (event) => {
    if (!dragging.current) return
    dragging.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div
      className="kn-minimap"
      data-kn-minimap
      role="group"
      aria-label={t('minimap.label')}
      title={t('minimap.hint')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <svg
        ref={svgRef}
        viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <g className="kn-minimap-edges">{edgeLines}</g>
        <rect
          className="kn-minimap-viewport"
          x={left}
          y={top}
          width={Math.max(0, width)}
          height={Math.max(0, height)}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="kn-minimap-dots" aria-hidden="true">{nodeDots}</span>
    </div>
  )
}
