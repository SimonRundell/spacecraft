# Progress

## v1.6.4 — Loadout drawer spacing

The loadout drawer (`LoadoutPicker.jsx`) packed its mount pickers and the Cancel/Launch row flush against each other, reusing `.field`'s tight, single-row gap meant for the burn controls' compact layout. Wrapped its content in a new `.loadout-form` block (flex column, a real gap between each mount picker and the action row) and widened the label-to-button gap within it, so levels with two mount pairs (most) and four (level 12) both read as distinct, breathable sections rather than a run-together column. `.field` itself is untouched, so `BurnControls`, `FlightPlanner` and the HUD are unaffected.

## v1.6.3 — Level descriptions on the level-select cards

Each level card previously showed only its terse `lesson` label ("Brake and coast", "Spool-up lag"). Added a one-or-two-sentence `description` field to every level, explaining what the mission actually asks of the player, and rendered it directly on the card under the lesson label. Checked at both 375px and 1280px widths: the extra text fits comfortably without the cards needing a hover popup instead, which was the fallback if it made them too big.

## v1.6.2 — Engine shop: brighter, wider lighting

The turntable lighting in `EngineViewer.jsx` was a single key light, a dim rim light and flat ambient, leaving the far side of each model noticeably dark. Boosted the ambient and key/rim intensities, and added a fill light on the opposite side from the key plus a hemisphere light for a softer all-around wash, so the model reads clearly from more angles as it turns rather than mostly from the one lit side.

## v1.6.1 — Engine shop: drop the poster image

Each shop card's background was a static `.png` poster, shown behind the canvas before the `.glb` model loaded (and, previously, in place of it if WebGL failed outright). Removed: the card now shows only the rotating 3D model, on a plain dark background, with nothing behind it while the model is still loading. The WebGL-failure fallback is now plain text (the engine's name) rather than the poster image, matching the same text-fallback pattern already used by the main docking view (v1.6.0). The `.png` files in `public/engines/` are no longer referenced anywhere in the code; left in place in case they are wanted again.

## v1.6.0 — Orbital mechanics (last of the "later ideas", second of the two big rewrites)

The last item on the roadmap: true relative orbital motion (the Clohessy-Wiltshire equations), built as new levels only, exactly as every other new mechanic this session has been gated, so levels 1-11 are completely unaffected.

- **Physics** (`src/sim/physics.js`): the ship's previously-unused `position[1]`/`velocity[1]` slot (always 0, never read outside this file) is repurposed as a genuine along-track coordinate. `derivative()` now takes an orbital rate `n` and adds the CW coupling terms — `2n·vAlong + 3n²·x` on the closing axis, `-2n·vClose` on the along-track axis — so a pure coast on an orbital level drifts sideways purely from the coupling, with no thrust ever fired, the mechanic the level is built to teach. Crucially, every added term carries a factor of `n`, so setting `n = 0` reduces the equations to exactly what every earlier level already used: confirmed both by construction and with a regression check (a 50s coast on an `n = 0` level leaves the along-track position at exactly 0).
- **New mounts**: `along`/`against`, reusing the same generic engine-mount/loadout mechanism already proven for left/right and cw/ccw — no new dispatch branching needed anywhere.
- **Generalised "missed" check**: `classifyContact` in `docking.js` now takes a combined off-axis distance (`Math.hypot` of the cross-track and along-track offsets) rather than only the lateral one, identical to the old check when the along-track term is always 0.
- **New level 12, "Orbital Drift"**: 200m range, 1.0 m/s closing speed, orbital rate 0.00003 rad/s. Verified dockable with a scratch-script bisection search (contact speed 0.050 m/s, along-track offset essentially zero, 78.6/80 kg fuel left in the clean, noise-free case) before writing the level, then flown live in the browser, where the active sticky-valve noise (level 12 ≥ 7) pushed the same plan to a bounce rather than a clean dock on that particular run, a real and expected interaction between the two systems rather than a bug, same as seen on level 11.
- **UI**: along-track offset gets its own HUD readout (with the same sensor-noise jitter and warning styling as the lateral one), its own flight-log column, a `ResultPanel` message that reports the sideways and along-track components separately when both contribute to a miss, and Along/Against buttons in both `BurnControls` and `FlightPlanner`, wired through exactly the same props pattern as every other mount pair. The front view's camera now offsets vertically by along-track drift too, the same trick already used for lateral drift sideways, so the port visibly drifts off the fixed crosshair along a second axis.
- **A real bug found and fixed in passing, unrelated to orbital mechanics itself**: `ViewCanvas`'s `WebGLRenderer` construction was never guarded, unlike `EngineViewer`'s (see v1.5.1) — on a machine whose GPU can't create a WebGL context at all, the entire app crashed to a blank page instead of just losing the 3D view. Fixed the same way: caught, and falls back to a text notice while the HUD and flight log keep working, confirmed live (this was reproducible in the test browser itself, whose GPU was still in exactly that state).
- **Instructions drawer**: a new paragraph explaining the mechanic in plain language — coasting no longer holds forever once you're far enough out for the station's own orbit to matter — alongside the existing physics section's short formal description.

