/**
 * Browser artifact entry.
 *
 * DSH serves a plugin's Client half as one module and hands the plugin body
 * React through the loader factory. The bundle is built by
 * `scripts/build-client.mjs`; do not edit `client.js` directly.
 */
import { PACKAGE_ID } from './constants.js'
import { createClientPlugin } from './plugin.jsx'

window.__ModuleLoader__.load({
  id: PACKAGE_ID,
  factory(require) {
    return createClientPlugin({ React: require('react') })
  },
})
