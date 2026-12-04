/**
 * Pure node search shared by the panel and its tests.
 *
 * Search matches the bounded title and answer previews the graph already
 * carries. It deliberately does not reach into session events.
 *
 * @module domain/search
 */

/**
 * Normalize a user query for case-insensitive matching.
 * @param {unknown} query - raw input.
 * @returns {string} trimmed lowercase query; empty means no filter.
 */
export function normalizeQuery(query) {
  return typeof query === 'string' ? query.trim().toLowerCase() : ''
}

/**
 * Whether one node matches a normalized query.
 * @param {{ title?: string, body?: string }} node - graph node.
 * @param {string} query - normalized query.
 * @returns {boolean} true when the query is empty or either field contains it.
 */
export function nodeMatches(node, query) {
  if (query === '') return true
  return (node.title ?? '').toLowerCase().includes(query)
    || (node.body ?? '').toLowerCase().includes(query)
}

/**
 * Collect matching node ids for a query.
 * @param {readonly { id: string, title?: string, body?: string }[]} nodes - graph nodes.
 * @param {string} query - raw query.
 * @returns {Set<string> | null} match ids, or null when no filter is active.
 */
export function matchingNodeIds(nodes, query) {
  const normalized = normalizeQuery(query)
  if (normalized === '') return null
  const matches = new Set()
  for (const node of nodes) {
    if (nodeMatches(node, normalized)) matches.add(node.id)
  }
  return matches
}
