/** The right-sidebar tab body: data adapter, layout, viewport, and composition. */
import { h, useReact } from '../runtime.js'
import { graphFromTurnOutline, TURN_OUTLINE_KEY } from '../adapters/turns.js'
import { attachBranchNodes, childrenOf, splitLinks, withoutBranchNodes } from '../domain/branches.js'
import { graphToMarkdown, graphToSvg } from '../domain/export.js'
import { graphStats } from '../domain/graph.js'
import { applyNodeOffsets, contentBounds, layoutGraph, layoutGrid } from '../domain/layout.js'
import { matchingNodeIds } from '../domain/search.js'
import { createSessionGraph } from '../domain/session-graph.js'
import { downloadSvgAsPng, downloadText, fileStem } from '../actions/download.js'
import { useT, useLocaleRevision } from '../i18n/index.js'
import { useBranchLinks } from '../hooks/useBranchLinks.js'
import { useNetworkActions } from '../hooks/useNetworkActions.js'
import { useNodeOffsets } from '../hooks/useNodeOffsets.js'
import { useViewport } from '../hooks/useViewport.js'
import { PANEL_STYLES } from '../styles.js'
import { EmptyState } from './EmptyState.jsx'
import { ExportMenu } from './ExportMenu.jsx'
import { NetworkCanvas } from './NetworkCanvas.jsx'
import { NodeInspector } from './NodeInspector.jsx'
import { SearchBar } from './SearchBar.jsx'
import { Toolbar } from './Toolbar.jsx'

/**
 * Fallback tab-info hook for tests and non-tab renders.
 * @returns {null} no tab actions.
 */
function useNoTabInfo() {
  return null
}

/**
 * Bind the Client services this panel's actions need.
 *
 * Components never reach for `ctx`; the factory closes over the services once
 * and the exported panel stays a plain prop-driven component.
 *
 * @param {import('@deepseek-ai/cordis').Context} ctx - Client plugin context.
 * @returns {() => *} slot component.
 */
export function createNetworkPanel(ctx) {
  const services = {
    sessions: ctx.sessions,
    uiWorkspace: ctx.uiWorkspace,
    conversation: ctx.conversation,
  }
  return function NetworkPanelBound(props) {
    return <NetworkPanel {...props} services={services} />
  }
}

/**
 * Render the Knowledge Network panel.
 *
 * Slot props are the DSH contract: `sessionId`, `useProjection`, and
 * `useSession` arrive from the Session-scoped standard kit.
 *
 * @param {object} props - slot and service props.
 * @param {string} props.sessionId - current session identity.
 * @param {(key: string) => unknown} props.useProjection - projection reader.
 * @param {(selector: (snapshot: object) => unknown) => unknown} props.useSession - session snapshot selector.
 * @param {(selector: (snapshot: object) => unknown) => unknown} props.useSessions - session-list snapshot selector.
 * @param {(selector: (snapshot: object) => unknown) => unknown} props.useWorkspaces - workspace snapshot selector.
 * @param {() => { tab: { actions: { close: () => void } } }} [props.useTabInfo] - injected tab actions.
 * @param {{ sessions: object, uiWorkspace: object, conversation: object }} props.services - Client services for actions.
 * @returns {*} panel element.
 */
