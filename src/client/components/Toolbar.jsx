/** Toolbar above the canvas: viewport controls and search/reset. */
import { h } from '../runtime.js'

/**
 * Draw the fit-to-view glyph.
 * @returns {*} SVG element.
 */
function FitIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" focusable="false">
      <path d="M2 5V2h3M9 2h3v3M12 9v3H9M5 12H2V9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Draw the search glyph.
 * @returns {*} SVG element.
 */
function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" focusable="false">
      <circle cx="6" cy="6" r="4" stroke="currentColor" strokeWidth="1.4" />
      <path d="M9 9L12 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Draw the reset-positions glyph.
 * @returns {*} SVG element.
 */
function ResetIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" focusable="false">
      <path d="M3 6.5A4 4 0 1 1 4.2 9.8M3 3.5V6.5H6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Render the panel toolbar.
 *
 * Controls stay on the left because the host's own pane controls occupy the
 * top-right corner of a tab body.
 *
 * @param {object} props - toolbar props.
 * @param {number} props.scale - current viewport scale.
 * @param {() => void} props.onZoomIn - zoom-in command.
 * @param {() => void} props.onZoomOut - zoom-out command.
 * @param {() => void} props.onFit - fit command.
 * @param {boolean} props.canZoomIn - false at the maximum scale.
 * @param {boolean} props.canZoomOut - false at the minimum scale.
 * @param {() => void} props.onSearchToggle - open/close search.
 * @param {boolean} props.searchOpen - whether the search row is visible.
 * @param {() => void} props.onReset - clear manual node offsets.
 * @param {boolean} props.canReset - whether any manual offset exists.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} toolbar element.
 */
export function Toolbar({
  scale, onZoomIn, onZoomOut, onFit, canZoomIn, canZoomOut,
  onSearchToggle, searchOpen, onReset, canReset, t,
}) {
  const percent = scale * 100
  const zoomLabel = percent < 10 ? percent.toFixed(1) : String(Math.round(percent))
  return (
    <div className="kn-toolbar">
      <div className="kn-tools">
        <button
          type="button"
          className="kn-tool"
          aria-label={t('toolbar.zoomOut')}
          aria-keyshortcuts="-"
          title={`${t('toolbar.zoomOut')} (−)`}
          disabled={!canZoomOut}
          onClick={onZoomOut}
        >
          −
        </button>
        <span className="kn-zoom">{t('toolbar.zoomLevel', { percent: zoomLabel })}</span>
        <button
          type="button"
          className="kn-tool"
          aria-label={t('toolbar.zoomIn')}
          aria-keyshortcuts="+"
          title={`${t('toolbar.zoomIn')} (+)`}
          disabled={!canZoomIn}
          onClick={onZoomIn}
        >
          +
        </button>
        <button
          type="button"
          className="kn-tool"
          aria-label={t('toolbar.fit')}
          aria-keyshortcuts="0"
          title={`${t('toolbar.fit')} (0)`}
          onClick={onFit}
        >
          <FitIcon />
        </button>
        <button
          type="button"
          className="kn-tool"
          aria-label={t('toolbar.search')}
          aria-expanded={searchOpen}
          aria-controls="knowledge-network-search"
          title={t('toolbar.search')}
          onClick={onSearchToggle}
        >
          <SearchIcon />
        </button>
        <button
          type="button"
          className="kn-tool"
          aria-label={t('toolbar.reset')}
          title={t('toolbar.reset')}
          disabled={!canReset}
          onClick={onReset}
        >
          <ResetIcon />
        </button>
      </div>
    </div>
  )
}
