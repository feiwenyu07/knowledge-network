/**
 * Viewport state for the network canvas: wheel zoom, pointer panning, and a
 * fit-to-content command.
 *
 * The hook owns screen-space state only. Graph coordinates stay untouched, so
 * layout and data remain pure and the same canvas can later host a different
 * layout engine.
 *
 * @module hooks/useViewport
 */
import { contentBounds } from '../domain/layout.js'
import { getReact } from '../runtime.js'

/** Smallest scale a user can reach through the controls. */
const MIN_SCALE = 0.001
/** Largest scale a user can reach through the controls. */
const MAX_SCALE = 2.5
/** Breathing room, in screen pixels, around fitted content. */
const FIT_MARGIN = 28
/** localStorage prefix for the last viewport per session. */
const VIEW_KEY_PREFIX = 'knowledge-network:viewport:v1:'

/**
 * Bound a number to the viewport scale interval.
 * @param {number} value - proposed scale.
 * @returns {number} usable scale.
 */
function clampScale(value) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value))
}

/**
 * Read one session's saved center/scale.
 * @param {string} sessionId - session identity.
 * @returns {{ scale: number, centerX: number, centerY: number } | null} saved view.
 */
function readSavedView(sessionId) {
  try {
    const raw = globalThis.localStorage?.getItem(`${VIEW_KEY_PREFIX}${sessionId}`)
    if (raw === null || raw === undefined) return null
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object') return null
    const { scale, centerX, centerY } = parsed
    if (!Number.isFinite(scale) || !Number.isFinite(centerX) || !Number.isFinite(centerY)) return null
    return { scale: clampScale(scale), centerX, centerY }
  } catch {
    return null
  }
}

/**
 * Persist one session's center/scale.
 * @param {string} sessionId - session identity.
 * @param {{ scale: number, centerX: number, centerY: number }} value - viewport facts.
 * @returns {void}
 */
function writeSavedView(sessionId, value) {
  try {
    globalThis.localStorage?.setItem(`${VIEW_KEY_PREFIX}${sessionId}`, JSON.stringify(value))
  } catch {
    // A missing preference is harmless.
  }
}

/**
 * Observe one canvas element's box. Taking the element (not a ref object) is
 * what lets the observer attach when the canvas mounts after an empty state.
 * @param {HTMLElement | null} element - canvas viewport element.
 * @returns {{ width: number, height: number }} current canvas box.
 */
