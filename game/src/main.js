// Embergrid Command — game state and rules orchestration.
// A turn-based tactics game: 4 Emberwatch specialists vs the Ashen Host
// across three missions on a terrain grid. Each unit may move and act once
// per phase; the enemy phase is animated one activation at a time so the
// player can read every move and counterattack.
import { MISSIONS, buildUnits, reachableTiles, pathTo, attackTiles, unitAt, key, terrainAt } from './maps.js';
import { previewAttack, previewHeal, rollDamage, applyDamage, aoeVictims, aoeTiles, inRange } from './combat.js';
import { planEnemy, enemyOrder } from './ai.js';
import { refreshSide, isSpent } from './units.js';
import { makeRng } from './random.js';
import { drawBattle, drawTitle, drawBriefing, drawEnd } from './render.js';
import { attachInput } from './input.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export const G = {
  screen: 'title',           // title | briefing | battle | victory | defeat
  missionIdx: 0, mission: MISSIONS[0], units: [],
  phase: 'player', round: 1, selected: null, hover: null,
  reachable: null, attackSet: null, path: null, preview: null,
  aoeHover: null, undo: null, banner: null, busy: false,
  log: [], stats: freshStats(), rng: makeRng(7), shotMode: false,
};

function freshStats() {
  return { kills: 0, damageDealt: 0, damageTaken: 0, healing: 0 };
}

function log(msg) {
  G.log.push(msg);
  if (G.log.length > 30) G.log.shift();
}

// ---------- tiny WebAudio synth (no external files) ----------
let audioCtx = null;
function beep(freq, dur = 0.09, type = 'square', gain = 0.04) {
  if (G.shotMode) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* audio is decoration only */ }
}
const sfx = {
  select: () => beep(660, 0.05),
  move: () => beep(330, 0.07, 'triangle'),
  hit: () => { beep(140, 0.14, 'sawtooth', 0.06); beep(90, 0.18, 'square', 0.05); },
  heal: () => { beep(880, 0.1, 'sine'); setTimeout(() => beep(1174, 0.12, 'sine'), 90); },
  death: () => beep(70, 0.3, 'sawtooth', 0.07),
  turn: () => beep(523, 0.1, 'triangle'),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.06), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.2, 'triangle', 0.06), i * 160)),
};

// ---------- mission lifecycle ----------
export function startMission(idx, seed) {
  G.missionIdx = idx;
  G.mission = MISSIONS[idx];
  G.units = buildUnits(G.mission);
  G.phase = 'player';
  G.round = 1;
  G.selected = null; G.preview = null; G.path = null; G.aoeHover = null;
  G.reachable = null; G.attackSet = null; G.undo = null; G.banner = null;
  G.busy = false;
  G.stats = freshStats();
  G.rng = makeRng(seed ?? (1000 + idx * 77 + Math.floor(Math.random() * 9999)));
  G.log = [`${G.mission.title} — ${G.mission.objective}.`,
    'Select a unit: blue = move range, red = weapon range.'];
}

function checkEnd() {
  const foes = G.units.filter((u) => u.alive && u.side === 'enemy').length;
  const squad = G.units.filter((u) => u.alive && u.side === 'player').length;
  if (squad === 0) return finish(false);
  if (foes === 0) return finish(true);
  if (G.mission.objectiveType === 'capture') {
    const onZone = G.units.some((u) => u.alive && u.side === 'player' &&
      (terrainAt(G.mission, u.x, u.y) || {}).zone);
    if (onZone && G.phase === 'player') return finish(true);
    if (G.round > G.mission.roundLimit) return finish(false);
  }
  return false;
}

function finish(victory) {
  G.screen = victory ? 'victory' : 'defeat';
  G.selected = null; G.preview = null; G.banner = null;
  log(victory ? '🏆 Victory! The map is yours.' : '☠ Defeat. The Emberwatch falls.');
  if (victory) sfx.win(); else sfx.lose();
  return true;
}

// ---------- selection & highlights ----------
export function select(unit) {
  G.selected = unit;
  G.preview = null; G.path = null; G.aoeHover = null; G.undo = null;
  refreshHighlights();
  if (unit) sfx.select();
}

function refreshHighlights() {
  const u = G.selected;
  if (!u || u.side !== 'player' || G.phase !== 'player') {
    G.reachable = null; G.attackSet = null;
    return;
  }
  G.reachable = u.moved ? null : reachableTiles(G.mission, G.units, u);
  G.attackSet = u.acted ? null
    : new Set(attackTiles(G.mission, u).map((t) => key(t.x, t.y)));
}

export function hoverTile(x, y) {
  G.hover = (x === null) ? null : { x, y };
  G.path = null; G.aoeHover = null;
  const u = G.selected;
  if (!u || G.phase !== 'player' || G.busy) return;
  if (!u.moved && G.reachable && G.reachable.has(key(x, y))) {
    G.path = pathTo(G.reachable, x, y);
  }
  const target = unitAt(G.units, x, y);
  if (!u.acted && target && target.side === 'enemy' && inRange(G.mission, u, x, y)) {
    setAttackPreview(u, target);
    if (u.aoe) G.aoeHover = aoeTiles(x, y);
  } else if (!u.acted && u.heal && target && target.side === 'player' &&
             target.id !== u.id && inRange(G.mission, u, x, y) && target.hp < target.maxHp) {
    G.preview = { heal: true, attacker: u, defender: target, amount: previewHeal(u, target) };
  } else if (G.preview && (!target || target.id !== G.preview.defender.id)) {
    G.preview = null;
  }
}

