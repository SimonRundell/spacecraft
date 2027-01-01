# Soft Dock

A burn-by-burn spacecraft docking game. You fly a ship towards a space station's docking port, choosing an engine, a power level and a burn time, then watch it play out. Touch the port gently and you dock; arrive too fast and you bounce, or break something.

A "How to play" button, on both the level-select and mission screens, opens a drawer covering the controls and the physics behind them (thrust and mass, impulse, engine spool-up, coasting, docking speeds), with the actual safe/bounce speed thresholds read live from the game's own configuration.

From level 3 on, an **engine shop** on the level-select screen lets you spend points earned from every docking to permanently unlock Mule, Whisper and Brute, and a loadout step before launch lets you choose which owned engine sits fore and which sits aft, rather than the level fixing it for you. Levels 1-2 stay Puffer-only, no shop, while the basics are still being learned.

From level 9 on, some missions drift sideways as well as closing in range, and a ship can carry **lateral thrusters** (left and right) to correct for it. The front view's crosshair marks dead ahead; touch down too far from the port's centre and you miss it outright, whatever your closing speed.

From level 6 on (Patience, the plan-far-ahead ion engine level), a **flight plan mode** toggle lets you queue up several burns and coasts, review and edit the list, then run the whole plan in one go instead of firing one command at a time.

From level 7 on (Brute Force, already flown as powerful and twitchy), nothing is quite exact any more. **Sticky valves** mean a burn's actual power and length drift a little from what you commanded, silently, genuinely changing the outcome. **Sensor noise** means the range and speed shown on the HUD (marked with a leading ≈) wander a little too, but only on the display; contact, scoring and the flight log always use the exact true values underneath.

The engine shop shows each engine as a small rotating 3D model rather than a still image, built from the `.glb` files in `public/engines/`, lit and turning steadily like something on display in a showroom. It only actually renders while its card is on screen, and only downscales its own textures once per engine rather than holding the source files' full resolution in GPU memory, since the shop previously exhausted graphics memory outright and brought the whole app down with it. If a browser cannot create a WebGL context at all, the card falls back to a plain poster image instead of crashing.

From level 11 on, a handful of stations are genuinely spinning. Two more buttons, **CW** and **CCW**, fire a small roll thruster that spins your own ship up or down to match, a third physics axis independent of range and lateral position. Touch down with your roll rate more than a small tolerance away from the station's and the docking collar can't take the shear: a new outcome, **tumbled**, whatever your closing speed was.

From level 12 on, you're far enough out that the station's own orbit genuinely matters. Coasting no longer holds your speed and position steady forever: the ship quietly drifts along-track even with every engine off, the Clohessy-Wiltshire equations of relative orbital motion at work rather than simple straight-line physics. Two more buttons, **Along** and **Against**, push with or against that drift, and an along-track offset readout shows how far you've wandered; miss the port on either axis, or both together, and you get the same **missed** outcome as a lateral miss.

See [DESIGN.md](DESIGN.md) for the full design document, and [PROGRESS.md](PROGRESS.md) for the version-by-version changelog.

## The physics, in more depth

The in-game drawer keeps things plain and light on formulas. This section is the fuller version, for anyone who wants to see the actual mechanics behind `src/sim/physics.js` and `src/sim/docking.js`.

### Equation of motion

Everything happens along one axis, with the station's docking port fixed at the origin and the ship starting somewhere on the negative side. Closing speed is just `velocity[0]`; range is `-position[0]`.

At any instant the ship's total mass is `m = dryMass + cargoMass + fuelMass`, and Newton's second law gives its acceleration:

```
a = sign · F / m
```

`sign` is `+1` for the aft engine (pushes the ship towards the port) and `-1` for the fore engine (pushes back). `F` is the instantaneous thrust, which is where it gets interesting, because `F` is not simply "power × max thrust": it also depends on how long the engine has been burning.

### Specific impulse, and why it is a fuel-efficiency number, not a thrust number

Each engine's `isp` (specific impulse, in seconds) sets its effective exhaust velocity:

```
v_e = isp × g0        (g0 = standard gravity, 9.80665 m/s²)
```

and that, in turn, sets how fast it burns fuel for a given thrust:

```
mdot = F / v_e = F / (isp × g0)
```

A high `isp` means the engine gets more impulse out of each kilogram of fuel, not that it pushes harder. The Whisper engine makes this vivid: `isp = 3000 s` gives `v_e ≈ 29,420 m/s`, more than forty times the Puffer's `v_e ≈ 686 m/s`. Plugging both into Tsiolkovsky's rocket equation, `Δv = v_e × ln(m0 / mf)`, for level 6 ("Patience": 900 kg dry, 10 kg of Whisper fuel) gives a theoretical delta-v budget of roughly 325 m/s if every drop were burned, against a closing speed to cancel of just 1.0 m/s. Fuel is nowhere near the binding constraint there; what actually limits you is the engine's own 20 N of thrust and its 5-second spool time, which is exactly what the level's lesson is about. The rocket equation tells you when fuel is the problem and when it very much is not.

### Spool-up: impulse is conserved, but timing is not

An engine with spool time `τ` cannot switch straight to full thrust. Commanding a burn of length `T` produces one of two thrust profiles:

- **`T ≥ τ`** — a trapezoid: thrust ramps `0 → F` over the first `τ` seconds, holds at `F` until the commanded cut-off at `T`, then ramps back down to `0` over a further `τ` seconds, finishing at `T + τ`. Work out the area under that trapezoid and the two ramps exactly cancel out what the plateau seems to be missing: total impulse is still `F × T`, identical to an idealised instant-on engine. What is *not* identical is timing: the burn's effect is still arriving after the commanded end, `τ` seconds later than an instant engine's would. That delay, not a lost impulse, is why a sluggish engine needs to start braking earlier.
- **`T < τ`** — a triangle: the cut-off arrives before thrust ever reaches `F`, so it peaks at only `F × T / τ` before ramping back down, over a total span of `2T`. Here impulse genuinely is lost: the triangle's area works out to `F × T² / τ`, strictly less than `F × T`. Command a burn shorter than the spool time and you are throwing away thrust you asked for and never got.

### Numerical integration

Position, velocity and fuel mass are advanced with fourth-order Runge-Kutta (RK4) at a fixed time step (`physics.timeStep` in `.config.json`, 0.01 s), not the simpler (and much less accurate) Euler's method. RK4 samples the derivative four times per step, at the start, twice at the midpoint with different estimates, and once at the end, then combines them with 1:2:2:1 weights. That matters here specifically because the derivative is not constant within a step: mass is shrinking as fuel burns, which is itself feeding back into acceleration, a nonlinear coupling that a first-order method would integrate sloppily.

A fixed step size also means the result cannot depend on the player's frame rate: `runCommand` computes an entire burn or coast in one go, as data, before any animation begins. Whatever device plays it back, the physics that produced it was identical.

Three kinds of moment would otherwise get smeared across a step and quietly corrupted: a spool-ramp corner, the instant fuel hits exactly zero, and the commanded end of the burn. Each command's time step is explicitly split at these breakpoints, and fuel exhaustion within a step is pinpointed by bisection rather than left to land wherever the fixed step happened to fall. The same idea extends to contact: when a step would carry the ship's range through zero, the crossing point is found by linear interpolation within that step, so the logged contact speed is the speed at the port, not the speed at the end of whatever 0.01 s slice happened to contain it.

### What happens at contact

Contact speed is compared against two thresholds from `.config.json` (`docking.safeSpeed` and `docking.bounceSpeed`, 0.1 and 0.3 m/s by default):

| Contact speed | Outcome |
|---|---|
| ≤ `safeSpeed` | Docked |
| ≤ `bounceSpeed` | Bounce |
| above | Crash |

A bounce is not just "try again": it is modelled as an inelastic collision. The ship's velocity is reflected and scaled by the coefficient of restitution, `docking.restitution` (0.3 by default): `v' = -restitution × v`. Since kinetic energy goes as `v²`, that means only `restitution² ≈ 9%` of the closing kinetic energy survives the bounce; the rest is taken to have gone into flexing the docking collar rather than into a neat, clean rebound. It is a deliberately crude model, there is no structural simulation underneath it, but the number is not arbitrary: it is why a bounce always comes back noticeably slower than it went in, never just reversed.

### Orbital mechanics, from level 12 on

Every level up to 11 treats the approach as a straight line through empty space: no thrust, no change in velocity, forever. That is only true for two bodies sitting still relative to each other. A ship and a station that are genuinely co-orbiting a planet are both in free fall, and free fall at slightly different distances or phases drifts apart on its own, an effect with no everyday equivalent because it only shows up once you are actually orbiting something.

The standard linearisation of this, valid for a ship close to the station compared with the orbit itself, is the Clohessy-Wiltshire (Hill's) equations. With `x` the closing axis, `y` the along-track axis and `n` the station's orbital rate (radians/second):

```
ẍ − 2n·ẏ − 3n²·x = ax
ÿ + 2n·ẋ       = ay
```

`physics.js` adds exactly these two coupling terms to the fore/aft and along/against accelerations. Notice every added term carries a factor of `n`: set `n = 0` and both equations collapse to the plain `ẍ = ax`, `ÿ = ay` used everywhere else, which is why levels 1-11 are provably unaffected rather than merely untested. The `2n·ẋ` term (formally a Coriolis effect) is what makes a pure coast, with zero thrust on either axis, still pick up along-track drift: closing speed alone is enough to feed it. The `3n²·x` term is a tidal effect, a gentle restoring (or, depending on sign, destabilising) pull along the closing axis that depends only on how far out you are, present even with zero closing speed.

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
  components/  Hud.jsx  ViewCanvas.jsx  BurnControls.jsx  FlightPlanner.jsx
               FlightLog.jsx  LevelSelect.jsx  ResultPanel.jsx  Drawer.jsx
               InstructionsDrawer.jsx  EngineShop.jsx  EngineViewer.jsx  LoadoutPicker.jsx
  hooks/       useMission.js  usePlayback.js  useSaveGame.js
  lib/         commandInput.js  commandDisplay.js  sensorNoise.js
```

## Licence

Soft Dock is released under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/). You may share and adapt this work with credit, for non-commercial use only, and adaptations must carry the same licence. See [LICENSE](LICENSE) for the full text.