## v1.5.1 — Rotating 3D engine previews in the shop

Wired the `.glb` models in `public/engines/` (Puffer, Mule, Whisper, and Beast for Brute) into the engine shop as small rotating turntable previews, in place of a still image, via a new `EngineViewer.jsx` component.

These source models turned out to carry full-resolution PBR texture sets, some several thousand pixels on a side, and loading even one or two of them at native resolution into GPU memory outright exhausted it and took down the whole app's WebGL context, the docking view's included, with an uncaught error. Fixed two ways, found in that order while testing live in the browser:

- Every texture is downscaled in place, once per engine, to a thumbnail-appropriate size (512px on the longer side) the moment its model is cloned, before it is ever added to a scene or rendered a single frame, so the oversized original is never actually uploaded to the GPU.
- Each card's renderer now only exists while the card is actually scrolled into view (an `IntersectionObserver` creates it on entry and disposes it on exit), so at most a couple of these are ever live at once rather than all four simultaneously regardless of whether they're visible.
- As a backstop for any machine genuinely short on graphics memory, a failed `WebGLRenderer` construction is now caught rather than left to throw: the card falls back to its static poster image instead of crashing the rest of the app.

Respects `prefers-reduced-motion` (no rotation, poster-like single frame). Ran an accessibility pass: each viewer is a decorative `role="img"` with a text label, keyboard focus order is unaffected since nothing in it is interactive.

## v1.5.0 — Rotating station (fifth of the "later ideas", first of the two big rewrites)

The first of the two largest items on the roadmap, built as the full version rather than a lighter timing-only puzzle, per an explicit choice. The ship now has a genuine third physics axis: its own roll rate, independent of range and lateral position, which must match a spinning station's spin rate before contact succeeds.

- **Physics** (`src/sim/physics.js`): state gained `rollAngle`/`rollRate` alongside position/velocity; `derivative()` now computes an angular acceleration via a fixed lever arm (`ROLL_ARM`) and an effective moment of inertia (`SHIP_MOI_FACTOR * mass`), the rotational analogue of `F = ma`, whenever the firing mount's axis is `'roll'`. Two new mounts, `cw` and `ccw`, reuse the existing generic engine-mount/loadout lookup unchanged.
- **New outcome**: `classifyContact` in `docking.js` now takes a `spinMismatch` boolean and returns `'tumbled'` when the gap between ship and station spin rate exceeds `docking.spinTolerance`, checked before the usual speed-based classification, alongside `'missed'`.
- **Fixed RCS thruster**: `src/data/engines.js` gained a `RCS_ENGINE` constant (8 N, isp 65, no spool lag), fitted automatically (not bought or upgraded) on any level with `stationSpinRate` set, keeping it out of the shop economy.
- **View**: the station's own group now rotates about the approach axis at a constant rate, and the ship's own hull rotates with its roll angle. Added a red radial marker to the station model (`station.js`) so the spin is actually visible — every other part is a solid of revolution about that axis and would look identical while spinning otherwise.
- **New level 11, "Spin Match"**: a station spinning at 0.05 rad/s, otherwise a gentle range/speed profile so the new mechanic is isolated rather than combined with something else to learn at the same time. Verified dockable two ways: a scratch script's bisection search (continuous low-power brake, contact speed 0.033 m/s, 58.6/60 kg fuel left) and a full live playthrough in the browser, which also showed the sticky-valve noise (active from level 7 on, and this is level 11) compounding meaningfully over a long, fine-power burn — a genuine interaction between two existing systems, not a conflict.
- **Accessibility**: ran a review on the new HUD readout and CW/CCW button group; no findings, since both reuse already-verified classes (`.hud__value--warning`, `.engine-toggle__option`, already at the 44×44 touch-target minimum).

