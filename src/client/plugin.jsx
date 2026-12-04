/**
 * Client plugin wiring.
 *
 * The plugin only adds browser-side surfaces: one right-sidebar tab type, its
 * body, and a session-header shortcut. It owns no session data and writes no
 * events; the graph is a read-only projection of the host's turn outline.
 *
 * @module plugin
 */
import { NetworkIcon } from './components/NetworkIcon.jsx'
import { createNetworkPanel } from './components/NetworkPanel.jsx'
import { createOpenNetworkButton } from './components/OpenNetworkButton.jsx'
import { PACKAGE_ID, TAB_ID, TAB_KIND } from './constants.js'
import { bindI18n, NS, registerDictionaries } from './i18n/index.js'
import { bindReact } from './runtime.js'

/** Client services this plugin cannot work without. */
const INJECT = ['slots', 'sidebarRightTabs', 'sidebarRight', 'locale', 'sessions', 'uiWorkspace', 'conversation']

/**
 * Build the Client plugin object consumed by the DSH module loader.
 * @param {{ React: typeof import('react') }} runtime - loader-provided React module.
 * @returns {object} Client plugin definition.
 */
export function createClientPlugin({ React }) {
  bindReact(React)

  return {
    name: PACKAGE_ID,
    inject: INJECT,
    apply(ctx) {
      bindI18n(ctx)
      registerDictionaries(ctx)

      // Copy is read through this bound translator on every use, so a language
      // switch updates the chip and guide card without re-registration.
      const t = ctx.locale.bind(NS)

      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        priority: 'extension',
        keepMounted: true,
        title: () => t('tab.title'),
        guide: [{
          id: 'knowledge-network',
          order: 60,
          title: () => t('tab.title'),
          description: () => t('guide.description'),
          icon: NetworkIcon,
        }],
      }), 'knowledge-network: tab type')

      ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: TAB_ID,
      }, createNetworkPanel(ctx)))

      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'knowledge-network.open',
        order: 40,
      }, createOpenNetworkButton(ctx, TAB_KIND)))
    },
  }
}
