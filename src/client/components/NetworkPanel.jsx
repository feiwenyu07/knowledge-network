/** The right-sidebar tab body: data adapter, layout, viewport, and composition. */
import { h, useReact } from '../runtime.js'
import { graphFromTurnOutline, TURN_OUTLINE_KEY } from '../adapters/turns.js'
import { graphStats } from '../domain/graph.js'
import { layoutGraph } from '../domain/layout.js'
import { useT } from '../i18n/index.js'
import { useViewport } from '../hooks/useViewport.js'
import { PANEL_STYLES } from '../styles.js'
import { EmptyState } from './EmptyState.jsx'
import { NetworkCanvas } from './NetworkCanvas.jsx'
import { NodeInspector } from './NodeInspector.jsx'
import { Toolbar } from './Toolbar.jsx'

/**
 * Render the Knowledge Network panel.
 *
 * Slot props are the DSH contract: `sessionId` and `useProjection` arrive from
 * the Session-scoped standard kit. Everything else is plugin-owned.
 *
 * @param {{ sessionId: string, useProjection: (key: string) => unknown }} props - slot props.
 * @returns {*} panel element.
 */
export function NetworkPanel({ sessionId, useProjection }) {
  const React = useReact()
  const t = useT()
  const turns = useProjection(TURN_OUTLINE_KEY)
  const graph = React.useMemo(() => graphFromTurnOutline(sessionId, turns), [sessionId, turns])
  const layout = React.useMemo(() => layoutGraph(graph), [graph])
  const viewport = useViewport({ layout, sessionId })
  const [selectedId, setSelectedId] = React.useState(null)
  const panelRef = React.useRef(null)
  const closeRef = React.useRef(null)
  const lastSelectedId = React.useRef(null)

  React.useEffect(() => {
    lastSelectedId.current = null
    setSelectedId(null)
  }, [sessionId])

  const selected = selectedId === null
    ? null
    : graph.nodes.find(node => node.id === selectedId) ?? null
  const hasSelection = selected !== null

  // Move focus into the details so Escape and the close control are immediate,
  // then restore it to the node that opened them.
  React.useEffect(() => {
    if (hasSelection) {
      lastSelectedId.current = selected.id
      closeRef.current?.focus({ preventScroll: true })
      return
    }
    const previous = lastSelectedId.current
    if (previous === null) return
    lastSelectedId.current = null
    const panel = panelRef.current
    panel?.querySelector(`[data-node-id="${previous}"]`)?.focus({ preventScroll: true })
    // Keyed by the identity of the selection, not by the node object: a live
    // graph update replaces node objects but must not steal focus from an open
    // inspector.
  }, [selectedId, hasSelection])

  /**
   * Re-clicking the selected node closes its details, matching the button's
   * expanded state.
   * @param {string} id - clicked node id.
   * @returns {void}
   */
  const selectNode = (id) => {
    setSelectedId(current => (current === id ? null : id))
  }

  /**
   * Close the details from the panel only. A window-level listener would also
   * consume Escape while the user types in the composer.
   * @param {import('react').KeyboardEvent<HTMLDivElement>} event - key event.
   * @returns {void}
   */
  const onKeyDown = (event) => {
    if (event.key !== 'Escape' || selectedId === null) return
    event.stopPropagation()
    setSelectedId(null)
  }

  const stats = graphStats(graph)
  const empty = graph.nodes.length === 0

  return (
    <div ref={panelRef} className="kn-root" data-knowledge-network onKeyDown={onKeyDown}>
      <style>{PANEL_STYLES}</style>
      {empty ? null : (
        <Toolbar
          stats={stats}
          scale={viewport.view.scale}
          canZoomIn={viewport.canZoomIn}
          canZoomOut={viewport.canZoomOut}
          onZoomIn={() => viewport.zoomByStep(1)}
          onZoomOut={() => viewport.zoomByStep(-1)}
          onFit={viewport.fit}
          t={t}
        />
      )}
      {empty ? (
        <EmptyState t={t} />
      ) : (
        <NetworkCanvas
          layout={layout}
          graph={graph}
          view={viewport.view}
          canvasRef={viewport.canvasRef}
          selectedId={selectedId}
          onSelect={selectNode}
          panTo={viewport.panTo}
          t={t}
        />
      )}
      {selected === null ? null : (
        <NodeInspector node={selected} onClose={() => setSelectedId(null)} closeRef={closeRef} t={t} />
      )}
      {empty ? null : <footer className="kn-hint">{t('legend.hint')}</footer>}
    </div>
  )
}
