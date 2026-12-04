/** Toolbar above the canvas: graph counts and viewport controls. */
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
 * Render the panel toolbar.
 * @param {object} props - toolbar props.
 * @param {{ nodes: number, edges: number }} props.stats - graph counts.
 * @param {number} props.scale - current viewport scale.
 * @param {() => void} props.onZoomIn - zoom-in command.
 * @param {() => void} props.onZoomOut - zoom-out command.
 * @param {() => void} props.onFit - fit command.
 * @param {boolean} props.canZoomIn - false at the maximum scale.
 * @param {boolean} props.canZoomOut - false at the minimum scale.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} toolbar element.
 */
export function Toolbar({ stats, scale, onZoomIn, onZoomOut, onFit, canZoomIn, canZoomOut, t }) {
  const statsText = t('panel.stats', { nodes: stats.nodes, edges: stats.edges })
  const percent = scale * 100
  const zoomLabel = percent < 10 ? percent.toFixed(1) : String(Math.round(percent))
  return (
    <div className="kn-toolbar">
      <span className="kn-stats" title={statsText}>{statsText}</span>
      <div className="kn-tools">
        <button
          type="button"
          className="kn-tool"
          aria-label={t('toolbar.zoomOut')}
          title={t('toolbar.zoomOut')}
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
          title={t('toolbar.zoomIn')}
          disabled={!canZoomIn}
          onClick={onZoomIn}
        >
          +
        </button>
        <button
          type="button"
          className="kn-tool"
          aria-label={t('toolbar.fit')}
          title={t('toolbar.fit')}
          onClick={onFit}
        >
          <FitIcon />
        </button>
      </div>
    </div>
  )
}
