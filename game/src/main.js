// EMBER TACTICS — canvas UI, input (mouse + touch), i18n, synth audio.
// All rules live in logic.js; this file only draws and forwards taps.
'use strict';
const L = window.EmberLogic;
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const VW = 1280, VH = 720;
const TILE = 92, BX = 272, BY = 104; // board origin; 8x6 tiles

// ---------- storage: localStorage may throw (sandboxed iframe without
// allow-same-origin, blocked cookies); fall back to memory, never crash ----------
const memStore = {};
const store = {
  get(k) {
    try { const v = localStorage.getItem(k); if (v !== null) return v; } catch (e) { /* fall through */ }
    return k in memStore ? memStore[k] : null;
  },
  set(k, v) {
    memStore[k] = v;
    try { localStorage.setItem(k, v); } catch (e) { /* memory copy already kept */ }
  },
};

// ---------- i18n: whole screen in ONE language at a time ----------
const STR = {
  en: {
    title: 'EMBER TACTICS', subtitle: 'Three heroes. Five battlefields. Zero mercy.',
    how1: '1  Tap a hero — blue tiles show where it can move',
    how2: '2  Tap a blue tile to move, then tap a red enemy to attack',
    how3: '3  Forest gives cover (+2 defence). Ember springs heal. End your turn when done!',
    play: 'PLAY', level: 'Level', turn: 'Turn', yourTurn: 'Your turn', enemyTurn: 'Enemy turn…',
    endTurn: 'END TURN', restart: 'Restart', menu: 'Menu', mute: 'Sound', share: 'Copy result',
    copied: 'Copied!', copyFail: 'Copy failed', win: 'VICTORY!', lose: 'DEFEATED', next: 'Next level', retry: 'Try again',
    hintSelect: 'Tap a hero to select it', hintMove: 'Tap a blue tile to move — or tap a red enemy to attack',
    hintAttack: 'Tap a red enemy to attack, or tap the hero again to finish',
    knight: 'Knight', archer: 'Archer', mage: 'Mage',
    slime: 'Slime', goblin: 'Goblin', shaman: 'Shaman', brute: 'Brute',
    lvNames: ['First Embers', 'Forest Cover', 'The Choke Point', 'Spring Race', 'Brute Siege'],
    winLine: (lv, t, s) => `I cleared Ember Tactics level ${lv} in ${t} turns ${'★'.repeat(s)}${'☆'.repeat(3 - s)} — can you beat it?`,
    heroesLeft: n => `${n} hero${n === 1 ? '' : 'es'} standing`, hp:'HP', atk:'ATK', def:'DEF', move:'MOVE', rng:'RNG',
    danger: '● = enemy can hit there',
  },
  zh: {
    title: '燼火戰棋', subtitle: '三位英雄，五座戰場，毫不留情。',
    how1: '1  點一位英雄——藍色格子是可移動範圍',
    how2: '2  點藍格移動，再點紅色敵人攻擊',
    how3: '3  森林提供掩護（防禦+2），燼火泉會治療。完成後結束回合！',
    play: '開始遊戲', level: '關卡', turn: '回合', yourTurn: '你的回合', enemyTurn: '敵人回合…',
    endTurn: '結束回合', restart: '重開', menu: '選單', mute: '音效', share: '複製戰績',
    copied: '已複製！', copyFail: '複製失敗', win: '勝利！', lose: '敗北', next: '下一關', retry: '再試一次',
    hintSelect: '點一位英雄選取他', hintMove: '點藍格移動——或點紅色敵人直接攻擊',
    hintAttack: '點紅色敵人攻擊，或再點英雄結束行動',
    knight: '騎士', archer: '弓手', mage: '法師',
    slime: '史萊姆', goblin: '哥布林', shaman: '薩滿', brute: '蠻獸',
    lvNames: ['初燃之燼', '森林掩護', '隘口之戰', '泉水競逐', '蠻獸圍城'],
    winLine: (lv, t, s) => `我用 ${t} 回合通過燼火戰棋第 ${lv} 關 ${'★'.repeat(s)}${'☆'.repeat(3 - s)}——你能贏嗎？`,
    heroesLeft: n => `${n} 位英雄存活`, hp:'生命', atk:'攻擊', def:'防禦', move:'移動', rng:'射程',
    danger: '● 紅點＝敵人可打',
  },
  es: {
    title: 'TÁCTICAS DE BRASAS', subtitle: 'Tres héroes. Cinco campos de batalla. Sin piedad.',
    how1: '1  Toca un héroe: las casillas azules muestran su movimiento',
    how2: '2  Toca una casilla azul para moverte y un enemigo rojo para atacar',
    how3: '3  El bosque da cobertura (+2 defensa). Las fuentes curan. ¡Termina tu turno!',
    play: 'JUGAR', level: 'Nivel', turn: 'Turno', yourTurn: 'Tu turno', enemyTurn: 'Turno enemigo…',
    endTurn: 'FIN DEL TURNO', restart: 'Reiniciar', menu: 'Menú', mute: 'Sonido', share: 'Copiar resultado',
    copied: '¡Copiado!', copyFail: 'No se pudo copiar', win: '¡VICTORIA!', lose: 'DERROTA', next: 'Siguiente nivel', retry: 'Reintentar',
    hintSelect: 'Toca un héroe para seleccionarlo', hintMove: 'Toca una casilla azul para moverte, o un enemigo rojo para atacar',
    hintAttack: 'Toca un enemigo rojo para atacar, o toca el héroe para terminar',
    knight: 'Caballero', archer: 'Arquera', mage: 'Maga',
    slime: 'Baba', goblin: 'Duende', shaman: 'Chamán', brute: 'Brutamontes',
    lvNames: ['Primeras Brasas', 'Cobertura del Bosque', 'El Cuello de Botella', 'Carrera a la Fuente', 'Asedio del Brutamontes'],
    winLine: (lv, t, s) => `Superé el nivel ${lv} de Tácticas de Brasas en ${t} turnos ${'★'.repeat(s)}${'☆'.repeat(3 - s)} — ¿puedes superarlo?`,
    heroesLeft: n => `${n} héroe${n === 1 ? '' : 's'} en pie`, hp:'PV', atk:'ATQ', def:'DEF', move:'MOV', rng:'ALC',
    danger: '● = el enemigo alcanza',
  },
};
let lang = store.get('ember-lang') || 'en';
if (!STR[lang]) lang = 'en';
const t = () => STR[lang];
function applyLang() {
  document.title = t().title;
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : lang;
}
applyLang();

