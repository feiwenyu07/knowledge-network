/** One positioned question-and-answer node or a linked session node. */
import { h } from '../runtime.js'

/**
 * Render a graph node as a button.
 * @param {object} props - node props.
 * @param {object} props.node - positioned graph node.
 * @param {boolean} props.selected - whether this node owns the inspector.
 * @param {boolean} props.neighbour - whether the node is adjacent to the focused node.
 * @param {boolean} props.running - whether this is the session's open turn.
 * @param {boolean} props.dragging - whether this card is being dragged.
 * @param {boolean} props.searchDimmed - whether search filtered this card out.
 * @param {number} props.localeRevision - locale revision; invalidates memoized copy.
 * @param {(id: string) => void} props.onSelect - selection command.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} node button.
 */
export function NodeCard({ node, selected, neighbour, running, dragging, searchDimmed, onSelect, t }) {
  const isBranch = node.kind === 'branch'
  const isSession = node.kind === 'session'
  const isLinked = isBranch || isSession
  const turnLabel = isBranch
    ? t('node.branchBadge')
    : isSession ? t('node.sessionBadge') : t('node.turn', { turn: node.turn })
  const title = node.title === ''
    ? t(isBranch ? 'node.branchUntitled' : isSession ? 'node.sessionUntitled' : running ? 'node.runningPrompt' : 'node.untitled')
    : node.title
  const body = isBranch
    ? t('node.branchBody', { turn: node.parentTurn })
    : isSession
      ? t('node.sessionBody')
      : running ? t('node.runningBody') : node.hasResponse ? node.body : t('node.noResponse')
  const status = isBranch
    ? t('node.branchStatus')
    : isSession
      ? t('node.sessionStatus')
      : running ? t('node.statusRunning') : node.hasResponse ? t('node.statusAnswered') : t('node.statusNoText')
  const expanded = selected && !isLinked
  return (
    <button
      type="button"
      className={`kn-node${isLinked ? ` is-${node.kind}` : ''}${node.current ? ' is-current' : ''}${neighbour ? ' is-neighbour' : ''}${running ? ' is-running' : ''}${dragging ? ' is-dragging' : ''}${searchDimmed ? ' is-search-dimmed' : ''}`}
      data-kn-node
      data-node-id={node.id}
      data-node-kind={node.kind}
      data-current={node.current ? 'true' : undefined}
      data-selected={selected ? 'true' : 'false'}
      style={{ left: `${node.x}px`, top: `${node.y}px`, width: `${node.width}px`, height: `${node.height}px` }}
      aria-expanded={expanded}
      aria-controls={expanded ? 'knowledge-network-inspector' : undefined}
      onClick={() => onSelect(node.id)}
    >
      <span className="kn-node-head">
        <span className="kn-node-badge">{turnLabel}</span>
        <span className="kn-node-status">
          <span className={`kn-node-dot${running ? ' is-running' : node.hasResponse ? ' is-answered' : ''}${isLinked ? ' is-linked' : ''}`} aria-hidden="true" />
          <span>{status}</span>
        </span>
      </span>
      <span className="kn-node-title">{title}</span>
      <span className={`kn-node-body${!isLinked && (running || !node.hasResponse) ? ' is-empty' : ''}`}>{body}</span>
    </button>
  )
}
