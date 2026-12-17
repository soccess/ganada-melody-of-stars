// Informed tracing baseline (Game-Anything policy shape: act({ observation, legal, state, rules })).
// Knows the stroke order and follows each stroke centre line from its start star, lifting between strokes.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function act({ state, rules }) {
  if (!state || state.finished) return null;
  const R = rules;
  const ch = state.ch;
  const si = state.stroke;
  if (state.awaitingUp) return { type: 'trace', event: 'up', x: 0, y: 0 };
  if (state.tracing) {
    const t = Math.min(1, state.prog + 0.03);
    const p = R.helpers.pointAt(ch, si, t);
    return { type: 'trace', event: 'move', x: p.x, y: p.y };
  }
  const c = R.helpers.strokeCache(ch)[si];
  return { type: 'trace', event: 'down', x: c.start.x, y: c.start.y };
}

export function reset() {}
export default { act, reset };