function setAttackPreview(attacker, defender) {
  const p = previewAttack(G.mission, attacker, defender);
  const splash = attacker.aoe
    ? aoeVictims(G.units, attacker, defender.x, defender.y).filter((v) => v.splash).length
    : 0;
  G.preview = { heal: false, attacker, defender, ...p, splashCount: splash };
}

// ---------- player actions ----------
export function clickTile(x, y) {
  if (G.screen !== 'battle' || G.phase !== 'player' || G.busy) return;
  const clicked = unitAt(G.units, x, y);
  const u = G.selected;

  if (u && !u.acted && clicked && clicked.side === 'enemy' && inRange(G.mission, u, x, y)) {
    // First click arms the damage preview, second click confirms the strike.
    if (G.preview && !G.preview.heal && G.preview.defender.id === clicked.id && G.preview.armed) {
      doAttack(u, clicked);
    } else {
      setAttackPreview(u, clicked);
      G.preview.armed = true;
      if (u.aoe) G.aoeHover = aoeTiles(x, y);
      sfx.select();
    }
    return;
  }
  if (u && u.heal && !u.acted && clicked && clicked.side === 'player' &&
      clicked.id !== u.id && inRange(G.mission, u, x, y) && clicked.hp < clicked.maxHp) {
    if (G.preview && G.preview.heal && G.preview.defender.id === clicked.id && G.preview.armed) {
      doHeal(u, clicked);
    } else {
      G.preview = { heal: true, attacker: u, defender: clicked,
        amount: previewHeal(u, clicked), armed: true };
      sfx.select();
    }
    return;
  }
  if (clicked && clicked.side === 'player') { select(clicked); return; }
  if (u && !u.moved && G.reachable && G.reachable.has(key(x, y)) && !clicked) {
    G.undo = { unit: u, x: u.x, y: u.y };
    u.x = x; u.y = y; u.moved = true;
    G.path = null; G.preview = null;
    const tile = terrainAt(G.mission, x, y);
    log(`${u.name} moves to ${tile.name.split(' (')[0]}.`);
    sfx.move();
    refreshHighlights();
    checkEnd();
    return;
  }
  if (clicked && clicked.side === 'enemy') { select(clicked); return; } // inspect foe
  select(null);
}

function doHeal(medic, ally) {
  const amount = previewHeal(medic, ally);
  ally.hp += amount;
  medic.acted = true;
  G.stats.healing += amount;
  G.preview = null;
  log(`✚ ${medic.name} heals ${ally.name} for ${amount} HP (${ally.hp}/${ally.maxHp}).`);
  sfx.heal();
  afterAction(medic);
}

function doAttack(attacker, defender) {
  resolveStrike(attacker, defender, true);
  attacker.acted = true;
  G.preview = null; G.aoeHover = null;
  if (!checkEnd()) afterAction(attacker);
}

// One strike plus splash and counterattack. Shared by player and AI.
function resolveStrike(attacker, defender, byPlayer) {
  const dmg = rollDamage(G.rng, G.mission, attacker, defender);
  const died = applyDamage(defender, dmg);
  if (byPlayer) G.stats.damageDealt += dmg; else G.stats.damageTaken += dmg;
  log(`⚔ ${attacker.name} hits ${defender.name} for ${dmg}` +
    (died ? ` — ${defender.name} falls! ☠` : ` (${defender.hp} HP left).`));
  if (died && byPlayer) G.stats.kills++;
  sfx.hit();
  if (died) sfx.death();

  if (attacker.aoe) {
    for (const v of aoeVictims(G.units, attacker, defender.x, defender.y)) {
      if (!v.splash || v.unit.id === defender.id) continue;
      const splashDmg = Math.max(1, Math.ceil(rollDamage(G.rng, G.mission, attacker, v.unit) / 2));
      const splashDied = applyDamage(v.unit, splashDmg);
      if (byPlayer) G.stats.damageDealt += splashDmg; else G.stats.damageTaken += splashDmg;
      log(`🔥 Ember splash burns ${v.unit.name} for ${splashDmg}` +
        (splashDied ? ' — falls! ☠' : '.'));
      if (splashDied && byPlayer) G.stats.kills++;
    }
  }

  // Counterattack: a surviving defender in range strikes back at half damage.
  if (defender.alive && inRange(G.mission, defender, attacker.x, attacker.y)) {
    const counter = Math.max(1, Math.ceil(rollDamage(G.rng, G.mission, defender, attacker) / 2));
    const attackerDied = applyDamage(attacker, counter);
    if (byPlayer) G.stats.damageTaken += counter; else G.stats.damageDealt += counter;
    log(`↩ ${defender.name} counterattacks ${attacker.name} for ${counter}` +
      (attackerDied ? ` — ${attacker.name} falls! ☠` : '.'));
    if (attackerDied && !byPlayer) G.stats.kills++;
    if (attackerDied) sfx.death();
  }
}

