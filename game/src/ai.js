// Ashen Host AI. Each enemy, on its phase, looks for the best tile it can
// move to and strike from: kills first, then the medic, then the weakest
// target, preferring ashwood cover and hills. With nothing in reach it
// advances on the nearest Emberwatch unit. One plan per enemy keeps the
// enemy phase readable instead of teleporting the whole force at once.
import { reachableTiles, terrainAt, manhattan, effectiveRange } from './maps.js';
import { baseDamage } from './combat.js';
import { pick } from './random.js';

// Score one candidate (stand on tile, hit target). Higher is better.
function scoreStrike(mission, enemy, tile, target) {
  const ghost = { ...enemy, x: tile.x, y: tile.y };
  const dmg = baseDamage(mission, ghost, target);
  let score = dmg * 10;
  if (dmg >= target.hp) score += 500;            // secure the kill
  if (target.type === 'medic') score += 120;     // cut off the healing
  if (target.type === 'mage') score += 60;       // splash hurts our clusters
  score += (target.maxHp - target.hp) * 2;       // focus the wounded
  const t = terrainAt(mission, tile.x, tile.y);
  if (t && t.cover) score += 25;                 // end the move in cover
  if (t && t.hill) score += 20;                  // or on high ground
  score -= tile.cost;                            // slight bias to stay put
  return score;
}

// Plan a single enemy activation: { moveTo: {x,y} | null, target: unit | null }.
export function planEnemy(mission, units, rng, enemy) {
  const players = units.filter((u) => u.alive && u.side === 'player');
  if (!players.length) return { moveTo: null, target: null };
  const reach = reachableTiles(mission, units, enemy);

  // 1) Best strike available from any reachable tile.
  let best = null;
  for (const tile of reach.values()) {
    const range = effectiveRange(mission, enemy, tile.x, tile.y);
    for (const target of players) {
      const d = manhattan(tile.x, tile.y, target.x, target.y);
      if (d < 1 || d > range) continue;
      const score = scoreStrike(mission, enemy, tile, target);
      if (!best || score > best.score) best = { score, tile, target };
    }
  }
  if (best) {
    const moveTo = (best.tile.x === enemy.x && best.tile.y === enemy.y)
      ? null : { x: best.tile.x, y: best.tile.y };
    return { moveTo, target: best.target };
  }

  // 2) Nothing in reach: advance toward the nearest player, ending in
  //    cover or on a hill when the distances tie.
  let bestDist = Infinity;
  let candidates = [];
  for (const tile of reach.values()) {
    const nearest = Math.min(...players.map((p) => manhattan(tile.x, tile.y, p.x, p.y)));
    const t = terrainAt(mission, tile.x, tile.y);
    const bonus = (t && t.cover ? 0.4 : 0) + (t && t.hill ? 0.3 : 0);
    const value = nearest - bonus;
    if (value < bestDist - 0.001) { bestDist = value; candidates = [tile]; }
    else if (Math.abs(value - bestDist) <= 0.001) candidates.push(tile);
  }
  const dest = pick(rng, candidates);
  const moveTo = (dest.x === enemy.x && dest.y === enemy.y)
    ? null : { x: dest.x, y: dest.y };
  return { moveTo, target: null };
}

// Activation order: raiders first (they open lanes), brutes last.
const ORDER = { raider: 0, slinger: 1, hexer: 2, brute: 3 };
export function enemyOrder(units) {
  return units
    .filter((u) => u.alive && u.side === 'enemy')
    .sort((a, b) => (ORDER[a.type] ?? 9) - (ORDER[b.type] ?? 9) || a.id - b.id);
}
