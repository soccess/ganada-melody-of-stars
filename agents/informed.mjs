// Informed baseline policy (Game-Anything policy shape: export act({observation, legal})).
// Knows the canonical order of Hangul letters and always places the active tile on its seat.
import '../game/data/hangul.js';

const H = globalThis.HANGUL;

export function act({ observation, legal }) {
  if (!observation || !observation.active) return null;
  const list = Array.isArray(legal) ? legal : [];
  const order = (H.SETS[observation.setId] && H.SETS[observation.setId].chars) || [];
  const target = order.indexOf(observation.active);
  const choice = list.find((a) => a && (a.id === 'place:' + target || (a.type === 'place' && a.index === target)));
  if (choice) return choice.id != null ? choice.id : choice;
  const fallback = list.find((a) => a && typeof a === 'object' && a.id === 'wait') || list[0];
  return fallback && fallback.id != null ? fallback.id : fallback;
}

export function reset() {}

export default { act, reset };
