/** Zoomable, pannable canvas that positions the graph's nodes and edges. */
import { h, useReact } from '../runtime.js'
import { clampToRect, canDragNode, edgePanSpeed, graphPointAt, offsetForPointerDrag } from '../domain/gesture.js'
import { neighboursOf } from '../domain/graph.js'
import { Minimap } from './Minimap.jsx'
import { NodeCard } from './NodeCard.jsx'

/** Pointer travel, in screen pixels, before a node click becomes a drag. */
const DRAG_THRESHOLD = 3

/**
 * Draw every edge. Memoized at the canvas so panning does not rebuild paths.
 * @param {object} props - edge layer props.
 * @param {readonly object[]} props.edges - positioned edges.
 * @param {string | null} props.highlightId - focused node id.
 * @param {Set<string> | null} props.matchingIds - search matches, or null.
 * @returns {*} SVG element.
 */
function EdgeLayer({ edges, highlightId, matchingIds }) {
  return (
    <svg className="kn-edges" width="100%" height="100%" aria-hidden="true" focusable="false">
      {edges.map((edge) => {
        const active = highlightId !== null && (edge.from === highlightId || edge.to === highlightId)
        const muted = highlightId !== null && !active
        const searchMuted = matchingIds !== null
          && !active
          && (!matchingIds.has(edge.from) || !matchingIds.has(edge.to))
        return (
          <path
            key={edge.id}
            className={`kn-edge${edge.kind === 'branch' ? ' is-branch' : ''}${edge.kind === 'subagent' ? ' is-subagent' : ''}${active ? ' is-active' : ''}${muted ? ' is-muted' : ''}${searchMuted ? ' is-search-muted' : ''}`}
            d={edge.path}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
    </svg>
  )
}

/**
 * Render the network canvas.
 * @param {object} props - canvas props.
 * @param {{ nodes: readonly object[], edges: readonly object[], width: number, height: number }} props.layout - positioned graph with offsets applied.
 * @param {object} props.graph - domain graph, for neighbour lookup.
 * @param {{ scale: number, x: number, y: number }} props.view - viewport transform.
 * @param {{ width: number, height: number }} props.size - canvas size.
 * @param {import('react').RefObject<HTMLElement | null>} props.canvasRef - viewport element.
 * @param {string | null} props.selectedId - selected node id.
 * @param {string | null} props.runningNodeId - the session's open-turn node.
 * @param {number} props.localeRevision - locale revision for memoized rows.
 * @param {Set<string> | null} props.matchingIds - search matches, or null.
 * @param {Record<string, { dx: number, dy: number }>} props.offsets - manual node offsets.
 * @param {(id: string, dx: number, dy: number) => void} props.onNodeOffset - persist one drag.
 * @param {(id: string) => void} props.onSelect - selection command.
 * @param {(x: number, y: number) => void} props.panTo - absolute pan command.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} canvas element.
 */
export function NetworkCanvas({
  layout, graph, view, size, canvasRef, selectedId, runningNodeId, localeRevision,
  matchingIds, offsets, onNodeOffset, onSelect, panTo, t,
}) {
  const React = useReact()
  const [hoveredId, setHoveredId] = React.useState(null)
  const [panning, setPanning] = React.useState(false)
  const [draggingId, setDraggingId] = React.useState(null)
  const drag = React.useRef(null)
  const suppressClick = React.useRef(null)
  // Mirror of the viewport transform: the edge-scroll loop runs in an
  // animation frame and must not read a stale render closure.
  const viewRef = React.useRef(view)
  React.useLayoutEffect(() => { viewRef.current = view }, [view])
  const MemoNodeCard = React.useMemo(() => React.memo(NodeCard), [])
  const MemoEdgeLayer = React.useMemo(() => React.memo(EdgeLayer), [])

  const highlightId = hoveredId ?? selectedId
  const neighbours = React.useMemo(
    () => (highlightId === null ? null : neighboursOf(graph, highlightId)),
    [graph, highlightId],
  )

  const centerOn = React.useCallback((graphX, graphY) => {
    panTo(size.width / 2 - graphX * view.scale, size.height / 2 - graphY * view.scale)
  }, [panTo, size.height, size.width, view.scale])

  /**
   * Place the dragged node under the pointer's current graph point.
   *
   * Mapping through the live viewport (instead of accumulating screen deltas)
   * keeps the node under the pointer while the canvas scrolls beneath it and
   * while the user zooms mid-drag. There is no layout-box clamp: a node can be
   * placed anywhere on the unbounded canvas.
   *
   * @returns {void}
   */
  const applyNodeDrag = React.useCallback(() => {
    const state = drag.current
    if (state === null || state.kind !== 'node') return
    // A pointer that leaves the panel would otherwise drag the node out of the
    // clipped canvas; anchor it to the edge and let edge scrolling continue.
    const anchor = clampToRect(state.lastClientX, state.lastClientY, state.rect)
    const pointer = graphPointAt(anchor.x, anchor.y, state.rect, viewRef.current)
    const offset = offsetForPointerDrag(state.start, state.startGraph, pointer)
    onNodeOffset(state.id, offset.dx, offset.dy)
  }, [onNodeOffset])

  /**
   * Scroll the canvas while a node is held near an edge, re-anchoring the node
   * to the pointer on every frame so it keeps following the cursor.
   *
   * @param {number} now - animation frame timestamp.
   * @returns {void}
   */
  const stepEdgePan = React.useCallback((now) => {
    const state = drag.current
    if (state === null || state.kind !== 'node' || !state.element.isConnected) return
    const rect = state.element.getBoundingClientRect()
    state.rect = rect
    const speedX = edgePanSpeed(state.lastClientX, rect.left, rect.right)
    const speedY = edgePanSpeed(state.lastClientY, rect.top, rect.bottom)
    if (speedX === 0 && speedY === 0) {
      state.rafId = null
      state.lastFrameAt = null
      return
    }
    const elapsed = state.lastFrameAt === null ? 16 : Math.min(32, Math.max(0, now - state.lastFrameAt))
    state.lastFrameAt = now
    const current = viewRef.current
    const x = current.x - (speedX * elapsed) / 1000
    const y = current.y - (speedY * elapsed) / 1000
    viewRef.current = { ...current, x, y }
    panTo(x, y)
    applyNodeDrag()
    state.rafId = requestAnimationFrame(stepEdgePan)
  }, [applyNodeDrag, panTo])

  // A running edge-scroll frame must not survive the canvas unmounting.
  React.useEffect(() => () => {
    const state = drag.current
    drag.current = null
    if (state !== null && state.rafId !== null) cancelAnimationFrame(state.rafId)
  }, [])

  // Alt-tab, a hidden tab, or a stolen capture can skip pointer-up; stop the
  // gesture so an edge scroll cannot keep running in the background.
  React.useEffect(() => {
    const cancel = () => {
      const state = drag.current
      if (state === null) return
      drag.current = null
      if (state.rafId !== null) cancelAnimationFrame(state.rafId)
      setDraggingId(null)
      setPanning(false)
    }
    const onVisibilityChange = () => {
      if (document.hidden) cancel()
    }
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  /**
   * Start a pan on blank canvas, or a candidate node drag on a node.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer down event.
   * @returns {void}
   */
  const onPointerDown = (event) => {
    if (event.button !== 0) return
    // A live gesture owns the pointer. An uncaptured node candidate left by a
    // lost release is stale and may be replaced.
    if (drag.current !== null) {
      if (drag.current.kind === 'pan' || drag.current.captured) return
      drag.current = null
    }
    const target = event.target
    if (target !== null && typeof target.closest === 'function' && target.closest('[data-kn-minimap]') !== null) return

    const nodeElement = target !== null && typeof target.closest === 'function'
      ? target.closest('[data-kn-node]')
      : null
    if (nodeElement !== null) {
      const id = nodeElement.getAttribute('data-node-id')
      const node = layout.nodes.find(candidate => candidate.id === id)
      if (node === undefined) return
      // Turn nodes and their branch nodes are freely placeable; session-overview
      // nodes belong to a fixed index and have no per-session offset.
      if (!canDragNode(node)) return
      const start = offsets[node.id] ?? { dx: 0, dy: 0 }
      const rect = event.currentTarget.getBoundingClientRect()
      drag.current = {
        kind: 'node',
        pointerId: event.pointerId,
        id: node.id,
        element: event.currentTarget,
        startX: event.clientX,
        startY: event.clientY,
        // Graph point under the pointer at grab time; the drag offset is the
        // difference to the pointer's current graph point.
        startGraph: graphPointAt(event.clientX, event.clientY, rect, view),
        start,
        rect,
        lastClientX: event.clientX,
        lastClientY: event.clientY,
        moved: false,
        captured: false,
        rafId: null,
        lastFrameAt: null,
      }
      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      kind: 'pan',
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: view.x,
      originY: view.y,
    }
    setPanning(true)
  }

  /**
   * Pan, or turn a node candidate into a drag once it passes the threshold.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer move event.
   * @returns {void}
   */
  const onPointerMove = (event) => {
    const state = drag.current
    if (state === null || state.pointerId !== event.pointerId) return
    // A lost release (blur, stolen capture) must not turn into a button-less
    // drag that keeps panning.
    if (event.buttons === 0) {
      endGesture(event)
      return
    }

    if (state.kind === 'pan') {
      panTo(state.originX + event.clientX - state.startX, state.originY + event.clientY - state.startY)
      return
    }

    const screenDx = event.clientX - state.startX
    const screenDy = event.clientY - state.startY
    if (!state.moved && Math.hypot(screenDx, screenDy) < DRAG_THRESHOLD) return
    if (!state.captured) {
      event.currentTarget.setPointerCapture(event.pointerId)
      state.captured = true
      state.moved = true
      setDraggingId(state.id)
    }

    state.element = event.currentTarget
    state.rect = event.currentTarget.getBoundingClientRect()
    state.lastClientX = event.clientX
    state.lastClientY = event.clientY
    applyNodeDrag()

    // Holding a node near the edge keeps scrolling so the node can travel far
    // beyond the visible canvas in one gesture.
    const speedX = edgePanSpeed(event.clientX, state.rect.left, state.rect.right)
    const speedY = edgePanSpeed(event.clientY, state.rect.top, state.rect.bottom)
    if (speedX === 0 && speedY === 0) {
      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId)
        state.rafId = null
        state.lastFrameAt = null
      }
    } else if (state.rafId === null) {
      state.lastFrameAt = null
      state.rafId = requestAnimationFrame(stepEdgePan)
    }
  }

  /**
   * Finish pan/drag, release capture, and suppress the click after a drag.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer up/cancel event.
   * @returns {void}
   */
  const endGesture = (event) => {
    const state = drag.current
    if (state === null || state.pointerId !== event.pointerId) return
    drag.current = null
    if (state.kind === 'pan') {
      setPanning(false)
    } else {
      if (state.rafId !== null) cancelAnimationFrame(state.rafId)
      setDraggingId(null)
      if (state.moved) {
        suppressClick.current = state.id
        setTimeout(() => {
          if (suppressClick.current === state.id) suppressClick.current = null
        }, 0)
      }
    }
    if (state.captured || state.kind === 'pan') {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    }
  }

  /**
   * Track the hovered node through pointer-over delegation.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer over event.
   * @returns {void}
   */
  const onPointerOver = (event) => {
    const target = event.target
    const node = target !== null && typeof target.closest === 'function'
      ? target.closest('[data-kn-node]')
      : null
    setHoveredId(node === null ? null : node.getAttribute('data-node-id'))
  }

  /**
   * Select a node unless the preceding gesture was a drag.
   * @param {string} id - clicked node id.
   * @returns {void}
   */
  const selectAfterDrag = React.useCallback((id) => {
    if (suppressClick.current === id) {
      suppressClick.current = null
      return
    }
    onSelect(id)
  }, [onSelect])

  return (
    <div
      ref={canvasRef}
      className={`kn-canvas${panning ? ' is-panning' : ''}`}
      role="group"
      aria-label={t('canvas.label')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onLostPointerCapture={endGesture}
      onPointerLeave={() => setHoveredId(null)}
      onPointerOver={onPointerOver}
    >
      <div
        className="kn-world"
        style={{
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
        }}
      >
        <MemoEdgeLayer edges={layout.edges} highlightId={highlightId} matchingIds={matchingIds} />
        {layout.nodes.map((node) => (
          <MemoNodeCard
            key={node.id}
            node={node}
            selected={node.id === selectedId}
            running={node.id === runningNodeId}
            dragging={node.id === draggingId}
            searchDimmed={matchingIds !== null && !matchingIds.has(node.id)}
            neighbour={neighbours !== null && neighbours.has(node.id)}
            localeRevision={localeRevision}
            onSelect={selectAfterDrag}
            t={t}
          />
        ))}
      </div>
      <Minimap
        layout={layout}
        view={view}
        size={size}
        selectedId={selectedId}
        runningNodeId={runningNodeId}
        matchingIds={matchingIds}
        onCenter={centerOn}
        t={t}
      />
    </div>
  )
}
