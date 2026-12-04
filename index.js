/**
 * Host half of the Knowledge Network bundle.
 *
 * The panel lives in the browser, but branch relationships outlive one browser
 * profile. This half owns a small JSON store in the harness home and exposes it
 * to the same-origin page at `/knowledge-network/branches`.
 *
 * The route is intentionally local-first: the web server already binds a
 * loopback address in the supported configurations, and branch records contain
 * only session ids and turn numbers. It refuses cross-site POSTs and malformed
 * bodies; it never reads or writes session logs.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const ROUTE = '/knowledge-network-branches'
const MAX_BODY_BYTES = 256 * 1024
const MAX_LINKS = 5000

/**
 * Resolve the harness home the same way the CLI does.
 * @returns {string} absolute harness home.
 */
function harnessHome() {
  const configured = process.env.DSH_HOME?.trim()
  return configured === undefined || configured === '' ? join(homedir(), '.dsh') : configured
}

/**
 * Path of the branch store.
 * @returns {string} absolute JSON path.
 */
function storePath() {
  return join(harnessHome(), 'knowledge-network', 'branches.json')
}

/**
 * Validate and normalize a payload from the Client.
 * @param {unknown} payload - parsed request body.
 * @returns {{ version: 1, links: Record<string, object> }} normalized store.
 */
function normalizeStore(payload) {
  if (payload === null || typeof payload !== 'object') throw new Error('body must be an object')
  const links = payload.links
  if (links === null || typeof links !== 'object' || Array.isArray(links)) throw new Error('links must be an object')
  const entries = Object.entries(links)
  if (entries.length > MAX_LINKS) throw new Error('too many branch links')
  const normalized = {}
  for (const [childId, value] of entries) {
    if (typeof childId !== 'string' || childId === '' || childId.length > 200) throw new Error('invalid child id')
    if (value === null || typeof value !== 'object') throw new Error('invalid branch link')
    const { parentId, atSeq, turn, createdAt } = value
    if (typeof parentId !== 'string' || parentId === '' || parentId.length > 200) throw new Error('invalid parent id')
    if (!Number.isSafeInteger(atSeq) || atSeq < 0) throw new Error('invalid atSeq')
    if (!Number.isSafeInteger(turn) || turn < 0) throw new Error('invalid turn')
    normalized[childId] = {
      parentId,
      atSeq,
      turn,
      createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    }
  }
  return { version: 1, links: normalized }
}

/**
 * Read the store, treating a missing file as empty.
 * @returns {Promise<{ version: 1, links: Record<string, object> }>} store.
 */
async function readStore() {
  try {
    const text = await readFile(storePath(), 'utf8')
    return normalizeStore(JSON.parse(text))
  } catch (error) {
    if (error?.code === 'ENOENT') return { version: 1, links: {} }
    throw error
  }
}

/**
 * Atomically replace the store.
 * @param {{ version: 1, links: Record<string, object> }} store - validated store.
 * @returns {Promise<void>} completion.
 */
async function writeStore(store) {
  const path = storePath()
  await mkdir(dirname(path), { recursive: true })
  const temp = `${path}.${process.pid}.${Date.now()}.tmp`
  await writeFile(temp, `${JSON.stringify(store, null, 2)}\n`, 'utf8')
  await rename(temp, path)
}

/**
 * Reject obvious cross-site writes. This is a local-first guard, not a
 * substitute for the harness authentication layer.
 * @param {import('node:http').IncomingMessage} req - request.
 * @returns {boolean} true when the request may write.
 */
function mayWrite(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = req.headers.origin
  const host = req.headers.host
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      return new URL(origin).host === host
    } catch {
      return false
    }
  }
  return true
}

/**
 * Send a JSON response.
 * @param {import('node:http').ServerResponse} res - response.
 * @param {number} status - HTTP status.
 * @param {unknown} body - JSON body.
 * @param {boolean} [head] - suppress the body for HEAD.
 * @returns {void}
 */
function sendJson(res, status, body, head = false) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
    'cache-control': 'no-store',
  })
  if (head) res.end()
  else res.end(text)
}

/**
 * Read a bounded JSON request body.
 * @param {import('node:http').IncomingMessage} req - request.
 * @returns {Promise<unknown>} parsed JSON.
 */
async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('body too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

/**
 * Register the Host route when this host has a web server.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 * @returns {void}
 */
export function apply(ctx) {
  ctx.inject(['webServer'], (webCtx) => {
    let queue = Promise.resolve()
    const serialize = (operation) => {
      const next = queue.then(operation, operation)
      queue = next.then(() => undefined, () => undefined)
      return next
    }

    const handler = async (req, res) => {
      try {
        if (req.method === 'GET' || req.method === 'HEAD') {
          await queue
          const store = await readStore()
          sendJson(res, 200, store, req.method === 'HEAD')
          return
        }
        if (req.method !== 'POST') {
          res.writeHead(405, { allow: 'GET, HEAD, POST', 'content-type': 'text/plain; charset=utf-8' })
          res.end('method not allowed')
          return
        }
        if (!mayWrite(req)) {
          sendJson(res, 403, { error: 'forbidden' })
          return
        }
        if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) {
          sendJson(res, 415, { error: 'content-type must be application/json' })
          return
        }
        const store = normalizeStore(await readJsonBody(req))
        await serialize(() => writeStore(store))
        sendJson(res, 200, store)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const status = message === 'body too large' ? 413 : 400
        sendJson(res, status, { error: message })
      }
    }

    webCtx.effect(
      () => webCtx.webServer.register({ kind: 'exact', path: ROUTE, handler }),
      'knowledge-network: branch store route',
    )
  })
}
