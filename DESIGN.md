# Soft Dock: Design Document

*Working title. A burn-by-burn spacecraft docking game.*

## 0. Instructions for the agent

Read this whole document first. Ask up to five clarifying questions before you start, and up to five more mid-task if you need them. Keep your messages terse. Build one milestone at a time (section 12) and stop after each so the owner can test.

## 1. The game

You fly a spacecraft towards a space station's docking port. You choose an engine (aft to speed up, fore to brake), a power level and a burn time, then fire. The ship moves, the clock stops, and you decide what to do next. Touch the port gently and you dock. Arrive too fast and you bounce, or break something.

This is a personal fun project. It should feel like a game first, with honest physics underneath.

### Version 1 scope

| In | Out (later) |
|---|---|
| One axis of movement (fore and aft) | Lateral and vertical thrusters, drift, rotation |
| Burn and coast commands, one at a time | Queued flight plans, live flying |
| Fuel use with falling mass | Orbital mechanics |
| Swappable engines | Engine shop, damage repair |
| Side and front views | Sound, cockpit view |
| Progress in `localStorage` | PHP, MySQL, leaderboards |

State, engines and scene objects use 3D vectors from the first commit, so later axes need no rewrite.

## 2. Stack and project rules

- React + Vite + JavaScript (no TypeScript), scaffolded to match `npm create vite@latest` with the `react` template, in the project root.
- Plain `three` for rendering. No react-three-fiber.
- No backend, so no `/api` folder, Axios or database in version 1.
- One CSS file, `src/index.css`. No inline styles.
- JSDoc comments on every module, component and exported function.
- Vitest for the physics module only.
- After scaffolding, run `npx -y react-doctor@latest install` (pre-approved).
- The root already holds this file, so choose "ignore files and continue" when scaffolding. Never let the scaffolder delete existing files.
- If port 5173 is already in use, check what is serving it. If it is this app, test against it. Do not kill the process or start a second server. If it is something else, ask.

### Configuration

Tunable values live in `.config.json` in the root. A browser-only app must not fetch it, so `vite.config.js` reads it with `fs` and injects it at build time:

```js
const gameConfig = JSON.parse(fs.readFileSync('./.config.json', 'utf8'))

export default defineConfig({
  plugins: [react()],
  define: { __GAME_CONFIG__: JSON.stringify(gameConfig) },
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '.config.json'] },
  },
})
```

Everything in it ends up in the JavaScript bundle, so it must never hold secrets.

```json
{
  "physics": { "timeStep": 0.01, "standardGravity": 9.80665 },
  "docking": { "safeSpeed": 0.1, "bounceSpeed": 0.3, "restitution": 0.3 },
  "playback": { "maxSecondsPerCommand": 8, "minRate": 1 },
  "storageKey": "softdock.save.v1"
}
```

### `public/.htaccess`

It lives in `public/` so that it lands in the root of the built site.

```apache
RewriteEngine On

# Never serve the config file.
RewriteRule (^|/)\.config\.json$ - [F,L]

# Let real files/directories (including /api/*) resolve normally.
RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]

# Everything else falls back to index.html so React Router can handle
# client-side routes (e.g. a hard refresh).
RewriteRule ^ index.html [L]
```

## 3. Physics model

The frame is fixed to the station. Orbital effects are ignored in version 1: over a few hundred metres and a few minutes, this is a fair simplification for a game.

### State

| Symbol | Meaning |
|---|---|
| `position` | `[x, y, z]` in metres. Port at the origin, ship starts at negative x |
| `velocity` | `[x, y, z]` in m/s. Positive x is towards the station |
| `dryMass`, `cargoMass`, `fuelMass` | kg |
| `time` | mission time, s |

Range is `-position[0]`. Closing speed is `velocity[0]`.

### Equations

- Total mass: `m = dryMass + cargoMass + fuelMass`
- Thrust: `F = power × maxThrust × ramp(t)`, where power runs from 0 to 1
- Fuel flow: `mdot = F / (isp × g0)`
- Acceleration: `a = ±F / m` (plus for the aft engine, minus for the fore engine)

Integrate position, velocity and fuel with RK4 at a fixed time step. Split steps at ramp corners, fuel exhaustion and command end, so none of these is smeared across a step. Results must not depend on frame rate.

### Spool-up

An engine with spool time `τ` ramps its thrust linearly from zero over `τ` seconds, and ramps down again after the cut-off. For a commanded burn of length `T`:

- If `T ≥ τ`: thrust is a trapezoid, total impulse `F × T`, ending at `T + τ`.
- If `T < τ`: thrust is a triangle peaking at `F × T / τ`, total impulse `F × T² / τ`, ending at `2T`.

The player has to learn that a slow engine acts late.

### Fuel

When fuel reaches zero, thrust stops at once, with no ramp down. A ship with no fuel can still coast. If it has no fuel and is not closing, it is stranded.

### Contact

When range crosses zero, interpolate within the step to find the exact contact speed.

| Contact speed | Result |
|---|---|
| up to `safeSpeed` | Docked |
| up to `bounceSpeed` | Bounce: velocity becomes `-restitution × velocity`, range 0. Play continues |
| above `bounceSpeed` | Crash |

Contact ends the current command immediately, including any thrust still to come. The ship is also lost if its range exceeds twice the starting range.

### The simulation is a pure function

```js
/**
 * @param {ShipState} state
 * @param {{type:'burn'|'coast', engine?:'fore'|'aft', power?:number, duration:number}} command
 * @param {Loadout} loadout
 * @returns {{samples: Sample[], finalState: ShipState, event: null|'docked'|'bounce'|'crash'|'stranded'|'lost'}}
 */
export function runCommand(state, command, loadout) {}
```

`src/sim/` imports nothing from React or three.js. The whole command is calculated at once, then the UI plays the samples back.

## 4. Engines

Fore and aft are fitted separately, so mixed pairs are possible. Data lives in `src/data/engines.js`.

| Engine | Max thrust | Isp | Spool | Min power | Character |
|---|---|---|---|---|---|
| Puffer (cold gas) | 200 N | 70 s | 0 s | 1% | Predictable, thirsty |
| Mule (monopropellant) | 800 N | 220 s | 0.5 s | 10% | Good all-rounder, slight lag |
| Whisper (ion) | 20 N | 3000 s | 5 s | 10% | Sips fuel, needs planning |
| Brute (bipropellant) | 4000 N | 300 s | 0.2 s | 40% | Powerful and twitchy |

Burn duration: 0.1 s to 600 s in 0.1 s steps.

## 5. Levels

All ships have a 900 kg dry mass. Data lives in `src/data/levels.js`.

| # | Name | Range | Closing speed | Fuel | Cargo | Engines | Lesson |
|---|---|---|---|---|---|---|---|
| 1 | First Contact | 100 m | 1.0 m/s | 100 kg | 0 | Puffer | Brake and coast |
| 2 | Hot Approach | 200 m | 3.0 m/s | 100 kg | 0 | Puffer | Stopping distance |
| 3 | Thin Tank | 150 m | 1.5 m/s | 2.2 kg | 0 | Puffer | Fuel budget |
| 4 | Heavy Load | 150 m | 1.5 m/s | 100 kg | 1500 kg | Puffer | Mass matters |
| 5 | Kick in the Back | 200 m | 2.0 m/s | 80 kg | 0 | Mule | Spool-up lag |
| 6 | Patience | 150 m | 1.0 m/s | 10 kg | 0 | Whisper | Plan far ahead |
| 7 | Brute Force | 150 m | 2.0 m/s | 60 kg | 0 | Brute | Tiny burns |
| 8 | Mixed Bag | 250 m | 2.5 m/s | 40 kg | 500 kg | Mule fore, Puffer aft | Choose the right tool |

The agent should confirm that each level can be completed and propose changed numbers if one cannot.

## 6. Scoring

Scored on docking only:

- Gentleness: `500 × (1 − contactSpeed / safeSpeed)`
- Fuel: `300 × fuelLeft / fuelAtStart`
- Economy: `max(0, 200 − 25 × (burns − 1))`
- Punctuality: `200 × min(1, parTime / missionTime)`
- Each bounce: minus 100, with a floor of zero overall

Punctuality stops the best tactic being an extremely slow crawl. Set `parTime` per level after playtesting. Three stars at 850, two at 600, one for any docking.

## 7. Screen layout

```
+-----------------------------------------------------------+
| Level name        Range   Closing speed   Fuel   Time     |
+------------------------------------+----------------------+
|  SIDE VIEW                         |  FRONT VIEW          |
|  ship ---------------> station     |  port, crosshair     |
+------------------------------------+----------------------+
| Engine [Fore | Aft]  Power [slider + number] %            |
| Duration [number] s   [FIRE]   Coast [number] s [COAST]   |
+-----------------------------------------------------------+
| Flight log: each command, then range and speed after it   |
+-----------------------------------------------------------+
```

