// Moonwell Banner — all canvas drawing: board, terrain, unit tokens, turn ribbon,
// forecast card, menus and end screens. Pure presentation; rules live in engine.js.
import { COLS, ROWS, CLASSES, MISSIONS, HELP_LINES } from './data.js';
import { terrainAt, activeUnit, living, forecast, starsFor } from './engine.js';

export const W = 1280;
export const H = 720;
export const BOARD = { x: 26, y: 96, tile: 64 };
BOARD.w = COLS * BOARD.tile;
BOARD.h = ROWS * BOARD.tile;
const PANEL_X = BOARD.x + BOARD.w + 18;

const INK = '#f4ead2';
const GOLD = '#c9a45c';
const PANEL = 'rgba(16,22,52,0.92)';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = PANEL) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,92,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, value, x, y, size = 16, color = INK, align = 'left', weight = 600, font = 'Georgia,serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function wrap(ctx, value, x, y, maxWidth, size = 15, color = INK, lineHeight = 20) {
  ctx.font = `600 ${size}px Georgia,serif`;
  const words = String(value).split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, size, color);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, size, color);
  return cy + lineHeight;
}

export function getButtons(state) {
  if (state.screen === 'menu') {
    const buttons = MISSIONS.map((m, i) => ({
      id: `mission-${i}`, x: 190 + i * 310, y: 430, w: 280, h: 118,
      label: m.title, enabled: i <= state.unlocked,
    }));
    buttons.push({ id: 'help', x: 540, y: 586, w: 200, h: 48, label: 'How to play (H)', enabled: true });
    return buttons;
  }
  if (state.screen === 'over') {
    const buttons = [];
    if (state.battle.over === 'victory' && state.battle.missionIndex < MISSIONS.length - 1) {
      buttons.push({ id: 'next', x: 430, y: 500, w: 200, h: 54, label: 'Next mission ▶', enabled: true });
    }
    buttons.push({ id: 'retry', x: state.battle.over === 'victory' && state.battle.missionIndex < 2 ? 650 : 430, y: 500, w: 200, h: 54, label: 'Replay mission', enabled: true });
    buttons.push({ id: 'menu', x: 540, y: 572, w: 200, h: 48, label: 'Campaign map', enabled: true });
    return buttons;
  }
  const unit = activeUnit(state.battle);
  const mine = unit && unit.side === 'player' && !state.busy;
  return [
    { id: 'attack', x: PANEL_X + 16, y: 402, w: 148, h: 52, label: '⚔ Attack [1]', enabled: !!mine, active: state.mode === 'attack' },
    { id: 'ability', x: PANEL_X + 176, y: 402, w: 170, h: 52, label: unit ? `✦ ${CLASSES[unit.cls].ability} [2]` : '✦ Ability [2]', enabled: !!mine && unit.cooldown === 0, active: state.mode === 'ability' },
    { id: 'wait', x: PANEL_X + 358, y: 402, w: 118, h: 52, label: 'Wait [3]', enabled: !!mine },
    { id: 'help', x: PANEL_X + 358, y: 34, w: 118, h: 40, label: 'Help [H]', enabled: true },
    { id: 'menu', x: PANEL_X + 230, y: 34, w: 118, h: 40, label: 'Map', enabled: true },
  ];
}

function drawButton(ctx, button, hoverId) {
  const hot = hoverId === button.id && button.enabled;
  rr(ctx, button.x, button.y, button.w, button.h, 10);
  ctx.fillStyle = !button.enabled ? 'rgba(70,76,105,0.55)'
    : button.active ? '#8a5a12' : hot ? '#3d4f96' : '#27356e';
  ctx.fill();
  ctx.strokeStyle = button.active ? '#ffd166' : GOLD;
  ctx.lineWidth = button.active ? 3 : 1.6;
  ctx.stroke();
  const size = button.label.length > 22 ? 15 : 17;
  text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, size,
    button.enabled ? INK : '#9aa3c4', 'center', 700, 'system-ui,sans-serif');
}

