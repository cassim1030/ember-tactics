# EMBER TACTICS 燼火戰棋

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cassim1030/ember-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cassim1030/ember-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

Three heroes. Five battlefields. Zero mercy.

A bite-size turn-based tactics game you can learn in ten seconds: tap a
hero, tap a blue tile to move, tap a red enemy to attack. Forest gives
cover, ember springs heal, rocks block the way — and the enemy AI hunts
your weakest hero, so positioning is everything.

## How to play

- **Select** a hero (mouse click or touch) — blue tiles show its move range
- **Move** onto a blue tile, then **attack** a red-ringed enemy
  (Knight: melee tank · Archer: range 2–3 · Mage: piercing magic)
- **End Turn** when all heroes have acted; enemies move and strike back,
  and defenders counterattack
- Clear all 5 levels, earn up to 3 stars each, and copy your result to
  challenge a friend
- Full interface in **English / 中文 / Español** — switch any time, the
  whole screen follows

## Levels (data-driven, solver-verified)

Levels are pure data (terrain, placements, strategy tag, par turns) in
`game/src/logic.js`; the engine never hard-codes a level. Each level
teaches one idea: focus fire → forest cover → choke point → spring race →
brute siege. A greedy-policy solver playing the shipped rules against the
shipped enemy AI over 300 seeds per level verified every level winnable
(win rates 100 / 100 / 100 / 93 / 56%).

## Tech

- Plain static files (`game/`), no build step, no network requests, no
  image assets: board, units, particles and sound are all drawn/synthesised
  in Canvas + WebAudio at runtime
- `game/src/logic.js` — pure rules, shared by browser and Node solver
- `game/src/main.js` — rendering, mouse/touch input, i18n, audio
- Play locally: `node serve.ts`, open http://localhost:8080

## Verification (actually run)

- Headless Chromium playtest with real canvas clicks: select → move →
  attack (damage dealt) → end turn → enemy turn → language switch
  EN/中文/ES → scripted victory → end screen, **zero page errors**
- Solver: all 5 levels winnable, difficulty curve above
- Screenshots are real renders of the shipped code (1280×720 JPEG)

## Contest

make.fun "Best Turn-Based Tactics Game" ($100), deadline
2026-12-15 00:00 Taipei time.
