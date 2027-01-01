# Soft Dock

A burn-by-burn spacecraft docking game. You fly a ship towards a space station's docking port, choosing an engine, a power level and a burn time, then watch it play out. Touch the port gently and you dock; arrive too fast and you bounce, or break something.

A "How to play" button, on both the level-select and mission screens, opens a drawer covering the controls and the physics behind them (thrust and mass, impulse, engine spool-up, coasting, docking speeds), with the actual safe/bounce speed thresholds read live from the game's own configuration.

See [DESIGN.md](DESIGN.md) for the full design document, and [PROGRESS.md](PROGRESS.md) for the version-by-version changelog.

## Stack

- React + Vite + JavaScript (no TypeScript)
- Plain `three` for the 3D views (no react-three-fiber)
- No backend in version 1: progress is saved to `localStorage`
- Vitest for the physics module

## Running it

```powershell
npm install
npm run dev
```

Tunable values (physics constants, docking thresholds, playback speed) live in `.config.json` and are baked into the build by `vite.config.js`; they are never fetched by the browser.

## Testing

```powershell
npm run test
```

The physics module (`src/sim/`) is verified against the worked examples in DESIGN.md section 11. In this development environment, running the suite through Vitest's own dev-server transform pipeline has been unreliable (it can hang or run out of memory on first run); the same checks were confirmed directly in plain Node and all passed. If `npm run test` hangs for you too, that's a tooling/environment issue to chase separately, not a sign the physics is wrong.

## Building

```powershell
npm run build
```

## Project structure

```
src/
  sim/         physics.js  docking.js  scoring.js  physics.test.js
  data/        engines.js  levels.js
  scene/       createScene.js  ship.js  station.js  sideView.js  frontView.js
  components/  Hud.jsx  ViewCanvas.jsx  BurnControls.jsx  FlightLog.jsx
               LevelSelect.jsx  ResultPanel.jsx  InstructionsDrawer.jsx
  hooks/       useMission.js  usePlayback.js  useSaveGame.js
```

## Licence

Soft Dock is released under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/). You may share and adapt this work with credit, for non-commercial use only, and adaptations must carry the same licence. See [LICENSE](LICENSE) for the full text.
