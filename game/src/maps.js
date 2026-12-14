// Maps and terrain for Embergrid Command, plus grid pathfinding.
// Terrain legend (one char per tile):
//   .  ember plain   cost 1
//   F  ashwood       cost 2, cover: -3 damage taken
//   H  high hill     cost 2, +1 weapon range and +2 damage from here
//   ~  slag river    impassable
//   R  ruins         impassable, blocks the line of advance
//   Z  objective     cost 1, capture zone on mission 2
import { makeUnit } from './units.js';

export const TERRAIN = {
  '.': { name: 'Ember Plain', cost: 1, passable: true },
  F: { name: 'Ashwood (cover −3 dmg)', cost: 2, passable: true, cover: 3 },
  H: { name: 'High Hill (+1 range, +2 dmg)', cost: 2, passable: true, hill: true },
  '~': { name: 'Slag River (blocked)', cost: Infinity, passable: false },
  R: { name: 'Ruins (blocked)', cost: Infinity, passable: false },
  Z: { name: 'Objective Zone', cost: 1, passable: true, zone: true },
};

export const MISSIONS = [
  {
    title: 'Mission 1 — The Ford of Embers',
    briefing: 'The Ashen Host holds the slag ford. Cross the ashwood, ' +
      'use the hills for your archer, and defeat every enemy on the map.',
    objective: 'Defeat all 6 enemies',
    objectiveType: 'rout', roundLimit: 0,
    rows: [
      '............',
      '.FF....HH...',
      '.FF..~~..R..',
      '.....~~.....',
      '..H..~~..FF.',
      '.....~~..FF.',
      '.RR..~~.....',
      '.....~~..H..',
      '............',
    ],
    players: [['vanguard', 1, 4], ['archer', 0, 2], ['mage', 0, 6], ['medic', 1, 6]],
    enemies: [['brute', 9, 4], ['raider', 8, 1], ['raider', 8, 7],
      ['hexer', 10, 3], ['slinger', 11, 5], ['brute', 10, 6]],
  },
  {
    title: 'Mission 2 — Seize the Beacon',
    briefing: 'Light the beacon on the far shore before round 9 ends. ' +
      'Any Emberwatch unit ending the player phase on the gold zone wins — ' +
      'or rout the 7 defenders instead.',
    objective: 'Capture the gold zone by round 9 (or rout all 7)',
    objectiveType: 'capture', roundLimit: 9,
    rows: [
      '....~~......',
      '.FF.~~..FF..',
      '.FF.~~...R..',
      '....~~..HH..',
      '..H....HH.ZZ',
      '....~~......',
      '.RR.~~..FF..',
      '....~~..FF..',
      '....~~......',
    ],
    players: [['vanguard', 1, 4], ['archer', 0, 3], ['mage', 0, 5], ['medic', 1, 6]],
    enemies: [['brute', 8, 4], ['raider', 7, 1], ['raider', 7, 7], ['hexer', 9, 2],
      ['slinger', 10, 6], ['brute', 9, 5], ['hexer', 10, 3]],
  },
  {
    title: 'Mission 3 — Heart of the Ashen Host',
    briefing: 'Their war-camp, ringed by ruins and ashwood. Eight hostiles, ' +
      'two brutes among them. Break the Host here and the valley is free.',
    objective: 'Defeat all 8 enemies',
    objectiveType: 'rout', roundLimit: 0,
    rows: [
      '.FF......FF.',
      '.FF..RR..FF.',
      '....R..R....',
      '..H......H..',
      '....FFFF....',
      '..H..FF..H..',
      '....R..R....',
      '.FF..RR..FF.',
      '.FF......FF.',
    ],
    players: [['vanguard', 2, 4], ['archer', 1, 3], ['mage', 1, 5], ['medic', 2, 6]],
    enemies: [['brute', 9, 4], ['brute', 8, 2], ['raider', 8, 6], ['raider', 7, 4],
      ['hexer', 10, 3], ['hexer', 10, 5], ['slinger', 9, 1], ['slinger', 9, 7]],
  },
];

export function terrainAt(mission, x, y) {
  if (y < 0 || y >= mission.rows.length || x < 0 || x >= mission.rows[0].length) return null;
  return TERRAIN[mission.rows[y][x]];
}

export function gridSize(mission) {
  return { w: mission.rows[0].length, h: mission.rows.length };
}

export function buildUnits(mission) {
  const units = [];
  for (const [type, x, y] of mission.players) units.push(makeUnit(type, x, y));
  for (const [type, x, y] of mission.enemies) units.push(makeUnit(type, x, y));
  return units;
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

// Dijkstra over movement costs. Returns a Map key -> {x, y, cost, prev}
// for every tile the unit can end its move on (its own tile included).
export function reachableTiles(mission, units, unit) {
  const { w, h } = gridSize(mission);
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const t = terrainAt(mission, nx, ny);
      if (!t.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.id !== unit.id) continue; // no stacking / passing through
      const cost = cur.cost + t.cost;
      if (cost > unit.movePts) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  return best;
}

// Reconstruct the path (list of tiles) to a reachable destination.
export function pathTo(reachable, x, y) {
  let node = reachable.get(key(x, y));
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Effective weapon range: hills extend ranged weapons by one tile.
export function effectiveRange(mission, unit, fromX = unit.x, fromY = unit.y) {
  const t = terrainAt(mission, fromX, fromY);
  return unit.range + (t && t.hill && unit.range > 1 ? 1 : 0);
}

// Every tile the unit could strike from a given position (diamond).
export function attackTiles(mission, unit, fromX = unit.x, fromY = unit.y) {
  const r = effectiveRange(mission, unit, fromX, fromY);
  const { w, h } = gridSize(mission);
  const tiles = [];
  for (let y = Math.max(0, fromY - r); y <= Math.min(h - 1, fromY + r); y++) {
    for (let x = Math.max(0, fromX - r); x <= Math.min(w - 1, fromX + r); x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= 1 && d <= r) tiles.push({ x, y });
    }
  }
  return tiles;
}