// ---------- state ----------
let screen = 'title'; // title | play | end
let g = null, selected = null, reach = null, targets = [];
let anim = null; // {kind:'enemy'|'floats', ...}
let floats = [], particles = [], shake = 0, muted = false, toast = '', toastUntil = 0, toastOk = true;
function showToast(str, ok) { toast = str; toastOk = ok; toastUntil = performance.now() + 1800; }
let unlocked = Math.min(5, Math.max(1, Number(store.get('ember-unlocked')) || 1));
let starsByLevel = {};
try { starsByLevel = JSON.parse(store.get('ember-stars') || '{}') || {}; } catch (e) { starsByLevel = {}; }
const buttons = [];

function startLevel(i, seed) {
  g = L.newGame(i, seed);
  selected = null; reach = null; targets = []; floats = []; anim = null;
  screen = 'play';
}
function select(unit) {
  selected = unit;
  reach = unit && !unit.moved ? L.reachable(g, unit) : null;
  targets = unit && !unit.acted ? L.attackTargets(g, unit) : [];
  sfx('select');
}
function deselect() { selected = null; reach = null; targets = []; }
function afterHeroAction() {
  if (g.winner) return finishGame();
  deselect();
  if (L.alive(g, 'hero').every(u => u.acted)) endTurn();
}
function endTurn() {
  if (!g || g.winner || anim) return;
  deselect();
  anim = { kind: 'enemy', at: performance.now() + 450 };
  sfx('turn');
}
function finishGame() {
  screen = 'end';
  if (g.winner === 'hero') {
    const s = L.stars(g);
    starsByLevel[g.levelIndex] = Math.max(starsByLevel[g.levelIndex] || 0, s);
    unlocked = Math.max(unlocked, Math.min(5, g.levelIndex + 2));
    store.set('ember-stars', JSON.stringify(starsByLevel));
    store.set('ember-unlocked', String(unlocked));
    burst(VW / 2, 300, 90, ['#ffb347', '#ff7847', '#ffe9a8', '#7be0a3']);
    sfx('win');
  } else sfx('lose');
}

