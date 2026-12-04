/**
 * Per-session manual node offsets.
 *
 * Offsets are a presentation preference, not session truth: they live in
 * localStorage keyed by Session id, and a missing or malformed record simply
 * falls back to the automatic layout.
 *
 * @module hooks/useNodeOffsets
 */
import { getReact } from '../runtime.js'

/** localStorage prefix for manual node offsets. */
const OFFSET_KEY_PREFIX = 'knowledge-network:offsets:v1:'

/**
 * Shared empty record. A session switch renders once before the new session's
 * record is read; exposing this instead of the previous session's offsets keeps
 * same-numbered turns from flashing at the old positions.
 */
const EMPTY_OFFSETS = Object.freeze({})

/**
 * Storage key for one session.
 * @param {string} sessionId - session identity.
 * @returns {string} localStorage key.
 */
function offsetKey(sessionId) {
  return `${OFFSET_KEY_PREFIX}${sessionId}`
}

/**
 * Read and validate one session's offsets.
 * @param {string} sessionId - session identity.
 * @returns {Record<string, { dx: number, dy: number }>} valid offsets.
 */
function readOffsets(sessionId) {
  try {
    const raw = globalThis.localStorage?.getItem(offsetKey(sessionId))
    if (raw === null || raw === undefined) return {}
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const offsets = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (value === null || typeof value !== 'object') continue
      const dx = value.dx
      const dy = value.dy
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) continue
      offsets[id] = { dx, dy }
    }
    return offsets
  } catch {
    return {}
  }
}

/**
 * Persist or clear one session's offsets.
 * @param {string} sessionId - session identity.
 * @param {Record<string, { dx: number, dy: number }>} offsets - current offsets.
 * @returns {void}
 */
function writeOffsets(sessionId, offsets) {
  try {
    const storage = globalThis.localStorage
    if (storage === undefined) return
    if (Object.keys(offsets).length === 0) storage.removeItem(offsetKey(sessionId))
    else storage.setItem(offsetKey(sessionId), JSON.stringify(offsets))
  } catch {
    // Storage may be unavailable (private mode, quota); the graph still works.
  }
}

/**
 * Own one session's manual node offsets.
 * @param {string} sessionId - session whose graph is shown.
 * @returns {object} offsets, setter, reset, readiness, and presence flag.
 */
export function useNodeOffsets(sessionId) {
  const React = getReact()
  const [offsets, setOffsets] = React.useState(() => readOffsets(sessionId))
  const [loadedFor, setLoadedFor] = React.useState(sessionId)

  React.useLayoutEffect(() => {
    if (loadedFor === sessionId) return
    setLoadedFor(sessionId)
    setOffsets(readOffsets(sessionId))
  }, [loadedFor, sessionId])

  React.useEffect(() => {
    // Never write the previous session's record under a new key: turn ids
    // (`turn:N`) overlap across sessions.
    if (loadedFor !== sessionId) return undefined
    const timer = setTimeout(() => writeOffsets(sessionId, offsets), 200)
    return () => clearTimeout(timer)
  }, [loadedFor, offsets, sessionId])

  /**
   * Set one node's offset; zero offsets remove the record.
   * @param {string} id - node id.
   * @param {number} dx - horizontal offset in graph units.
   * @param {number} dy - vertical offset in graph units.
   * @returns {void}
   */
  const setOffset = React.useCallback((id, dx, dy) => {
    setOffsets((previous) => {
      const next = { ...previous }
      if (dx === 0 && dy === 0) delete next[id]
      else next[id] = { dx, dy }
      return next
    })
  }, [])

  /**
   * Drop every manual offset in this session.
   * @returns {void}
   */
  const reset = React.useCallback(() => { setOffsets({}) }, [])

  // Until the effect above has read the new session's record, report no
  // offsets at all; the previous session's ids overlap on every turn number.
  const ready = loadedFor === sessionId
  const activeOffsets = ready ? offsets : EMPTY_OFFSETS
  return {
    offsets: activeOffsets,
    setOffset,
    reset,
    ready,
    hasOffsets: Object.keys(activeOffsets).length > 0,
  }
}
