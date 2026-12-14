// Seeded PRNG (mulberry32) so battles and screenshot scenes are reproducible.
// The same seed always produces the same damage rolls and AI tie-breaks.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Inclusive integer in [lo, hi] drawn from the seeded stream.
export function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// Pick one element; used by the AI to break ties between equally good tiles.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Shuffle a copy (Fisher-Yates) without mutating the caller's array.
export function shuffled(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