// ---------- audio (synth, no assets) ----------
let AC = null;
function sfx(kind) {
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const now = AC.currentTime;
    const tone = (f, d, type, vol, slide) => {
      const o = AC.createOscillator(), gn = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(f, now);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, now + d);
      gn.gain.setValueAtTime(vol, now);
      gn.gain.exponentialRampToValueAtTime(0.0001, now + d);
      o.connect(gn).connect(AC.destination); o.start(now); o.stop(now + d);
    };
    if (kind === 'select') tone(660, 0.08, 'sine', 0.08);
    else if (kind === 'move') tone(320, 0.12, 'triangle', 0.1, 520);
    else if (kind === 'hit') { tone(180, 0.16, 'sawtooth', 0.14, 70); tone(90, 0.2, 'square', 0.08, 45); }
    else if (kind === 'kill') { tone(520, 0.3, 'sawtooth', 0.12, 60); }
    else if (kind === 'turn') tone(440, 0.14, 'triangle', 0.1, 330);
    else if (kind === 'win') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.14), i * 130));
    else if (kind === 'lose') [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 160));
  } catch (e) { /* audio is decoration */ }
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 600} ${size}px "Segoe UI",system-ui,"Microsoft JhengHei",sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(id, x, y, w, h, label, opts) {
  opts = opts || {};
  buttons.push({ id, x, y, w, h, disabled: !!opts.disabled });
  ctx.save();
  if (opts.disabled) ctx.globalAlpha = 0.35;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, opts.color || '#ff8c42'); grad.addColorStop(1, opts.color2 || '#e85d2a');
  ctx.fillStyle = grad; rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 24, '#fff8f0', 'center', 800);
  ctx.restore();
}
function burst(x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 5;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 4 });
  }
}
const tileXY = (x, y) => [BX + x * TILE + TILE / 2, BY + y * TILE + TILE / 2];

function drawBackground(now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, '#241543'); grad.addColorStop(0.6, '#1a0f33'); grad.addColorStop(1, '#120a24');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VW, VH);
  // drifting embers
  for (let i = 0; i < 42; i++) {
    const ex = (i * 173 + now * 0.012 * (1 + (i % 5))) % (VW + 40) - 20;
    const ey = VH - ((i * 97 + now * 0.03 * (1 + (i % 3))) % (VH + 40));
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(now / 700 + i));
    ctx.fillStyle = i % 3 ? '#ffb347' : '#ff7847';
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (i % 3), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTerrain(x, y, ch, now) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const light = (x + y) % 2 === 0;
  ctx.fillStyle = ch === '~' ? '#3d2a12' : light ? '#4a3566' : '#42305c';
  rr(px + 2, py + 2, TILE - 4, TILE - 4, 12); ctx.fill();
  if (ch === 'F') {
    ctx.fillStyle = '#2e7d4f';
    for (const [ox, oy, s] of [[26, 34, 20], [58, 26, 24], [44, 54, 22]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox - s * 0.7, py + oy + s * 0.6);
      ctx.lineTo(px + ox + s * 0.7, py + oy + s * 0.6); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#7be0a3';
    ctx.beginPath(); ctx.arc(px + 58, py + 20, 3, 0, 7); ctx.fill();
  } else if (ch === '#') {
    ctx.fillStyle = '#6b6480';
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 74); ctx.lineTo(px + 30, py + 30); ctx.lineTo(px + 52, py + 16);
    ctx.lineTo(px + 76, py + 44); ctx.lineTo(px + 78, py + 74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8d86a3';
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 30); ctx.lineTo(px + 52, py + 16); ctx.lineTo(px + 60, py + 40);
    ctx.lineTo(px + 42, py + 46); ctx.closePath(); ctx.fill();
  } else if (ch === '~') {
    const pulse = 0.75 + 0.25 * Math.sin(now / 350);
    const rg = ctx.createRadialGradient(px + 46, py + 46, 4, px + 46, py + 46, 36 * pulse);
    rg.addColorStop(0, '#fff3c4'); rg.addColorStop(0.45, '#ffb347'); rg.addColorStop(1, 'rgba(255,120,71,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(px + 46, py + 46, 36 * pulse, 0, 7); ctx.fill();
    text('+', px + 46, py + 47, 30, '#7a3b00', 'center', 900);
  }
}

