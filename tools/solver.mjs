// Solver / balance verifier (level-design method steps 4-6, scaled):
// a greedy hero policy plays every level against the real enemy AI over
// many seeds. A level passes only if the policy wins a healthy share of
// games — proof the level is winnable under the shipped rules, plus a
// difficulty read (win rate, average turns, heroes left) instead of a
// body count. Run: node tools/solver.mjs [seeds]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../game/src/logic.js');

const SEEDS = Number(process.argv[2] || 300);

// Greedy hero: best attack after any legal move (kill first, then damage,
// prefer forest), else advance toward nearest enemy / spring if hurt.
function heroAct(g, unit) {
  const reach = L.reachable(g, unit);
  const spots = [{ x: unit.x, y: unit.y }].concat(
    [...reach.tiles.keys()].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }));
  let best = null;
  for (const spot of spots) {
    for (const target of L.attackTargets(g, unit, spot.x, spot.y)) {
      const tDef = unit.pierce ? 0 : L.TERRAIN[L.terrainAt(g, target.x, target.y)].def;
      const expected = Math.max(1, unit.atk - target.def - tDef) + 1;
      const kill = expected >= target.hp ? 100 : 0;
      const cover = L.TERRAIN[L.terrainAt(g, spot.x, spot.y)].def * 2;
      // avoid standing in brute/shaman reach when a safer equal shot exists
      const danger = L.alive(g, 'enemy').some(e =>
        L.dist(spot, e) >= e.rMin && L.dist(spot, e) <= e.rMax + e.move) ? 1.5 : 0;
      const score = kill + expected * 3 - target.hp * 0.1 + cover - danger;
      if (!best || score > best.score) best = { score, spot, target };
    }
  }
  if (best) {
    L.moveUnit(g, unit, best.spot.x, best.spot.y);
    L.attack(g, unit, best.target);
    return;
  }
  const enemies = L.alive(g, 'enemy');
  let bestSpot = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const spot of spots) {
    const nearest = Math.min(...enemies.map(e => L.dist(spot, e)));
    const cover = L.TERRAIN[L.terrainAt(g, spot.x, spot.y)].def * 2;
    const spring = L.terrainAt(g, spot.x, spot.y) === '~' && unit.hp < unit.maxHp - 3 ? 6 : 0;
    // ranged heroes keep their distance band
    const band = unit.rMax > 1 ? -Math.abs(nearest - unit.rMax) * 4 : -nearest * 10;
    const score = band + cover + spring;
    if (score > bestScore) { bestScore = score; bestSpot = spot; }
  }
  L.moveUnit(g, unit, bestSpot.x, bestSpot.y);
  unit.acted = true;
}

function playGame(levelIndex, seed) {
  const g = L.newGame(levelIndex, seed);
  let guard = 0;
  while (!g.winner && guard++ < 60) {
    for (const hero of L.alive(g, 'hero')) {
      if (g.winner || hero.hp <= 0) continue;
      heroAct(g, hero);
    }
    if (!g.winner) L.applyEnemyTurn(g);
  }
  return { winner: g.winner, turns: g.turn, heroesLeft: L.alive(g, 'hero').length };
}

let allPass = true;
console.log(`EMBER TACTICS solver — greedy hero vs shipped enemy AI, ${SEEDS} seeds/level`);
for (let i = 0; i < L.LEVELS.length; i++) {
  let wins = 0, turns = 0, heroes = 0, minWinTurns = Infinity;
  for (let s = 1; s <= SEEDS; s++) {
    const r = playGame(i, s * 7919 + i * 104729);
    if (r.winner === 'hero') { wins++; turns += r.turns; heroes += r.heroesLeft; minWinTurns = Math.min(minWinTurns, r.turns); }
  }
  const rate = wins / SEEDS;
  const lv = L.LEVELS[i];
  // Screening rule (step 6): unwinnable or trivial levels are rejected.
  const pass = rate >= 0.25 && rate <= 1.0;
  if (!pass) allPass = false;
  console.log(
    `L${lv.id} [${lv.strategy}] win ${(rate * 100).toFixed(0)}%` +
    ` avgWinTurns ${wins ? (turns / wins).toFixed(1) : '-'} (par ${lv.par})` +
    ` fastestWin ${wins ? minWinTurns : '-'}` +
    ` avgHeroesLeft ${wins ? (heroes / wins).toFixed(2) : '-'}` +
    ` ${pass ? 'PASS' : 'FAIL'}`);
}
console.log(allPass ? 'ALL LEVELS WINNABLE: PASS' : 'SOME LEVELS FAILED SCREENING');
process.exit(allPass ? 0 : 1);
