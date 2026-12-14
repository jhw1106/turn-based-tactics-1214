# Ember Banner — turn-based tactics in three chapters

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jhw1106/turn-based-tactics-1214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jhw1106/turn-based-tactics-1214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Raiders burned the toll-house, took the bridge, and planted the Ashen
Standard in the ruined chapel. You command the six of the Ember Banner —
knight, lancer, archer, ember mage, cleric and rogue — across three
hand-built maps: **rout** the bridge raiders, **seize** the fort at Millow,
then bring down **Warlord Vesskar** himself.

## What's inside

- **Real tactics core** — 12×9 grid, Dijkstra movement over terrain costs,
  blue move range + red strike range, path preview, undo-move, and a
  **combat forecast** that shows exact damage / hit % / crit % and the
  counterattack before you commit.
- **Turn order rail** — every living unit by speed, acted units checked off,
  player/enemy phase banners, and a **danger-zone overlay** (D) showing
  every tile the enemy threatens next phase.
- **Six classes, six skills** — Knight *Bulwark*, Lancer *Charge*, Archer
  *High Ground* (+range on hills), Mage *Splash*, Cleric *Mend*, Rogue
  *Backstab*; weapon triangle (sword > axe > lance > sword), speed
  follow-up strikes, XP and levels that carry through the campaign.
- **Terrain that changes the plan** — forest, hills, river + bridge,
  shallows, ruins, healing forts and villages.
- **Enemy AI** that focus-fires wounded and soft targets, secures kills,
  prefers defensive terrain, keeps ranged units at range, and a boss who
  guards his standard, projects a dread aura, and enrages under half HP.
  Scripted **reinforcements** ride in mid-battle in chapters II–III, and a
  **Hard mode** toggle on the title screen toughens every raider.
- Animated movement, lunges, arrows and spell projectiles, floating
  damage, particles, WebAudio synth sound, mouse + keyboard
  (Tab / E / D / H / M / arrows + Enter), help overlay, chapter intro and
  victory/defeat screens with campaign persistence.
- Pure static files under `game/` — no build step, no network, plays
  offline in desktop Chrome. The rules engine (`game/src/engine.js`) is
  DOM-free and was play-tested headlessly with bot-vs-bot campaigns.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
node main.ts           # hand-in: copies game/ + screenshots/, writes dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=51x3fk71&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
