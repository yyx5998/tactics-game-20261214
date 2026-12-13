// Moonwell Banner — game shell: input, turn sequencing, enemy animation and shot staging.
import { COLS, ROWS, CLASSES } from './data.js';
import {
  makeBattle, beginRound, nextTurn, activeUnit, reachableTiles, pathTo, targetsInRange,
  resolveAttack, resolveHeal, unitAt, checkEnd, starsFor, key, dist,
} from './engine.js';
import { planEnemyTurn } from './ai.js';
import { drawScene, getButtons, BOARD, W, H } from './render.js';
import { playSound, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem('moonwell-banner') || '{}');
    return { unlocked: Math.min(2, raw.unlocked || 0), stars: Array.isArray(raw.stars) ? raw.stars : [0, 0, 0] };
  } catch { return { unlocked: 0, stars: [0, 0, 0] }; }
}

const progress = loadProgress();
const state = {
  screen: 'menu', battle: null, mode: 'move', reachable: null, targets: [], path: null,
  cursor: { x: 1, y: 3 }, hover: null, hoverButton: null, forecastTarget: null,
  instruction: '', floats: [], particles: [], anims: new Map(), busy: false,
  help: false, muted: false, time: 0, unlocked: progress.unlocked, stars: progress.stars,
};

function saveProgress() {
  try { localStorage.setItem('moonwell-banner', JSON.stringify({ unlocked: state.unlocked, stars: state.stars })); } catch { /* private mode */ }
}

function emit(events) {
  for (const event of events || []) {
    if (event.type === 'float') state.floats.push({ x: event.x, y: event.y, text: event.text, color: event.color, age: 0 });
    if (event.type === 'burst') {
      const cx = BOARD.x + event.x * BOARD.tile + BOARD.tile / 2;
      const cy = BOARD.y + event.y * BOARD.tile + BOARD.tile / 2;
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        state.particles.push({ x: cx, y: cy, vx: Math.cos(angle) * (0.6 + (i % 5) * 0.35), vy: Math.sin(angle) * (0.6 + (i % 5) * 0.35) - 0.4, r: 2.6, color: event.color, age: 0 });
      }
    }
    if (event.type === 'lunge') {
      state.anims.set(event.id, { dx: Math.sign(event.tx - (unitById(event.id)?.x ?? event.tx)) * 14, dy: Math.sign(event.ty - (unitById(event.id)?.y ?? event.ty)) * 10, age: 0 });
    }
    if (event.type === 'sound') playSound(event.name);
  }
}

const unitById = (id) => state.battle?.units.find((u) => u.id === id) || null;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function refreshPlayerOptions() {
  const unit = activeUnit(state.battle);
  state.forecastTarget = null;
  state.path = null;
  if (!unit || unit.side !== 'player') { state.reachable = null; state.targets = []; return; }
  state.reachable = unit.moved ? new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]])
    : reachableTiles(state.battle, unit);
  state.targets = targetsInRange(state.battle, unit, unit, state.mode === 'ability');
  const c = CLASSES[unit.cls];
  state.instruction = state.mode === 'ability'
    ? `${unit.name}: choose a target for ${c.ability}. ${c.abilityText}`
    : state.mode === 'attack'
      ? `${unit.name}: click a red-ringed foe to attack (range ${unit.minR}–${unit.maxR}). Hover for the forecast.`
      : unit.moved
        ? `${unit.name} has moved. Attack [1], use ${c.ability} [2], or Wait [3].`
        : `${unit.name}'s turn — click a blue tile to move (move ${unit.move}), or a red-ringed foe to attack now.`;
  state.cursor = { x: unit.x, y: unit.y };
}

function startMission(index, seed = (Date.now() % 100000) + index * 7919) {
  state.battle = makeBattle(index, mulberry32(seed));
  state.screen = 'battle';
  state.mode = 'move';
  state.floats = []; state.particles = []; state.anims.clear();
  beginRound(state.battle);
  emit(nextTurn(state.battle));
  afterTurnStart();
}

