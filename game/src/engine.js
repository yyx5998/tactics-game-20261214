// Moonwell Banner — battle rules: movement, ranges, forecasts, abilities and turn flow.
import { COLS, ROWS, TERRAIN, CLASSES, MISSIONS } from './data.js';

let nextId = 1;
export const key = (x, y) => `${x},${y}`;
export const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function makeBattle(missionIndex, rng) {
  const mission = MISSIONS[missionIndex];
  const units = mission.units.map((spec) => {
    const c = CLASSES[spec.cls];
    return {
      id: nextId++, cls: spec.cls, name: spec.name, side: spec.side, x: spec.x, y: spec.y,
      hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move, minR: c.minR, maxR: c.maxR,
      spd: c.spd, hit: c.hit, cooldown: 0, poison: 0, stunned: false, alive: true,
      acted: false, moved: false, flash: 0, bob: rng() * Math.PI * 2,
    };
  });
  return {
    missionIndex, mission, units, round: 1, queue: [], activeId: null,
    log: [`${mission.title} — ${mission.objective}`], over: null, rng,
    kills: 0, losses: 0, startedAt: Date.now(),
  };
}

export const terrainAt = (battle, x, y) => TERRAIN[battle.mission.map[y][x]] || TERRAIN['.'];
export const unitAt = (battle, x, y) => battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const activeUnit = (battle) => battle.units.find((u) => u.id === battle.activeId) || null;
export const living = (battle, side) => battle.units.filter((u) => u.alive && u.side === side);

