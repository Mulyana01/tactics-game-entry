// Pointer and keyboard input for Embergrid Command. Translates canvas
// pixels into grid tiles and panel buttons, then calls the game actions
// supplied by main.js. No rules live here.
import { TILE, OX, OY, END_TURN_BTN, WAIT_BTN, UNDO_BTN } from './render.js';
import { gridSize } from './maps.js';

function toCanvasPx(canvas, evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (canvas.width / rect.width),
    y: (evt.clientY - rect.top) * (canvas.height / rect.height),
  };
}

function tileAt(G, px, py) {
  const { w, h } = gridSize(G.mission);
  const tx = Math.floor((px - OX) / TILE);
  const ty = Math.floor((py - OY) / TILE);
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return null;
  return { x: tx, y: ty };
}

const inside = (r, px, py) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
// The big centred button on title / briefing / end screens.
const PRIMARY_BTN = { x: 490, y: 580, w: 300, h: 60 };

export function attachInput(canvas, G, actions) {
  canvas.addEventListener('mousemove', (evt) => {
    if (G.screen !== 'battle') return;
    const { x, y } = toCanvasPx(canvas, evt);
    const tile = tileAt(G, x, y);
    if (tile) actions.hoverTile(tile.x, tile.y);
    else actions.hoverTile(null, null);
    canvas.style.cursor = tile ? 'pointer' : 'default';
    actions.requestDraw();
  });

  canvas.addEventListener('click', (evt) => {
    const { x, y } = toCanvasPx(canvas, evt);
    if (G.screen !== 'battle') {
      if (inside(PRIMARY_BTN, x, y)) actions.primaryAction();
      return;
    }
    if (inside(END_TURN_BTN, x, y)) { actions.endTurn(); actions.requestDraw(); return; }
    if (inside(WAIT_BTN, x, y)) { actions.waitUnit(); actions.requestDraw(); return; }
    if (inside(UNDO_BTN, x, y)) { actions.undoMove(); actions.requestDraw(); return; }
    const tile = tileAt(G, x, y);
    if (tile) actions.clickTile(tile.x, tile.y);
    actions.requestDraw();
  });

  window.addEventListener('keydown', (evt) => {
    if (G.screen !== 'battle') {
      if (evt.key === 'Enter' || evt.key === ' ') { actions.primaryAction(); evt.preventDefault(); }
      return;
    }
    if (evt.key === 'Enter' || evt.key.toLowerCase() === 'e') actions.endTurn();
    else if (evt.key.toLowerCase() === 'w') actions.waitUnit();
    else if (evt.key.toLowerCase() === 'u') actions.undoMove();
    else if (evt.key === 'Escape') actions.clickTile(-1, -1);
    else return;
    actions.requestDraw();
  });
}
