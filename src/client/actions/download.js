/**
 * Browser download helpers for graph exports.
 *
 * Kept outside the pure domain so export builders stay testable in Node.
 *
 * @module actions/download
 */

/**
 * Trigger a file download.
 * @param {Blob} blob - file content.
 * @param {string} filename - suggested name.
 * @returns {void}
 */
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Download text.
 * @param {string} text - content.
 * @param {string} filename - suggested name.
 * @param {string} mime - media type.
 * @returns {void}
 */
export function downloadText(text, filename, mime) {
  saveBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename)
}

/**
 * Rasterize an SVG string to PNG and download it.
 * @param {string} svg - standalone SVG.
 * @param {string} filename - suggested name.
 * @param {number} [scale] - pixel density multiplier.
 * @returns {Promise<void>} completion.
 */
export async function downloadSvgAsPng(svg, filename, scale = 2) {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.decoding = 'async'
    await new Promise((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('SVG rasterization failed'))
      image.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (context === null) throw new Error('2D canvas unavailable')
    context.scale(scale, scale)
    context.drawImage(image, 0, 0)
    const png = await new Promise((resolve, reject) => {
      canvas.toBlob(value => (value === null ? reject(new Error('PNG encoding failed')) : resolve(value)), 'image/png')
    })
    saveBlob(png, filename)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Turn a title into a safe download stem.
 * @param {string} title - session or graph title.
 * @returns {string} safe stem.
 */
export function fileStem(title) {
  const cleaned = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim()
  return cleaned === '' ? 'knowledge-network' : cleaned.slice(0, 80)
}