- Readouts: range to 0.01 m, speed to 0.001 m/s. Speed turns amber above `safeSpeed` when range is under 10 m. Include a word or icon, not colour alone.
- Controls are disabled during playback. A Skip button jumps to the end.
- Enter fires. Every control is keyboard reachable and labelled.
- On narrow screens the views stack above the controls.
- Result panel: outcome, contact speed, score breakdown, Retry and Next.
- Optional "Nav computer" toggle (off by default) shows time to contact at the current speed.

## 8. The two views

One canvas and one `WebGLRenderer`, split into two viewports using the scissor test.

- **Side view:** orthographic camera. It zooms so ship and port stay framed, making the final metres large and readable. A scale bar with range ticks shows the zoom.
- **Front view:** perspective camera at the ship's nose. The port grows as you approach. A fixed crosshair sits over it. In version 1 it stays centred; drift will move it later.
- **Exhaust:** a plume on the active engine, sized by actual thrust, so spool-up is visible.
- **Art:** build the ship and station from three.js primitives. No downloaded models. Add a starfield.

Playback rate is `max(minRate, commandDuration / maxSecondsPerCommand)`. Show it on screen, for example "×12". Respect `prefers-reduced-motion` by turning off plume flicker and camera shake.

Dispose of geometries and materials on unmount, and cope with React Strict Mode mounting twice.

## 9. Structure

```
/
  .config.json
  DESIGN.md  README.md  PROGRESS.md  LICENSE
  public/.htaccess
  src/
    main.jsx  App.jsx  index.css
    sim/         physics.js  docking.js  scoring.js  physics.test.js
    data/        engines.js  levels.js
    scene/       createScene.js  ship.js  station.js  sideView.js  frontView.js
    components/  Hud.jsx  ViewCanvas.jsx  BurnControls.jsx  FlightLog.jsx
                 LevelSelect.jsx  ResultPanel.jsx
    hooks/       useMission.js  usePlayback.js  useSaveGame.js
```

`useMission` holds mission state in a reducer. Playback position lives in a ref, so React does not re-render the whole page every frame.

Save data holds unlocked levels and best scores. Wrap reads and writes in `try/catch`, and fall back to a new game if the data is missing or damaged.

## 10. Input rules

Reject blank, negative or non-numeric entries with a short message next to the field. Clamp power to the engine's range and say so when you do.

## 11. Tests

Keep the suite small. Use level 1 numbers (1000 kg, Puffer):

| Case | Start | Command | Expected (±0.001) |
|---|---|---|---|
| Brake | range 5 m, 1.0 m/s | fore, 100%, 4.6 s | 0.079 m/s, range 2.517 m, 1.340 kg used |
| Accelerate | range 100 m, 1.0 m/s | aft, 100%, 10 s | 3.003 m/s, range 79.990 m, 2.913 kg used |
| Coast | range 100 m, 1.0 m/s | coast 95 s | range 5 m, speed unchanged |

Add one test each for: spool impulse when `T ≥ τ` and when `T < τ` (compare fuel used with `impulse / (isp × g0)`), fuel exhaustion mid-burn, and the three contact outcomes.

Smoke test the UI. Leave other testing to the owner unless asked. Do not build end-to-end suites.

## 12. Milestones

1. **Physics.** Scaffold, config, `src/sim`, tests passing.
2. **Playable.** Controls, readouts, flight log, level 1, plain-text results. No 3D yet.
3. **Views.** Side and front views with playback.
4. **Content.** All engines and levels, scoring, saving, level select.
5. **Polish.** Plumes, starfield, responsive layout, accessibility, `.htaccess`, `npm run build`.

At the end of each milestone:

- Update `README.md` and `PROGRESS.md`.
- Bump the patch version in `package.json` (minor for something substantial).
- Commit locally, running `git init` if needed. Do not push.

## 13. Later ideas

- Side thrusters, lateral drift and port alignment
- Rotating station: match its spin before contact
- Flight plan mode, where all burns are queued in advance
- Sensor noise or a failed range readout
- Sticky valves that vary burn length slightly
- Fuel leaks and engine damage after a bounce
- Engine shop using points earned
- True relative orbital motion (Clohessy-Wiltshire equations)

## 14. Licence

Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0). In short: others may copy and adapt the work if they give credit, do not use it commercially, and share any adaptations under the same licence. Full terms: https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode

Put this summary and link in `README.md` and `LICENSE`.
