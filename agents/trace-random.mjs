// Legal-random tracing baseline: presses anywhere on the star map and drags with random jitter.
// It never asks for a demo, so it only finishes strokes it happens to follow by chance.

export function act({ state, rules }) {
  if (!state || state.finished) return null;
  const R = rules;
  const ch = state.ch;
  const si = state.stroke;
  const r = Math.random();
  if (state.awaitingUp) return { type: 'trace', event: 'up', x: 0, y: 0 };
  if (state.tracing) {
    if (r < 0.12) return { type: 'trace', event: 'up', x: 0, y: 0 };
    // Uniform random drags: no knowledge of the stroke path or tip.
    return { type: 'trace', event: 'move', x: Math.random() * 108 - 4, y: Math.random() * 108 - 4 };
  }
  const c = R.helpers.strokeCache(ch)[si];
  if (r < 0.45) {
    return { type: 'trace', event: 'down', x: c.start.x + (Math.random() - 0.5) * 26, y: c.start.y + (Math.random() - 0.5) * 26 };
  }
  return { type: 'trace', event: 'down', x: Math.random() * 100, y: Math.random() * 100 };
}

export function reset() {}
export default { act, reset };
