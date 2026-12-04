/** Empty state shown before the session has a turn outline. */
import { h } from '../runtime.js'
import { NetworkIcon } from './NetworkIcon.jsx'

/**
 * Render the empty-state column.
 * @param {{ t: (key: string, params?: Record<string, string | number>) => string }} props - translator.
 * @returns {*} empty state.
 */
export function EmptyState({ t }) {
  return (
    <div className="kn-empty">
      <span className="kn-empty-icon"><NetworkIcon size={34} /></span>
      <p className="kn-empty-title">{t('empty.title')}</p>
      <p className="kn-empty-body">{t('empty.body')}</p>
    </div>
  )
}
