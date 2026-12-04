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
import { getReact } from '../runtime.js'

/** Smallest scale a user can reach through the controls. */
const MIN_SCALE = 0.001
/** Largest scale a user can reach through the controls. */
const MAX_SCALE = 2.5
/** Breathing room, in screen pixels, around fitted content. */
const FIT_MARGIN = 28

/**
 * Bound a number to the viewport scale interval.
 * @param {number} value - proposed scale.
 * @returns {number} usable scale.
 */
function clampScale(value) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value))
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
 * @returns {object} view state, canvas ref, and commands.
 */
export function useViewport({ layout, sessionId }) {
  const React = getReact()
  const [element, setElement] = React.useState(null)
  const canvasRef = React.useCallback(node => { setElement(node) }, [])
  const size = useCanvasSize(element)
  const [view, setView] = React.useState({ scale: 1, x: 0, y: 0 })
  const fittedSession = React.useRef(null)

  /**
   * Zoom around a screen-space point, keeping the graph point under it fixed.
   * @param {number} factor - multiplicative scale change.
   * @param {number} pointX - anchor x in canvas coordinates.
   * @param {number} pointY - anchor y in canvas coordinates.
   * @returns {void}
   */
  const zoomAt = React.useCallback((factor, pointX, pointY) => {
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
    setView(previous => (previous.x === nextX && previous.y === nextY ? previous : { ...previous, x: nextX, y: nextY }))
  }, [])

  /**
   * Fit the whole graph into the canvas, never enlarging past 100%.
   * @returns {void}
   */
  const fit = React.useCallback(() => {
    if (size.width === 0 || size.height === 0 || layout.width === 0 || layout.height === 0) return
    const availableWidth = Math.max(1, size.width - FIT_MARGIN * 2)
    const availableHeight = Math.max(1, size.height - FIT_MARGIN * 2)
    const scale = clampScale(Math.min(1, availableWidth / layout.width, availableHeight / layout.height))
    const x = (size.width - layout.width * scale) / 2
    const y = layout.height * scale <= availableHeight
      ? (size.height - layout.height * scale) / 2
      : FIT_MARGIN
    setView({ scale, x, y })
  }, [layout.width, layout.height, size.width, size.height])

  // Refit once when a new session's graph becomes available, or when the first
  // turns arrive after an empty start. Later turns extend the view without
  // yanking the user's current position. This is a layout effect so the first
  // paint already shows fitted content instead of a top-left flash.
  React.useLayoutEffect(() => {
    if (layout.nodes.length === 0 || size.width === 0) return
    if (fittedSession.current === sessionId) return
    fittedSession.current = sessionId
    fit()
  }, [fit, layout.nodes.length, sessionId, size.width])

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
    fit,
    zoomByStep,
    zoomAt,
    panTo,
    canZoomIn: view.scale < MAX_SCALE,
    canZoomOut: view.scale > MIN_SCALE,
  }
}
