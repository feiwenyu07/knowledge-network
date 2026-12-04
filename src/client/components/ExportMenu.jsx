/** Footer export menu for Markdown, SVG, and PNG. */
import { h } from '../runtime.js'

/**
 * Render the export menu.
 * @param {object} props - menu props.
 * @param {boolean} props.open - whether the menu is open.
 * @param {() => void} props.onToggle - toggle command.
 * @param {(format: 'markdown' | 'svg' | 'png') => void} props.onExport - export command.
 * @param {(key: string, params?: Record<string, string | number>) => string} props.t - translator.
 * @returns {*} menu element.
 */
export function ExportMenu({ open, onToggle, onExport, t }) {
  return (
    <div className="kn-export">
      <button
        type="button"
        className="kn-branch-toggle"
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('export.title')}
        onClick={onToggle}
      >
        {t('export.button')}
      </button>
      {open ? (
        <div className="kn-export-menu" role="menu" aria-label={t('export.title')}>
          {(['markdown', 'svg', 'png']).map(format => (
            <button
              key={format}
              type="button"
              role="menuitem"
              className="kn-export-item"
              onClick={() => onExport(format)}
            >
              {t(`export.${format}`)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
