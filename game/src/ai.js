// Moonwell Banner — enemy AI: score every reachable tile by the shot it offers,
// the ground it holds and how exposed it leaves the unit, then take the best plan.
import { reachableTiles, targetsInRange, forecast, terrainAt, living, dist } from './engine.js';

function tileScore(battle, unit, tile) {
  const ground = terrainAt(battle, tile.x, tile.y);
  let score = ground.def * 3 + ground.avoid * 0.12 + (ground.heal ? 4 : 0);
  const foes = living(battle, 'player');
  const nearest = Math.min(...foes.map((f) => dist(tile, f)));
  // Ranged units keep their distance; melee units close in.
  score += unit.maxR > 1 ? -Math.abs(nearest - 3) * 2.2 : -nearest * 2.6;
  // Do not stand where three heroes can all hit back.
  const exposed = foes.filter((f) => dist(tile, f) <= f.move + f.maxR).length;
  score -= exposed * (unit.hp < unit.maxHp * 0.4 ? 5 : 2);
  if (unit.cls === 'warden') score += ground.heal ? 10 : 0; // the Warden guards the shrine
  return score;
}

function shotScore(battle, unit, target, ability) {
  const f = forecast(battle, unit, target, ability);
  let score = f.damage * (f.hitChance / 100) * 3;
  if (f.damage >= target.hp) score += 60;                    // finish the wounded
  if (target.cls === 'cleric') score += 9;                   // silence the healer
  if (target.cls === 'mage') score += 5;
  if (f.canCounter && !ability) score -= f.counterDamage * 1.4;
  return score;
}

/**
 * Plan one enemy turn. Returns { moveTo, target, ability } — target may be null
 * when repositioning is wiser than a poor shot.
 */
export function planEnemyTurn(battle, unit) {
  const tiles = [...reachableTiles(battle, unit).values()];
  let best = null;
  for (const tile of tiles) {
    const from = { x: tile.x, y: tile.y };
    const base = tileScore(battle, unit, tile) - tile.cost * 0.15;
    const options = [{ target: null, ability: false, score: base }];
    for (const target of targetsInRange(battle, unit, from, false)) {
      options.push({ target, ability: false, score: base + shotScore(battle, unit, target, false) });
    }
    if (unit.cooldown === 0 && unit.cls !== 'cleric') {
      for (const target of targetsInRange(battle, unit, from, true)) {
        options.push({ target, ability: true, score: base + shotScore(battle, unit, target, true) + 4 });
      }
    }
    for (const option of options) {
      if (!best || option.score > best.score) best = { moveTo: from, ...option };
    }
  }
  // A badly hurt enemy with no kill in reach falls back toward cover.
  if (best && !best.target && unit.hp < unit.maxHp * 0.3) {
    const safest = tiles.sort((a, b) => tileScore(battle, unit, b) - tileScore(battle, unit, a))[0];
    if (safest) best.moveTo = { x: safest.x, y: safest.y };
  }
  return best || { moveTo: { x: unit.x, y: unit.y }, target: null, ability: false };
}
