/**
 * Pure export builders for the graph.
 *
 * Markdown is a document outline; SVG is a standalone diagram. Both consume
 * the same graph and positioned layout as the live canvas, so exports include
 * branch/session nodes without a DOM round-trip.
 *
 * @module domain/export
 */
import { contentBounds } from './layout.js'

/**
 * Escape text for XML content and attributes.
 * @param {string} value - raw text.
 * @returns {string} escaped text.
 */
function escapeXml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/**
 * Wrap text into lines at a character budget.
 * @param {string} value - raw text.
 * @param {number} limit - approximate characters per line.
 * @param {number} maxLines - maximum lines.
 * @returns {string[]} lines.
 */
function wrap(value, limit, maxLines) {
  const text = value.replace(/\s+/g, ' ').trim()
  if (text === '') return []
  const lines = []
  let rest = text
  while (rest !== '' && lines.length < maxLines) {
    if (rest.length <= limit) {
      lines.push(rest)
      rest = ''
      break
    }
    let cut = rest.lastIndexOf(' ', limit)
    if (cut <= 0) cut = limit
    lines.push(rest.slice(0, cut))
    rest = rest.slice(cut).trimStart()
  }
  if (rest !== '' && lines.length > 0) lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, Math.max(0, limit - 1))}…`
  return lines
}

/**
 * Build a Markdown outline of the graph.
 * @param {object} graph - graph model.
 * @returns {string} Markdown document.
 */
export function graphToMarkdown(graph) {
  const lines = ['# Knowledge network', '']
  for (const node of graph.nodes) {
    if (node.kind === 'turn') {
      lines.push(`## Turn ${node.turn}`, '')
      lines.push('**Question**', '', node.title === '' ? '_(empty)_' : node.title, '')
      lines.push('**Answer**', '', node.hasResponse ? node.body : '_(no text)_', '')
    } else if (node.kind === 'branch') {
      lines.push(`- **Branch:** ${node.title === '' ? '(untitled)' : node.title} — from turn ${node.parentTurn}`)
    } else {
      lines.push(`## Session: ${node.title === '' ? '(untitled)' : node.title}`, '')
    }
  }
  return `${lines.join('\n').trimEnd()}\n`
}

/**
 * Build a standalone SVG diagram.
 *
 * The frame covers the positioned nodes, not just the automatic layout box,
 * so manually dragged nodes outside it are still exported.
 *
 * @param {object} graph - graph model.
 * @param {{ width: number, height: number, nodes: readonly object[], edges: readonly object[] }} layout - positioned graph.
 * @returns {string} SVG source.
 */
export function graphToSvg(graph, layout) {
  // Dragging is unbounded, so the frame must cover nodes placed outside the
  // automatic layout box. Without offsets the box is unchanged.
  const bounds = contentBounds(layout)
  const minX = Math.min(0, bounds.x)
  const minY = Math.min(0, bounds.y)
  const width = Math.max(1, Math.ceil(Math.max(layout.width, bounds.x + bounds.width) - minX))
  const height = Math.max(1, Math.ceil(Math.max(layout.height, bounds.y + bounds.height) - minY))
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" role="img" aria-label="Knowledge network">`,
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#ffffff"/>`,
  ]
  for (const edge of layout.edges) {
    const branch = edge.kind === 'branch' || edge.kind === 'subagent'
    parts.push(`<path d="${edge.path}" fill="none" stroke="${branch ? '#94a3b8' : '#cbd5e1'}" stroke-width="1.5"${branch ? ' stroke-dasharray="4 4"' : ''}/>`)
  }
  for (const node of layout.nodes) {
    const linked = node.kind === 'branch' || node.kind === 'session'
    const badge = node.kind === 'branch' ? 'Branch' : node.kind === 'session' ? 'Session' : `Turn ${node.turn}`
    const title = node.title === '' ? (linked ? '(untitled)' : '(empty question)') : node.title
    const body = node.kind === 'turn'
      ? (node.hasResponse ? node.body : '(no text)')
      : node.kind === 'branch' ? `Forked from turn ${node.parentTurn}` : 'Session node'
    const titleLines = wrap(title, 18, 2)
    const bodyLines = wrap(body, 24, 3)
    parts.push(`<g>`)
    parts.push(`<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="10" fill="#ffffff" stroke="${linked ? '#64748b' : '#94a3b8'}"${linked ? ' stroke-dasharray="5 4"' : ''}/>`)
    parts.push(`<text x="${node.x + 14}" y="${node.y + 22}" fill="#64748b" font-family="sans-serif" font-size="10">${escapeXml(badge)}</text>`)
    titleLines.forEach((line, index) => {
      parts.push(`<text x="${node.x + 14}" y="${node.y + 43 + index * 16}" fill="#0f172a" font-family="sans-serif" font-size="13" font-weight="600">${escapeXml(line)}</text>`)
    })
    const bodyTop = node.y + 43 + titleLines.length * 16 + 6
    bodyLines.forEach((line, index) => {
      parts.push(`<text x="${node.x + 14}" y="${bodyTop + index * 14}" fill="#475569" font-family="sans-serif" font-size="10.5">${escapeXml(line)}</text>`)
    })
    parts.push('</g>')
  }
  parts.push('</svg>')
  return parts.join('\n')
}
