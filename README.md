# space-exploration-game-entry

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wisnugeraha/space-exploration-game-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wisnugeraha/space-exploration-game-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**STARLIGHT SURVEY** — a complete, original 2D space exploration game. Pilot a survey ship across the Caelum star system: chart six original worlds (Virelle, Cinderfall, Glaciem, Aurelia, Nympha, Umbra), gather ore, data and derelict relics, mind your fuel and hull, dodge the asteroid belt, heed solar flare warnings, and fly home to Haven Station to complete the mission. A ship on a star map, planets worth reaching, a resource figure, and a ship log of everything found.

## How to play

- **W A S D / arrow keys** — thrust, turn, brake (S / ↓).
- **Hold E** beside a world, slow and close, to survey it.
- **Click the star map** to set a nav target; the ship steers there itself.
- **Dock at Haven Station** (slow and close) to refuel and repair.
- **P** pauses, **R** restarts after the mission ends, **M** mutes sound.
- Survey all six worlds, then dock at Haven Station to win. Hull at 0% or an empty tank, adrift, ends the run.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game runs entirely offline from its own files, no network requests, no build step. `main.ts` (Node 22, standard library only) hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=skq4zpjb&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