function afterAction(unit) {
  refreshHighlights();
  if (isSpent(unit)) {
    const next = G.units.find((u) => u.alive && u.side === 'player' && !isSpent(u));
    if (next) select(next);
    else { select(null); log('All units spent — press END TURN.'); }
  }
}

export function waitUnit() {
  const u = G.selected;
  if (!u || u.side !== 'player' || G.phase !== 'player' || G.busy) return;
  u.moved = true; u.acted = true;
  log(`${u.name} holds position.`);
  afterAction(u);
}

export function undoMove() {
  if (!G.undo || G.busy || G.phase !== 'player') return;
  const { unit, x, y } = G.undo;
  unit.x = x; unit.y = y; unit.moved = false;
  G.undo = null;
  log(`${unit.name} steps back.`);
  refreshHighlights();
}

// ---------- enemy phase ----------
export function endTurn() {
  if (G.screen !== 'battle' || G.phase !== 'player' || G.busy) return;
  if (checkEnd()) return;
  G.phase = 'enemy';
  G.selected = null; G.preview = null; G.reachable = null; G.attackSet = null;
  G.banner = '☠ ENEMY PHASE';
  sfx.turn();
  log(`— Round ${G.round}: the Ashen Host moves. —`);
  const queue = enemyOrder(G.units);
  G.busy = true;
  setTimeout(() => { G.banner = null; runEnemyQueue(queue); }, G.shotMode ? 0 : 650);
}

function runEnemyQueue(queue) {
  const enemy = queue.shift();
  if (!enemy) return finishEnemyPhase();
  if (!enemy.alive) return runEnemyQueue(queue);
  const plan = planEnemy(G.mission, G.units, G.rng, enemy);
  if (plan.moveTo) {
    enemy.x = plan.moveTo.x; enemy.y = plan.moveTo.y; enemy.moved = true;
    sfx.move();
  }
  draw();
  setTimeout(() => {
    if (plan.target && plan.target.alive && enemy.alive) {
      resolveStrike(enemy, plan.target, false);
      enemy.acted = true;
    }
    draw();
    if (checkEnd()) { G.busy = false; return; }
    setTimeout(() => runEnemyQueue(queue), G.shotMode ? 0 : 420);
  }, G.shotMode ? 0 : 380);
}

function finishEnemyPhase() {
  G.busy = false;
  G.round++;
  G.phase = 'player';
  refreshSide(G.units, 'player');
  refreshSide(G.units, 'enemy');
  G.banner = `▶ ROUND ${G.round} — PLAYER PHASE`;
  sfx.turn();
  log(`— Round ${G.round}: Emberwatch, your move. —`);
  setTimeout(() => { G.banner = null; draw(); }, G.shotMode ? 0 : 650);
  if (checkEnd()) return;
  const first = G.units.find((u) => u.alive && u.side === 'player');
  if (first) select(first);
}

// ---------- screens ----------
export function primaryAction() {
  if (G.screen === 'title') { startMission(0); G.screen = 'briefing'; }
  else if (G.screen === 'briefing') {
    G.screen = 'battle';
    const first = G.units.find((u) => u.side === 'player');
    if (first) select(first);
  } else if (G.screen === 'victory') {
    if (G.missionIdx < MISSIONS.length - 1) { startMission(G.missionIdx + 1); G.screen = 'briefing'; }
    else { startMission(0); G.screen = 'title'; }
  } else if (G.screen === 'defeat') {
    startMission(G.missionIdx); G.screen = 'briefing';
  }
  sfx.turn();
  draw();
}

// ---------- render loop ----------
export function draw() {
  if (G.screen === 'title') drawTitle(ctx, G);
  else if (G.screen === 'briefing') drawBriefing(ctx, G);
  else if (G.screen === 'victory') drawEnd(ctx, G, true);
  else if (G.screen === 'defeat') drawEnd(ctx, G, false);
  else drawBattle(ctx, G);
}

// Flash decay + redraw on demand (keeps the page idle between actions).
let rafId = null;
function tick() {
  let dirty = false;
  for (const u of G.units) if (u.flash > 0) { u.flash = Math.max(0, u.flash - 0.06); dirty = true; }
  if (dirty) { draw(); rafId = requestAnimationFrame(tick); }
  else rafId = null;
}
export function requestDraw() {
  draw();
  if (!rafId) rafId = requestAnimationFrame(tick);
}

// ---------- boot ----------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
startMission(0, shot ? Number(params.get('seed') || 7) : undefined);
if (shot) {
  G.shotMode = true;
  document.body.classList.add('shot');
  setupShot(G, shot, { select, hoverTile, setAttackPreview, log });
}
attachInput(canvas, G, { clickTile, hoverTile, endTurn, waitUnit, undoMove, primaryAction, requestDraw });
draw();