const UNIT_STYLE = {
  knight: { body: '#3f7fbf', trim: '#ffd166' }, archer: { body: '#3fae6a', trim: '#ffe9a8' },
  mage:   { body: '#8b5cf6', trim: '#ffb3e2' }, slime:  { body: '#69c24a', trim: '#d8ffb0' },
  goblin: { body: '#7a9e43', trim: '#f4e04d' }, shaman: { body: '#b04a6e', trim: '#ffd166' },
  brute:  { body: '#a03d2d', trim: '#ffb347' },
};
function drawUnit(u, now) {
  const [cx, cy0] = tileXY(u.x, u.y);
  const bob = Math.sin(now / 420 + u.x * 1.7 + u.y) * 2.5;
  const cy = cy0 + bob - 4;
  const st = UNIT_STYLE[u.type];
  const done = u.side === 'hero' && u.acted && screen === 'play';
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // shadow + base ring
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy0 + 30, 26, 8, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#57c7ff' : '#ff5d5d';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(cx, cy0 + 30, 27, 9, 0, 0, 7); ctx.stroke();
  // body
  const big = u.type === 'brute' ? 1.22 : 1;
  ctx.fillStyle = st.body;
  ctx.beginPath(); ctx.arc(cx, cy, 24 * big, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.stroke();
  // face
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx - 8 * big, cy - 3, 5.5 * big, 0, 7); ctx.arc(cx + 8 * big, cy - 3, 5.5 * big, 0, 7); ctx.fill();
  ctx.fillStyle = '#1c1430';
  ctx.beginPath(); ctx.arc(cx - 8 * big, cy - 2, 2.6 * big, 0, 7); ctx.arc(cx + 8 * big, cy - 2, 2.6 * big, 0, 7); ctx.fill();
  ctx.strokeStyle = '#1c1430'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (u.side === 'hero') ctx.arc(cx, cy + 5, 7, 0.25, Math.PI - 0.25);
  else { ctx.moveTo(cx - 6, cy + 11); ctx.lineTo(cx + 6, cy + 11); }
  ctx.stroke();
  // type gear
  ctx.fillStyle = st.trim; ctx.strokeStyle = st.trim;
  if (u.type === 'knight') { // helmet crest + shield
    ctx.beginPath(); ctx.arc(cx, cy - 16, 15, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 2.5, cy - 38, 5, 14);
    ctx.beginPath(); ctx.moveTo(cx + 20, cy - 4); ctx.lineTo(cx + 32, cy); ctx.lineTo(cx + 30, cy + 18);
    ctx.lineTo(cx + 21, cy + 24); ctx.lineTo(cx + 15, cy + 16); ctx.closePath(); ctx.fill();
  } else if (u.type === 'archer') { // hood + bow
    ctx.beginPath(); ctx.arc(cx, cy - 10, 17, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(cx + 24, cy + 2, 17, -1.25, 1.25); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(cx + 24 + 17 * Math.cos(-1.25), cy + 2 + 17 * Math.sin(-1.25));
    ctx.lineTo(cx + 24 + 17 * Math.cos(1.25), cy + 2 + 17 * Math.sin(1.25)); ctx.stroke();
  } else if (u.type === 'mage') { // pointed hat + staff orb
    ctx.beginPath(); ctx.moveTo(cx - 17, cy - 14); ctx.lineTo(cx + 4, cy - 46); ctx.lineTo(cx + 18, cy - 14); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 20, cy - 17, 40, 6);
    ctx.fillStyle = '#ffd6f2'; ctx.beginPath(); ctx.arc(cx + 27, cy - 16, 6.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#a9743f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 27, cy - 10); ctx.lineTo(cx + 24, cy + 22); ctx.stroke();
  } else if (u.type === 'slime') {
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.ellipse(cx - 9, cy - 13, 7, 4.5, -0.6, 0, 7); ctx.fill();
  } else if (u.type === 'goblin') { // ears
    ctx.fillStyle = st.body;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + s * 18, cy - 12); ctx.lineTo(cx + s * 38, cy - 22);
      ctx.lineTo(cx + s * 20, cy + 2); ctx.closePath(); ctx.fill();
    }
  } else if (u.type === 'shaman') { // mask + feathers
    ctx.fillStyle = '#f2e3c6';
    ctx.beginPath(); ctx.ellipse(cx, cy - 2, 15, 17, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c1430';
    ctx.beginPath(); ctx.arc(cx - 6, cy - 5, 3, 0, 7); ctx.arc(cx + 6, cy - 5, 3, 0, 7); ctx.fill();
    ctx.strokeStyle = st.trim; ctx.lineWidth = 4;
    for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(cx + dx, cy - 16); ctx.lineTo(cx + dx * 1.5, cy - 34); ctx.stroke(); }
  } else if (u.type === 'brute') { // horns
    ctx.strokeStyle = '#f2e3c6'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + s * 18, cy - 18);
      ctx.quadraticCurveTo(cx + s * 36, cy - 26, cx + s * 34, cy - 44); ctx.stroke();
    }
  }
  ctx.restore();
  // HP bar
  const w = 54, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(10,6,24,.75)'; rr(cx - w / 2, cy0 + 36, w, 10, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffb347' : '#ff5d5d';
  if (frac > 0) { rr(cx - w / 2 + 1.5, cy0 + 37.5, (w - 3) * frac, 7, 3.5); ctx.fill(); }
  text(String(u.hp), cx, cy0 + 41.5, 10, '#fff', 'center', 800);
}

