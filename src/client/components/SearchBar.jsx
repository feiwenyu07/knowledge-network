/** Search row under the toolbar: filter nodes by question or answer text. */
import { h, useReact } from '../runtime.js'

/**
 * Render the search row.
 * @param {object} props - search props.
 * @param {string} props.query - current query.
 * @param {(value: string) => void} props.onQueryChange - query update.
 * @param {() => void} props.onClose - close command.
 * @param {() => void} props.onSubmit - select the first match.
 * @param {number} props.matchCount - matching node count.
 * @param {boolean} props.active - whether a nonblank query is filtering.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} search row element.
 */
export function SearchBar({ query, onQueryChange, onClose, onSubmit, matchCount, active, t }) {
  const React = useReact()
  const inputRef = React.useRef(null)

  React.useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const count = active
    ? t(matchCount === 0 ? 'search.none' : 'search.count', { count: matchCount })
    : ''

  return (
    <div id="knowledge-network-search" className="kn-search" role="search">
      <input
        ref={inputRef}
        className="kn-search-input"
        type="search"
        value={query}
        placeholder={t('search.placeholder')}
        aria-label={t('search.placeholder')}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            if (query !== '') onQueryChange('')
            else onClose()
            return
          }
          if (event.key === 'Enter') {
            event.preventDefault()
            onSubmit()
          }
        }}
      />
      <span className="kn-search-count" aria-live="polite">{count}</span>
      <button
        type="button"
        className="kn-search-close"
        aria-label={query === '' ? t('search.close') : t('search.clear')}
        title={query === '' ? t('search.close') : t('search.clear')}
        onClick={() => {
          if (query === '') onClose()
          else onQueryChange('')
        }}
      >
        ×
      </button>
    </div>
  )
}
