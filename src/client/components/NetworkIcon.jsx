/** The plugin's small network glyph, shared by the guide card and header control. */
import { h } from '../runtime.js'

/**
 * Draw three connected nodes with the current text color.
 * @param {{ size?: number }} props - glyph size in CSS pixels.
 * @returns {*} SVG element.
 */
export function NetworkIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8.2 11.4L16.2 7.3M8.2 12.6L16.2 16.7" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="7.5" cy="12" r="3.2" fill="currentColor" />
      <circle cx="17.2" cy="6.6" r="2.4" fill="currentColor" fillOpacity="0.65" />
      <circle cx="17.2" cy="17.4" r="2.4" fill="currentColor" fillOpacity="0.65" />
    </svg>
  )
}
