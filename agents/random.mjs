// Legal-random baseline policy (places the active tile on any empty seat, ignoring order).
export function act({ legal }) {
  const list = (Array.isArray(legal) ? legal : []).filter((a) => a && a.type === 'place');
  if (!list.length) return null;
  const pick = list[Math.floor(Math.random() * list.length)];
  return pick.id != null ? pick.id : pick;
}

export function reset() {}

export default { act, reset };
