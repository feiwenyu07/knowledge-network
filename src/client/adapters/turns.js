/**
 * Boundary between DSH's session data and the plugin's graph model.
 *
 * DSH publishes `turnOutline` (a whole-value projection of started turns) to
 * every Session-scoped Client slot. This adapter is the only module that names
 * that wire shape; replacing it with a richer source later (branch metadata,
 * subagent lineage) does not touch the graph model or the renderer.
 *
 * @module adapters/turns
 */
import { createGraph } from '../domain/graph.js'

/** Projection key owned by `@deepseek-ai/dsh-session-turn-outline`. */
export const TURN_OUTLINE_KEY = 'turnOutline'

/**
 * Translate a session's turn outline into a graph.
 * @param {string} sessionId - owning session identity.
 * @param {readonly unknown[] | undefined} turns - `useProjection('turnOutline')` value.
 * @returns {object} graph ready for layout.
 */
export function graphFromTurnOutline(sessionId, turns) {
  return createGraph({
    id: `${sessionId}:turn-outline`,
    sessionId,
    turns,
  })
}