Not yet built: true orbital mechanics (Clohessy-Wiltshire), the last and largest item on the roadmap.

## v1.4.0 — Sticky valves and sensor noise (fourth of the "later ideas")

Fourth piece of the post-v1 roadmap. From level 7 on (Brute Force, already flown as powerful and twitchy), nothing is quite exact any more.

- **Sticky valves**: `runCommand` in `src/sim/physics.js` now takes an optional `rng` (defaulting to `Math.random`, overridable for deterministic tests) and, when `config.noise` is present, perturbs a burn's actual power and length by a configurable percentage (`valvePowerJitter`, `valveDurationJitter` in `.config.json`) before running the real integration. This genuinely changes the outcome and is never surfaced to the player; only coasts are exempt, since there is no valve to stick.
- **Sensor noise**: a new `src/lib/sensorNoise.js` gives a small, time-seeded pseudo-random jitter (deterministic in the seed, so a paused readout does not flicker) applied only in `Hud.jsx`'s displayed range, speed and lateral offset, marked with a leading "≈". The ground truth used for contact, scoring and the flight log is untouched; verified live that a skip-to-end coast shows "≈ 2.015 m/s" on the HUD while the flight log logs the exact "2.000 m/s" underneath.
- Both are gated behind a new `FLIGHT_NOISE_FROM_LEVEL = 7` in `src/data/levels.js`, wired through a `hasStickyValves`/`hasSensorNoise` pair on `useMission`; levels 1-6 are completely unaffected.
- Verified via a scratch script that feeding `runCommand` a fixed low (0) vs. high (1) rng produces two different, but each internally deterministic, outcomes, and that a coast command's result is identical regardless of the rng supplied.

## v1.3.0 — Flight plan mode (third of the "later ideas")

Third piece of the post-v1 roadmap. From level 6 on (Patience, the ion engine level that already teaches "plan far ahead"), a **Flight plan mode** toggle sits beside the usual single-fire controls.

- **`src/components/FlightPlanner.jsx`**: the same engine/power/duration and coast fields as `BurnControls`, but "Add burn"/"Add coast" queue a step instead of firing it. The queue is listed below with each step's description and a Remove button, then a single "Run plan" button plays every queued step back in order.
- Shared the burn-input validation and clamping logic between `BurnControls` and `FlightPlanner` via a new `src/lib/commandInput.js`, and the command-to-text labelling (used by both the flight log and the flight plan queue) via `src/lib/commandDisplay.js`, rather than duplicating either.
- **`App.jsx`**'s `Mission` component gained a small plan-runner: each queued command fires and plays back through the same `runCommand`/`usePlayback` pipeline as a single command, then automatically moves to the next one, unless that step ends the mission outright (a bounce does not stop the plan; anything else does, and the remaining queue is cleared).
- Found, while testing this, that the running dev server's `__GAME_CONFIG__` was stale: Vite's `define` reads `.config.json` once at server start, so the `portRadius` value added for lateral thrusters (v1.2.0) was silently missing from the whole of that session's live preview, crashing the instructions drawer once it started reading it. Not a code bug, but worth recording: a long-running dev server needs restarting after a `.config.json` change, same as any other build-time constant.

## v1.2.0 — Lateral thrusters (second of the "later ideas")

Second piece of the post-v1 roadmap. Missions can now drift sideways as well as close in range, and a ship can carry left/right thrusters to correct for it.

