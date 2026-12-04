/**
 * Host half of the Knowledge Network bundle.
 *
 * The feature is a browser-side view: turn data already reaches the Client
 * through the shared `turnOutline` projection, so this half deliberately owns
 * no Host services, timers, or listeners. Keeping it empty also keeps the
 * bundle usable on Headless hosts that compose the same profile.
 */
export function apply() {}