// Enemy intent telegraph: tiles any living enemy could attack on its next
// turn (its reachable spots x its range band). Cached per board state.
let dangerCache = { sig: '', set: new Set() };
function dangerTiles() {
  const sig = g.units.map(u => u.uid + u.x + ',' + u.y + ',' + u.hp).join('|');
  if (dangerCache.sig === sig) return dangerCache.set;
  const set = new Set();
  for (const e of L.alive(g, 'enemy')) {
    const reach = L.reachable(g, e);
    const spots = [{ x: e.x, y: e.y }].concat(
      [...reach.tiles.keys()].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }));
    for (const s of spots) {
      for (let x = 0; x < L.W; x++) for (let y = 0; y < L.H; y++) {
        const d = Math.abs(x - s.x) + Math.abs(y - s.y);
        if (d >= e.rMin && d <= e.rMax) set.add(x + ',' + y);
      }
    }
  }
  dangerCache = { sig, set };
  return set;
}

function drawBoard(now) {
  // frame
  ctx.fillStyle = 'rgba(10,6,24,.55)';
  rr(BX - 14, BY - 14, L.W * TILE + 28, L.H * TILE + 28, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.5)'; ctx.lineWidth = 2.5; ctx.stroke();
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) drawTerrain(x, y, g.terrain[y][x], now);
  if (selected && reach) {
    const danger = dangerTiles();
    for (const k of reach.tiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(87,199,255,.38)';
      rr(BX + x * TILE + 5, BY + y * TILE + 5, TILE - 10, TILE - 10, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(160,225,255,.9)'; ctx.lineWidth = 2; ctx.stroke();
      if (danger.has(k)) { // enemy can hit this tile next turn
        ctx.fillStyle = '#ff5d5d';
        ctx.beginPath(); ctx.arc(BX + x * TILE + TILE - 16, BY + y * TILE + 16, 7, 0, 7); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
  }
  for (const u of g.units) if (u.hp > 0) drawUnit(u, now);
  if (selected) {
    const [cx, cy] = tileXY(selected.x, selected.y);
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4;
    rr(BX + selected.x * TILE + 3, BY + selected.y * TILE + 3, TILE - 6, TILE - 6, 14); ctx.stroke();
    text('▼', cx, cy - 58 + Math.sin(now / 240) * 4, 22, '#ffe9a8', 'center', 900);
  }
  for (const target of targets) {
    const [cx, cy] = tileXY(target.x, target.y);
    const p = 1 + 0.08 * Math.sin(now / 160);
    ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 34 * p, 0, 7); ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.moveTo(cx + dx * 40 * p, cy - 4 + dy * 40 * p);
      ctx.lineTo(cx + dx * 48 * p, cy - 4 + dy * 48 * p);
    }
    ctx.stroke();
  }
}

function drawLangSwitch() {
  const langs = [['en', 'EN'], ['zh', '中文'], ['es', 'ES']];
  langs.forEach(([code, label], i) => {
    const x = VW - 236 + i * 74, y = 18;
    buttons.push({ id: 'lang:' + code, x, y, w: 66, h: 40 });
    ctx.fillStyle = lang === code ? '#ffb347' : 'rgba(255,255,255,.14)';
    rr(x, y, 66, 40, 12); ctx.fill();
    text(label, x + 33, y + 21, 19, lang === code ? '#3a1c00' : '#e8defc', 'center', 800);
  });
}

