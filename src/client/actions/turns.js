/**
 * Session actions owned by one turn: reveal it in the open conversation, or
 * start a new session with its question.
 *
 * Both operations cross UI boundaries, so they live outside the pure domain
 * layer and receive the Client services they need explicitly. The DOM lookup
 * in `revealTurn` is the narrow exception: DSH exposes no public "scroll to a
 * turn" command, but Chat publishes stable `data-chat-turn` anchors for its
 * loaded rows.
 *
 * @module actions/turns
 */

/** Reference source label used while a child Session is opened for its draft. */
const REFERENCE_SOURCE = 'knowledgeNetwork'

/**
 * Wait for one timer tick.
 * @param {number} ms - delay in milliseconds.
 * @returns {Promise<void>} resolves after the delay.
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Prefer the user-message row of a turn; fall back to any row carrying it.
 * @param {number} turn - host turn number.
 * @returns {Element | null} the loaded row, if present.
 */
function findChatTurn(turn) {
  if (typeof document === 'undefined') return null
  const selector = `[data-chat-turn="${turn}"]`
  const rows = [...document.querySelectorAll(selector)]
  if (rows.length === 0) return null
  const userRow = rows.find(row => row.matches('[data-chat-flow-kind="user"]')
    || row.querySelector('[data-chat-flow-kind="user"]') !== null)
  return userRow ?? rows[0]
}

/**
 * Reveal one turn in the main conversation.
 *
 * Loaded rows are scrolled directly. An unloaded turn is paged in through
 * `loadThrough(seq)` first, then the row is polled until React commits it.
 *
 * @param {object} input - reveal input.
 * @param {import('@deepseek-ai/dsh-api-session-controller/client').ISessions} input.sessions - client sessions service.
 * @param {string} input.sessionId - current session identity.
 * @param {{ turn: number, seq: number }} input.node - graph node to reveal.
 * @returns {Promise<boolean>} whether a row was scrolled into view.
 */
export async function revealTurn({ sessions, sessionId, node }) {
  let target = findChatTurn(node.turn)
  if (target === null) {
    const binding = sessions.binding(sessionId)
    if (binding === undefined) return false
    try {
      await binding.session.loadThrough(node.seq)
    } catch {
      return false
    }
    for (let attempt = 0; attempt < 40 && target === null; attempt += 1) {
      await delay(50)
      target = findChatTurn(node.turn)
    }
  }
  if (target === null) return false
  const reduce = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  return true
}

/**
 * Fork the current session at a turn boundary.
 *
 * The child has no durable Host parent pointer (fork copies events, not
 * lineage), so the caller records the relationship in the plugin's branch
 * store. Only the branch node and its edge are drawn by the parent panel.
 *
 * @param {object} input - fork input.
 * @param {import('@deepseek-ai/dsh-api-session-controller/client').ISessions} input.sessions - client sessions service.
 * @param {string} input.sessionId - source session identity.
 * @param {{ seq: number }} input.node - selected turn node.
 * @returns {Promise<string>} child session id.
 */
export async function forkFromTurn({ sessions, sessionId, node }) {
  if (!Number.isSafeInteger(node.seq) || node.seq < 0) {
    throw new Error('turn has no forkable event boundary')
  }
  let atSeq = node.seq
  const binding = sessions.binding(sessionId)
  if (binding !== undefined) {
    try {
      await binding.session.loadThrough(node.seq)
    } catch {
      // Fall back to the turn-start boundary if history cannot be paged in.
    }
    const entries = binding.eventSource.getSnapshot().entries
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const entry = entries[index]
      if (entry.type !== 'event') continue
      const event = entry.event
      if (event.type === 'turn/end' && event.data?.turn === node.turn) {
        atSeq = event.seq
        break
      }
    }
  }
  return sessions.fork({
    sessionId,
    atSeq,
    increaseTitle: true,
  })
}

/**
 * Start a new session and seed its composer with the turn's question preview.
 *
 * The child has no durable parent pointer in DSH; a localized title prefix is
 * the only relationship marker available without plugin-owned storage.
 *
 * @param {object} input - continue input.
 * @param {import('@deepseek-ai/dsh-api-session-controller/client').ISessions} input.sessions - client sessions service.
 * @param {import('@deepseek-ai/dsh-api-session-controller/client').IWorkspace} input.uiWorkspace - workspace navigation service.
 * @param {import('@deepseek-ai/dsh-client-ui-conversation/client').IConversation} input.conversation - conversation input registry.
 * @param {string} input.sessionId - source session identity.
 * @param {string | undefined} input.workspaceId - workspace that owns the source session.
 * @param {string} input.prompt - prompt preview to carry over.
 * @returns {Promise<{ childId: string, draft: 'applied' | 'preserved' | 'blocked' }>} child identity and draft result.
 */
export async function continueInNewSession({
  sessions, uiWorkspace, conversation, sessionId, workspaceId, prompt,
}) {
  const summary = sessions.list.getSnapshot().byId[sessionId]
  const target = workspaceId !== undefined
    ? { workspaceId }
    : summary?.cwd === undefined ? {} : { cwd: summary.cwd }
  const childId = await sessions.create(target)

  // Navigate before seeding the draft: the main view retains the new Session,
  // and the composer mounts so the initial draft has a shell to land in.
  uiWorkspace.openSession(childId)

  let draft = 'blocked'
  await sessions.using(childId, { source: REFERENCE_SOURCE }, async (reference) => {
    draft = conversation.input.requestDraftInitialization(reference.binding, {
      prompt,
      whenDraftExists: 'replace',
    })
  })

  return { childId, draft }
}
