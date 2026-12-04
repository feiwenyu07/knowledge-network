/**
 * Styles for the network panel.
 *
 * The panel is a column of the host page, so it uses the host's alias tokens
 * instead of literal theme colors. Literal colors are reserved for the plugin
 * icon. The `<style>` element is rendered by the panel itself, which keeps the
 * rules scoped to the mounted tab and removes them with it.
 *
 * @module styles
 */

/** Rules for the right-sidebar tab body. */
export const PANEL_STYLES = `
.kn-root {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  line-height: 1.5;
  background: transparent;
}
.kn-root *, .kn-root *::before, .kn-root *::after { box-sizing: border-box; }

.kn-toolbar {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 5px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.kn-tools { display: flex; flex: none; align-items: center; gap: 2px; }
.kn-tool {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 14px;
  line-height: 1;
  appearance: none;
  cursor: pointer;
}
.kn-tool:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.kn-tool:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.kn-tool[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.kn-tool:disabled { opacity: 0.35; cursor: default; }
.kn-zoom {
  min-width: 34px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.kn-search {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.kn-search-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 6px;
  outline: none;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.kn-search-input::placeholder { color: var(--dsw-alias-label-secondary); }
.kn-search-input::-webkit-search-cancel-button { display: none; }
.kn-search-input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.kn-search-count {
  flex: none;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  white-space: nowrap;
}
.kn-search-close {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.kn-search-close:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.kn-search-close:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }

.kn-canvas {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  background-color: transparent;
  background-image: radial-gradient(circle, var(--dsw-alias-border-l1) 1px, transparent 1px);
  background-position: 0 0;
  background-size: 22px 22px;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.kn-canvas.is-panning { cursor: grabbing; }
.kn-world {
  position: absolute;
  top: 0;
  left: 0;
  contain: layout;
  transform-origin: 0 0;
  will-change: transform;
}
.kn-edges { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
.kn-minimap {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 2;
  width: 140px;
  height: 90px;
  padding: 4px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-overlay);
  cursor: pointer;
  touch-action: none;
}
.kn-minimap svg { display: block; width: 100%; height: 100%; }
.kn-minimap-edges line {
  stroke: var(--dsw-alias-border-l2);
  stroke-width: 1;
  opacity: 0.45;
}
.kn-minimap-dots {
  position: absolute;
  inset: 4px;
  pointer-events: none;
}
.kn-minimap-dot {
  position: absolute;
  width: 4px;
  height: 4px;
  margin: -2px 0 0 -2px;
  border-radius: 50%;
  background: var(--dsw-alias-border-l2);
  opacity: 0.8;
}
.kn-minimap-dot.is-selected { background: var(--dsw-alias-brand-primary); opacity: 1; }
.kn-minimap-dot.is-running { background: var(--dsw-alias-state-success-primary); opacity: 1; }
.kn-minimap-dot.is-dimmed { opacity: 0.2; }
.kn-minimap-viewport {
  fill: var(--dsw-alias-brand-primary);
  fill-opacity: 0.08;
  stroke: var(--dsw-alias-brand-primary);
  stroke-width: 1.5;
}
.kn-edge {
  fill: none;
  stroke: var(--dsw-alias-border-l2);
  stroke-width: 1.5;
  opacity: 0.7;
  transition: stroke 0.15s ease, opacity 0.15s ease;
}
.kn-edge.is-active { stroke: var(--dsw-alias-brand-primary); opacity: 1; }
.kn-edge.is-muted { opacity: 0.22; }
.kn-edge.is-search-muted { opacity: 0.1; }
.kn-edge.is-branch { stroke-dasharray: 4 4; }
.kn-edge.is-subagent { stroke-dasharray: 1 4; }

.kn-node {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  overflow: hidden;
  color: inherit;
  font: inherit;
  text-align: left;
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  appearance: none;
  contain: layout;
  cursor: grab;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}
.kn-node.is-dragging {
  z-index: 2;
  cursor: grabbing;
  transition: none;
}
/* Lift the card only when no stronger ring is already drawing its border; a
   dragged node is often the selected one, and the ring must stay visible. */
.kn-node.is-dragging:not([data-selected='true']):not(.is-current) {
  box-shadow: var(--dsw-shadow-lv2);
}
.kn-node.is-branch,
.kn-node.is-session {
  border-style: dashed;
  background: var(--dsw-alias-bg-layer-2);
}
.kn-node.is-branch:hover,
.kn-node.is-session:hover {
  border-style: solid;
  border-color: var(--dsw-alias-brand-primary);
}
.kn-node.is-current {
  border-color: var(--dsw-alias-brand-primary);
  border-style: solid;
  box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary) inset;
}
.kn-node-dot.is-linked { background: var(--dsw-alias-brand-primary); }
.kn-node.is-search-dimmed { opacity: 0.35; }
.kn-node.is-search-dimmed:hover { opacity: 0.7; }
.kn-node.is-search-dimmed:focus-visible { opacity: 1; }
.kn-node[data-selected='true'].is-search-dimmed { opacity: 1; }
.kn-node:hover { border-color: var(--dsw-alias-border-l2); }
.kn-node.is-neighbour { border-color: var(--dsw-alias-border-l2); }
.kn-node[data-selected='true'] {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: inset 0 0 0 1px var(--dsw-alias-brand-primary);
}
.kn-node:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.kn-node-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.kn-node-badge {
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kn-node-status {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.2;
  white-space: nowrap;
}
.kn-node-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border: 1.5px solid var(--dsw-alias-state-idle-primary);
  border-radius: 50%;
  background: transparent;
}
.kn-node-dot.is-answered {
  border-color: var(--dsw-alias-state-success-primary);
  background: var(--dsw-alias-state-success-primary);
}
.kn-node-dot.is-running {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  animation: kn-pulse 1.4s ease-in-out infinite;
}
@keyframes kn-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
.kn-node-title {
  display: -webkit-box;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.kn-node-body {
  display: -webkit-box;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.kn-node-body.is-empty { font-style: italic; opacity: 0.75; }

.kn-inspector {
  position: absolute;
  right: 10px;
  bottom: 30px;
  left: 10px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 52%;
  padding: 12px;
  overflow: auto;
  background: var(--dsw-alias-bg-overlay);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
}
.kn-inspector-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.kn-inspector-title { margin: 0; font-size: 13px; font-weight: 600; }
.kn-inspector-label {
  margin-top: 4px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}
.kn-inspector-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.kn-inspector-text.is-muted { color: var(--dsw-alias-label-secondary); font-style: italic; }
.kn-inspector-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.kn-action {
  min-height: 26px;
  padding: 3px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11px;
  line-height: 1.3;
  cursor: pointer;
}
.kn-action:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
}
.kn-action:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.kn-action:disabled { opacity: 0.45; cursor: default; }
.kn-action-primary {
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-brand-primary);
}
.kn-inspector-note {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 1.4;
}
.kn-inspector-error {
  margin: 0;
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
  line-height: 1.4;
}
.kn-notice {
  position: absolute;
  right: 12px;
  bottom: 44px;
  left: 12px;
  z-index: 3;
  padding: 8px 12px;
  border: 1px solid var(--dsw-alias-brand-primary);
  border-radius: 8px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  box-shadow: var(--dsw-shadow-lv2);
}
.kn-branch-trail {
  flex: none;
  padding: 5px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.kn-branch-parent {
  max-width: 100%;
  overflow: hidden;
  padding: 2px 6px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 11px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.kn-branch-parent:hover { background: var(--dsw-alias-interactive-bg-hover); }
.kn-branch-parent:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }

.kn-empty {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 0;
  padding: 24px;
  color: var(--dsw-alias-label-secondary);
  text-align: center;
}
.kn-empty-icon { color: var(--dsw-alias-border-l2); }
.kn-empty-title { margin: 0; color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600; }
.kn-empty-body { max-width: 260px; margin: 0; font-size: 12px; line-height: 1.55; }

.kn-hint {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px 8px;
  padding: 6px 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.4;
  text-align: center;
  white-space: normal;
}
.kn-branch-toggle {
  padding: 1px 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.kn-branch-toggle:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.kn-branch-toggle:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.kn-export { position: relative; }
.kn-export-menu {
  position: absolute;
  right: 0;
  bottom: calc(100% + 6px);
  z-index: 4;
  display: flex;
  min-width: 140px;
  flex-direction: column;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-overlay);
  box-shadow: var(--dsw-shadow-lv2);
}
.kn-export-item {
  padding: 6px 8px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.kn-export-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
.kn-export-item:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }

@container (max-width: 420px) {
  .kn-tool { width: 24px; height: 24px; }
  .kn-toolbar { padding: 4px 6px; gap: 4px; }
  .kn-tools { gap: 1px; }
  .kn-zoom { display: none; }
}
@container (max-width: 340px) {
  .kn-minimap { display: none; }
  .kn-search-count { display: none; }
}@container (max-width: 300px) {
  .kn-toolbar { align-items: flex-start; }
  .kn-tools { flex-wrap: wrap; max-width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .kn-node, .kn-edge { transition: none; }
  .kn-node-dot.is-running { animation: none; }
}
`

/** Rules for the session-header open control, mounted with that control. */
export const OPEN_BUTTON_STYLES = `
.kn-open {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  appearance: none;
  cursor: pointer;
}
.kn-open:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.kn-open:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
`
