// EMBER TACTICS — pure game logic (no DOM). Loaded by the browser as a
// classic script (window.EmberLogic) and by Node tests via require(), so the
// solver verifies exactly the rules the player plays.
//
// Levels are DATA (Cassim's level-design method, step 1): terrain rows,
// unit placements, strategy tags and par turns. The engine below never
// hard-codes a level.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.EmberLogic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = 8, H = 6;

  // Terrain: '.' plain, 'F' forest (+2 defence, move cost 2),
  // '#' rock (impassable), '~' ember spring (heals 4 at owner's turn start).
  const TERRAIN = {
    '.': { cost: 1, def: 0 },
    'F': { cost: 2, def: 2 },
    '#': { cost: Infinity, def: 0 },
    '~': { cost: 1, def: 0, heal: 4 },
  };

  const TYPES = {
    knight: { side: 'hero',  hp: 24, atk: 8, def: 2, move: 3, rMin: 1, rMax: 1 },
    archer: { side: 'hero',  hp: 15, atk: 7, def: 0, move: 3, rMin: 2, rMax: 3 },
    mage:   { side: 'hero',  hp: 13, atk: 9, def: 0, move: 2, rMin: 1, rMax: 2, pierce: true },
    slime:  { side: 'enemy', hp: 11, atk: 4, def: 0, move: 2, rMin: 1, rMax: 1 },
    goblin: { side: 'enemy', hp: 13, atk: 6, def: 1, move: 3, rMin: 1, rMax: 1 },
    shaman: { side: 'enemy', hp: 12, atk: 6, def: 0, move: 2, rMin: 2, rMax: 2 },
    brute:  { side: 'enemy', hp: 26, atk: 8, def: 2, move: 2, rMin: 1, rMax: 1 },
  };

  // Strategy tags (method step 2, scaled down): each level names the main
  // idea it teaches/tests instead of just adding more bodies.
  const LEVELS = [
    {
      id: 1, par: 4, strategy: 'focus-fire',
      terrain: [
        '........',
        '..F..F..',
        '........',
        '........',
        '..F..F..',
        '........',
      ],
      heroes: [['knight', 1, 2], ['archer', 0, 3], ['mage', 0, 1]],
      enemies: [['slime', 5, 2], ['slime', 6, 3], ['goblin', 6, 1]],
    },
    {
      id: 2, par: 5, strategy: 'forest-cover',
      terrain: [
        '.FF..FF.',
        '.F....F.',
        '...##...',
        '...##...',
        '.F....F.',
        '.FF..FF.',
      ],
      heroes: [['knight', 1, 2], ['archer', 0, 4], ['mage', 1, 3]],
      enemies: [['goblin', 6, 2], ['goblin', 6, 3], ['shaman', 7, 2], ['slime', 5, 4]],
    },
    {
      id: 3, par: 6, strategy: 'choke-point',
      terrain: [
        '...##...',
        '...##.F.',
        '..F.....',
        '.....F..',
        '.F..##..',
        '....##..',
      ],
      heroes: [['knight', 1, 2], ['archer', 0, 1], ['mage', 0, 4]],
      enemies: [['goblin', 6, 1], ['goblin', 7, 3], ['shaman', 6, 4], ['slime', 5, 2], ['slime', 5, 3]],
    },
    {
      id: 4, par: 6, strategy: 'spring-race',
      terrain: [
        '..F..F..',
        '........',
        '.#..~.#.',
        '.#....#.',
        '........',
        '..F..F..',
      ],
      heroes: [['knight', 0, 2], ['archer', 0, 4], ['mage', 0, 3]],
      enemies: [['goblin', 7, 1], ['goblin', 7, 4], ['shaman', 7, 2], ['brute', 7, 3]],
    },
    {
      id: 5, par: 8, strategy: 'brute-siege',
      terrain: [
        '.F.##.F.',
        '........',
        '..F..F..',
        '..F~~F..',
        '........',
        '.F.##.F.',
      ],
      heroes: [['knight', 1, 2], ['archer', 0, 1], ['mage', 0, 4]],
      enemies: [['brute', 6, 2], ['shaman', 7, 1], ['slime', 7, 4], ['goblin', 5, 3], ['goblin', 6, 4]],
    },
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const key = (x, y) => x + ',' + y;
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  function newGame(levelIndex, seed) {
    const lv = LEVELS[levelIndex];
    const mk = (list) => list.map(([type, x, y], i) => {
      const t = TYPES[type];
      return {
        uid: type + '-' + i + '-' + x + '-' + y, type, side: t.side, x, y,
        hp: t.hp, maxHp: t.hp, atk: t.atk, def: t.def, move: t.move,
        rMin: t.rMin, rMax: t.rMax, pierce: !!t.pierce,
        moved: false, acted: false,
      };
    });
    return {
      levelIndex, level: lv, terrain: lv.terrain, turn: 1, phase: 'player',
      units: mk(lv.heroes).concat(mk(lv.enemies)),
      rng: mulberry32(seed == null ? (Date.now() % 2147483647) : seed),
      winner: null, log: [],
    };
  }

  const alive = (g, side) => g.units.filter(u => u.hp > 0 && (!side || u.side === side));
  const unitAt = (g, x, y) => g.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
  const terrainAt = (g, x, y) => g.terrain[y][x];

  // Dijkstra over terrain costs; occupied tiles block passage and landing.
  function reachable(g, unit) {
    const best = new Map([[key(unit.x, unit.y), 0]]);
    const prev = new Map();
    const queue = [[0, unit.x, unit.y]];
    while (queue.length) {
      queue.sort((a, b) => a[0] - b[0]);
      const [cost, x, y] = queue.shift();
      if (cost > best.get(key(x, y))) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!inBounds(nx, ny)) continue;
        const step = TERRAIN[terrainAt(g, nx, ny)].cost;
        if (!isFinite(step)) continue;
        const occ = unitAt(g, nx, ny);
        if (occ && occ !== unit) continue;
        const nc = cost + step;
        if (nc > unit.move) continue;
        if (nc < (best.get(key(nx, ny)) ?? Infinity)) {
          best.set(key(nx, ny), nc);
          prev.set(key(nx, ny), key(x, y));
          queue.push([nc, nx, ny]);
        }
      }
    }
    best.delete(key(unit.x, unit.y));
    return { tiles: best, prev };
  }

  function pathTo(reach, unit, x, y) {
    const path = [];
    let cur = key(x, y);
    if (!reach.tiles.has(cur)) return null;
    while (cur !== key(unit.x, unit.y)) {
      const [cx, cy] = cur.split(',').map(Number);
      path.unshift({ x: cx, y: cy });
      cur = reach.prev.get(cur);
      if (!cur) return null;
    }
    return path;
  }

  // Enemy-intent telegraph for one destination tile: could any living enemy
  // attack a hero standing at (dx, dy) on its next turn? Evaluated with the
  // hero already moved there, so its origin tile no longer blocks enemy
  // paths (and the destination itself blocks enemy landing). Based on the
  // current board only; enemies unblocking each other is not predicted.
  function dangerFor(g, hero, dx, dy) {
    const ox = hero.x, oy = hero.y;
    hero.x = dx; hero.y = dy;
    try {
      for (const e of alive(g, 'enemy')) {
        const reach = reachable(g, e);
        const spots = [{ x: e.x, y: e.y }].concat(
          [...reach.tiles.keys()].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }));
        for (const s of spots) {
          const d = Math.abs(dx - s.x) + Math.abs(dy - s.y);
          if (d >= e.rMin && d <= e.rMax) return true;
        }
      }
      return false;
    } finally {
      hero.x = ox; hero.y = oy;
    }
  }

  function attackTargets(g, unit, fromX, fromY) {
    const from = { x: fromX == null ? unit.x : fromX, y: fromY == null ? unit.y : fromY };
    return alive(g).filter(u => u.side !== unit.side &&
      dist(from, u) >= unit.rMin && dist(from, u) <= unit.rMax);
  }

  function damageRoll(g, attacker, defender) {
    const tDef = attacker.pierce ? 0 : TERRAIN[terrainAt(g, defender.x, defender.y)].def;
    const base = Math.max(1, attacker.atk - defender.def - tDef);
    return base + Math.floor(g.rng() * 3); // +0..2
  }

  // Applies one attack (+ counterattack). Returns event list for animation.
  function attack(g, attacker, defender) {
    const events = [];
    const dmg = damageRoll(g, attacker, defender);
    defender.hp = Math.max(0, defender.hp - dmg);
    events.push({ kind: 'hit', from: attacker.uid, to: defender.uid, dmg, killed: defender.hp === 0 });
    attacker.acted = true;
    if (defender.hp > 0 && dist(attacker, defender) >= defender.rMin && dist(attacker, defender) <= defender.rMax) {
      const counter = Math.max(1, Math.floor(damageRoll(g, defender, attacker) / 2));
      attacker.hp = Math.max(0, attacker.hp - counter);
      events.push({ kind: 'counter', from: defender.uid, to: attacker.uid, dmg: counter, killed: attacker.hp === 0 });
    }
    checkWinner(g);
    return events;
  }

  function checkWinner(g) {
    if (alive(g, 'enemy').length === 0) g.winner = 'hero';
    else if (alive(g, 'hero').length === 0) g.winner = 'enemy';
    return g.winner;
  }

  function moveUnit(g, unit, x, y) {
    unit.x = x; unit.y = y; unit.moved = true;
  }

  function startTurn(g, side) {
    for (const u of alive(g, side)) {
      u.moved = false; u.acted = false;
      const heal = TERRAIN[terrainAt(g, u.x, u.y)].heal;
      if (heal && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + heal);
    }
  }

  // One enemy's decision: best attack available after any legal move
  // (kill > damage > safer tile), otherwise advance toward nearest hero,
  // preferring forest cover. Pure decision; caller animates/applies.
  function enemyPlan(g, unit) {
    const heroes = alive(g, 'hero');
    if (!heroes.length) return null;
    const reach = reachable(g, unit);
    const spots = [{ x: unit.x, y: unit.y }].concat(
      [...reach.tiles.keys()].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }));
    let best = null;
    for (const spot of spots) {
      for (const target of attackTargets(g, unit, spot.x, spot.y)) {
        const tDef = unit.pierce ? 0 : TERRAIN[terrainAt(g, target.x, target.y)].def;
        const expected = Math.max(1, unit.atk - target.def - tDef) + 1;
        const kill = expected >= target.hp ? 100 : 0;
        const cover = TERRAIN[terrainAt(g, spot.x, spot.y)].def * 2;
        const score = kill + expected * 3 - target.hp * 0.1 + cover;
        if (!best || score > best.score) best = { score, moveTo: spot, targetUid: target.uid };
      }
    }
    if (best) return best;
    let bestSpot = { x: unit.x, y: unit.y }, bestScore = -Infinity;
    for (const spot of spots) {
      const nearest = Math.min(...heroes.map(h => dist(spot, h)));
      const cover = TERRAIN[terrainAt(g, spot.x, spot.y)].def * 2;
      const score = -nearest * 10 + cover;
      if (score > bestScore) { bestScore = score; bestSpot = spot; }
    }
    return { score: bestScore, moveTo: bestSpot, targetUid: null };
  }

  function applyEnemyTurn(g) {
    const events = [];
    startTurn(g, 'enemy');
    for (const unit of alive(g, 'enemy')) {
      if (g.winner) break;
      if (unit.hp <= 0) continue;
      const plan = enemyPlan(g, unit);
      if (!plan) continue;
      if (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) {
        moveUnit(g, unit, plan.moveTo.x, plan.moveTo.y);
        events.push({ kind: 'move', uid: unit.uid, x: unit.x, y: unit.y });
      }
      if (plan.targetUid) {
        const target = g.units.find(u => u.uid === plan.targetUid);
        if (target && target.hp > 0) events.push(...attack(g, unit, target));
      }
      unit.acted = true;
    }
    if (!g.winner) { g.turn += 1; startTurn(g, 'hero'); }
    return events;
  }

  function stars(g) {
    if (g.winner !== 'hero') return 0;
    const heroesAlive = alive(g, 'hero').length;
    let s = 1;
    if (heroesAlive >= 2) s += 1;
    if (heroesAlive === 3 && g.turn <= g.level.par + 2) s += 1;
    return s;
  }

  return {
    W, H, TERRAIN, TYPES, LEVELS, newGame, alive, unitAt, terrainAt,
    reachable, pathTo, dangerFor, attackTargets, attack, moveUnit, startTurn,
    enemyPlan, applyEnemyTurn, checkWinner, stars, dist,
  };
});