function drawTitle(now) {
  // hero trio preview on a mini stage
  const demo = L.newGame(0, 7);
  const keep = g; g = demo;
  ctx.save(); ctx.translate(640 - (BX + 4 * TILE) * 0.5, 168 - BY * 0.5); ctx.scale(0.5, 0.5);
  ctx.globalAlpha = 0.9; drawBoard(now); ctx.restore(); g = keep;

  ctx.save();
  ctx.shadowColor = 'rgba(255,120,71,.65)'; ctx.shadowBlur = 34;
  text(t().title, VW / 2, 92, lang === 'es' ? 64 : 78, '#ffe9a8', 'center', 900);
  ctx.restore();
  text(t().subtitle, VW / 2, 140, 25, '#cfc2f2', 'center', 600);

  // how-to card (first-screen guide)
  ctx.fillStyle = 'rgba(16,9,36,.88)'; rr(170, 452, 940, 128, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.55)'; ctx.lineWidth = 2; ctx.stroke();
  text(t().how1, VW / 2, 482, 23, '#f3ecff', 'center', 650);
  text(t().how2, VW / 2, 518, 23, '#f3ecff', 'center', 650);
  text(t().how3, VW / 2, 554, 21, '#ffd9a8', 'center', 650);

  // level select
  for (let i = 0; i < 5; i++) {
    const x = 290 + i * 148, y = 606;
    const locked = i + 1 > unlocked;
    button('level:' + i, x, y, 128, 74, `${t().level} ${i + 1}`, { disabled: locked, size: 22 });
    const s = starsByLevel[i] || 0;
    text(locked ? '🔒' : '★'.repeat(s) + '☆'.repeat(3 - s), x + 64, y + 96, 20, '#ffd166', 'center', 800);
  }
  drawLangSwitch();
}

function drawPlay(now) {
  // Level title must never run under the centered turn pill (x 500..780):
  // shrink the font until it fits the left slot (long ES names included).
  const lvTitle = `${t().level} ${g.levelIndex + 1} · ${t().lvNames[g.levelIndex]}`;
  let lvSize = 30;
  ctx.font = `850 ${lvSize}px "Segoe UI",system-ui,"Microsoft JhengHei",sans-serif`;
  while (lvSize > 16 && ctx.measureText(lvTitle).width > 448) {
    lvSize -= 2;
    ctx.font = `850 ${lvSize}px "Segoe UI",system-ui,"Microsoft JhengHei",sans-serif`;
  }
  text(lvTitle, 36, 44, lvSize, '#ffe9a8', 'left', 850);
  text(`${t().turn} ${g.turn}`, 36, 82, 22, '#cfc2f2', 'left', 700);
  const phase = anim ? t().enemyTurn : t().yourTurn;
  ctx.fillStyle = anim ? 'rgba(255,93,93,.2)' : 'rgba(87,199,255,.2)';
  rr(500, 22, 280, 48, 24); ctx.fill();
  text(phase, 640, 47, 24, anim ? '#ffb3b3' : '#bfe9ff', 'center', 800);
  drawLangSwitch();

  drawBoard(now);

  // side panel: selected unit card / hint
  ctx.fillStyle = 'rgba(16,9,36,.85)'; rr(1024, 118, 228, 330, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.4)'; ctx.lineWidth = 2; ctx.stroke();
  if (selected) {
    text(t()[selected.type], 1138, 152, 28, '#ffe9a8', 'center', 850);
    text(`${t().hp} ${selected.hp}/${selected.maxHp}`, 1138, 196, 22, '#f3ecff', 'center', 700);
    text(`${t().atk} ${selected.atk} · ${t().def} ${selected.def}`, 1138, 230, 20, '#cfc2f2', 'center', 650);
    text(`${t().move} ${selected.move} · ${t().rng} ${selected.rMin}-${selected.rMax}`, 1138, 262, 20, '#cfc2f2', 'center', 650);
    text(t().danger, 1138, 308, 15, '#ffb3b3', 'center', 650);
  } else {
    L.alive(g, 'hero').forEach((u, i) => {
      text(`${t()[u.type]}  ${t().hp} ${u.hp}/${u.maxHp}${u.acted ? '  ✓' : ''}`,
        1138, 160 + i * 44, 21, u.acted ? '#8f84b8' : '#f3ecff', 'center', 700);
    });
    text(`☠ ${L.alive(g, 'enemy').length}`, 1138, 320, 26, '#ffb3b3', 'center', 800);
  }
  button('endTurn', 1024, 468, 228, 66, t().endTurn, { size: lang === 'es' ? 21 : 25, disabled: !!anim });
  button('restart', 1024, 548, 108, 50, t().restart, { size: 19, color: '#5b4a8a', color2: '#463a6e' });
  button('menu', 1144, 548, 108, 50, t().menu, { size: 19, color: '#5b4a8a', color2: '#463a6e' });
  button('mute', 1024, 610, 228, 46, `${t().mute} ${muted ? '✕' : '♪'}`, { size: 19, color: '#5b4a8a', color2: '#463a6e' });

  // hint bar
  const hint = anim ? t().enemyTurn : !selected ? t().hintSelect
    : targets.length ? (selected.moved ? t().hintAttack : t().hintMove) : t().hintMove;
  ctx.fillStyle = 'rgba(16,9,36,.85)'; rr(272, 662, 736, 48, 24); ctx.fill();
  text(hint, 640, 687, 21, '#ffe9c9', 'center', 650);
}

