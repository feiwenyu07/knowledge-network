/** Selected-node details: the bounded prompt and answer previews. */
import { h } from '../runtime.js'

/**
 * Render the selected node's inspector.
 * @param {object} props - inspector props.
 * @param {object} props.node - selected graph node.
 * @param {() => void} props.onClose - close command.
 * @param {{ current: HTMLElement | null }} props.closeRef - focus target when the inspector opens.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} inspector element.
 */
export function NodeInspector({ node, onClose, closeRef, t }) {
  const title = node.title === '' ? t('node.untitled') : node.title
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
      <p className={`kn-inspector-text${node.title === '' ? ' is-muted' : ''}`}>{title}</p>
      <span className="kn-inspector-label">{t('inspector.response')}</span>
      <p className={`kn-inspector-text${node.hasResponse ? '' : ' is-muted'}`}>
        {node.hasResponse ? node.body : t('inspector.noResponse')}
      </p>
    </aside>
  )
}
