/** Selected-node details and the turn actions. */
import { h } from '../runtime.js'

/**
 * Render the selected node's inspector.
 * @param {object} props - inspector props.
 * @param {object} props.node - selected graph node.
 * @param {boolean} props.running - whether the selected turn is still open.
 * @param {'reveal' | 'continue' | 'fork' | null} props.pending - running action, if any.
 * @param {string | null} props.error - copy key for the last action failure.
 * @param {() => void} props.onClose - close command.
 * @param {() => void} props.onReveal - scroll the main conversation to this turn.
 * @param {() => void} props.onContinue - start a new session with this question preview.
 * @param {() => void} props.onFork - fork the session at this turn.
 * @param {boolean} props.canFork - whether this turn has a forkable boundary.
 * @param {{ current: HTMLElement | null }} props.closeRef - focus target when the inspector opens.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} inspector element.
 */
export function NodeInspector({
  node, running, pending, error, onClose, onReveal, onContinue, onFork, canFork, closeRef, t,
}) {
  const hasPrompt = node.title !== ''
  const title = hasPrompt
    ? node.title
    : t(running ? 'node.runningPrompt' : 'node.untitled')
  const answer = running
    ? t('inspector.running')
    : node.hasResponse ? node.body : t('inspector.noResponse')
  return (
    <aside id="knowledge-network-inspector" className="kn-inspector" aria-label={t('inspector.title', { turn: node.turn })}>
      <div className="kn-inspector-head">
        <h2 className="kn-inspector-title">{t('inspector.title', { turn: node.turn })}</h2>
        <button
          ref={closeRef}
          type="button"
          className="kn-tool kn-inspector-close"
          aria-label={t('inspector.close')}
          title={t('inspector.close')}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <span className="kn-inspector-label">{t('inspector.prompt')}</span>
      <p className={`kn-inspector-text${hasPrompt ? '' : ' is-muted'}`}>{title}</p>
      <span className="kn-inspector-label">{t('inspector.response')}</span>
      <p className={`kn-inspector-text${running || node.hasResponse ? '' : ' is-muted'}`}>{answer}</p>

      <div className="kn-inspector-actions">
        <button
          type="button"
          className="kn-action"
          aria-busy={pending === 'reveal' || undefined}
          disabled={pending !== null}
          onClick={onReveal}
        >
          {pending === 'reveal' ? t('inspector.locating') : t('inspector.reveal')}
        </button>
        <button
          type="button"
          className="kn-action kn-action-primary"
          aria-busy={pending === 'continue' || undefined}
          disabled={pending !== null || !hasPrompt}
          title={hasPrompt ? t('inspector.continuePreview') : t('inspector.continueUnavailable')}
          onClick={onContinue}
        >
          {pending === 'continue' ? t('inspector.creating') : t('inspector.continue')}
        </button>
        <button
          type="button"
          className="kn-action"
          aria-busy={pending === 'fork' || undefined}
          disabled={pending !== null || !canFork}
          title={canFork ? t('inspector.forkHint') : t('inspector.forkUnavailable')}
          onClick={onFork}
        >
          {pending === 'fork' ? t('inspector.forking') : t('inspector.fork')}
        </button>
      </div>
      <p className="kn-inspector-note">
        {hasPrompt ? t('inspector.continuePreview') : t('inspector.continueUnavailable')}
      </p>
      <p className="kn-inspector-note">{t('inspector.forkNote')}</p>
      {error === null ? null : <p className="kn-inspector-error" role="alert">{t(error)}</p>}
    </aside>
  )
}