function afterTurnStart() {
  const unit = activeUnit(state.battle);
  if (!unit || checkEnd(state.battle)) { finishBattle(); return; }
  if (unit.side === 'enemy') {
    state.instruction = `${unit.name} (${CLASSES[unit.cls].label}) is moving…`;
    state.reachable = null; state.targets = [];
    if (!state.shotMode) runEnemyTurn(unit);
  } else {
    state.mode = 'move';
    playSound('turn');
    refreshPlayerOptions();
  }
}

async function runEnemyTurn(unit) {
  const battle = state.battle;
  state.busy = true;
  await wait(620);
  if (state.battle !== battle || !unit.alive) { state.busy = false; return; }
  const plan = planEnemyTurn(battle, unit);
  if (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) {
    const tiles = reachableTiles(battle, unit);
    const path = pathTo(tiles, plan.moveTo.x, plan.moveTo.y);
    for (const step of path.slice(1)) {
      unit.x = step.x; unit.y = step.y;
      playSound('move');
      await wait(150);
      if (state.battle !== battle) { state.busy = false; return; }
    }
    battle.log.unshift(`${unit.name} advances to ${plan.moveTo.x + 1},${plan.moveTo.y + 1}.`);
  }
  unit.moved = true;
  if (plan.target && plan.target.alive) {
    await wait(320);
    if (plan.ability) playSound('ability');
    emit(resolveAttack(battle, unit, plan.target, plan.ability));
    await wait(720);
  } else {
    battle.log.unshift(`${unit.name} holds position.`);
    await wait(320);
  }
  state.busy = false;
  if (state.battle === battle) endTurn();
}

function endTurn() {
  if (checkEnd(state.battle)) { finishBattle(); return; }
  emit(nextTurn(state.battle));
  afterTurnStart();
}

function finishBattle() {
  const battle = state.battle;
  if (!battle || !battle.over) return;
  state.screen = 'over';
  state.busy = false;
  state.targets = []; state.reachable = null;
  if (battle.over === 'victory') {
    playSound('victory');
    state.stars[battle.missionIndex] = Math.max(state.stars[battle.missionIndex] || 0, starsFor(battle));
    state.unlocked = Math.max(state.unlocked, Math.min(2, battle.missionIndex + 1));
    saveProgress();
  } else playSound('defeat');
}

/** Rogue's Venom Step: after striking, slip to the safest tile within 2 steps. */
function rogueSlip(unit, foe) {
  const tiles = reachableTiles(state.battle, { ...unit, move: 2 });
  let best = null;
  for (const tile of tiles.values()) {
    const score = dist(tile, foe) * 10 - tile.cost;
    if (!best || score > best.score) best = { ...tile, score };
  }
  if (best && (best.x !== unit.x || best.y !== unit.y)) {
    unit.x = best.x; unit.y = best.y;
    state.battle.log.unshift(`${unit.name} slips away into the lantern-light.`);
  }
}

async function playerAction(target, ability) {
  const unit = activeUnit(state.battle);
  if (!unit || state.busy) return;
  state.busy = true;
  if (ability) playSound('ability');
  if (ability && unit.cls === 'cleric') emit(resolveHeal(state.battle, unit, target));
  else {
    emit(resolveAttack(state.battle, unit, target, ability));
    if (ability && unit.cls === 'rogue' && unit.alive) rogueSlip(unit, target);
  }
  state.targets = []; state.reachable = null; state.forecastTarget = null;
  await wait(760);
  state.busy = false;
  endTurn();
}

async function playerMove(tile) {
  const unit = activeUnit(state.battle);
  if (!unit || state.busy || unit.moved) return;
  const path = pathTo(state.reachable, tile.x, tile.y);
  state.busy = true;
  state.path = null;
  for (const step of path.slice(1)) {
    unit.x = step.x; unit.y = step.y;
    playSound('move');
    await wait(130);
  }
  unit.moved = true;
  state.busy = false;
  state.mode = targetsInRange(state.battle, unit).length ? 'attack' : 'move';
  refreshPlayerOptions();
}

function setMode(mode) {
  const unit = activeUnit(state.battle);
  if (!unit || unit.side !== 'player' || state.busy) return;
  if (mode === 'ability' && unit.cooldown > 0) {
    state.instruction = `${CLASSES[unit.cls].ability} is recharging (${unit.cooldown} turns).`;
    return;
  }
  state.mode = mode;
  playSound('select');
  refreshPlayerOptions();
}

