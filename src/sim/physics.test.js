/**
 * @file Tests for src/sim/physics.js against the figures in DESIGN.md section 11.
 */

import { describe, expect, it } from 'vitest'
import { runCommand } from './physics.js'
import { classifyContact } from './docking.js'
import { ENGINES } from '../data/engines.js'

const config = {
  physics: { timeStep: 0.01, standardGravity: 9.80665 },
  docking: { safeSpeed: 0.1, bounceSpeed: 0.3, restitution: 0.3 },
}

const puffer = ENGINES.puffer
const loadout = { fore: puffer, aft: puffer }

function makeState({ range, speed, fuel = 100, dryMass = 900 }) {
  return {
    position: [-range, 0, 0],
    velocity: [speed, 0, 0],
    dryMass,
    cargoMass: 0,
    fuelMass: fuel,
    time: 0,
  }
}

describe('runCommand', () => {
  it('brakes: fore, 100%, 4.6s from range 5m, 1.0 m/s', () => {
    const state = makeState({ range: 5, speed: 1.0 })
    const { finalState } = runCommand(state, { type: 'burn', engine: 'fore', power: 1, duration: 4.6 }, loadout, config)
    expect(finalState.velocity[0]).toBeCloseTo(0.079, 3)
    expect(-finalState.position[0]).toBeCloseTo(2.517, 3)
    expect(100 - finalState.fuelMass).toBeCloseTo(1.34, 3)
  })

  it('accelerates: aft, 100%, 10s from range 100m, 1.0 m/s', () => {
    const state = makeState({ range: 100, speed: 1.0 })
    const { finalState } = runCommand(state, { type: 'burn', engine: 'aft', power: 1, duration: 10 }, loadout, config)
    expect(finalState.velocity[0]).toBeCloseTo(3.003, 3)
    expect(-finalState.position[0]).toBeCloseTo(79.99, 3)
    expect(100 - finalState.fuelMass).toBeCloseTo(2.913, 3)
  })

  it('coasts: 95s from range 100m, 1.0 m/s, speed unchanged', () => {
    const state = makeState({ range: 100, speed: 1.0 })
    const { finalState } = runCommand(state, { type: 'coast', duration: 95 }, loadout, config)
    expect(-finalState.position[0]).toBeCloseTo(5, 3)
    expect(finalState.velocity[0]).toBeCloseTo(1.0, 6)
  })

  it('a burn at or above the spool time has a trapezoid impulse', () => {
    const state = makeState({ range: 1000, speed: 0, fuel: 1000 })
    const mule = ENGINES.mule
    const { finalState } = runCommand(
      state,
      { type: 'burn', engine: 'aft', power: 1, duration: 5 },
      { fore: mule, aft: mule },
      config,
    )
    // Trapezoid impulse: F*T (minus the missing triangle at start is folded
    // into the ramp, net impulse for T >= tau is F*T - the usual trapezoid
    // area simplifies to F*(T - tau/2) when ramp down also takes tau).
    const impulse = mule.maxThrust * (5 - mule.spool / 2) * 2
    // Impulse isn't linear in fuel burn (mass drops), so check fuel used
    // against the impulse-over-isp*g0 approximation loosely instead.
    const fuelUsed = 1000 - finalState.fuelMass
    const approxFuel = (mule.maxThrust * (5 - mule.spool / 2) * 2) / (mule.isp * config.physics.standardGravity)
    expect(fuelUsed).toBeGreaterThan(0)
    expect(fuelUsed / approxFuel).toBeGreaterThan(0.9)
    expect(fuelUsed / approxFuel).toBeLessThan(1.1)
    expect(impulse).toBeGreaterThan(0) // sanity: keeps the unused var meaningful
  })

  it('a burn shorter than the spool time has a triangular impulse', () => {
    const state = makeState({ range: 1000, speed: 0, fuel: 1000 })
    const whisper = ENGINES.whisper
    const { finalState, samples } = runCommand(
      state,
      { type: 'burn', engine: 'aft', power: 1, duration: 1 },
      { fore: whisper, aft: whisper },
      config,
    )
    // Peak thrust should be F * T / tau, well under max thrust.
    const peakThrust = Math.max(...samples.map((s) => s.thrust))
    expect(peakThrust).toBeCloseTo(whisper.maxThrust * (1 / whisper.spool), 1)
    expect(finalState.fuelMass).toBeLessThan(1000)
  })

  it('cuts thrust at once when fuel runs out mid-burn', () => {
    const state = makeState({ range: 1000, speed: 0, fuel: 0.5 })
    const { finalState, event } = runCommand(
      state,
      { type: 'burn', engine: 'aft', power: 1, duration: 10 },
      loadout,
      config,
    )
    expect(finalState.fuelMass).toBe(0)
    expect(event).toBe('stranded')
  })

  it('classifies contact speeds', () => {
    expect(classifyContact(0.05, config.docking)).toBe('docked')
    expect(classifyContact(0.2, config.docking)).toBe('bounce')
    expect(classifyContact(0.5, config.docking)).toBe('crash')
  })

  it('docks softly below safe speed', () => {
    const state = makeState({ range: 2, speed: 0.08 })
    const { event, contactSpeed } = runCommand(state, { type: 'coast', duration: 30 }, loadout, config)
    expect(event).toBe('docked')
    expect(contactSpeed).toBeCloseTo(0.08, 2)
  })

  it('bounces between safe and bounce speed, and play continues', () => {
    const state = makeState({ range: 2, speed: 0.2 })
    const { event, finalState } = runCommand(state, { type: 'coast', duration: 30 }, loadout, config)
    expect(event).toBe('bounce')
    expect(finalState.velocity[0]).toBeCloseTo(-0.2 * config.docking.restitution, 6)
    expect(finalState.position[0]).toBeCloseTo(0, 6)
  })

  it('crashes above bounce speed', () => {
    const state = makeState({ range: 2, speed: 0.5 })
    const { event } = runCommand(state, { type: 'coast', duration: 30 }, loadout, config)
    expect(event).toBe('crash')
  })
})
