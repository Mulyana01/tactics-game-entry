// Combat maths for Embergrid Command: damage previews, cover, hill bonus,
// counterattacks, the pyromancer's splash and the medic's heal. Everything
// here is pure — the caller applies the result to the unit objects.
import { terrainAt, manhattan, effectiveRange, unitAt } from './maps.js';
import { randInt } from './random.js';

// Deterministic part of a hit (before the ±2 roll): base damage, +2 when
// striking down from a hill, −3 when the defender stands in ashwood cover.
export function baseDamage(mission, attacker, defender) {
  let dmg = attacker.dmg;
  const atkTile = terrainAt(mission, attacker.x, attacker.y);
  const defTile = terrainAt(mission, defender.x, defender.y);
  if (atkTile && atkTile.hill) dmg += 2;
  if (defTile && defTile.cover) dmg -= defTile.cover;
  return Math.max(1, dmg);
}

// What the UI shows before you confirm: the expected damage band and
// whether the defender will counterattack (alive and you are in its range).
export function previewAttack(mission, attacker, defender) {
  const base = baseDamage(mission, attacker, defender);
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const counterRange = effectiveRange(mission, defender);
  const willCounter = dist <= counterRange && base + 2 < defender.hp;
  let counter = 0;
  if (dist <= counterRange) {
    counter = Math.max(1, Math.ceil(baseDamage(mission, defender, attacker) / 2));
  }
  return {
    min: Math.max(1, base - 2), max: base + 2, expected: base,
    lethal: base - 2 >= defender.hp, counter, willCounter,
  };
}

// Roll one hit. Returns the damage actually dealt.
export function rollDamage(rng, mission, attacker, defender) {
  return Math.max(1, baseDamage(mission, attacker, defender) + randInt(rng, -2, 2));
}

// Apply damage, clamp at zero, mark death. Returns true if the unit fell.
export function applyDamage(unit, amount) {
  unit.hp = Math.max(0, unit.hp - amount);
  unit.flash = 1;
  if (unit.hp === 0) unit.alive = false;
  return !unit.alive;
}

// Tiles caught by the pyromancer's ember blast: the target tile at full
// damage plus the four orthogonal neighbours at half (rounded up).
export function aoeTiles(x, y) {
  return [
    { x, y, splash: false },
    { x: x + 1, y, splash: true }, { x: x - 1, y, splash: true },
    { x, y: y + 1, splash: true }, { x, y: y - 1, splash: true },
  ];
}

// Enemy units a blast centred on (x, y) would hit, with splash flags.
export function aoeVictims(units, attacker, x, y) {
  const victims = [];
  for (const t of aoeTiles(x, y)) {
    const u = unitAt(units, t.x, t.y);
    if (u && u.side !== attacker.side) victims.push({ unit: u, splash: t.splash });
  }
  return victims;
}

// Can `attacker` strike the tile (x, y) from where it stands?
export function inRange(mission, attacker, x, y) {
  const d = manhattan(attacker.x, attacker.y, x, y);
  return d >= 1 && d <= effectiveRange(mission, attacker);
}

// Heal preview for the medic: amount restored, capped at missing HP.
export function previewHeal(medic, ally) {
  return Math.min(medic.heal, ally.maxHp - ally.hp);
}
