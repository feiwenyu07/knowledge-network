/**
 * Durable branch-link store, with a localStorage cache.
 *
 * On a web origin the Host route `/knowledge-network-branches` persists the
 * links in the harness home. On `file://` (some Electron shells) there is no
 * HTTP origin, so the cache is the only store and `durable` stays false.
 *
 * @module hooks/useBranchLinks
 */
import { getReact } from '../runtime.js'
import { normalizeBranch, normalizeLinks } from '../domain/branches.js'

const CACHE_KEY = 'knowledge-network:branches:v2'
const API = '/knowledge-network-branches'

/**
 * Whether the page has a same-origin HTTP endpoint.
 * @returns {boolean} true for http(s) pages.
 */
function hasHttpOrigin() {
  return typeof globalThis.location !== 'undefined'
    && /^https?:$/.test(globalThis.location.protocol)
}

/**
 * Read links from the local cache.
 * @returns {Record<string, object>} cached links.
 */
export function readCachedLinks() {
  try {
    const raw = globalThis.localStorage?.getItem(CACHE_KEY)
    if (raw === null || raw === undefined) return {}
    return normalizeLinks(JSON.parse(raw))
  } catch {
    return {}
  }
}

/**
 * Replace the local cache.
 * @param {Record<string, object>} links - valid links.
 * @returns {void}
 */
function writeCachedLinks(links) {
  try {
    const storage = globalThis.localStorage
    if (storage === undefined) return
    if (Object.keys(links).length === 0) storage.removeItem(CACHE_KEY)
    else storage.setItem(CACHE_KEY, JSON.stringify(links))
  } catch {
    // A cache miss only costs a reload from the Host store.
  }
}

/**
 * Load links from the Host store.
 * @returns {Promise<{ links: Record<string, object>, durable: boolean }>} store and durability.
 */
async function loadFromHost() {
  if (!hasHttpOrigin()) return { links: readCachedLinks(), durable: false }
  const response = await fetch(API, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
    credentials: 'same-origin',
  })
  if (!response.ok) throw new Error(`branch store: HTTP ${response.status}`)
  const body = await response.json()
  return { links: normalizeLinks(body?.links), durable: true }
}

/**
 * Persist links to the Host store, after updating the cache.
 * @param {Record<string, object>} links - valid links.
 * @returns {Promise<{ durable: boolean }>} whether the Host accepted the write.
 */
async function saveToHost(links) {
  writeCachedLinks(links)
  if (!hasHttpOrigin()) return { durable: false }
  const response = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ version: 1, links }),
  })
  if (!response.ok) throw new Error(`branch store: HTTP ${response.status}`)
  return { durable: true }
}

/**
 * Own the branch links for the panel.
 * @returns {object} links, status, add/remove commands.
 */
export function useBranchLinks() {
  const React = getReact()
  const [links, setLinks] = React.useState(() => readCachedLinks())
  const [status, setStatus] = React.useState('loading')
  const linksRef = React.useRef(links)
  linksRef.current = links

  const apply = React.useCallback((next) => {
    linksRef.current = next
    setLinks(next)
    writeCachedLinks(next)
  }, [])

  React.useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const remote = await loadFromHost()
        if (!alive) return
        const cached = readCachedLinks()
        // Recover links created while the Host route was unavailable.
        if (Object.keys(remote.links).length === 0 && Object.keys(cached).length > 0) {
          apply(cached)
          try {
            const result = await saveToHost(cached)
            if (alive) setStatus(result.durable ? 'synced' : 'local')
          } catch {
            if (alive) setStatus('local')
          }
          return
        }
        apply(remote.links)
        setStatus(remote.durable ? 'synced' : 'local')
      } catch {
        if (alive) setStatus('local')
      }
    })()
    return () => { alive = false }
  }, [apply])

  React.useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== CACHE_KEY) return
      const next = readCachedLinks()
      linksRef.current = next
      setLinks(next)
    }
    globalThis.addEventListener?.('storage', onStorage)
    return () => globalThis.removeEventListener?.('storage', onStorage)
  }, [])

  /**
   * Record one branch and best-effort persist it.
   * @param {string} childId - forked session.
   * @param {{ parentId: string, atSeq: number, turn: number, createdAt?: number }} value - branch record.
   * @returns {Promise<void>} completion after the write attempt.
   */
  const addLink = React.useCallback(async (childId, value) => {
    const link = normalizeBranch(value)
    if (link === null) throw new Error('invalid branch record')
    const next = { ...linksRef.current, [childId]: link }
    apply(next)
    try {
      const result = await saveToHost(next)
      setStatus(result.durable ? 'synced' : 'local')
    } catch {
      setStatus('local')
    }
  }, [apply])

  /**
   * Remove several branch links in one write.
   *
   * Deleting one forked conversation can invalidate more than one record (it can
   * be a child of this Session and the parent of another), and writing them one
   * at a time would let the Host's serialized store end up holding a stale
   * intermediate map.
   *
   * @param {readonly string[]} childIds - branch sessions to forget.
   * @returns {Promise<void>} completion after the write attempt.
   */
  const removeLinks = React.useCallback(async (childIds) => {
    const next = { ...linksRef.current }
    let changed = false
    for (const childId of childIds) {
      if (next[childId] === undefined) continue
      delete next[childId]
      changed = true
    }
    if (!changed) return
    apply(next)
    try {
      const result = await saveToHost(next)
      setStatus(result.durable ? 'synced' : 'local')
    } catch {
      setStatus('local')
    }
  }, [apply])

  return { links, status, addLink, removeLinks }
}
