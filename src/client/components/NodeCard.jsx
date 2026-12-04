/** One positioned question-and-answer node. */
import { h } from '../runtime.js'

/**
 * Render a turn node as an expandable button.
 * @param {object} props - node props.
 * @param {object} props.node - positioned graph node.
 * @param {boolean} props.selected - whether this node owns the inspector.
 * @param {boolean} props.neighbour - whether the node is adjacent to the focused node.
 * @param {(id: string) => void} props.onSelect - selection command.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} node button.
 */
export function NodeCard({ node, selected, neighbour, onSelect, t }) {
  const turnLabel = t('node.turn', { turn: node.turn })
  const title = node.title === '' ? t('node.untitled') : node.title
  const body = node.hasResponse ? node.body : t('node.noResponse')
  const status = node.hasResponse ? t('node.statusAnswered') : t('node.statusNoText')
  return (
    <button
      type="button"
      className={`kn-node${neighbour ? ' is-neighbour' : ''}`}
      data-kn-node
      data-node-id={node.id}
      data-selected={selected ? 'true' : 'false'}
      style={{ left: `${node.x}px`, top: `${node.y}px`, width: `${node.width}px`, height: `${node.height}px` }}
      aria-expanded={selected}
      aria-controls={selected ? 'knowledge-network-inspector' : undefined}
      onClick={() => onSelect(node.id)}
    >
      <span className="kn-node-head">
        <span className="kn-node-badge">{turnLabel}</span>
        <span className="kn-node-status">
          <span className={`kn-node-dot${node.hasResponse ? ' is-answered' : ''}`} aria-hidden="true" />
          <span>{status}</span>
        </span>
      </span>
      <span className="kn-node-title">{title}</span>
      <span className={`kn-node-body${node.hasResponse ? '' : ' is-empty'}`}>{body}</span>
    </button>
  )
}
