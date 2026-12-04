/** Zoomable, pannable canvas that positions the graph's nodes and edges. */
import { h, useReact } from '../runtime.js'
import { neighboursOf } from '../domain/graph.js'
import { NodeCard } from './NodeCard.jsx'

/**
 * Render the network canvas.
 * @param {object} props - canvas props.
 * @param {{ nodes: readonly object[], edges: readonly object[], width: number, height: number }} props.layout - positioned graph.
 * @param {object} props.graph - domain graph, for neighbour lookup.
 * @param {{ scale: number, x: number, y: number }} props.view - viewport transform.
 * @param {import('react').RefObject<HTMLElement | null>} props.canvasRef - viewport element.
 * @param {string | null} props.selectedId - selected node id.
 * @param {(id: string) => void} props.onSelect - selection command.
 * @param {(x: number, y: number) => void} props.panTo - absolute pan command.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} canvas element.
 */
export function NetworkCanvas({ layout, graph, view, canvasRef, selectedId, onSelect, panTo, t }) {
  const React = useReact()
  const [hoveredId, setHoveredId] = React.useState(null)
  const [panning, setPanning] = React.useState(false)
  const drag = React.useRef(null)

  const highlightId = hoveredId ?? selectedId
  const neighbours = React.useMemo(
    () => (highlightId === null ? null : neighboursOf(graph, highlightId)),
    [graph, highlightId],
  )

  /**
   * Start a pan when the gesture begins on the canvas rather than a node.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer down event.
   * @returns {void}
   */
  const onPointerDown = (event) => {
    if (event.button !== 0) return
    const target = event.target
    if (target !== null && typeof target.closest === 'function' && target.closest('[data-kn-node]') !== null) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: view.x,
      originY: view.y,
    }
    setPanning(true)
  }

  /**
   * Move the world with the captured pointer.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer move event.
   * @returns {void}
   */
  const onPointerMove = (event) => {
    const state = drag.current
    if (state === null || state.pointerId !== event.pointerId) return
    panTo(state.originX + event.clientX - state.startX, state.originY + event.clientY - state.startY)
  }

  /**
   * Finish a pan and release the capture.
   * @param {import('react').PointerEvent<HTMLElement>} event - pointer up/cancel event.
   * @returns {void}
   */
  const endPan = (event) => {
    const state = drag.current
    if (state === null || state.pointerId !== event.pointerId) return
    drag.current = null
    setPanning(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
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

  return (
    <div
      ref={canvasRef}
      className={`kn-canvas${panning ? ' is-panning' : ''}`}
      role="group"
      aria-label={t('canvas.label')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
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
        <svg className="kn-edges" width={layout.width} height={layout.height} aria-hidden="true" focusable="false">
          {layout.edges.map((edge) => {
            const active = highlightId !== null && (edge.from === highlightId || edge.to === highlightId)
            const muted = highlightId !== null && !active
            return (
              <path
                key={edge.id}
                className={`kn-edge${active ? ' is-active' : ''}${muted ? ' is-muted' : ''}`}
                d={edge.path}
                vectorEffect="non-scaling-stroke"
              />
            )
          })}
        </svg>
        {layout.nodes.map((node) => {
          const neighbour = neighbours !== null && neighbours.has(node.id)
          return (
            <NodeCard
              key={node.id}
              node={node}
              selected={node.id === selectedId}
              neighbour={neighbour}
              onSelect={onSelect}
              t={t}
            />
          )
        })}
      </div>
    </div>
  )
}
