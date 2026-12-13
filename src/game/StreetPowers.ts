import { COMBOS, COMBO_IDS, POWER_IDS, POWERS, type Combo, type Power } from '../config/survivalConfig';

export type Ranks = Record<Power, number>;

export function linked(id: Power) {
  return COMBO_IDS.filter(c => COMBOS[c].pair.some(p => p === id));
}

export function unlocked(powers: Ranks, combo: Combo, next?: Power): boolean {
  const [a, b] = COMBOS[combo].pair;
  const left = powers[a] + Number(next === a);
  const right = powers[b] + Number(next === b);
  return left > 0 && right > 0 && left + right >= 4;
}

export function comboHint(powers: Ranks, id: Power) {
  const candidates = linked(id).filter(c => !unlocked(powers, c));
  const combo = candidates.find(c => unlocked(powers, c, id))
    ?? candidates.find(c => COMBOS[c].pair.some(p => p !== id && powers[p]))
    ?? candidates[0];
  if (!combo) return null;
  const { pair, name, effect } = COMBOS[combo];
  const other = pair[0] === id ? pair[1] : pair[0];
  if (unlocked(powers, combo, id)) return { ready: true, text: name + ' · ' + effect };
  const progress = powers[id] + 1 + powers[other];
  return { ready: false, text: '+ ' + POWERS[other].name + ' → ' + name + (progress < 4 ? ' · ' + progress + '/4' : '') };
}

// Offer an upgrade, a compatible power and a different path. Rotate within each
// group to avoid locking out a build after the first two choices.
export function offerPowers(powers: Ranks, level: number): Power[] {
  const offset = (level - 1) * 3;
  const pool = POWER_IDS.map((_, i) => POWER_IDS[(i + offset) % POWER_IDS.length])
    .filter(id => powers[id] < POWERS[id].effects.length);
  if (level <= 2 || !pool.length) return pool.slice(0, 3);
  const upgrade = pool.find(id => powers[id] && linked(id).some(c => !unlocked(powers, c) && unlocked(powers, c, id)))
    ?? pool.find(id => powers[id]);
  const partner = pool.find(id => !powers[id] && linked(id).some(c => COMBOS[c].pair.some(p => powers[p])));
  const fresh = pool.find(id => !powers[id] && id !== partner);
  const options = new Set<Power>();
  for (const id of [upgrade, partner, fresh, ...pool]) {
    if (id) options.add(id);
    if (options.size === 3) break;
  }
  // Vary the position of the recommended upgrade as well as its identity.
  const order = [...options];
  const first = level % order.length;
  return [...order.slice(first), ...order.slice(0, first)];
}
