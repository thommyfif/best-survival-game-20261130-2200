// rng.js — the one seeded stream behind the whole marsh.
// A splitmix32 generator: every world the game builds, every wisp that
// spawns, every gust of the tide comes from a seed, so ?seed= replays
// the same marsh, the same nodes, the same night.
export function splitmix32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x9e3779b9) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = splitmix32(seed);
  return {
    next,
    range(lo, hi) { return lo + next() * (hi - lo); },
    whole(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick(items) { return items.length ? items[Math.floor(next() * items.length)] : undefined; },
    chance(p) { return next() < p; },
    angle() { return next() * Math.PI * 2; },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}