function drawEnd(now) {
  drawBoard(now);
  ctx.fillStyle = 'rgba(10,5,26,.72)'; ctx.fillRect(0, 0, VW, VH);
  const won = g.winner === 'hero';
  ctx.save();
  ctx.shadowColor = won ? 'rgba(255,179,71,.8)' : 'rgba(255,93,93,.7)'; ctx.shadowBlur = 36;
  text(won ? t().win : t().lose, VW / 2, 210, 84, won ? '#ffe9a8' : '#ffb3b3', 'center', 900);
  ctx.restore();
  if (won) {
    const s = L.stars(g);
    for (let i = 0; i < 3; i++) {
      const pop = 1 + 0.12 * Math.sin(now / 300 + i);
      text(i < s ? '★' : '☆', VW / 2 + (i - 1) * 92, 300, 72 * pop, i < s ? '#ffd166' : '#5b4a8a', 'center', 900);
    }
    text(`${t().turn} ${g.turn} · ${t().heroesLeft(L.alive(g, 'hero').length)}`, VW / 2, 368, 26, '#f3ecff', 'center', 700);
  }
  const bw = 260;
  if (won && g.levelIndex < 4) button('next', VW / 2 - bw - 16, 430, bw, 68, t().next, { size: 26 });
  button('retry', won && g.levelIndex < 4 ? VW / 2 + 16 : VW / 2 - bw / 2, 430, bw, 68, t().retry,
    { size: 26, color: '#5b4a8a', color2: '#463a6e' });
  if (won) button('share', VW / 2 - 150, 522, 300, 56, t().share, { size: 22, color: '#3fae6a', color2: '#2e7d4f' });
  button('menu', VW / 2 - 110, 596, 220, 54, t().menu, { size: 22, color: '#5b4a8a', color2: '#463a6e' });
  drawLangSwitch();
}

function drawFloats(now) {
  floats = floats.filter(f => now - f.at < 1100);
  for (const f of floats) {
    const p = (now - f.at) / 1100;
    ctx.globalAlpha = 1 - p;
    text(f.str, f.x, f.y - p * 56, f.size || 34, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  particles = particles.filter(p => p.life > 0);
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.016;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (toast && now < toastUntil) {
    ctx.fillStyle = 'rgba(16,9,36,.9)'; rr(VW / 2 - 130, 84, 260, 48, 24); ctx.fill();
    text(toast, VW / 2, 109, 23, toastOk ? '#b8ffc9' : '#ffb3b3', 'center', 800);
  }
}

function render(now) {
  buttons.length = 0;
  ctx.save();
  if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.85; if (shake < 0.4) shake = 0; }
  drawBackground(now);
  if (screen === 'title') drawTitle(now);
  else if (screen === 'play') drawPlay(now);
  else drawEnd(now);
  drawFloats(now);
  ctx.restore();
  requestAnimationFrame(render);
}

// ---------- enemy turn sequencing ----------
setInterval(() => {
  if (!anim || performance.now() < anim.at) return;
  // Leaving the battle (menu) cancels a pending enemy turn: enemies must
  // never act, or jump to the result screen, from outside the play screen.
  if (screen !== 'play' || !g) { anim = null; return; }
  if (anim.kind === 'enemy') {
    const before = new Map(g.units.map(u => [u.uid, { x: u.x, y: u.y, hp: u.hp }]));
    const events = L.applyEnemyTurn(g);
    for (const ev of events) {
      if (ev.kind === 'hit' || ev.kind === 'counter') {
        const u = g.units.find(x => x.uid === ev.to);
        const [cx, cy] = tileXY(u.x, u.y);
        floats.push({ str: '-' + ev.dmg, x: cx, y: cy - 46, at: performance.now(), color: '#ff8a8a' });
        if (ev.killed) { burst(cx, cy, 26, ['#ff5d5d', '#ffb347', '#fff']); sfx('kill'); }
        else sfx('hit');
        shake = Math.max(shake, 7);
      }
    }
    anim = null;
    if (g.winner) finishGame();
  }
}, 90);

// ---------- input ----------
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VW, window.innerHeight / VH);
  cv.style.width = VW * scale + 'px'; cv.style.height = VH * scale + 'px';
}
window.addEventListener('resize', fitCanvas); fitCanvas();