function drawBackdrop(ctx, time, showMoon = true) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b2653');
  grad.addColorStop(0.55, '#141d42');
  grad.addColorStop(1, '#0a0f2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Deterministic starfield so screenshots are stable.
  for (let i = 0; i < 90; i++) {
    const x = (i * 173 + 41) % W;
    const y = (i * 97 + 23) % 300;
    const tw = 0.35 + 0.3 * Math.sin(time / 700 + i);
    ctx.fillStyle = `rgba(255,240,200,${tw})`;
    ctx.fillRect(x, y, 2, 2);
  }
  if (!showMoon) return;
  ctx.beginPath();
  ctx.arc(1188, 58, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#f7e7bb';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1176, 50, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#1b2653';
  ctx.fill();
}

const TILE_COLORS = {
  '.': ['#3f6b4f', '#38614a'], F: ['#2c5a3e', '#275238'], H: ['#7a7a52', '#6f6f4a'],
  W: ['#2456a6', '#1f4c94'], S: ['#5b6fb8', '#5265ab'], R: ['#8a7a5c', '#7e6f54'], X: ['#5a5a66', '#4f4f5a'],
};

function drawTerrainGlyph(ctx, ch, cx, cy, tile) {
  ctx.save();
  ctx.translate(cx, cy);
  if (ch === 'F') {
    for (const [ox, s] of [[-13, 0.8], [11, 1], [0, 0.62]]) {
      ctx.fillStyle = '#173d28';
      ctx.beginPath();
      ctx.moveTo(ox, -20 * s); ctx.lineTo(ox - 13 * s, 8 * s); ctx.lineTo(ox + 13 * s, 8 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(ox - 2.5, 8 * s, 5, 9);
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(ox + 6 * s, -4 * s, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#56563c';
    ctx.beginPath();
    ctx.moveTo(-24, 16); ctx.lineTo(-4, -18); ctx.lineTo(10, 2); ctx.lineTo(18, -10); ctx.lineTo(26, 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2c8';
    ctx.beginPath(); ctx.moveTo(-11, -7); ctx.lineTo(-4, -18); ctx.lineTo(3, -6); ctx.closePath(); ctx.fill();
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(190,225,255,0.75)';
    ctx.lineWidth = 2.4;
    for (const oy of [-12, 2, 15]) {
      ctx.beginPath();
      for (let x = -24; x <= 24; x += 6) ctx.lineTo(x, oy + Math.sin(x / 7 + oy) * 2.6);
      ctx.stroke();
    }
  } else if (ch === 'S') {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 2, 17, 0, Math.PI * 2); ctx.stroke();
    text(ctx, '✦', 0, 1, 26, '#fff3c4', 'center', 700);
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(60,48,30,0.5)';
    for (const [ox, oy] of [[-14, -8], [4, 4], [16, -14], [-4, 16]]) {
      ctx.beginPath(); ctx.ellipse(ox, oy, 6, 3.4, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  void tile;
}

function drawBoard(ctx, state) {
  const { battle } = state;
  panel(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16, 'rgba(10,14,36,0.9)');
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = battle.mission.map[y][x];
      const px = BOARD.x + x * BOARD.tile;
      const py = BOARD.y + y * BOARD.tile;
      ctx.fillStyle = TILE_COLORS[ch][(x + y) % 2];
      ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
      drawTerrainGlyph(ctx, ch, px + BOARD.tile / 2, py + BOARD.tile / 2, BOARD.tile);
      ctx.strokeStyle = 'rgba(10,16,40,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, BOARD.tile - 1, BOARD.tile - 1);
    }
  }
  // Movement overlay: translucent blue, board stays readable underneath.
  if (state.mode === 'move' && state.reachable) {
    for (const tile of state.reachable.values()) {
      const px = BOARD.x + tile.x * BOARD.tile;
      const py = BOARD.y + tile.y * BOARD.tile;
      ctx.fillStyle = 'rgba(96,180,255,0.34)';
      ctx.fillRect(px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6);
      ctx.strokeStyle = 'rgba(160,215,255,0.85)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 3.5, py + 3.5, BOARD.tile - 7, BOARD.tile - 7);
      text(ctx, String(tile.cost), px + BOARD.tile - 11, py + 12, 12, '#dff2ff', 'center', 800, 'system-ui,sans-serif');
    }
  }
  // Path preview to the hovered destination.
  if (state.path && state.path.length > 1) {
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    state.path.forEach((p, i) => {
      const cx = BOARD.x + p.x * BOARD.tile + BOARD.tile / 2;
      const cy = BOARD.y + p.y * BOARD.tile + BOARD.tile / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
  }
  // Target rings for attack / ability mode.
  for (const target of state.targets || []) {
    const cx = BOARD.x + target.x * BOARD.tile + BOARD.tile / 2;
    const cy = BOARD.y + target.y * BOARD.tile + BOARD.tile / 2;
    ctx.strokeStyle = state.mode === 'ability' ? '#ffd166' : '#ff5d73';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 29, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle; ctx.fill();
  }
  const cursor = state.hover || state.cursor;
  if (cursor) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(BOARD.x + cursor.x * BOARD.tile + 2, BOARD.y + cursor.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
  }
}

function drawUnit(ctx, state, unit) {
  const c = CLASSES[unit.cls];
  const anim = state.anims.get(unit.id);
  let ox = 0, oy = 0;
  if (anim) { ox = anim.dx; oy = anim.dy; }
  const cx = BOARD.x + unit.x * BOARD.tile + BOARD.tile / 2 + ox;
  const cy = BOARD.y + unit.y * BOARD.tile + BOARD.tile / 2 + oy + Math.sin(state.time / 480 + unit.bob) * 1.6;
  const active = state.battle.activeId === unit.id;
  ctx.save();
  if (!unit.alive) ctx.globalAlpha = 0.28;
  // Shadow + side ring: gold heroes, crimson foes.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
  if (active) {
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy + 4, 30 + Math.sin(state.time / 180) * 2, 0, Math.PI * 2); ctx.stroke();
    text(ctx, '▼', cx, cy - 42, 18, '#ffe28a', 'center', 800);
  }
  // Body: a cloaked token whose hat/hood shape names the class at a glance.
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy + 24); ctx.quadraticCurveTo(cx - 19, cy - 8, cx, cy - 14);
  ctx.quadraticCurveTo(cx + 19, cy - 8, cx + 17, cy + 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = unit.flash > 0 ? '#ffffff' : c.color;
  ctx.beginPath(); ctx.arc(cx, cy - 12, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.dark;
  if (unit.cls === 'mage' || unit.cls === 'cultist') {           // pointed hat
    ctx.beginPath(); ctx.moveTo(cx - 14, cy - 18); ctx.lineTo(cx + 3, cy - 42); ctx.lineTo(cx + 15, cy - 17); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'knight' || unit.cls === 'warden') {   // crested helm / crown
    ctx.fillRect(cx - 13, cy - 27, 26, 8);
    for (const dx of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(cx + dx - 4, cy - 27); ctx.lineTo(cx + dx, cy - 38); ctx.lineTo(cx + dx + 4, cy - 27); ctx.fill(); }
  } else if (unit.cls === 'rogue' || unit.cls === 'hound') {     // fox ears
    for (const dx of [-10, 10]) { ctx.beginPath(); ctx.moveTo(cx + dx - 6, cy - 20); ctx.lineTo(cx + dx, cy - 36); ctx.lineTo(cx + dx + 7, cy - 19); ctx.fill(); }
  } else if (unit.cls === 'brute') {                             // horns
    ctx.strokeStyle = c.dark; ctx.lineWidth = 5;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * 15, cy - 22, 8, s > 0 ? 2.6 : -0.4, s > 0 ? 5.4 : 2.2, s < 0); ctx.stroke(); }
  } else if (unit.cls === 'cleric') {                            // halo
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, cy - 30, 12, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  } else {                                                        // hood peak
    ctx.beginPath(); ctx.moveTo(cx - 14, cy - 16); ctx.quadraticCurveTo(cx, cy - 38, cx + 14, cy - 16); ctx.closePath(); ctx.fill();
  }
  text(ctx, c.icon, cx, cy + 9, 24, '#fff8e6', 'center', 800);
  ctx.strokeStyle = unit.side === 'player' ? '#ffd166' : '#ff5d73';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy + 4, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Name + HP bar.
  text(ctx, unit.name, cx, cy + 38, 12.5, '#ffffff', 'center', 800, 'system-ui,sans-serif');
  const bw = 46;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - bw / 2, cy + 45, bw, 6);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.45 ? '#7fd08a' : unit.hp / unit.maxHp > 0.22 ? '#ffd166' : '#ff5d73';
  ctx.fillRect(cx - bw / 2, cy + 45, bw * Math.max(0, unit.hp / unit.maxHp), 6);
  if (unit.poison > 0) text(ctx, '☠', cx + 24, cy - 22, 15, '#9be15d', 'center', 800);
  if (unit.stunned) text(ctx, '✸', cx - 24, cy - 22, 16, '#ffe28a', 'center', 800);
}

function drawTurnRibbon(ctx, state) {
  const { battle } = state;
  text(ctx, 'TURN ORDER', 26, 30, 15, GOLD, 'left', 800, 'system-ui,sans-serif');
  const order = [battle.activeId, ...battle.queue]
    .map((id) => battle.units.find((u) => u.id === id))
    .filter((u) => u && u.alive)
    .slice(0, 11);
  order.forEach((unit, i) => {
    const x = 138 + i * 56;
    const c = CLASSES[unit.cls];
    rr(ctx, x, 12, 50, 52, 9);
    ctx.fillStyle = i === 0 ? '#8a5a12' : unit.side === 'player' ? 'rgba(39,53,110,0.95)' : 'rgba(94,28,44,0.95)';
    ctx.fill();
    ctx.strokeStyle = i === 0 ? '#ffe28a' : unit.side === 'player' ? '#ffd166' : '#ff8a9a';
    ctx.lineWidth = i === 0 ? 3 : 1.4;
    ctx.stroke();
    text(ctx, c.icon, x + 25, 31, 22, c.color, 'center', 800);
    text(ctx, unit.name.slice(0, 6), x + 25, 52, 10.5, INK, 'center', 700, 'system-ui,sans-serif');
    if (i < order.length - 1) text(ctx, '›', x + 53, 38, 18, GOLD, 'center', 800);
  });
}

function statLine(ctx, label, value, x, y) {
  text(ctx, label, x, y, 14, '#b9c2e8', 'left', 700, 'system-ui,sans-serif');
  text(ctx, value, x + 118, y, 15, INK, 'left', 800, 'system-ui,sans-serif');
}

function drawSidePanel(ctx, state) {
  const { battle } = state;
  const x = PANEL_X;
  const w = W - PANEL_X - 22;
  panel(ctx, x, 88, w, 520);
  text(ctx, battle.mission.title, x + 18, 116, 23, '#ffe9a8', 'left', 800);
  wrap(ctx, battle.mission.objective, x + 18, 142, w - 36, 15, '#d8def5', 19);
  text(ctx, `Round ${battle.round}   ·   Heroes ${living(battle, 'player').length}   ·   Foes ${living(battle, 'enemy').length}`,
    x + 18, 176, 15, GOLD, 'left', 800, 'system-ui,sans-serif');

  const unit = activeUnit(battle);
  if (unit) {
    const c = CLASSES[unit.cls];
    rr(ctx, x + 14, 194, w - 28, 128, 10);
    ctx.fillStyle = unit.side === 'player' ? 'rgba(58,72,140,0.55)' : 'rgba(110,34,52,0.55)';
    ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `${c.icon} ${unit.name}`, x + 30, 220, 24, c.color, 'left', 800);
    text(ctx, c.label, x + 30, 246, 15, '#d8def5', 'left', 600);
    statLine(ctx, 'HP', `${unit.hp} / ${unit.maxHp}`, x + 30, 274);
    statLine(ctx, 'Move / Range', `${unit.move} / ${unit.minR}–${unit.maxR}`, x + 30, 298);
    statLine(ctx, 'Atk / Def', `${unit.atk} / ${unit.def}`, x + 252, 274);
    statLine(ctx, 'Speed', String(unit.spd), x + 252, 298);
    const ground = terrainAt(battle, unit.x, unit.y);
    text(ctx, `Ground: ${ground.name}${ground.def ? ` (+${ground.def} def)` : ''}${ground.avoid ? `, +${ground.avoid} avoid` : ''}`,
      x + w - 30, 220, 13.5, '#b9c2e8', 'right', 700, 'system-ui,sans-serif');
    text(ctx, unit.cooldown > 0 ? `✦ ${c.ability} recharging (${unit.cooldown})` : `✦ ${c.ability} ready`,
      x + w - 30, 246, 14, unit.cooldown > 0 ? '#9aa3c4' : '#ffe28a', 'right', 800, 'system-ui,sans-serif');
  }

  // Forecast card when hovering a legal target, else the current instruction.
  const target = state.forecastTarget;
  if (unit && target) {
    const f = forecast(battle, unit, target, state.mode === 'ability');
    rr(ctx, x + 14, 330, w - 28, 62, 10);
    ctx.fillStyle = 'rgba(122,32,48,0.72)'; ctx.fill();
    ctx.strokeStyle = '#ff8a9a'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `⚔ ${unit.name} → ${target.name} (${target.hp} HP)`, x + 30, 350, 17, '#ffd9de', 'left', 800, 'system-ui,sans-serif');
    text(ctx, `${f.damage} dmg · ${f.hitChance}% hit · ${f.critChance}% crit${f.damage >= target.hp ? ' · LETHAL' : ''} · counter ${state.mode !== 'ability' && f.canCounter ? `${f.counterDamage} dmg` : 'none'}`,
      x + 30, 376, 15.5, INK, 'left', 700, 'system-ui,sans-serif');
  } else {
    wrap(ctx, state.instruction, x + 18, 342, w - 36, 16, '#ffe9a8', 21);
  }

  for (const button of getButtons(state).filter((b) => b.y > 100)) drawButton(ctx, button, state.hoverButton);

  text(ctx, 'BATTLE LOG', x + 18, 482, 13, GOLD, 'left', 800, 'system-ui,sans-serif');
  battle.log.slice(0, 5).forEach((line, i) => {
    wrap(ctx, `• ${line}`, x + 18, 504 + i * 21, w - 36, 13.5, i === 0 ? INK : '#aeb8dd', 17);
  });
}

function drawBottomBar(ctx, state) {
  panel(ctx, 26, 624, BOARD.w, 78);
  const { battle } = state;
  text(ctx, battle.mission.intro, 44, 648, 16.5, '#e8ddba', 'left', 600);
  text(ctx, 'Blue = move range · Red ring = weapon range · Forest +2 def · Hill +1 reach · Shrine ✦ heals',
    44, 678, 14.5, '#aeb8dd', 'left', 600, 'system-ui,sans-serif');
  panel(ctx, PANEL_X, 624, W - PANEL_X - 22, 78);
  text(ctx, state.muted ? '♪ Sound off [M]' : '♪ Sound on [M]', PANEL_X + 18, 648, 15, GOLD, 'left', 800, 'system-ui,sans-serif');
  text(ctx, 'Tab: next hero · Esc: cancel · Space: wait', PANEL_X + 18, 678, 14.5, '#aeb8dd', 'left', 600, 'system-ui,sans-serif');
}

function drawFloats(ctx, state) {
  for (const f of state.floats) {
    const cx = BOARD.x + f.x * BOARD.tile + BOARD.tile / 2;
    const cy = BOARD.y + f.y * BOARD.tile + 6 - f.age * 0.055;
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
    text(ctx, f.text, cx, cy, 21, f.color, 'center', 900, 'system-ui,sans-serif');
    ctx.globalAlpha = 1;
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / 650);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawMenu(ctx, state) {
  text(ctx, '✦  MOONWELL BANNER  ✦', W / 2, 118, 58, '#ffe9a8', 'center', 900);
  text(ctx, 'A turn-based tactics tale of lanterns, pines and black water', W / 2, 168, 21, '#d8def5', 'center', 600);
  text(ctx, 'Five heroes. Three maps. One drowned crown to break.', W / 2, 202, 18, GOLD, 'center', 700);
  // Hero roster strip.
  const heroes = ['knight', 'archer', 'mage', 'cleric', 'rogue'];
  heroes.forEach((cls, i) => {
    const c = CLASSES[cls];
    const x = 250 + i * 162;
    panel(ctx, x - 72, 238, 144, 132);
    text(ctx, c.icon, x, 282, 46, c.color, 'center', 800);
    const words = c.label.split(' ');
    text(ctx, words.slice(0, -1).join(' ') || words[0], x, 322, 14.5, INK, 'center', 800, 'system-ui,sans-serif');
    text(ctx, words[words.length - 1], x, 342, 14.5, INK, 'center', 800, 'system-ui,sans-serif');
    text(ctx, `move ${c.move} · range ${c.minR}–${c.maxR}`, x, 360, 12, '#aeb8dd', 'center', 700, 'system-ui,sans-serif');
  });
  text(ctx, 'CHOOSE A MISSION', W / 2, 404, 16, GOLD, 'center', 800, 'system-ui,sans-serif');
  for (const button of getButtons(state)) {
    if (button.id.startsWith('mission-')) {
      const i = Number(button.id.split('-')[1]);
      const m = MISSIONS[i];
      rr(ctx, button.x, button.y, button.w, button.h, 12);
      ctx.fillStyle = button.enabled ? (state.hoverButton === button.id ? '#3d4f96' : '#27356e') : 'rgba(60,66,95,0.6)';
      ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
      text(ctx, m.title, button.x + button.w / 2, button.y + 30, 18, button.enabled ? '#ffe9a8' : '#9aa3c4', 'center', 800);
      wrap(ctx, button.enabled ? m.objective : 'Clear the previous mission to unlock.', button.x + 22, button.y + 62, button.w - 44, 14, '#d8def5', 18);
      if (state.stars[i]) text(ctx, '★'.repeat(state.stars[i]) + '☆'.repeat(3 - state.stars[i]), button.x + button.w / 2, button.y + 102, 17, '#ffd166', 'center', 800);
    } else drawButton(ctx, button, state.hoverButton);
  }
}

function drawOver(ctx, state) {
  const { battle } = state;
  ctx.fillStyle = 'rgba(6,9,26,0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 330, 150, 620, 300, 'rgba(16,22,52,0.97)');
  const won = battle.over === 'victory';
  text(ctx, won ? '✦ VICTORY ✦' : 'THE BANNER FALLS', W / 2, 212, 46, won ? '#ffe9a8' : '#ff8a9a', 'center', 900);
  if (won) text(ctx, '★'.repeat(starsFor(battle)) + '☆'.repeat(3 - starsFor(battle)), W / 2, 262, 36, '#ffd166', 'center', 800);
  wrap(ctx, won
    ? (battle.missionIndex === MISSIONS.length - 1
      ? 'The Warden sinks, the well clears, and every lantern on the road burns again. The Moonwell is free!'
      : `${battle.mission.title} is clear. The lanterns burn a little brighter tonight.`)
    : 'The last hero falls and the black water closes over the road. Raise the banner and try again.',
  400, 306, 480, 17, '#d8def5', 23);
  text(ctx, `Rounds ${battle.round} · Foes defeated ${battle.kills} · Heroes fallen ${battle.losses}`,
    W / 2, 404, 16, GOLD, 'center', 800, 'system-ui,sans-serif');
  for (const button of getButtons(state)) drawButton(ctx, button, state.hoverButton);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(6,9,26,0.78)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 300, 120, 680, 470, 'rgba(16,22,52,0.98)');
  text(ctx, 'HOW TO PLAY', W / 2, 162, 32, '#ffe9a8', 'center', 900);
  HELP_LINES.forEach((line, i) => wrap(ctx, `•  ${line}`, 350, 212 + i * 42, 580, 16.5, '#e8ddba', 21));
  text(ctx, 'Mouse or WASD + Enter to command · 1 attack · 2 ability · 3/Space wait · Esc cancel · H close',
    W / 2, 540, 14.5, GOLD, 'center', 800, 'system-ui,sans-serif');
  void state;
}

export function drawScene(ctx, state) {
  drawBackdrop(ctx, state.time, state.screen === 'menu');
  if (state.screen === 'menu') {
    drawMenu(ctx, state);
  } else {
    drawTurnRibbon(ctx, state);
    for (const button of getButtons(state).filter((b) => b.y < 100)) drawButton(ctx, button, state.hoverButton);
    drawBoard(ctx, state);
    const sorted = [...state.battle.units].sort((a, b) => a.y - b.y);
    for (const unit of sorted) if (unit.alive) drawUnit(ctx, state, unit);
    drawFloats(ctx, state);
    drawSidePanel(ctx, state);
    drawBottomBar(ctx, state);
    if (state.screen === 'over') drawOver(ctx, state);
  }
  if (state.help) drawHelp(ctx, state);
}
