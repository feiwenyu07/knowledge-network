/**
 * Client copy registration and the render-time translation hook.
 *
 * Dictionaries are registered as effects owned by the plugin context, so
 * unloading the bundle removes them. `bind` stays live: a language change
 * re-renders subscribers through the locale snapshot rather than re-registering
 * anything.
 *
 * @module i18n
 */
import { getReact } from '../runtime.js'
import { en } from './en.js'
import { zh } from './zh.js'

/** The plugin's Client locale namespace. */
export const NS = 'knowledgeNetwork'

/** @type {import('@deepseek-ai/cordis').Context | null} */
let context = null

/**
 * Bind the Client context that owns the locale service.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @returns {void}
 */
export function bindI18n(ctx) {
  context = ctx
}

/**
 * Register the namespace dictionaries for the plugin's lifetime.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @returns {void}
 */
export function registerDictionaries(ctx) {
  ctx.effect(() => ctx.locale.register(NS, 'zh', zh), 'knowledge-network: zh dictionary')
  ctx.effect(() => ctx.locale.register(NS, 'en', en), 'knowledge-network: en dictionary')
}

/**
 * Subscribe the calling component to locale changes and return its translator.
 * @returns {(key: string, params?: Record<string, string | number>) => string} bound translate.
 */
export function useT() {
  const React = getReact()
  if (context === null) throw new Error('knowledge-network: locale is not bound')
  const ctx = context

  React.useSyncExternalStore(
    React.useCallback(listener => ctx.locale.subscribe(listener), [ctx]),
    React.useCallback(() => ctx.locale.getSnapshot(), [ctx]),
    React.useCallback(() => ctx.locale.getSnapshot(), [ctx]),
  )
  return React.useMemo(() => ctx.locale.bind(NS), [ctx])
}

/**
 * Subscribe to the locale revision so memoized rows can invalidate their copy.
 * @returns {number} monotonic locale snapshot revision.
 */
export function useLocaleRevision() {
  const React = getReact()
  if (context === null) throw new Error('knowledge-network: locale is not bound')
  const ctx = context
  return React.useSyncExternalStore(
    React.useCallback(listener => ctx.locale.subscribe(listener), [ctx]),
    React.useCallback(() => ctx.locale.getSnapshot().revision, [ctx]),
    React.useCallback(() => ctx.locale.getSnapshot().revision, [ctx]),
  )
}