/** Dijkstra over terrain costs; allies may be passed, enemies block, nobody may stop on a unit. */
export function reachableTiles(battle, unit) {
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inside(x, y)) continue;
      const terrain = terrainAt(battle, x, y);
      if (terrain.blocked) continue;
      const occupant = unitAt(battle, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.cost;
      if (cost > unit.move) continue;
      const old = best.get(key(x, y));
      if (!old || cost < old.cost) {
        best.set(key(x, y), { x, y, cost, from: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  for (const [k, tile] of best) {
    const occupant = unitAt(battle, tile.x, tile.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

export function pathTo(tiles, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && tiles.has(k)) {
    const tile = tiles.get(k);
    path.unshift({ x: tile.x, y: tile.y });
    k = tile.from;
  }
  return path;
}

/** Hills stretch a ranged weapon by one tile; melee never stretches. */
export function rangeOf(battle, unit, from = unit) {
  const bonus = unit.maxR > 1 && terrainAt(battle, from.x, from.y).high ? 1 : 0;
  return { min: unit.minR, max: unit.maxR + bonus };
}

export function targetsInRange(battle, unit, from = unit, ability = false) {
  let { min, max } = rangeOf(battle, unit, from);
  if (ability && unit.cls === 'archer') { min = 2; max = 4; }
  if (ability && unit.cls === 'cleric') {
    return living(battle, unit.side).filter((u) => u.id !== unit.id && dist(from, u) <= 3 && u.hp < u.maxHp);
  }
  return living(battle, unit.side === 'player' ? 'enemy' : 'player')
    .filter((u) => { const d = dist(from, u); return d >= min && d <= max; });
}

export function forecast(battle, attacker, defender, ability = false) {
  const ground = terrainAt(battle, defender.x, defender.y);
  const pierce = ability && attacker.cls === 'archer';
  const terrainDef = pierce ? 0 : ground.def;
  let power = attacker.atk + (ability ? 4 : 0);
  if (attacker.cls === 'rogue' && ability) power += 2;
  const damage = Math.max(1, power - defender.def - terrainDef);
  const hitChance = Math.max(35, Math.min(100, attacker.hit - ground.avoid + (ability ? 6 : 0)));
  const critChance = attacker.cls === 'rogue' ? 22 : 10;
  const counterRange = rangeOf(battle, defender);
  const gap = dist(attacker, defender);
  const canCounter = defender.alive && gap >= counterRange.min && gap <= counterRange.max;
  const counterDamage = canCounter
    ? Math.max(1, defender.atk - attacker.def - terrainAt(battle, attacker.x, attacker.y).def) : 0;
  return { damage, hitChance, critChance, canCounter, counterDamage, terrainName: ground.name };
}

function pushFloat(events, unit, text, color) {
  events.push({ type: 'float', x: unit.x, y: unit.y, text, color });
}

export function applyDamage(battle, target, amount, events, label) {
  target.hp = Math.max(0, target.hp - amount);
  target.flash = 1;
  pushFloat(events, target, `-${amount}${label ? ` ${label}` : ''}`, '#ffd166');
  events.push({ type: 'burst', x: target.x, y: target.y, color: '#ff8a5c' });
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    if (target.side === 'enemy') battle.kills++; else battle.losses++;
    battle.log.unshift(`${target.name} falls!`);
    pushFloat(events, target, 'FALLEN', '#ff5d73');
  }
}

/** Resolve one attack (or hero ability) and any counterattack. Returns animation events. */
export function resolveAttack(battle, attacker, defender, ability = false) {
  const events = [{ type: 'lunge', id: attacker.id, tx: defender.x, ty: defender.y }];
  const f = forecast(battle, attacker, defender, ability);
  const roll = battle.rng() * 100;
  if (roll > f.hitChance) {
    battle.log.unshift(`${attacker.name} attacks ${defender.name} — misses (${f.hitChance}% hit, ${f.terrainName}).`);
    pushFloat(events, defender, 'MISS', '#cfe3ff');
    events.push({ type: 'sound', name: 'miss' });
  } else {
    const crit = battle.rng() * 100 < f.critChance;
    const damage = crit ? Math.round(f.damage * 1.6) : f.damage;
    battle.log.unshift(`${attacker.name} ${ability ? `uses ${CLASSES[attacker.cls].ability} on` : 'hits'} ${defender.name} for ${damage}${crit ? ' — CRITICAL!' : ''}.`);
    applyDamage(battle, defender, damage, events, crit ? 'CRIT' : '');
    events.push({ type: 'sound', name: crit ? 'crit' : 'hit' });
    if (ability && attacker.cls === 'knight' && defender.alive && battle.rng() < 0.75) {
      defender.stunned = true;
      battle.log.unshift(`${defender.name} is stunned and will lose a turn.`);
      pushFloat(events, defender, 'STUNNED', '#ffe28a');
    }
    if (ability && attacker.cls === 'rogue' && defender.alive) {
      defender.poison = 2;
      pushFloat(events, defender, 'POISONED', '#9be15d');
    }
    if (ability && attacker.cls === 'mage') {
      for (const other of battle.units.filter((u) => u.alive && u.side !== attacker.side && u.id !== defender.id && dist(u, defender) === 1)) {
        battle.log.unshift(`Moon Nova splashes ${other.name} for 5.`);
        applyDamage(battle, other, 5, events, 'splash');
      }
    }
  }
  if (defender.alive && f.canCounter && !ability) {
    const counterRoll = battle.rng() * 100;
    if (counterRoll <= 82) {
      battle.log.unshift(`${defender.name} counters ${attacker.name} for ${f.counterDamage}.`);
      applyDamage(battle, attacker, f.counterDamage, events, 'counter');
    } else {
      battle.log.unshift(`${defender.name}'s counterattack misses.`);
      pushFloat(events, attacker, 'MISS', '#cfe3ff');
    }
  }
  if (ability) attacker.cooldown = 3;
  checkEnd(battle);
  return events;
}

export function resolveHeal(battle, healer, ally) {
  const amount = Math.min(14, ally.maxHp - ally.hp);
  ally.hp += amount;
  healer.cooldown = 3;
  battle.log.unshift(`${healer.name} mends ${ally.name} for ${amount} HP.`);
  return [
    { type: 'float', x: ally.x, y: ally.y, text: `+${amount} HP`, color: '#9be15d' },
    { type: 'burst', x: ally.x, y: ally.y, color: '#b8f0a0' },
    { type: 'sound', name: 'heal' },
  ];
}

export function checkEnd(battle) {
  if (battle.over) return battle.over;
  if (!living(battle, 'enemy').length) battle.over = 'victory';
  else if (!living(battle, 'player').length) battle.over = 'defeat';
  return battle.over;
}

export function starsFor(battle) {
  if (battle.over !== 'victory') return 0;
  if (battle.losses === 0 && battle.round <= 7) return 3;
  if (battle.losses <= 1) return 2;
  return 1;
}

/** Build the initiative queue for a round: fastest first, heroes win ties. */
export function beginRound(battle) {
  battle.queue = battle.units.filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === 'player' ? -1 : 1) || a.id - b.id)
    .map((u) => u.id);
  battle.log.unshift(`— Round ${battle.round} —`);
}

/** Advance to the next living unit, applying shrine healing, poison and stun. */
export function nextTurn(battle) {
  const events = [];
  while (true) {
    if (checkEnd(battle)) { battle.activeId = null; return events; }
    if (!battle.queue.length) { battle.round++; beginRound(battle); }
    const id = battle.queue.shift();
    const unit = battle.units.find((u) => u.id === id);
    if (!unit || !unit.alive) continue;
    unit.acted = false; unit.moved = false;
    if (unit.cooldown > 0) unit.cooldown--;
    const ground = terrainAt(battle, unit.x, unit.y);
    if (ground.heal && unit.hp < unit.maxHp) {
      const amount = Math.min(ground.heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      battle.log.unshift(`${unit.name} rests at the shrine and mends ${amount} HP.`);
      pushFloat(events, unit, `+${amount}`, '#9be15d');
    }
    if (unit.poison > 0) {
      unit.poison--;
      battle.log.unshift(`${unit.name} suffers 4 poison damage.`);
      applyDamage(battle, unit, 4, events, 'poison');
      if (!unit.alive) continue;
    }
    if (unit.stunned) {
      unit.stunned = false;
      battle.log.unshift(`${unit.name} is stunned and loses the turn.`);
      pushFloat(events, unit, 'STUNNED', '#ffe28a');
      continue;
    }
    battle.activeId = unit.id;
    return events;
  }
}