- **Physics** (`src/sim/physics.js`, `src/sim/docking.js`): generalised the one-axis integrator to two independent axes, x (range) and z (lateral). Exactly one engine fires per command, on whichever axis it is mounted to; the other axis simply coasts, per Newton's first law. Contact still triggers on range crossing zero, but now also checks the lateral offset at that instant against a configurable `portRadius`: misaligned by more than that, and the result is a new `'missed'` outcome (hit the station's hull off-port), regardless of closing speed. Verified against every pre-existing worked example in DESIGN.md (no regression) plus new cases: a lateral burn leaves the range axis untouched, lateral drift coasts unchanged during a range-axis burn, and both in- and out-of-tolerance contacts classify correctly.
- **New mounts**: `left` and `right`, alongside the existing `fore`/`aft`. `BurnControls` only shows the two extra buttons on a level that has them. `LoadoutPicker` (from level 3 on) now offers all four mounts when a level has lateral thrusters, picked from owned engines, same as fore/aft.
- **Views**: the front view's camera now looks straight ahead along the approach axis, rather than always re-aiming at the port, so a misaligned ship sees the port drift away from the fixed crosshair instead of staying centred. The ship gained two more exhaust plumes for the side thrusters. The HUD gained a "Lateral offset" readout, shown only on levels that use it.
- **Two new levels**: 9, Side Slip (a small starting lateral velocity, teaching "cancel drift early, it compounds over a long coast") and 10, Off Axis (a starting lateral position offset, teaching a burn-coast-burn translate-and-stop manoeuvre). Both hand-flown and confirmed dockable with comfortable fuel margin before being added.
- **A real, pre-existing bug found and fixed along the way**: firing any command immediately after a bounce crashed the app. A bounce leaves the ship exactly at the port (range 0), and the "lost" check's `range > 2 × starting range` threshold was also 0 at that point, so any further forward drift tripped it instantly, with no samples yet recorded for the player to watch. This was reachable on any level, not just the new lateral ones. Fixed by skipping that check when a command starts exactly at the port, and hardened `usePlayback`'s sample lookup against a single-sample result as a second line of defence.

## v1.1.0 — Engine shop (first of the "later ideas")

DESIGN.md section 13 lists several post-v1 ideas (lateral thrusters, flight plan mode, sticky valves/sensor noise, engine shop, rotating station, true orbital mechanics). The owner wants all of these eventually, introduced progressively as levels advance, with the engine shop specifically available from level 3 on. This version is the shop, as the first, self-contained piece of that roadmap.

- **Shop economy**, per the owner's choice: every docking (any docking, not just a new best) adds its score to a single cumulative `scoreBank`; engines are bought from that bank, permanently, once. Puffer is owned from the start, free. Mule costs 800, Whisper 1800, Brute 2800, roughly matching how much a well-flown level earns.
- **`src/hooks/useSaveGame.js`** gained `scoreBank` and `ownedEngines` fields, merged onto existing saves with defaults so nobody's progress resets. `buyEngine(key)` guards against buying twice or buying what you can't afford.
- **`src/components/EngineShop.jsx`**, a drawer off a new "Engine shop (N pts)" button on the level-select screen, listing every engine's stats, cost and owned/buy state. The button only appears once level 3 is unlocked.
- **`src/components/LoadoutPicker.jsx`**: from level 3 on, selecting a level (from the grid, or via a result panel's Next) opens a loadout step instead of launching straight in, letting the player choose fore and aft independently from whichever engines they own, defaulting to the level's own suggested pair where it's owned. Levels 1-2 are untouched, still Puffer-only, no picker, so the basics stay exactly as they were.
- **`src/components/Drawer.jsx`**: extracted the instructions drawer's accessible slide-in panel (focus management, Escape, scrim click) into a shared component, now used by all three drawers.

### Accessibility review

Found one real gap: the loadout picker didn't return focus anywhere on close or cancel, unlike the other two drawers. Fixed by capturing `document.activeElement` at the moment a level is selected (covers both a level-card click and the result panel's Next button, without either needing to know about it) and restoring it when the picker closes. Contrast of the new shop text (success green, accent amber, muted grey, all on the raised surface colour) was checked and comfortably passes: 9.4:1, 7.6:1 and 6.2:1 respectively.

### What's next

Not built yet, per the owner's "coming in as the game progresses" framing: lateral thrusters, flight plan mode, sticky valves/sensor noise, a rotating station to match spin with, and true orbital mechanics. These are bigger, separate pieces of work; engine shop was the one concrete enough to build first.

## v1.0.6 — Deeper physics teaching in the README

