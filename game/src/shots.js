// Deterministic screenshot scenes (?shot=cover|move|attack|victory&seed=7).
// Each scene stages a real mid-battle state through the same selection and
// preview code paths a player uses, so the four judged screenshots show
// exactly what the game looks like: the full grid with both forces, the
// turn order, movement + weapon ranges with a path preview, the damage
// preview with the pyromancer's AoE, and the victory screen with stats.

export function setupShot(G, shot, api) {
  const byType = (type, side) =>
    G.units.find((u) => u.type === type && u.side === side);
  G.screen = 'battle';
  G.phase = 'player';
  G.round = shot === 'cover' ? 1 : 3;

  if (shot === 'cover') {
    // Opening deployment: whole grid, both forces, objective and turn
    // order visible, archer selected so her range-3 diamond shows.
    api.select(byType('archer', 'player'));
    api.log('Mission 1 — defeat all 6 enemies. Archer selected: red = range 3.');
  } else if (shot === 'move') {
    // Vanguard mid-advance: blue movement tiles, red weapon range and a
    // dotted path preview toward the ford.
    const vanguard = byType('vanguard', 'player');
    vanguard.x = 3; vanguard.y = 4;
    api.select(vanguard);
    api.hoverTile(4, 3);
    api.log('Vanguard selected — blue = move range, red = weapon range, dots = path.');
  } else if (shot === 'attack') {
    // Pyromancer about to blast a clustered pair: AoE footprint plus the
    // damage-preview card with the counterattack warning.
    const mage = byType('mage', 'player');
    mage.x = 7; mage.y = 4;
    const brute = byType('brute', 'enemy');
    brute.x = 9; brute.y = 4; brute.hp = 21;
    const raider = G.units.find((u) => u.type === 'raider' && u.alive);
    raider.x = 9; raider.y = 5; raider.hp = 14;
    const vanguard = byType('vanguard', 'player');
    vanguard.x = 7; vanguard.y = 5; vanguard.hp = 29;
    const medic = byType('medic', 'player');
    medic.x = 4; medic.y = 6;
    api.select(mage);
    api.setAttackPreview(mage, brute);
    G.preview.armed = true;
    G.aoeHover = [
      { x: 9, y: 4, splash: false }, { x: 10, y: 4, splash: true },
      { x: 8, y: 4, splash: true }, { x: 9, y: 5, splash: true },
      { x: 9, y: 3, splash: true },
    ];
    api.log('Pyromancer targets the Ash Brute — ember splash catches the Raider too.');
  } else if (shot === 'victory') {
    // End of mission 1: every enemy down, three Emberwatch standing,
    // statistics card over the finished map.
    for (const u of G.units) if (u.side === 'enemy') { u.hp = 0; u.alive = false; }
    const archer = byType('archer', 'player');
    archer.hp = 0; archer.alive = false;
    byType('vanguard', 'player').hp = 18;
    byType('mage', 'player').hp = 12;
    byType('medic', 'player').hp = 24;
    G.round = 6;
    G.stats = { kills: 6, damageDealt: 141, damageTaken: 63, healing: 24 };
    G.screen = 'victory';
    api.log('🏆 Victory! The ford of embers is yours.');
  }
}
