// Unit roster for Embergrid Command. The Emberwatch (player) fields four
// specialists; the Ashen Host (enemy) mixes brutes, raiders and hexers.
// Every stat that matters on the grid lives here: hit points, movement
// points, weapon range and base damage / healing.

export const UNIT_TYPES = {
  // ---- Emberwatch (player squad) ----
  vanguard: {
    name: 'Vanguard', role: 'Melee wall', side: 'player', glyph: 'V',
    hp: 36, move: 4, range: 1, dmg: 12, color: '#f2a541', dark: '#8a5a1d',
    blurb: 'Armoured front-liner. Holds the line and hits hard up close.',
  },
  archer: {
    name: 'Archer', role: 'Range 3 sniper', side: 'player', glyph: 'A',
    hp: 22, move: 4, range: 3, dmg: 9, color: '#7fd069', dark: '#3e7031',
    blurb: 'Longbow range 3. Deadlier still from a hill (+1 range).',
  },
  mage: {
    name: 'Pyromancer', role: 'AoE blast', side: 'player', glyph: 'M',
    hp: 20, move: 3, range: 2, dmg: 8, aoe: true, color: '#c77dff', dark: '#6d3ba3',
    blurb: 'Ember blast splashes every enemy beside the target tile.',
  },
  medic: {
    name: 'Medic', role: 'Healer', side: 'player', glyph: '✚',
    hp: 24, move: 4, range: 2, dmg: 4, heal: 12, color: '#4cc9f0', dark: '#226a86',
    blurb: 'Restores 12 HP to an ally in range 2 instead of attacking.',
  },
  // ---- Ashen Host (enemy force) ----
  brute: {
    name: 'Ash Brute', role: 'Heavy melee', side: 'enemy', glyph: 'B',
    hp: 32, move: 3, range: 1, dmg: 11, color: '#e4572e', dark: '#7c2d12',
    blurb: 'Slow, huge, and swings a slag maul.',
  },
  raider: {
    name: 'Cinder Raider', role: 'Fast flanker', side: 'enemy', glyph: 'R',
    hp: 20, move: 5, range: 1, dmg: 8, color: '#d1495b', dark: '#6e2431',
    blurb: 'Fast flanker that hunts your back line.',
  },
  hexer: {
    name: 'Hexer', role: 'Range 2 curse', side: 'enemy', glyph: 'H',
    hp: 18, move: 3, range: 2, dmg: 8, color: '#9b5de5', dark: '#4c2a75',
    blurb: 'Curses from range 2; fragile if you reach her.',
  },
  slinger: {
    name: 'Slinger', role: 'Range 3 skirmish', side: 'enemy', glyph: 'S',
    hp: 16, move: 4, range: 3, dmg: 7, color: '#ef476f', dark: '#7a1f3a',
    blurb: 'Lobs ember stones from range 3.',
  },
};

let nextId = 1;

// Build a live unit instance from a type key and a grid position.
export function makeUnit(type, x, y) {
  const def = UNIT_TYPES[type];
  return {
    id: nextId++, type, name: def.name, role: def.role, side: def.side,
    glyph: def.glyph, color: def.color, dark: def.dark,
    x, y, hp: def.hp, maxHp: def.hp, movePts: def.move, range: def.range,
    dmg: def.dmg, heal: def.heal || 0, aoe: !!def.aoe,
    moved: false, acted: false, alive: true, flash: 0,
  };
}

// A unit is spent for the phase once it has both moved and acted,
// or when the player explicitly waits with it.
export function isSpent(u) {
  return !u.alive || (u.moved && u.acted);
}

// Reset per-phase action flags at the start of a side's phase.
export function refreshSide(units, side) {
  for (const u of units) {
    if (u.side === side && u.alive) { u.moved = false; u.acted = false; }
  }
}