function playerWait() {
  const unit = activeUnit(state.battle);
  if (!unit || unit.side !== 'player' || state.busy) return;
  state.battle.log.unshift(`${unit.name} waits, watching the lanterns.`);
  endTurn();
}

function activateTile(x, y) {
  const unit = activeUnit(state.battle);
  if (!unit || unit.side !== 'player' || state.busy || state.screen !== 'battle') return;
  const occupant = unitAt(state.battle, x, y);
  const target = state.targets.find((t) => t.x === x && t.y === y);
  if (target && (state.mode === 'attack' || state.mode === 'ability' || occupant?.side === 'enemy')) {
    playerAction(target, state.mode === 'ability');
    return;
  }
  if (state.mode === 'ability' && target) { playerAction(target, true); return; }
  if (!unit.moved && state.reachable?.has(key(x, y))) {
    if (x === unit.x && y === unit.y) { unit.moved = true; state.mode = 'attack'; refreshPlayerOptions(); }
    else playerMove({ x, y });
    return;
  }
  if (occupant && occupant.side === 'enemy') {
    state.instruction = `${occupant.name} is out of ${unit.name}'s range (${unit.minR}–${unit.maxR}). Move closer, or press 1 after moving.`;
  }
}

function pressButton(id) {
  if (id === 'help') { state.help = !state.help; return; }
  if (id === 'menu') { state.screen = 'menu'; state.busy = false; return; }
  if (id.startsWith('mission-')) { startMission(Number(id.split('-')[1])); return; }
  if (id === 'next') { startMission(state.battle.missionIndex + 1); return; }
  if (id === 'retry') { startMission(state.battle.missionIndex); return; }
  if (id === 'attack') setMode(state.mode === 'attack' ? 'move' : 'attack');
  if (id === 'ability') setMode(state.mode === 'ability' ? 'move' : 'ability');
  if (id === 'wait') playerWait();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * (W / rect.width), y: (event.clientY - rect.top) * (H / rect.height) };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  const button = getButtons(state).find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  state.hoverButton = button?.id || null;
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  state.hover = tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
  if (state.hover && state.screen === 'battle') {
    state.cursor = { ...state.hover };
    state.forecastTarget = state.targets.find((t) => t.x === tx && t.y === ty && t.side === 'enemy') || null;
    const unit = activeUnit(state.battle);
    state.path = unit && !unit.moved && state.reachable?.has(key(tx, ty))
      ? pathTo(state.reachable, tx, ty) : null;
  }
});

canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPoint(event);
  if (state.help) { state.help = false; return; }
  const button = getButtons(state).find((b) => b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (button) { playSound('select'); pressButton(button.id); return; }
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) activateTile(tx, ty);
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'h') { state.help = !state.help; return; }
  if (k === 'm') { state.muted = !isMuted(); setMuted(state.muted); return; }
  if (state.help) { if (k === 'escape') state.help = false; return; }
  if (state.screen === 'menu') {
    if (['1', '2', '3'].includes(k) && Number(k) - 1 <= state.unlocked) startMission(Number(k) - 1);
    return;
  }
  if (state.screen === 'over') {
    if (k === 'enter' && state.battle.over === 'victory' && state.battle.missionIndex < 2) startMission(state.battle.missionIndex + 1);
    if (k === 'r') startMission(state.battle.missionIndex);
    if (k === 'escape') state.screen = 'menu';
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[k][0]));
    state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[k][1]));
    state.hover = { ...state.cursor };
    state.forecastTarget = state.targets.find((t) => t.x === state.cursor.x && t.y === state.cursor.y && t.side === 'enemy') || null;
    event.preventDefault();
    return;
  }
  if (k === 'enter' || k === ' ') {
    if (k === ' ' && state.mode === 'move' && activeUnit(state.battle)?.moved) playerWait();
    else activateTile(state.cursor.x, state.cursor.y);
    event.preventDefault();
    return;
  }
  if (k === '1') setMode('attack');
  if (k === '2') setMode('ability');
  if (k === '3') playerWait();
  if (k === 'escape') setMode('move');
  if (k === 'tab') {
    // Jump the cursor to the next hero so keyboard players can survey the squad.
    const heroes = state.battle.units.filter((u) => u.alive && u.side === 'player');
    const idx = heroes.findIndex((u) => u.x === state.cursor.x && u.y === state.cursor.y);
    const next = heroes[(idx + 1) % heroes.length];
    if (next) state.cursor = { x: next.x, y: next.y };
    event.preventDefault();
  }
});

