# Progress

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
