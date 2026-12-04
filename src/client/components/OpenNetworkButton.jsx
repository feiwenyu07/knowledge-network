/** Session-header control that opens (or focuses) the network tab. */
import { Fragment, h } from '../runtime.js'
import { useT } from '../i18n/index.js'
import { OPEN_BUTTON_STYLES } from '../styles.js'
import { NetworkIcon } from './NetworkIcon.jsx'

/**
 * Create the header control for one plugin context.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Client plugin context.
 * @param {string} kind - the tab kind to open.
 * @returns {() => *} slot component.
 */
export function createOpenNetworkButton(ctx, kind) {
  return function OpenNetworkButton() {
    const t = useT()
    return (
      <>
        <style>{OPEN_BUTTON_STYLES}</style>
        <button
          type="button"
          className="kn-open"
          data-knowledge-network-open
          aria-label={t('open.label')}
          title={t('open.tooltip')}
          onClick={() => ctx.sidebarRight.openTab(kind)}
        >
          <NetworkIcon size={16} />
        </button>
      </>
    )
  }
}