function showDamage(events) {
  for (const ev of events) {
    const u = g.units.find(x => x.uid === ev.to);
    const [cx, cy] = tileXY(u.x, u.y);
    floats.push({ str: '-' + ev.dmg, x: cx, y: cy - 46, at: performance.now(), color: ev.kind === 'counter' ? '#ffd166' : '#fff' });
    if (ev.killed) { burst(cx, cy, 30, ['#ffb347', '#ff7847', '#ffe9a8']); sfx('kill'); }
  }
  shake = Math.max(shake, 6); sfx('hit');
}

function onTap(px, py) {
  for (const b of buttons) {
    if (b.disabled) continue;
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      handleButton(b.id); return;
    }
  }
  if (screen !== 'play' || anim || g.winner) return;
  const x = Math.floor((px - BX) / TILE), y = Math.floor((py - BY) / TILE);
  if (x < 0 || y < 0 || x >= L.W || y >= L.H) { deselect(); return; }
  const tapped = L.unitAt(g, x, y);

  if (selected && tapped && targets.includes(tapped)) {
    showDamage(L.attack(g, selected, tapped));
    afterHeroAction();
    return;
  }
  if (selected && reach && reach.tiles.has(x + ',' + y) && !tapped) {
    L.moveUnit(g, selected, x, y);
    sfx('move');
    reach = null;
    targets = selected.acted ? [] : L.attackTargets(g, selected);
    if (!targets.length) { selected.acted = true; afterHeroAction(); }
    return;
  }
  if (tapped && tapped.side === 'hero' && !tapped.acted) {
    if (selected === tapped) { tapped.acted = true; afterHeroAction(); }
    else select(tapped);
    return;
  }
  deselect();
}

function handleButton(id) {
  if (id.startsWith('lang:')) {
    lang = id.slice(5);
    store.set('ember-lang', lang);
    applyLang();
    sfx('select'); return;
  }
  if (id.startsWith('level:')) { startLevel(Number(id.slice(6))); sfx('turn'); return; }
  if (id === 'endTurn') endTurn();
  else if (id === 'restart' || id === 'retry') { startLevel(g.levelIndex); sfx('turn'); }
  else if (id === 'next') { startLevel(Math.min(4, g.levelIndex + 1)); sfx('turn'); }
  else if (id === 'menu') { anim = null; screen = 'title'; deselect(); }
  else if (id === 'mute') { muted = !muted; if (!muted) sfx('select'); }
  else if (id === 'share') {
    const line = t().winLine(g.levelIndex + 1, g.turn, L.stars(g));
    // Honest feedback: only claim success when the copy actually landed.
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(line)
        .then(() => showToast(t().copied, true))
        .catch(() => showToast(t().copyFail, false));
    } else showToast(t().copyFail, false);
  }
}

cv.addEventListener('pointerdown', e => {
  const rect = cv.getBoundingClientRect();
  onTap((e.clientX - rect.left) * VW / rect.width, (e.clientY - rect.top) * VH / rect.height);
});
window.addEventListener('keydown', e => {
  if (screen === 'play' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); endTurn(); }
  if (e.key === 'Escape') deselect();
});

// ---------- screenshot / test hooks ----------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === 'play' || shot === 'attack') {
  startLevel(2, 42);
  const knight = g.units.find(u => u.type === 'knight');
  L.moveUnit(g, knight, 3, 2); knight.moved = false;
  select(knight);
} else if (shot === 'win') {
  startLevel(4, 42);
  for (const u of g.units) if (u.side === 'enemy') u.hp = 0;
  g.turn = 7; g.winner = 'hero'; finishGame();
} else if (shot === 'lose') {
  startLevel(4, 42);
  for (const u of g.units) if (u.side === 'hero') u.hp = 0;
  g.turn = 6; g.winner = 'enemy'; finishGame();
} else if (params.get('level')) {
  startLevel(Math.min(4, Math.max(0, Number(params.get('level')) - 1)), Number(params.get('seed') || 42));
}
window.__ember = { L, get g() { return g; }, startLevel, select, onTap, endTurn,
  get screen() { return screen; }, get toast() { return toast; },
  setLang: c => { lang = c; applyLang(); } };
requestAnimationFrame(render);
