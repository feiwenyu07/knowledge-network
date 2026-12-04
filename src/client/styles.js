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
.kn-stats {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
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
.kn-tool:disabled { opacity: 0.35; cursor: default; }
.kn-zoom {
  min-width: 34px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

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
  transform-origin: 0 0;
  will-change: transform;
}
.kn-edges { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
.kn-edge {
  fill: none;
  stroke: var(--dsw-alias-border-l2);
  stroke-width: 1.5;
  opacity: 0.7;
  transition: stroke 0.15s ease, opacity 0.15s ease;
}
.kn-edge.is-active { stroke: var(--dsw-alias-brand-primary); opacity: 1; }
.kn-edge.is-muted { opacity: 0.22; }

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
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}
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
  flex: none;
  padding: 6px 12px;
  overflow: hidden;
  border-top: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .kn-node, .kn-edge { transition: none; }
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
