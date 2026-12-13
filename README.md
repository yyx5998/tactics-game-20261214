# Moonwell Banner

![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yyx5998/tactics-game-20261214/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yyx5998/tactics-game-20261214/reward.svg)

A complete, original turn-based tactics game for the desktop browser, entered in
[make.fun's best turn-based tactics game competition](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Five heroes — a Lantern Knight, Thistledown Archer, Wellwater Mage, Dawn Cleric and
Foxglove Rogue — fight across three hand-made maps (the Lantern Road, the Pines of the
Hollow Bell, and the Moonwell itself) against raiders, briar hounds, umbral acolytes
and the Drowned Warden.

## How it plays

- **Grid & terrain** — 11×8 boards; lantern pines cost 2 to enter and grant +2 defence
  and +18 avoid, watch hills extend ranged reach by 1, moonwell water blocks movement,
  and shrines mend 5 HP to whoever stands on them.
- **Turn order** — units act in speed order, shown on the ribbon at the top; the active
  unit's blue movement range (with per-tile costs and a path preview) and red weapon
  rings are always on screen.
- **Forecasts** — hover any foe in range for exact damage, hit and crit chances, lethal
  warnings and the counterattack you would take.
- **Abilities** — Shield Bash (stun), Piercing Volley (ignores terrain defence),
  Moon Nova (splash), Mending Light (heal) and Venom Step (poison + slip away),
  each on a recharge timer.
- **Enemy AI** — foes score every reachable tile by shot quality, cover, exposure and
  target value; they finish the wounded, hunt the cleric, and the Warden guards his shrine.
- **Campaign** — three missions with star ratings and unlocks saved locally, victory and
  defeat screens, a battle log, synthesized sound effects, and full keyboard play
  (WASD/arrows + Enter, Tab, 1/2/3, Space, Esc, H, M) alongside the mouse.

## Run it

Serve `game/` with any static file server and open `index.html` — no build step, no
network requests, no dependencies. `main.ts` (Node 22) hands the entry in: it copies
`game/` and `screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library.

## Layout

- `game/src/data.js` — terrain, unit classes, campaign maps
- `game/src/engine.js` — movement, ranges, forecasts, abilities, turn flow
- `game/src/ai.js` — enemy planning
- `game/src/render.js` — canvas board, tokens, turn ribbon, panels, menus
- `game/src/audio.js` — generated WebAudio sound effects
- `game/src/main.js` — input, turn sequencing, animation