function useCanvasSize(element) {
  const React = getReact()
  const [size, setSize] = React.useState({ width: 0, height: 0 })

  React.useLayoutEffect(() => {
    if (element === null) {
      setSize(previous => (previous.width === 0 && previous.height === 0 ? previous : { width: 0, height: 0 }))
      return undefined
    }
    const publish = () => {
      const next = { width: element.clientWidth, height: element.clientHeight }
      setSize(previous => (previous.width === next.width && previous.height === next.height ? previous : next))
    }
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return size
}

/**
 * Create the viewport controller for one canvas.
 *
 * @param {object} input - viewport input.
 * @param {{ width: number, height: number, nodes: readonly object[] }} input.layout - positioned graph.
 * @param {string} input.sessionId - session whose graph is shown.
 * @param {boolean} [input.contentReady] - whether this session's node offsets are loaded.
 * @returns {object} view state, canvas ref, and commands.
 */
export function useViewport({ layout, sessionId, contentReady = true }) {
  const React = getReact()
  const [element, setElement] = React.useState(null)
  const canvasRef = React.useCallback(node => { setElement(node) }, [])
  const size = useCanvasSize(element)
  const [view, setView] = React.useState({ scale: 1, x: 0, y: 0 })
  const fittedSession = React.useRef(null)
  const customView = React.useRef(false)

  /**
   * Zoom around a screen-space point, keeping the graph point under it fixed.
   * @param {number} factor - multiplicative scale change.
   * @param {number} pointX - anchor x in canvas coordinates.
   * @param {number} pointY - anchor y in canvas coordinates.
   * @returns {void}
   */
  const zoomAt = React.useCallback((factor, pointX, pointY) => {
    customView.current = true
    setView((previous) => {
      const scale = clampScale(previous.scale * factor)
      const ratio = scale / previous.scale
      return {
        scale,
        x: pointX - (pointX - previous.x) * ratio,
        y: pointY - (pointY - previous.y) * ratio,
      }
    })
  }, [])

  /**
   * Move the content by a screen-space delta.
   * @param {number} nextX - absolute x translation.
   * @param {number} nextY - absolute y translation.
   * @returns {void}
   */
  const panTo = React.useCallback((nextX, nextY) => {
    customView.current = true
    setView(previous => (previous.x === nextX && previous.y === nextY ? previous : { ...previous, x: nextX, y: nextY }))
  }, [])

  /**
   * Fit every positioned node into the canvas, never enlarging past 100%.
   *
   * The bounds come from the nodes rather than the layout box, so a node the
   * user dragged far outside the automatic layout is still brought into view.
   *
   * @returns {void}
   */
  const fit = React.useCallback(() => {
    if (size.width === 0 || size.height === 0) return
    const bounds = contentBounds(layout)
    if (bounds.width <= 0 || bounds.height <= 0) return
    const availableWidth = Math.max(1, size.width - FIT_MARGIN * 2)
    const availableHeight = Math.max(1, size.height - FIT_MARGIN * 2)
    const scale = clampScale(Math.min(1, availableWidth / bounds.width, availableHeight / bounds.height))
    const x = (size.width - bounds.width * scale) / 2 - bounds.x * scale
    const y = (size.height - bounds.height * scale) / 2 - bounds.y * scale
    customView.current = false
    setView({ scale, x, y })
  }, [layout, size.width, size.height])

  // Restore once when a new session's graph and its node offsets are available,
  // or fit when the session has no saved view. Waiting for `contentReady` keeps
  // the fit from framing a graph before the session's dragged nodes load.
  // Later turns extend the view without yanking the user's position. Layout
  // effect: first paint is already correct.
  React.useLayoutEffect(() => {
    if (!contentReady) return
    if (layout.nodes.length === 0 || size.width === 0 || size.height === 0) return
    if (fittedSession.current === sessionId) return
    fittedSession.current = sessionId
    const saved = readSavedView(sessionId)
    if (saved === null) {
      fit()
      return
    }
    setView({
      scale: saved.scale,
      x: size.width / 2 - saved.centerX * saved.scale,
      y: size.height / 2 - saved.centerY * saved.scale,
    })
    customView.current = true
  }, [contentReady, fit, layout.nodes.length, sessionId, size.height, size.width])

  // Remember the graph point at the canvas centre; a later panel width change
  // still restores around the same place instead of an absolute translation.
  React.useEffect(() => {
    if (size.width === 0 || size.height === 0 || layout.nodes.length === 0) return undefined
    const timer = setTimeout(() => {
      writeSavedView(sessionId, {
        scale: view.scale,
        centerX: (size.width / 2 - view.x) / view.scale,
        centerY: (size.height / 2 - view.y) / view.scale,
      })
    }, 250)
    return () => clearTimeout(timer)
  }, [layout.nodes.length, sessionId, size.height, size.width, view])

  /**
   * Zoom a fixed step around the canvas centre.
   * @param {1 | -1} direction - in or out.
   * @returns {void}
   */
  const zoomByStep = React.useCallback((direction) => {
    zoomAt(direction > 0 ? 1.2 : 1 / 1.2, size.width / 2, size.height / 2)
  }, [size.width, size.height, zoomAt])

  // The canvas owns wheel gestures; a native listener is required so the
  // browser's page scroll can be prevented without a passive React handler.
  React.useEffect(() => {
    if (element === null) return undefined
    const onWheel = (event) => {
      event.preventDefault()
      const rect = element.getBoundingClientRect()
      const factor = Math.min(2, Math.max(0.5, Math.exp(-event.deltaY * 0.0015)))
      zoomAt(factor, event.clientX - rect.left, event.clientY - rect.top)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [element, zoomAt])

  return {
    view,
    size,
    canvasRef,
    customView,
    fit,
    zoomByStep,
    zoomAt,
    panTo,
    canZoomIn: view.scale < MAX_SCALE,
    canZoomOut: view.scale > MIN_SCALE,
  }
}
