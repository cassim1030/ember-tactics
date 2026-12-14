import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../game/src/logic.js');

// Clone game state for simulation; deterministic rng (damage = base+1).
function clone(g) {
  return {
    levelIndex: g.levelIndex, level: g.level, terrain: g.terrain,
    turn: g.turn, phase: g.phase, winner: g.winner, log: [],
    units: g.units.map(u => ({ ...u })),
    rng: () => 0.5,
  };
}
function evaluate(g) {
  if (g.winner === 'hero') return 10000;
  if (g.winner === 'enemy') return -10000;
  let s = 0;
  for (const u of g.units) {
    if (u.hp <= 0) continue;
    const cover = L.TERRAIN[L.terrainAt(g, u.x, u.y)].def;
    if (u.side === 'hero') s += 60 + u.hp * 3 + cover * 4;
    else s -= 55 + u.hp * 3.2;
  }
  // pressure: heroes closer to enemies is slightly good (tempo)
  const heroes = L.alive(g, 'hero'), enemies = L.alive(g, 'enemy');
  for (const h of heroes) s -= Math.min(...enemies.map(e => L.dist(h, e))) * 1.2;
  return s;
}
// Candidate actions for a hero: every reachable spot x (attack target | wait)
function candidates(g, unit) {
  const reach = L.reachable(g, unit);
  const spots = [{ x: unit.x, y: unit.y }].concat(
    [...reach.tiles.keys()].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }));
  const out = [];
  for (const spot of spots) {
    out.push({ spot, targetUid: null });
    for (const t of L.attackTargets(g, unit, spot.x, spot.y)) out.push({ spot, targetUid: t.uid });
  }
  return out;
}
// Strong policy: choose each hero's action by simulating the rest of the
// enemy turn on a clone (other heroes idle) and scoring the result.
// Hero order: mage, archer, knight (ranged soften, knight tanks/finishes).
function heroTurn(g) {
  const order = { mage: 0, archer: 1, knight: 2 };
  const heroes = L.alive(g, 'hero').sort((a, b) => order[a.type] - order[b.type]);
  for (const hero of heroes) {
    if (g.winner || hero.hp <= 0) continue;
    let best = null;
    for (const cand of candidates(g, hero)) {
      const sim = clone(g);
      const su = sim.units.find(u => u.uid === hero.uid);
      L.moveUnit(sim, su, cand.spot.x, cand.spot.y);
      if (cand.targetUid) {
        const st = sim.units.find(u => u.uid === cand.targetUid);
        L.attack(sim, su, st);
      }
      su.acted = true;
      let score;
      if (sim.winner) score = evaluate(sim);
      else { L.applyEnemyTurn(sim); score = evaluate(sim); }
      // small tie-breaks: prefer attacking, prefer forest/spring
      if (cand.targetUid) score += 2;
      if (L.terrainAt(g, cand.spot.x, cand.spot.y) === '~' && hero.hp < hero.maxHp - 3) score += 8;
      if (!best || score > best.score) best = { score, cand };
    }
    L.moveUnit(g, hero, best.cand.spot.x, best.cand.spot.y);
    if (best.cand.targetUid) {
      const t = g.units.find(u => u.uid === best.cand.targetUid);
      if (t.hp > 0) L.attack(g, hero, t);
    }
    hero.acted = true;
  }
}
function playGame(levelIndex, seed) {
  const g = L.newGame(levelIndex, seed);
  let guard = 0;
  while (!g.winner && guard++ < 60) {
    heroTurn(g);
    if (!g.winner) L.applyEnemyTurn(g);
  }
  return { winner: g.winner, turns: g.turn, heroesLeft: L.alive(g, 'hero').length };
}
const SEEDS = Number(process.argv[2] || 300);
console.log(`STRONG policy (1-ply enemy-turn lookahead), ${SEEDS} seeds/level`);
for (let i = 0; i < L.LEVELS.length; i++) {
  let wins = 0, turns = 0, heroes = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const r = playGame(i, s * 7919 + i * 104729);
    if (r.winner === 'hero') { wins++; turns += r.turns; heroes += r.heroesLeft; }
  }
  console.log(`L${L.LEVELS[i].id} win ${(wins / SEEDS * 100).toFixed(1)}% avgWinTurns ${wins ? (turns / wins).toFixed(1) : '-'} avgHeroesLeft ${wins ? (heroes / wins).toFixed(2) : '-'}`);
}
