# 🔥 Embergrid Command — Turn-Based Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Mulyana01/tactics-game-entry/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Mulyana01/tactics-game-entry/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A browser turn-based tactics game built for the make.fun bounty
**“Make the best turn-based tactics game”**
(https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Command four Emberwatch specialists — **Vanguard** (melee wall), **Archer**
(range 3), **Pyromancer** (AoE ember blast) and **Medic** (heals 12 HP) —
against the Ashen Host across three missions on a terrain grid. Every map
ends: rout the enemy force, or seize the beacon before the round limit.

## How to play

- **Select** one of your units (gold ring). **Blue tiles** are its movement
  range, **red tiles** its weapon range; hovering a blue tile previews the
  path as a dotted line.
- **Click a blue tile** to move. Each unit may move **and** act once per
  phase, in either order. **Undo move** takes a step back before you act.
- **Click a red enemy** to see the **damage preview** (damage band, lethal
  warning, counterattack estimate, AoE splash) — click the same enemy again
  to confirm the strike. The Medic instead clicks a wounded ally to heal.
- **Terrain matters:** ashwood forest gives cover (−3 damage taken), hills
  grant +1 weapon range and +2 damage, slag rivers and ruins are impassable,
  and the gold ★ zone is the capture objective on mission 2.
- **Counterattacks:** a surviving defender in range strikes back at half
  damage — check the preview before committing your archer.
- Press **END TURN** and the Ashen Host activates one unit at a time:
  raiders flank your back line, hexers and slingers shoot from range, and
  the AI prioritises kills and your medic. The **turn-order panel** (top
  right) shows every unit, its HP, the current phase and the round.
- **Win** by defeating all enemies (missions 1 & 3) or ending a player phase
  on the beacon zone by round 9 (mission 2). **Lose** if the Emberwatch
  falls or the round limit expires. The end screen reports rounds fought,
  survivors, kills, damage dealt/taken and healing.

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Select unit / move / preview & confirm attack or heal |
| Mouse hover | Path preview, AoE footprint, damage preview |
| `E` or Enter | End turn |
| `W` | Wait (selected unit is done) |
| `U` | Undo move |
| `Esc` | Deselect |

## Run it

No build step, no dependencies, no network requests, no external assets —
plain HTML/CSS/JS with canvas rendering and WebAudio sound effects.

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Screenshot scenes
are deterministic: `game/index.html?shot=cover|move|attack|victory&seed=7`.

To package the entry exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/random.js` — seeded PRNG (reproducible battles & screenshots)
- `game/src/units.js` — Emberwatch and Ashen Host roster and stats
- `game/src/maps.js` — three missions, terrain rules, Dijkstra pathfinding
- `game/src/combat.js` — damage preview, cover/hill maths, counterattacks, AoE, healing
- `game/src/ai.js` — enemy planning: best strike, target priority, advance
- `game/src/render.js` — canvas grid, highlights, turn order, panels, screens
- `game/src/input.js` — pointer/keyboard → grid tiles and buttons
- `game/src/shots.js` — deterministic `?shot=` screenshot scenes
- `game/src/main.js` — game state, phases, actions, WebAudio sfx