Added "The physics, in more depth" to README.md: the equation of motion, specific impulse and the rocket equation (with a worked delta-v budget for level 6's Whisper engine, showing why that level is thrust/spool-limited rather than fuel-limited), the spool-up impulse derivation for both the trapezoid and triangle cases, why RK4 at a fixed time step is used and why steps are split at ramp corners, fuel exhaustion and contact, and the restitution model behind a bounce. All figures (effective exhaust velocities, the level 6 delta-v budget, the docking thresholds) were checked against the actual code and `.config.json` rather than asserted. This sits above the in-game drawer's plain-language version, for anyone who wants the fuller picture. No code changes.

## v1.0.5 — Documentation pass

Brought README.md up to date with the last few versions: the "How to play" drawer, and `InstructionsDrawer.jsx` in the project structure listing. No functional changes.

## v1.0.4 — Cleaner engine toggle

The Fore/Aft buttons carried their engine's name in brackets, e.g. "Fore (Puffer)", which made them busier to read and meant the two buttons weren't the same width. Moved the name out to the "Engine" field label instead, which now reads "Engine (Puffer)" and updates to whichever engine is currently selected; the buttons themselves are just "Fore" and "Aft".

## v1.0.3 — Contact speed and real numbers in the instructions

Prompted by the owner bouncing and asking whether that should have ended the mission, and whether the instructions give the actual safe docking speed.

- **Bounce was already correct**, not a bug: `useMission.js` resets a `'bounce'` event back to `null` so the controls re-enable and play continues, exactly as DESIGN.md intends ("another go"). Confirmed by firing a brake, coasting to a deliberately-engineered 0.200 m/s contact, and checking the Fire/Coast controls stayed enabled afterwards.
- **The flight log was genuinely confusing, and has been fixed.** For a bounce, `physics.js` reflects and shrinks the ship's velocity on contact (restitution), so the log's "speed" column was showing that post-bounce rebound, not the speed that actually triggered the event — in the owner's screenshot, a rebound of -0.058 m/s sat next to "Bounced" with no visible reason, since -0.058 is well under the safe speed. `runCommand` already computed the real contact speed, it just was not being threaded through. Added `contactSpeed` to the log entry (`useMission.js`) and changed `FlightLog.jsx` to show "contact speed" (the number that decided docked/bounce/crash) for any event, with "rebounds at ..." shown alongside it only for a bounce.
- **The instructions never stated the actual thresholds.** `InstructionsDrawer.jsx` said "the safe docking speed" without a number. Now reads `__GAME_CONFIG__.docking.safeSpeed`/`bounceSpeed` directly, so the drawer always states the live values (0.10 m/s / 0.30 m/s) and stays correct if those are ever retuned in `.config.json`.

## v1.0.2 — Divide the two views

The side and front views shared one continuous black rectangle with nothing but a small corner label telling them apart. Added a dividing line (vertical side-by-side, horizontal when stacked below 900px) and a faint per-pane tint, cyan for the side view and amber for the front view, matching the colours already used for the ship's plume and the station's docking-port glow. Simplified the front-view crosshair to just center in its own pane via flexbox instead of separate percentage offsets for the desktop and stacked layouts.

## v1.0.1 — In-game instructions

Added a "How to play" help button (top-right, on both the level-select and mission screens) that opens a right-hand slide-in drawer, per the owner's request.

- `src/components/InstructionsDrawer.jsx` covers two topics: **the controls** (engines, fire/coast, readouts, flight log, skip, nav computer) and **flight physics** (F = ma and why mass matters, impulse, engine spool-up and why it means braking earlier, coasting as Newton's first law, and the safe/bounce/crash speed thresholds), in plain language with a few light formulas, as the owner asked for.
- The drawer closes on Escape, on clicking the scrim, or via its Close button, and returns focus to whichever help button opened it.
- While open, the rest of the page (`<main>`, footer, help button) is marked `inert`, so Tab can't leak focus to the dimmed background and screen readers skip it — `aria-modal` alone doesn't trap focus in most browsers, so this was added after testing actual Tab order, not just the ARIA attributes.
- The owner separately swapped in a real logo (`public/favicon.png`) and added an `app__banner` with it next to the title on the level-select screen; that edit also removed the `<CMFloatAd />` render call from `App.jsx` (the import is still there but unused) — left as-is since it looked like a deliberate choice, not touched here.

### Accessibility review

- Checked contrast of the new drawer text (reuses existing passing tokens), the 44px help button, and keyboard operability.
- Found and fixed a focus-trap gap: without it, Tab could reach the dimmed level-select buttons and the help button behind the open drawer. Fixed with a native `inert` attribute on a wrapper around everything except the drawer, verified by checking `document.activeElement` while tabbing, not just by reading the markup.

## v1.0.0 — All five milestones

Built straight through per DESIGN.md section 12, rather than stopping after each milestone, at the owner's request.

- **Physics.** `src/sim/physics.js` integrates burns and coasts with RK4 at a fixed time step, splitting steps at ramp corners, fuel exhaustion and command end. Verified directly in Node against every worked example in DESIGN.md section 11 (brake, accelerate, coast, trapezoid/triangle spool impulse, fuel exhaustion, all three contact outcomes). Vitest's own dev-server transform pipeline proved unreliable in this environment (see README's Testing section); `npm run build` (plain `vite build`) works fine, so this looks like a Vitest-specific tooling issue, not a project problem.
- **Playable.** `BurnControls`, `Hud` and `FlightLog` implement the full control surface and input validation (section 10): blank/negative/non-numeric entries are rejected inline, power is clamped to each engine's usable range with a note.
- **Views.** One `WebGLRenderer`, split into side and front viewports with the scissor test (`ViewCanvas.jsx`). The side view zooms to keep ship and port framed; the front view sits just ahead of the ship's nose (not inside the hull — see the note below) and shows a fixed crosshair. Playback runs off a ref so the canvas animates every frame without React re-rendering the page; a throttled snapshot drives the HUD text.
- **Content.** All four engines and all eight levels from DESIGN.md sections 4–5. Numerically re-checked level balance after the physics landed (see below) — all eight dock with sensible fuel margins once spool-up lag is accounted for in the braking plan. Level 6's par time was nudged from 220s to 240s for a safer margin, since even a reasonably efficient Whisper approach runs close to 220s. Scoring (section 6) and the star thresholds are implemented and only apply to a docked outcome, per "scored on docking only" — crash/stranded/lost show just the outcome and contact speed. Save data (unlocked levels, best scores) persists to `localStorage` and tolerates missing/corrupt data.
- **Polish.** Starfield, exhaust plumes sized by actual thrust, `prefers-reduced-motion` (turns off plume flicker), responsive stacking below 900px, the optional nav computer toggle (time to contact at the current speed), `public/.htaccess`, CC BY-NC-SA footer and licence graphic, the `cmFloatAd` branding component, and a generated placeholder `favicon.png`.

### Bugs found and fixed during manual testing

- The front-view camera was positioned at the ship's own pivot, which sits *behind* the nose cone — the camera ended up looking out from inside the ship's own hull mesh, rendering a huge close-up polygon instead of the station. Fixed by offsetting the camera to just past the nose tip.
- "Next" was mutating the mission hook's internal level instead of changing the level held by `App`, so the HUD kept showing the previous level's name even though the simulation had moved on. Fixed by having `App` own the current level and remount the mission on change.
- The result panel was showing a fuel/economy/punctuality score breakdown on crash, stranded and lost outcomes. DESIGN.md section 6 says scoring applies to docking only; fixed to compute a score solely on `docked`.
- Retrying a level left the HUD showing the previous attempt's final range/speed/time, because `usePlayback`'s throttled snapshot wasn't cleared. Added a `reset()` to the playback hook and call it alongside `mission.retry()`.

### Level feasibility check

Levels 1–4 use the zero-spool Puffer and dock with a simple full-power brake. Levels 5–8 (Mule, Whisper, Brute, and the mixed loadout) need the brake to start earlier than a naive instant-thrust calculation suggests, to allow for spool-up lag — otherwise the deceleration ramps up too late and the ship crashes. All eight levels were confirmed completable this way, with fuel to spare, directly against the physics module in a scratch Node script.

### Accessibility review

Ran a WCAG 2.1 AA pass after the UI was built. Three issues found and fixed:

- **1.4.11 non-text contrast.** `--colour-border` (`#263252`) measured 1.48:1 against the surface colour, well under the 3:1 minimum for borders and UI components. Replaced with `#5c6a92` (3.50:1 against surface, 3.77:1 against the page background).
- **2.5.5 target size.** The nav computer checkbox was a bare native control well under 44x44px. Wrapped checkbox and label in one `<label>` styled as a 44x44px clickable row.
- **Modal focus.** The result panel (`role="dialog"`) didn't move focus to itself or announce its heading, so keyboard and screen-reader users could miss that a mission had ended. Added `aria-modal`, `aria-labelledby` pointing at the heading, and focus the heading on mount.

Text colour pairs were all checked and already comfortably passed 4.5:1 (body text 17:1, muted labels 6-7:1, status colours 6-8:1 against their surfaces).

### Known gaps / later ideas

Deliberately out of scope for v1, per DESIGN.md sections 1 and 13: lateral/vertical thrusters and drift, queued flight plans, true orbital mechanics, sensor noise, sticky valves, fuel leaks/engine damage, an engine shop, sound, and a cockpit view.