// --- Screenshot staging (?shot=...): real game states, arranged deterministically. ---
function stageShot(name) {
  state.shotMode = true;
  if (name === 'cover') { state.screen = 'menu'; state.unlocked = 2; state.stars = [3, 2, 0]; return; }
  if (name === 'battle') {
    startMission(0, 4242);
    const byName = (n) => state.battle.units.find((u) => u.name === n);
    Object.assign(byName('Bram'), { x: 4, y: 3 });
    Object.assign(byName('Wren'), { x: 3, y: 2 });
    Object.assign(byName('Sella'), { x: 3, y: 5 });
    Object.assign(byName('Odile'), { x: 2, y: 4 });
    Object.assign(byName('Fenn'), { x: 5, y: 4 });
    Object.assign(byName('Ghor'), { x: 7, y: 3, hp: 27 });
    Object.assign(byName('Snarl'), { x: 7, y: 5, hp: 15 });
    Object.assign(byName('Vex'), { x: 8, y: 4 });
    state.battle.round = 3;
    state.battle.queue = state.battle.units.filter((u) => u.alive && u.name !== 'Bram')
      .sort((a, b) => b.spd - a.spd).map((u) => u.id);
    state.battle.activeId = byName('Bram').id;
    state.battle.log = ['Wren hits Pell for 8.', 'Snarl bites Fenn for 6.', 'Odile mends Bram for 14 HP.', '— Round 3 —'];
    state.mode = 'move';
    refreshPlayerOptions();
    state.hover = { x: 6, y: 3 };
    state.cursor = { x: 6, y: 3 };
    state.path = pathTo(state.reachable, 6, 3);
    return;
  }
  if (name === 'ability') {
    startMission(2, 777);
    const byName = (n) => state.battle.units.find((u) => u.name === n);
    Object.assign(byName('Sella'), { x: 5, y: 4 });
    Object.assign(byName('Bram'), { x: 4, y: 4, hp: 21 });
    Object.assign(byName('Wren'), { x: 3, y: 6 });
    Object.assign(byName('Odile'), { x: 5, y: 6 });
    Object.assign(byName('Fenn'), { x: 6, y: 4 });
    Object.assign(byName('Warden'), { hp: 39 });
    state.battle.round = 4;
    state.battle.queue = state.battle.units.filter((u) => u.alive && u.name !== 'Sella')
      .sort((a, b) => b.spd - a.spd).map((u) => u.id);
    state.battle.activeId = byName('Sella').id;
    state.battle.log = ['The Warden uses Tide Verdict on Bram for 9.', 'Fenn poisons Vex.', '— Round 4 —'];
    state.mode = 'ability';
    refreshPlayerOptions();
    state.forecastTarget = byName('Warden');
    state.hover = { x: 5, y: 3 };
    state.cursor = { x: 5, y: 3 };
    return;
  }
  if (name === 'victory') {
    startMission(2, 999);
    for (const u of state.battle.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    state.battle.kills = 8; state.battle.round = 6; state.battle.over = 'victory';
    state.stars = [3, 3, 3]; state.unlocked = 2;
    finishBattle();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  state.time = now;
  for (const f of state.floats) f.age += dt;
  state.floats = state.floats.filter((f) => f.age < 1150);
  for (const p of state.particles) { p.age += dt; p.x += p.vx * dt * 0.12; p.y += p.vy * dt * 0.12; p.vy += dt * 0.004; }
  state.particles = state.particles.filter((p) => p.age < 680);
  for (const [id, anim] of state.anims) {
    anim.age += dt;
    anim.dx *= 0.86; anim.dy *= 0.86;
    if (anim.age > 420) state.anims.delete(id);
  }
  for (const u of state.battle?.units || []) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 260);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  document.body.style.padding = '0';
  document.getElementById('hint').style.display = 'none';
  document.getElementById('stage').style.width = '1280px';
  canvas.style.border = 'none';
  canvas.style.borderRadius = '0';
  stageShot(shot);
}
requestAnimationFrame(frame);
