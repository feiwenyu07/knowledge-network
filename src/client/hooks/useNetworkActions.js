/**
 * React state around the turn actions: one pending operation, one error key.
 *
 * Keeping this in a hook leaves `NetworkPanel` as composition and keeps the
 * service calls in `actions/turns.js` testable without React.
 *
 * @module hooks/useNetworkActions
 */
import { getReact } from '../runtime.js'
import { continueInNewSession, forkFromTurn, revealTurn } from '../actions/turns.js'

/**
 * Create the action controller for one panel.
 * @param {{ sessions: object, uiWorkspace: object, conversation: object }} services - Client services.
 * @param {string} sessionId - current session identity.
 * @returns {object} pending/error state and action commands.
 */
export function useNetworkActions(services, sessionId) {
  const React = getReact()
  const [pending, setPending] = React.useState(null)
  const [error, setError] = React.useState(null)
  const busy = React.useRef(false)
  const alive = React.useRef(true)

  React.useEffect(() => () => {
    alive.current = false
    return undefined
  }, [])

  React.useEffect(() => {
    busy.current = false
    setPending(null)
    setError(null)
  }, [sessionId])

  /**
   * Run one exclusive action with common lifecycle handling.
   * @param {'reveal' | 'continue' | 'fork'} kind - operation discriminator.
   * @param {() => Promise<unknown>} operation - action body.
   * @param {string} failureKey - copy key used when the body rejects or fails.
   * @returns {Promise<unknown>} operation result, or undefined after failure.
   */
  const run = React.useCallback(async (kind, operation, failureKey) => {
    if (busy.current) return undefined
    busy.current = true
    setPending(kind)
    setError(null)
    try {
      return await operation()
    } catch {
      if (alive.current) setError(failureKey)
      return undefined
    } finally {
      busy.current = false
      if (alive.current) setPending(null)
    }
  }, [])

  /**
   * Scroll the current conversation to the selected turn.
   * @param {{ turn: number, seq: number }} node - graph node.
   * @returns {Promise<void>} completion.
   */
  const reveal = React.useCallback((node) => run('reveal', async () => {
    const found = await revealTurn({ sessions: services.sessions, sessionId, node })
    if (!found && alive.current) setError('inspector.revealFailed')
  }, 'inspector.revealFailed'), [run, services, sessionId])

  /**
   * Open a new session carrying this turn's question preview.
   * @param {{ title: string }} node - graph node.
   * @param {string | undefined} workspaceId - workspace that owns the source session.
   * @returns {Promise<void>} completion.
   */
  const continueSession = React.useCallback((node, workspaceId) => {
    if (node.title === '') return Promise.resolve()
    return run('continue', async () => {
      const result = await continueInNewSession({
        sessions: services.sessions,
        uiWorkspace: services.uiWorkspace,
        conversation: services.conversation,
        sessionId,
        workspaceId,
        prompt: node.title,
      })
      if (result.draft === 'blocked' && alive.current) setError('inspector.continueFailed')
    }, 'inspector.continueFailed')
  }, [run, services, sessionId])

  /**
   * Fork the session at the selected turn and record the branch link.
   * @param {{ seq: number, turn: number }} node - turn to fork from.
   * @param {(childId: string, link: object) => Promise<void>} record - durable branch recorder.
   * @returns {Promise<string | undefined>} child session id.
   */
  const forkBranch = React.useCallback((node, record) => run('fork', async () => {
    const childId = await forkFromTurn({ sessions: services.sessions, sessionId, node })
    await record(childId, {
      parentId: sessionId,
      atSeq: node.seq,
      turn: node.turn,
      createdAt: Date.now(),
    })
    return childId
  }, 'inspector.forkFailed'), [run, services, sessionId])

  /**
   * Clear the last action error.
   * @returns {void}
   */
  const clearError = React.useCallback(() => { setError(null) }, [])

  return { pending, error, reveal, continueSession, forkBranch, clearError }
}
