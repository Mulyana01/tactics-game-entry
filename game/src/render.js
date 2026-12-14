// Canvas rendering for Embergrid Command: the tactical grid with readable
// terrain, movement / attack highlights and path preview, unit tokens with
// HP bars, the turn-order panel, damage preview card and the title,
// briefing, victory and defeat screens. Pure drawing — no game rules here.
import { gridSize, terrainAt, key } from './maps.js';
import { isSpent } from './units.js';

export const TILE = 64;
export const OX = 24;          // board origin x
export const OY = 118;         // board origin y
export const PANEL_X = 820;    // right-hand command panel
export const END_TURN_BTN = { x: PANEL_X, y: 636, w: 436, h: 52 };
export const WAIT_BTN = { x: PANEL_X, y: 576, w: 210, h: 44 };
export const UNDO_BTN = { x: PANEL_X + 226, y: 576, w: 210, h: 44 };

const tilePx = (x, y) => ({ px: OX + x * TILE, py: OY + y * TILE });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Deterministic pseudo-random per tile so terrain decoration never flickers.
function tileNoise(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function drawTerrain(ctx, mission) {
  const { w, h } = gridSize(mission);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = mission.rows[y][x];
      const { px, py } = tilePx(x, y);
      const checker = (x + y) % 2 === 0;
      let fill = checker ? '#3d4a35' : '#36422f';           // ember plain
      if (ch === 'F') fill = checker ? '#274d2c' : '#224527'; // ashwood
      if (ch === 'H') fill = checker ? '#7a6a45' : '#6f6040'; // hill
      if (ch === '~') fill = '#8a3b12';                       // slag river
      if (ch === 'R') fill = '#4a4a52';                       // ruins
      if (ch === 'Z') fill = '#8a6d1f';                       // objective
      ctx.fillStyle = fill;
      ctx.fillRect(px, py, TILE, TILE);

      if (ch === '.') { // scattered ember flecks
        ctx.fillStyle = 'rgba(242,165,65,0.35)';
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(px + 8 + tileNoise(x, y, i) * 46, py + 8 + tileNoise(x, y, i + 9) * 46, 3, 3);
        }
      } else if (ch === 'F') { // pine silhouettes = cover
        for (let i = 0; i < 3; i++) {
          const tx = px + 14 + i * 18, ty = py + 40 + (i % 2) * 8;
          ctx.fillStyle = '#17351d';
          ctx.beginPath();
          ctx.moveTo(tx, ty - 30); ctx.lineTo(tx - 11, ty); ctx.lineTo(tx + 11, ty);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#2f6b3a';
          ctx.beginPath();
          ctx.moveTo(tx, ty - 30); ctx.lineTo(tx - 7, ty - 6); ctx.lineTo(tx + 7, ty - 6);
          ctx.closePath(); ctx.fill();
        }
      } else if (ch === 'H') { // ridge chevrons = high ground
        ctx.strokeStyle = 'rgba(255,230,170,0.75)';
        ctx.lineWidth = 4;
        for (let i = 0; i < 2; i++) {
          const cy = py + 26 + i * 16;
          ctx.beginPath();
          ctx.moveTo(px + 14, cy + 8); ctx.lineTo(px + 32, cy - 8); ctx.lineTo(px + 50, cy + 8);
          ctx.stroke();
        }
      } else if (ch === '~') { // glowing slag waves = blocked
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          const wy = py + 16 + i * 16;
          ctx.beginPath();
          for (let s = 0; s <= 4; s++) {
            const wx = px + 6 + s * 13;
            const yy = wy + Math.sin(s * 1.6 + y) * 4;
            if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
          }
          ctx.stroke();
        }
      } else if (ch === 'R') { // broken pillars = blocked
        ctx.fillStyle = '#6b6b78';
        ctx.fillRect(px + 12, py + 18, 12, 34);
        ctx.fillRect(px + 38, py + 10, 12, 42);
        ctx.fillStyle = '#83838f';
        ctx.fillRect(px + 9, py + 12, 18, 7);
        ctx.fillRect(px + 35, py + 46, 18, 7);
      } else if (ch === 'Z') { // beacon zone
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
        text(ctx, '★', px + 32, py + 33, 30, '#ffd94d', 'center', '700');
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawHighlights(ctx, G) {
  // Attack range (red) under movement range (blue) so both stay readable.
  if (G.attackSet) {
    for (const k of G.attackSet) {
      const [x, y] = k.split(',').map(Number);
      const { px, py } = tilePx(x, y);
      ctx.fillStyle = 'rgba(230,57,70,0.38)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,90,90,0.8)';
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (G.reachable && G.selected && !G.selected.moved) {
    for (const t of G.reachable.values()) {
      if (t.x === G.selected.x && t.y === G.selected.y) continue;
      const { px, py } = tilePx(t.x, t.y);
      ctx.fillStyle = 'rgba(66,135,245,0.42)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(190,220,255,0.9)';
      ctx.beginPath();
      ctx.arc(px + 32, py + 32, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Pyromancer blast footprint under the cursor.
  if (G.aoeHover) {
    for (const t of G.aoeHover) {
      const { px, py } = tilePx(t.x, t.y);
      ctx.fillStyle = t.splash ? 'rgba(255,140,0,0.45)' : 'rgba(255,80,0,0.6)';
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    }
  }
  // Path preview: dotted route to the hovered destination.
  if (G.path && G.path.length > 1) {
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    G.path.forEach((p, i) => {
      const { px, py } = tilePx(p.x, p.y);
      if (i === 0) ctx.moveTo(px + 32, py + 32); else ctx.lineTo(px + 32, py + 32);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const last = G.path[G.path.length - 1];
    const { px, py } = tilePx(last.x, last.y);
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
  }
  if (G.hover) {
    const { px, py } = tilePx(G.hover.x, G.hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }
}

function drawUnit(ctx, u, selected) {
  const { px, py } = tilePx(u.x, u.y);
  const cx = px + 32, cy = py + 30;
  const spent = u.side === 'player' && isSpent(u);
  ctx.save();
  if (spent) ctx.globalAlpha = 0.45;
  // Ground shadow + token body with a side-coloured rim.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createRadialGradient(cx - 7, cy - 9, 4, cx, cy, 24);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, u.color);
  grad.addColorStop(1, u.dark);
  ctx.fillStyle = u.flash > 0 ? '#ffffff' : grad;
  ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = u.side === 'player' ? '#ffe66d' : '#ff5964';
  ctx.stroke();
  text(ctx, u.glyph, cx, cy + 1, 24, '#1c1408', 'center', '800');
  // Role pips: sword = can still act, boot = can still move.
  if (u.side === 'player' && !spent) {
    if (!u.moved) text(ctx, '➤', px + 12, py + 12, 13, '#9fd0ff', 'center', '700');
    if (!u.acted) text(ctx, '⚔', px + 52, py + 12, 13, '#ffd94d', 'center', '700');
  }
  ctx.restore();
  if (selected) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.stroke();
  }
  // HP bar with numeric readout.
  const bw = 52, bx = px + 6, by = py + TILE - 13;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 11);
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = frac > 0.5 ? '#6ee86e' : frac > 0.25 ? '#ffc94d' : '#ff5964';
  ctx.fillRect(bx, by, bw * frac, 9);
  text(ctx, `${u.hp}`, px + 32, by + 5, 10, '#ffffff', 'center', '800');
}

function drawTopBar(ctx, G) {
  ctx.fillStyle = 'rgba(16,12,8,0.92)';
  ctx.fillRect(0, 0, 1280, 104);
  ctx.fillStyle = '#f2a541';
  ctx.fillRect(0, 104, 1280, 3);
  text(ctx, '🔥 EMBERGRID COMMAND', 24, 30, 30, '#ffd94d', 'left', '800');
  text(ctx, G.mission.title, 24, 66, 19, '#f5e9d3', 'left', '700');
  text(ctx, 'Objective: ' + G.mission.objective, 24, 90, 16, '#c9b896', 'left');
  const phaseLabel = G.phase === 'player' ? '▶ PLAYER PHASE' : '☠ ENEMY PHASE';
  const phaseColor = G.phase === 'player' ? '#7fd069' : '#ff5964';
  roundRect(ctx, 880, 14, 376, 80, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
  ctx.strokeStyle = phaseColor; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, phaseLabel, 1068, 38, 26, phaseColor, 'center', '800');
  const limit = G.mission.roundLimit ? ` / ${G.mission.roundLimit}` : '';
  const foes = G.units.filter((u) => u.alive && u.side === 'enemy').length;
  text(ctx, `Round ${G.round}${limit}   •   Enemies left: ${foes}`, 1068, 72, 18, '#f5e9d3', 'center', '700');
}

function drawTurnOrder(ctx, G) {
  text(ctx, 'TURN ORDER', PANEL_X, OY + 4, 16, '#ffd94d', 'left', '800');
  const order = [...G.units.filter((u) => u.alive && u.side === 'player'),
    ...G.units.filter((u) => u.alive && u.side === 'enemy')];
  order.forEach((u, i) => {
    const x = PANEL_X + (i % 8) * 55, y = OY + 22 + Math.floor(i / 8) * 58;
    const active = (G.phase === 'player') === (u.side === 'player');
    roundRect(ctx, x, y, 50, 52, 8);
    ctx.fillStyle = active ? 'rgba(255,217,77,0.22)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = G.selected && G.selected.id === u.id ? '#ffffff'
      : u.side === 'player' ? '#ffe66d' : '#ff5964';
    ctx.lineWidth = G.selected && G.selected.id === u.id ? 3 : 1.5;
    ctx.stroke();
    if (u.side === 'player' && isSpent(u)) ctx.globalAlpha = 0.4;
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(x + 25, y + 19, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, u.glyph, x + 25, y + 20, 15, '#1c1408', 'center', '800');
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x + 5, y + 38, 40, 7);
    ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#6ee86e' : '#ff5964';
    ctx.fillRect(x + 5, y + 38, 40 * (u.hp / u.maxHp), 7);
    text(ctx, `${u.hp}`, x + 25, y + 42, 9, '#fff', 'center', '800');
  });
  return OY + 22 + Math.ceil(order.length / 8) * 58 + 8;
}

function drawSelectedCard(ctx, G, top) {
  const u = G.selected;
  roundRect(ctx, PANEL_X, top, 436, 150, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (!u) {
    text(ctx, 'Select an Emberwatch unit', PANEL_X + 18, top + 34, 20, '#f5e9d3', 'left', '700');
    text(ctx, 'Blue tiles = movement range.  Red tiles = weapon range.', PANEL_X + 18, top + 66, 15, '#c9b896');
    text(ctx, 'Hover to preview the path, click to move, then click a', PANEL_X + 18, top + 90, 15, '#c9b896');
    text(ctx, 'red enemy to strike. Forest gives cover, hills extend range.', PANEL_X + 18, top + 114, 15, '#c9b896');
    return;
  }
  ctx.fillStyle = u.color;
  ctx.beginPath(); ctx.arc(PANEL_X + 38, top + 40, 24, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = u.side === 'player' ? '#ffe66d' : '#ff5964'; ctx.stroke();
  text(ctx, u.glyph, PANEL_X + 38, top + 41, 26, '#1c1408', 'center', '800');
  text(ctx, u.name, PANEL_X + 76, top + 28, 24, '#ffffff', 'left', '800');
  text(ctx, u.role + (u.side === 'enemy' ? '  •  Ashen Host' : '  •  Emberwatch'),
    PANEL_X + 76, top + 56, 15, '#ffd94d');
  const tile = terrainAt(G.mission, u.x, u.y);
  const lines = [
    `HP ${u.hp}/${u.maxHp}    Move ${u.movePts}    Range ${u.range}${u.aoe ? ' (AoE splash)' : ''}`,
    u.heal ? `Heal ${u.heal} HP    Attack ${u.dmg}` : `Damage ${u.dmg} (±2 roll)`,
    `Standing on: ${tile ? tile.name : '—'}`,
    u.side === 'player'
      ? (isSpent(u) ? 'Spent this phase.' : `${u.moved ? 'Moved ✓' : 'Can move ➤'}   ${u.acted ? 'Acted ✓' : 'Can act ⚔'}`)
      : 'Enemy unit — plan around its range.',
  ];
  lines.forEach((ln, i) => text(ctx, ln, PANEL_X + 18, top + 92 + i * 17, 15, '#e8dcc3'));
}

function drawPreview(ctx, G, top) {
  if (!G.preview) return;
  const p = G.preview;
  roundRect(ctx, PANEL_X, top, 436, 118, 12);
  ctx.fillStyle = p.heal ? 'rgba(20,60,80,0.95)' : 'rgba(80,18,18,0.95)';
  ctx.fill();
  ctx.strokeStyle = p.heal ? '#4cc9f0' : '#ff5964'; ctx.lineWidth = 2; ctx.stroke();
  if (p.heal) {
    text(ctx, `✚ HEAL PREVIEW`, PANEL_X + 18, top + 24, 18, '#4cc9f0', 'left', '800');
    text(ctx, `${p.attacker.name} → ${p.defender.name}: restore ${p.amount} HP ` +
      `(${p.defender.hp} → ${p.defender.hp + p.amount})`, PANEL_X + 18, top + 56, 17, '#ffffff', 'left', '700');
    text(ctx, 'Click the ally again to confirm the heal.', PANEL_X + 18, top + 88, 15, '#cfe8f5');
    return;
  }
  text(ctx, '⚔ DAMAGE PREVIEW — click again to strike', PANEL_X + 18, top + 24, 17, '#ffb3ba', 'left', '800');
  const splash = p.splashCount ? `  + splash ×${p.splashCount}` : '';
  text(ctx, `${p.attacker.name} → ${p.defender.name}: ${p.min}–${p.max} dmg` +
    `${p.lethal ? '  ☠ LETHAL' : ''}${splash}`, PANEL_X + 18, top + 56, 18, '#ffffff', 'left', '700');
  const counterLine = p.counter > 0
    ? (p.willCounter
      ? `Counterattack: ${p.defender.name} strikes back for ~${p.counter} dmg.`
      : `Counterattack ~${p.counter} dmg only if ${p.defender.name} survives.`)
    : 'No counterattack — target cannot reach you.';
  text(ctx, counterLine, PANEL_X + 18, top + 88, 15, '#f5d3d3');
}

function drawButtons(ctx, G) {
  const drawBtn = (r, label, enabled, fill) => {
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = enabled ? fill : 'rgba(255,255,255,0.08)';
    ctx.fill();
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, 20,
      enabled ? '#1c1408' : 'rgba(255,255,255,0.4)', 'center', '800');
  };
  drawBtn(WAIT_BTN, '⏸ Wait (unit done)', G.phase === 'player' && !!G.selected, '#c9b896');
  drawBtn(UNDO_BTN, '↩ Undo move', G.phase === 'player' && !!G.undo, '#c9b896');
  drawBtn(END_TURN_BTN, G.phase === 'player' ? 'END TURN  ▶  Enemy phase' : '☠ Enemy phase…',
    G.phase === 'player', '#ffd94d');
}

function drawLog(ctx, G) {
  ctx.fillStyle = 'rgba(16,12,8,0.9)';
  ctx.fillRect(24, 706, 768, 82);
  ctx.strokeStyle = 'rgba(242,165,65,0.5)';
  ctx.strokeRect(24.5, 706.5, 767, 81);
  G.log.slice(-4).forEach((ln, i) =>
    text(ctx, ln, 40, 724 + i * 19, 15, i === G.log.slice(-4).length - 1 ? '#ffe9bd' : '#a99f8a'));
  // Terrain legend under the panel buttons.
  const legend = [['#274d2c', 'Forest cover'], ['#7a6a45', 'Hill +range'],
    ['#8a3b12', 'Slag blocked'], ['#4a4a52', 'Ruins blocked'], ['#8a6d1f', '★ Objective']];
  legend.forEach(([c, label], i) => {
    const x = PANEL_X + (i % 3) * 150, y = 712 + Math.floor(i / 3) * 34;
    ctx.fillStyle = c; ctx.fillRect(x, y - 9, 18, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.strokeRect(x + 0.5, y - 8.5, 17, 17);
    text(ctx, label, x + 24, y, 14, '#e8dcc3');
  });
}

export function drawBattle(ctx, G) {
  const bg = ctx.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, '#241a10'); bg.addColorStop(1, '#171008');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 800);
  drawTopBar(ctx, G);
  // Board frame
  ctx.fillStyle = '#0f0b06';
  ctx.fillRect(OX - 6, OY - 6, 12 * TILE + 12, 9 * TILE + 12);
  drawTerrain(ctx, G.mission);
  drawHighlights(ctx, G);
  for (const u of G.units) if (u.alive) drawUnit(ctx, u, G.selected && G.selected.id === u.id);
  const afterOrder = drawTurnOrder(ctx, G);
  drawSelectedCard(ctx, G, afterOrder);
  drawPreview(ctx, G, afterOrder + 162);
  drawButtons(ctx, G);
  drawLog(ctx, G);
  if (G.banner) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 330, 1280, 110);
    text(ctx, G.banner, 640, 385, 52, '#ffd94d', 'center', '800');
  }
}

function overlay(ctx, title, titleColor, lines, footer) {
  ctx.fillStyle = 'rgba(10,7,4,0.82)';
  ctx.fillRect(0, 0, 1280, 800);
  roundRect(ctx, 290, 120, 700, 560, 20);
  ctx.fillStyle = '#241a10'; ctx.fill();
  ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, title, 640, 196, 52, titleColor, 'center', '800');
  lines.forEach((ln, i) => {
    if (ln.startsWith('##')) text(ctx, ln.slice(2), 640, 252 + i * 30, 24, '#ffd94d', 'center', '800');
    else text(ctx, ln, 640, 252 + i * 30, 20, '#f5e9d3', 'center');
  });
  if (footer) {
    roundRect(ctx, 490, 580, 300, 60, 14);
    ctx.fillStyle = '#ffd94d'; ctx.fill();
    text(ctx, footer, 640, 611, 24, '#1c1408', 'center', '800');
  }
}

export function drawTitle(ctx, G) {
  drawBattle(ctx, { ...G, banner: null, preview: null });
  overlay(ctx, '🔥 EMBERGRID COMMAND', '#ffd94d', [
    '##Turn-based tactics on a burning grid',
    'Command 4 Emberwatch specialists — Vanguard, Archer,',
    'Pyromancer and Medic — against the Ashen Host.',
    '',
    'Blue tiles: movement range   •   Red tiles: weapon range',
    'Forest gives cover • Hills extend range • Slag & ruins block',
    'Every unit moves AND acts each phase. Watch the counterattack!',
    '',
    'Three missions. The map always ends: rout them, or take the beacon.',
  ], '▶  START CAMPAIGN');
}

export function drawBriefing(ctx, G) {
  drawBattle(ctx, { ...G, banner: null, preview: null });
  const m = G.mission;
  const foes = m.enemies.length;
  overlay(ctx, m.title.split(' — ')[0].toUpperCase(), '#ffd94d', [
    '##' + (m.title.split(' — ')[1] || ''),
    ...wrap(m.briefing, 52),
    '',
    `Enemy force: ${foes} Ashen Host units`,
    `Objective: ${m.objective}`,
    m.roundLimit ? `Round limit: ${m.roundLimit}` : 'No round limit — but every round they hit back.',
  ], '▶  TO BATTLE');
}

export function drawEnd(ctx, G, victory) {
  drawBattle(ctx, { ...G, banner: null, preview: null });
  const s = G.stats;
  const survivors = G.units.filter((u) => u.alive && u.side === 'player').length;
  const lines = [
    victory ? '##The grid is yours, Commander.' : '##The Emberwatch has fallen.',
    '',
    `Mission: ${G.mission.title}`,
    `Rounds fought: ${G.round}`,
    `Emberwatch survivors: ${survivors} / 4`,
    `Enemies defeated: ${s.kills}`,
    `Damage dealt: ${s.damageDealt}    Damage taken: ${s.damageTaken}`,
    `Healing done: ${s.healing}`,
    '',
    victory && G.missionIdx < 2 ? 'The Host retreats… but not for long.' :
      victory ? 'Campaign complete — the valley is free! 🏆' : 'Regroup and try the mission again.',
  ];
  overlay(ctx, victory ? '🏆 VICTORY!' : '☠ DEFEAT', victory ? '#7fd069' : '#ff5964',
    lines, victory ? (G.missionIdx < 2 ? '▶  NEXT MISSION' : '▶  PLAY AGAIN') : '↻  RETRY MISSION');
}

function wrap(str, width) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > width) { lines.push(cur.trim()); cur = w; }
    else cur += ' ' + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

export { key as tileKey };