export function NetworkPanel({ sessionId, useProjection, useSession, useSessions, useWorkspaces, useTabInfo, services }) {
  const React = useReact()
  const t = useT()
  const localeRevision = useLocaleRevision()
  const turns = useProjection(TURN_OUTLINE_KEY)
  const running = useSession(snapshot => snapshot.running)
  const sessionsById = useSessions(snapshot => snapshot.byId ?? {})
  // `ready` is the Host's first successful list pull. Before it, `byId` is empty
  // and that emptiness is not evidence that a Session was deleted.
  const sessionListPhase = useSessions(snapshot => snapshot.phase)
  const sessionListReady = sessionListPhase === 'ready'
  const workspace = useWorkspaces(snapshot => (
    snapshot.items.find(item => item.sessionIds.includes(sessionId))
  ))
  // Archived Sessions keep their Host row and their workspace slot; the sidebar
  // only filters them out. The branch graph has to filter them too.
  const archivedSessionIds = useWorkspaces(snapshot => snapshot.archivedSessionIds)
  const archivedSessionIdSet = React.useMemo(
    () => new Set(Array.isArray(archivedSessionIds) ? archivedSessionIds : []),
    [archivedSessionIds],
  )
  const workspaceId = workspace?.workspaceId
  const workspaceSessionIds = workspace?.sessionIds ?? [sessionId]
  const baseGraph = React.useMemo(() => graphFromTurnOutline(sessionId, turns), [sessionId, turns])
  const branchLinks = useBranchLinks()
  const knownSessionIds = React.useMemo(() => new Set(Object.keys(sessionsById)), [sessionsById])
  // A branch is drawn only while both ends are: an archived conversation left
  // the sidebar, and a deleted one left the Host list. The split keeps those two
  // apart — only the deleted case drops the stored record.
  const linkView = React.useMemo(() => (
    sessionListReady
      ? splitLinks(branchLinks.links, knownSessionIds, archivedSessionIdSet)
      : { visible: branchLinks.links, stale: [] }
  ), [archivedSessionIdSet, branchLinks.links, knownSessionIds, sessionListReady])
  const liveLinks = linkView.visible
  const childBranches = React.useMemo(() => (
    childrenOf(liveLinks, sessionId).map(({ childId, link }) => ({
      childId,
      link,
      title: sessionsById[childId]?.displayTitle ?? '',
    }))
  ), [liveLinks, sessionId, sessionsById])
  const parentLink = liveLinks[sessionId]
  const parentTitle = parentLink === undefined
    ? ''
    : sessionsById[parentLink.parentId]?.displayTitle ?? parentLink.parentId
  const [showBranches, setShowBranches] = React.useState(true)
  const [viewMode, setViewMode] = React.useState('turns')
  const [exportOpen, setExportOpen] = React.useState(false)
  const [turnLayoutMode, setTurnLayoutMode] = React.useState('layered')
  const useTabInfoHook = typeof useTabInfo === 'function' ? useTabInfo : useNoTabInfo
  const tabInfo = useTabInfoHook()
  const closePanel = React.useCallback(() => {
    tabInfo?.tab?.actions?.close?.()
  }, [tabInfo])
  // The overview draws the workspace's sessions the sidebar would show.
  const overviewSessionIds = React.useMemo(() => (
    workspaceSessionIds.filter(id => knownSessionIds.has(id) && !archivedSessionIdSet.has(id))
  ), [archivedSessionIdSet, knownSessionIds, workspaceSessionIds])
  const sessionGraph = React.useMemo(() => createSessionGraph({
    sessionIds: overviewSessionIds,
    sessionsById,
    links: liveLinks,
    currentSessionId: sessionId,
  }), [liveLinks, overviewSessionIds, sessionId, sessionsById])
  const graph = React.useMemo(() => {
    if (viewMode === 'sessions') return sessionGraph
    const attached = attachBranchNodes(baseGraph, childBranches)
    return showBranches ? attached : withoutBranchNodes(attached)
  }, [baseGraph, childBranches, sessionGraph, showBranches, viewMode])
  const layout = React.useMemo(
    () => (viewMode === 'sessions'
      ? layoutGrid(sessionGraph, {}, 2)
      : turnLayoutMode === 'grid' ? layoutGrid(graph, {}, 2) : layoutGraph(graph)),
    [graph, sessionGraph, turnLayoutMode, viewMode],
  )
  const nodeOffsets = useNodeOffsets(sessionId)
  // The viewport fits the displayed nodes, not the automatic layout box: a
  // node dragged anywhere on the unbounded canvas still counts for "fit".
  const displayLayout = React.useMemo(
    () => applyNodeOffsets(layout, viewMode === 'turns' ? nodeOffsets.offsets : {}),
    [layout, nodeOffsets.offsets, viewMode],
  )
  const viewId = viewMode === 'sessions' ? `${sessionId}:sessions` : sessionId
  const viewport = useViewport({ layout: displayLayout, sessionId: viewId, contentReady: nodeOffsets.ready })
  const lastTurnLayout = React.useRef(turnLayoutMode)
  const lastBranchCount = React.useRef(childBranches.length)
  const { pending, error, reveal, continueSession, forkBranch, clearError } = useNetworkActions(services, sessionId)
  const [selectedId, setSelectedId] = React.useState(null)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [notice, setNotice] = React.useState(null)
  const [refitAfterReset, setRefitAfterReset] = React.useState(false)
  const panelRef = React.useRef(null)
  const closeRef = React.useRef(null)
  const lastSelectedId = React.useRef(null)

  React.useEffect(() => {
    lastSelectedId.current = null
    setSelectedId(null)
    setSearchOpen(false)
    setQuery('')
    setNotice(null)
    setShowBranches(true)
    setViewMode('turns')
    setExportOpen(false)
    setTurnLayoutMode('layered')
    setRefitAfterReset(false)
  }, [sessionId])

  const matchingIds = React.useMemo(() => matchingNodeIds(graph.nodes, query), [graph, query])
  const matchingCount = matchingIds === null ? 0 : matchingIds.size

  const selected = selectedId === null
    ? null
    : graph.nodes.find(node => node.id === selectedId) ?? null
  const hasSelection = selected !== null
  const lastNode = baseGraph.nodes.length === 0 ? null : baseGraph.nodes[baseGraph.nodes.length - 1]
  const runningNodeId = running && lastNode !== null && !lastNode.hasResponse ? lastNode.id : null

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

  React.useEffect(() => {
    clearError()
  }, [selectedId, clearError])

  /**
   * Select a node and reveal its turn in the main conversation.
   * @param {string} id - clicked node id.
   * @returns {void}
   */
  const selectNode = React.useCallback((id) => {
    const node = graph.nodes.find(candidate => candidate.id === id)
    if (node === undefined) return
    if (node.kind === 'branch' || node.kind === 'session') {
      setSelectedId(null)
      // The right sidebar is session-scoped: close it before switching so the
      // next session gets a fresh instance instead of the old graph.
      closePanel()
      services.uiWorkspace.openSession(node.branchSessionId ?? node.sessionId)
      return
    }
    if (selectedId === id) {
      setSelectedId(null)
      return
    }
    setSelectedId(id)
    void reveal(node)
  }, [graph, selectedId, reveal, services.uiWorkspace])

  /**
   * Fork at the selected turn, record the branch, and close the inspector so
   * the new branch node is visible.
   * @returns {Promise<void>} completion.
   */
  const forkSelected = async () => {
    if (selected === null) return
    const childId = await forkBranch(selected, branchLinks.addLink)
    if (childId === undefined) return
    setSelectedId(null)
    setNotice('inspector.forkCreated')
  }

  React.useEffect(() => {
    if (notice === null) return undefined
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  React.useEffect(() => {
    if (lastTurnLayout.current === turnLayoutMode) return
    lastTurnLayout.current = turnLayoutMode
    viewport.fit()
  }, [turnLayoutMode, viewport.fit])

  React.useEffect(() => {
    if (lastBranchCount.current === childBranches.length) return
    lastBranchCount.current = childBranches.length
    if (!viewport.customView.current) viewport.fit()
  }, [childBranches.length, viewport.customView, viewport.fit])

  // An archived branch only leaves the graph; a deleted one has to leave the
  // Host store too, or a reload resurrects it. A panel prunes only the records it
  // was showing: its own children and the parent link it would navigate to.
  React.useEffect(() => {
    const staleOwn = linkView.stale.filter(childId => (
      childId === sessionId || branchLinks.links[childId]?.parentId === sessionId
    ))
    if (staleOwn.length > 0) void branchLinks.removeLinks(staleOwn)
  }, [branchLinks.links, branchLinks.removeLinks, linkView.stale, sessionId])

  // "Reset positions" can leave the viewport parked where a dragged node used
  // to be. Re-frame the automatic layout only when that layout is no longer on
  // screen, so resetting a nearby node keeps the user's zoom and pan.
  React.useLayoutEffect(() => {
    if (!refitAfterReset || !nodeOffsets.ready || nodeOffsets.hasOffsets) return
    setRefitAfterReset(false)
    const bounds = contentBounds(displayLayout)
    const { scale, x, y } = viewport.view
    const left = -x / scale
    const top = -y / scale
    const right = left + viewport.size.width / scale
    const bottom = top + viewport.size.height / scale
    const visible = right > bounds.x && left < bounds.x + bounds.width
      && bottom > bounds.y && top < bounds.y + bounds.height
    if (!visible) viewport.fit()
  }, [displayLayout, nodeOffsets.hasOffsets, nodeOffsets.ready, refitAfterReset, viewport])

  React.useEffect(() => {
    setSelectedId(null)
  }, [viewMode])

  /**
   * Export the visible graph.
   * @param {'markdown' | 'svg' | 'png'} format - export format.
   * @returns {Promise<void>} completion.
   */
  const exportGraph = async (format) => {
    const stem = fileStem(sessionsById[sessionId]?.displayTitle ?? 'knowledge-network')
    setExportOpen(false)
    try {
      if (format === 'markdown') {
        downloadText(graphToMarkdown(graph), `${stem}.md`, 'text/markdown')
      } else {
        const svg = graphToSvg(graph, displayLayout)
        if (format === 'svg') downloadText(svg, `${stem}.svg`, 'image/svg+xml')
        else await downloadSvgAsPng(svg, `${stem}.png`)
      }
      setNotice('export.done')
    } catch {
      setNotice('export.failed')
    }
  }

  /**
   * Close search and drop its query.
   * @returns {void}
   */
  const closeSearch = () => {
    setSearchOpen(false)
    setQuery('')
  }

  /**
   * Toggle the search row, clearing a stale query when closing.
   * @returns {void}
   */
  const toggleSearch = () => {
    if (searchOpen) closeSearch()
    else setSearchOpen(true)
  }

  /**
   * Select the first node matching the current query.
   * @returns {void}
   */
  const submitSearch = () => {
    if (matchingIds === null) return
    const first = graph.nodes.find(node => matchingIds.has(node.id))
    if (first !== undefined) selectNode(first.id)
  }

  /**
   * Panel-scoped keyboard commands. A window listener would also consume keys
   * while the user types in the composer.
   * @param {import('react').KeyboardEvent<HTMLDivElement>} event - key event.
   * @returns {void}
   */
  const onKeyDown = (event) => {
    if (event.defaultPrevented) return
    const target = event.target
    if (target !== null
      && (target.isContentEditable === true || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
    if (event.metaKey || event.ctrlKey || event.altKey) return

    if (event.key === 'Escape') {
      if (selectedId !== null) {
        event.stopPropagation()
        setSelectedId(null)
        return
      }
      if (searchOpen) {
        event.stopPropagation()
        closeSearch()
      }
      return
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      viewport.zoomByStep(1)
      return
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault()
      viewport.zoomByStep(-1)
      return
    }
    if (event.key === '0') {
      event.preventDefault()
      viewport.fit()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight'
      || event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      const candidates = viewMode === 'turns'
        ? graph.nodes.filter(node => node.kind === 'turn')
        : graph.nodes
      if (candidates.length === 0) return
      event.preventDefault()
      const current = candidates.findIndex(node => node.id === selectedId)
      const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1
      const index = current === -1
        ? (direction > 0 ? 0 : candidates.length - 1)
        : (current + direction + candidates.length) % candidates.length
      selectNode(candidates[index].id)
    }
  }

  const stats = graphStats(graph)
  const empty = graph.nodes.length === 0
  const searchActive = matchingIds !== null

  return (
    <div ref={panelRef} className="kn-root" data-knowledge-network onKeyDown={onKeyDown}>
      <style>{PANEL_STYLES}</style>
      {parentLink === undefined ? null : (
        <div className="kn-branch-trail">
          <button
            type="button"
            className="kn-branch-parent"
            title={t('branch.backToParentHint')}
            onClick={() => {
              closePanel()
              services.uiWorkspace.openSession(parentLink.parentId)
            }}
          >
            {t('branch.backToParent', { title: parentTitle })}
          </button>
        </div>
      )}
      {empty ? null : (
        <Toolbar
          scale={viewport.view.scale}
          canZoomIn={viewport.canZoomIn}
          canZoomOut={viewport.canZoomOut}
          onZoomIn={() => viewport.zoomByStep(1)}
          onZoomOut={() => viewport.zoomByStep(-1)}
          onFit={viewport.fit}
          searchOpen={searchOpen}
          onSearchToggle={toggleSearch}
          canReset={nodeOffsets.hasOffsets}
          onReset={() => {
            setRefitAfterReset(true)
            nodeOffsets.reset()
          }}
          t={t}
        />
      )}
      {empty || !searchOpen ? null : (
        <SearchBar
          query={query}
          onQueryChange={setQuery}
          onClose={closeSearch}
          onSubmit={submitSearch}
          matchCount={matchingCount}
          active={searchActive}
          t={t}
        />
      )}
      {empty ? (
        <EmptyState t={t} />
      ) : (
        <NetworkCanvas
          layout={displayLayout}
          graph={graph}
          view={viewport.view}
          size={viewport.size}
          canvasRef={viewport.canvasRef}
          selectedId={selectedId}
          runningNodeId={runningNodeId}
          localeRevision={localeRevision}
          matchingIds={matchingIds}
          offsets={nodeOffsets.offsets}
          onNodeOffset={nodeOffsets.setOffset}
          onSelect={selectNode}
          panTo={viewport.panTo}
          t={t}
        />
      )}
      {selected === null ? null : (
        <NodeInspector
          node={selected}
          running={selected.id === runningNodeId}
          pending={pending}
          error={error}
          onClose={() => setSelectedId(null)}
          onReveal={() => { void reveal(selected) }}
          onContinue={() => { void continueSession(selected, workspaceId) }}
          onFork={() => { void forkSelected() }}
          canFork={selected.id !== runningNodeId && Number.isSafeInteger(selected.seq) && selected.seq >= 0}
          closeRef={closeRef}
          t={t}
        />
      )}
      {notice === null ? null : <div className="kn-notice" role="status">{t(notice)}</div>}
      {empty ? null : (
        <footer className="kn-hint">
          <button
            type="button"
            className="kn-branch-toggle"
            aria-pressed={viewMode === 'sessions'}
            onClick={() => setViewMode(value => value === 'sessions' ? 'turns' : 'sessions')}
          >
            {t(viewMode === 'sessions' ? 'overview.back' : 'overview.open')}
          </button>
          {viewMode === 'turns' && childBranches.length > 0 ? (
            <button
              type="button"
              className="kn-branch-toggle"
              aria-pressed={showBranches}
              onClick={() => setShowBranches(value => !value)}
            >
              {t(showBranches ? 'branch.hide' : 'branch.show', { count: childBranches.length })}
            </button>
          ) : null}
          <ExportMenu
            open={exportOpen}
            onToggle={() => setExportOpen(value => !value)}
            onExport={(format) => { void exportGraph(format) }}
            t={t}
          />
          {viewMode === 'turns' ? (
            <button
              type="button"
              className="kn-branch-toggle"
              title={t('layout.hint')}
              onClick={() => setTurnLayoutMode(value => value === 'grid' ? 'layered' : 'grid')}
            >
              {t(turnLayoutMode === 'grid' ? 'layout.layered' : 'layout.grid')}
            </button>
          ) : null}
          <span>{`${t('panel.stats', { nodes: stats.nodes, edges: stats.edges })} · ${t('legend.hint')}`}</span>
        </footer>
      )}
    </div>
  )
}
