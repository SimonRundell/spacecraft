/**
 * @file Pure, frame-rate-independent physics for a docking burn along the
 * approach axis (x), the sideways axis (z) once lateral thrusters are in
 * play, and the ship's own roll rate once a level has a spinning station.
 * Imports nothing from React or three.js. The whole command is integrated
 * at once with RK4, then the UI plays the resulting samples back.
 */

import { classifyContact } from './docking.js'

/** Effective moment of inertia as a fraction of mass (kg·m² per kg), i.e. 0.5 * (effective radius in m)². */
const SHIP_MOI_FACTOR = 0.5

/** Lever arm of the roll thrusters from the ship's long axis, metres. */
const ROLL_ARM = 1.0

/**
 * @typedef {Object} ShipState
 * @property {[number, number, number]} position Metres. Port at the origin, ship starts at negative x.
 * @property {[number, number, number]} velocity Metres/second. Positive x is towards the station.
 * @property {number} rollAngle Radians, the ship's own roll about its long axis.
 * @property {number} rollRate Radians/second.
 * @property {number} dryMass Kilograms.
 * @property {number} cargoMass Kilograms.
 * @property {number} fuelMass Kilograms.
 * @property {number} time Mission time, seconds.
 */

/**
 * @typedef {Object} Engine
 * @property {string} name
 * @property {number} maxThrust Newtons.
 * @property {number} isp Specific impulse, seconds.
 * @property {number} spool Spool time, seconds (tau).
 * @property {number} minPower Minimum usable power, 0-1.
 */

/**
 * @typedef {Object} Loadout
 * @property {Engine} fore
 * @property {Engine} aft
 * @property {Engine} [left] Present on levels with lateral drift.
 * @property {Engine} [right] Present on levels with lateral drift.
 * @property {Engine} [cw] The fixed RCS spec, present on levels with a rotating station.
 * @property {Engine} [ccw] Same RCS spec, opposite sign.
 */

/**
 * Which state axis a mount pushes along, and which sign of that axis it pushes towards.
 * @type {Record<string, {axis: 'x'|'z'|'roll', sign: 1|-1}>}
 */
const ENGINE_MOUNTS = {
  fore: { axis: 'x', sign: -1 },
  aft: { axis: 'x', sign: 1 },
  left: { axis: 'z', sign: -1 },
  right: { axis: 'z', sign: 1 },
  cw: { axis: 'roll', sign: 1 },
  ccw: { axis: 'roll', sign: -1 },
}

/**
 * @typedef {Object} Command
 * @property {'burn'|'coast'} type
 * @property {'fore'|'aft'|'left'|'right'|'cw'|'ccw'} [engine] Required when type is 'burn'.
 * @property {number} [power] 0-1, required when type is 'burn'.
 * @property {number} duration Commanded burn length, or coast length, in seconds.
 */

/**
 * @typedef {Object} Sample
 * @property {number} time
 * @property {number} range Distance to the port (metres); -position[0].
 * @property {number} speed Closing speed (m/s); velocity[0].
 * @property {number} lateralOffset Sideways distance from the port's centre (metres); position[2].
 * @property {number} lateralSpeed Sideways speed (m/s); velocity[2].
 * @property {number} rollAngle Radians, the ship's own roll. Only meaningful on levels with a rotating station.
 * @property {number} rollRate Radians/second.
 * @property {number} fuelMass
 * @property {number} thrust Instantaneous thrust magnitude, newtons.
 */

/**
 * @typedef {Object} RunResult
 * @property {Sample[]} samples
 * @property {ShipState} finalState
 * @property {null|'docked'|'bounce'|'crash'|'missed'|'stranded'|'lost'|'tumbled'} event
 * @property {number} [contactSpeed] Present when event is 'docked', 'bounce', 'crash', 'missed' or 'tumbled'.
 * @property {number} [contactLateralOffset] Present alongside contactSpeed.
 */

/**
 * Thrust ramp multiplier for a burn of total commanded duration T at time t
 * since ignition, for an engine with spool time tau. Linear ramp up over the
 * first tau seconds, linear ramp down over the last tau seconds after cut-off.
 * @param {number} t Seconds since ignition.
 * @param {number} commandedT Commanded burn length.
 * @param {number} tau Spool time.
 * @returns {number} 0-1.
 */
function rampMultiplier(t, commandedT, tau) {
  if (tau <= 0) return t < commandedT ? 1 : 0
  if (t < 0) return 0
  if (t < Math.min(tau, commandedT)) {
    // Ramping up, whether or not cut-off arrives before full thrust.
    return t / tau
  }
  if (t < commandedT) {
    // Plateau: only reached when commandedT >= tau.
    return 1
  }
  const sinceCutoff = t - commandedT
  const peak = commandedT < tau ? commandedT / tau : 1
  if (sinceCutoff < tau) {
    return peak * (1 - sinceCutoff / tau)
  }
  return 0
}

/**
 * Derivative of state for RK4: every axis' velocity, whichever one the
 * firing engine (if any) accelerates, and fuel burn rate. A roll burn turns
 * its thrust into a torque via a fixed lever arm, and divides by the ship's
 * own moment of inertia instead of its mass, the rotational analogue of
 * F = ma.
 * @param {{x: number, vx: number, z: number, vz: number, r: number, vr: number, fuel: number}} y
 * @param {number} tSinceIgnition
 * @param {{engine: Engine, commandedT: number, sign: 1|-1, axis: 'x'|'z'|'roll', dryMass: number, cargoMass: number, power: number}|null} burn Null for a coast.
 * @param {number} g0
 * @returns {{dx: number, dvx: number, dz: number, dvz: number, dr: number, dvr: number, dfuel: number, thrust: number}}
 */
function derivative(y, tSinceIgnition, burn, g0) {
  if (!burn || y.fuel <= 0) {
    return { dx: y.vx, dvx: 0, dz: y.vz, dvz: 0, dr: y.vr, dvr: 0, dfuel: 0, thrust: 0 }
  }
  const { engine, commandedT, sign, axis, dryMass, cargoMass, power } = burn
  const ramp = rampMultiplier(tSinceIgnition, commandedT, engine.spool)
  const thrust = power * engine.maxThrust * ramp
  const mass = dryMass + cargoMass + y.fuel
  const mdot = thrust / (engine.isp * g0)
  const linearAccel = axis === 'roll' ? 0 : (sign * thrust) / mass
  const angularAccel = axis === 'roll' ? (sign * thrust * ROLL_ARM) / (SHIP_MOI_FACTOR * mass) : 0
  return {
    dx: y.vx,
    dvx: axis === 'x' ? linearAccel : 0,
    dz: y.vz,
    dvz: axis === 'z' ? linearAccel : 0,
    dr: y.vr,
    dvr: angularAccel,
    dfuel: -mdot,
    thrust,
  }
}

/**
 * One RK4 step of fixed size h.
 * @returns {{x: number, vx: number, z: number, vz: number, r: number, vr: number, fuel: number}}
 */
function rk4Step(y, t, h, burn, g0) {
  function advance(base, k, frac) {
    return {
      x: base.x + frac * k.dx,
      vx: base.vx + frac * k.dvx,
      z: base.z + frac * k.dz,
      vz: base.vz + frac * k.dvz,
      r: base.r + frac * k.dr,
      vr: base.vr + frac * k.dvr,
      fuel: base.fuel + frac * k.dfuel,
    }
  }
  const k1 = derivative(y, t, burn, g0)
  const k2 = derivative(advance(y, k1, h / 2), t + h / 2, burn, g0)
  const k3 = derivative(advance(y, k2, h / 2), t + h / 2, burn, g0)
  const k4 = derivative(advance(y, k3, h), t + h, burn, g0)
  return {
    x: y.x + (h / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx),
    vx: y.vx + (h / 6) * (k1.dvx + 2 * k2.dvx + 2 * k3.dvx + k4.dvx),
    z: y.z + (h / 6) * (k1.dz + 2 * k2.dz + 2 * k3.dz + k4.dz),
    vz: y.vz + (h / 6) * (k1.dvz + 2 * k2.dvz + 2 * k3.dvz + k4.dvz),
    r: y.r + (h / 6) * (k1.dr + 2 * k2.dr + 2 * k3.dr + k4.dr),
    vr: y.vr + (h / 6) * (k1.dvr + 2 * k2.dvr + 2 * k3.dvr + k4.dvr),
    fuel: y.fuel + (h / 6) * (k1.dfuel + 2 * k2.dfuel + 2 * k3.dfuel + k4.dfuel),
  }
}

/**
 * Runs one command (a burn or a coast) to completion, or to whatever contact
 * or exhaustion event ends it first. Splits the fixed time step at ramp
 * corners, fuel exhaustion and command end so none of these is smeared
 * across a step.
 * @param {ShipState} state
 * @param {Command} command
 * @param {Loadout} loadout
 * @param {{physics: {timeStep: number, standardGravity: number}, docking: {safeSpeed: number, bounceSpeed: number, restitution: number, portRadius: number, spinTolerance: number, stationSpinRate?: number}, noise?: {valvePowerJitter: number, valveDurationJitter: number}}} config `noise` is omitted or undefined on levels where sticky valves are not yet in play. `docking.stationSpinRate` is omitted on levels without a rotating station.
 * @param {() => number} [rng] 0-1 random source for the sticky-valve jitter; defaults to Math.random, overridable for deterministic tests.
 * @returns {RunResult}
 */
export function runCommand(state, command, loadout, config, rng = Math.random) {
  const { timeStep, standardGravity: g0 } = config.physics
  const { safeSpeed, bounceSpeed, restitution, portRadius, spinTolerance, stationSpinRate } = config.docking

  const startRange = -state.position[0]
  const mount = command.type === 'burn' ? ENGINE_MOUNTS[command.engine] : null

  // Sticky valves: once unlocked, a burn's actual power and length drift a
  // little from what was commanded, the way a real valve would. The player
  // is never told by how much; that is the point (leave yourself a margin).
  let actualPower = command.power
  let actualDuration = command.duration
  if (command.type === 'burn' && config.noise) {
    const powerJitter = 1 + (rng() * 2 - 1) * config.noise.valvePowerJitter
    const durationJitter = 1 + (rng() * 2 - 1) * config.noise.valveDurationJitter
    actualPower = Math.min(1, Math.max(0, command.power * powerJitter))
    actualDuration = Math.max(0, command.duration * durationJitter)
  }

  const burn =
    command.type === 'burn'
      ? {
          engine: loadout[command.engine],
          commandedT: actualDuration,
          sign: mount.sign,
          axis: mount.axis,
          power: actualPower,
          dryMass: state.dryMass,
          cargoMass: state.cargoMass,
        }
      : null

  const commandedEnd = burn ? actualDuration : command.duration
  const tauEnd = burn ? actualDuration + burn.engine.spool : commandedEnd
  const totalDuration = burn ? tauEnd : commandedEnd

  let breakpoints
  if (burn) {
    breakpoints = [...new Set([0, Math.min(burn.engine.spool, burn.commandedT), burn.commandedT, tauEnd])]
      .filter((p) => p <= totalDuration + 1e-9)
      .sort((a, b) => a - b)
  } else {
    breakpoints = [0, totalDuration]
  }

  let y = {
    x: state.position[0],
    vx: state.velocity[0],
    z: state.position[2],
    vz: state.velocity[2],
    r: state.rollAngle,
    vr: state.rollRate,
    fuel: state.fuelMass,
  }
  let t = 0
  const samples = []
  let event = null
  let contactSpeed
  let contactLateralOffset

  samples.push({
    time: state.time,
    range: -y.x,
    speed: y.vx,
    lateralOffset: y.z,
    lateralSpeed: y.vz,
    rollAngle: y.r,
    rollRate: y.vr,
    fuelMass: y.fuel,
    thrust: 0,
  })

  outer: for (let segIdx = 0; segIdx < breakpoints.length - 1; segIdx++) {
    const segStart = breakpoints[segIdx]
    const segEnd = breakpoints[segIdx + 1]
    let segT = segStart

    while (segT < segEnd - 1e-12) {
      let h = Math.min(timeStep, segEnd - segT)
      const before = { ...y }
      const beforeRange = -before.x

      // Will fuel run out inside this step? Bisect to find the moment.
      if (burn && y.fuel > 0) {
        const probe = rk4Step(y, segT, h, burn, g0)
        if (probe.fuel < 0) {
          h = bisectFuelExhaustion(y, segT, h, burn, g0)
        }
      }

      const next = rk4Step(y, segT, h, burn, g0)
      const afterRange = -next.x
      next.fuel = Math.max(0, next.fuel)

      // Contact: range crosses zero within this step.
      if (beforeRange > 0 && afterRange <= 0) {
        const frac = beforeRange / (beforeRange - afterRange)
        const contactH = h * frac
        const atContact = rk4Step(y, segT, contactH, burn, g0)
        contactSpeed = Math.abs(atContact.vx)
        contactLateralOffset = atContact.z
        const spinMismatch = stationSpinRate !== undefined && Math.abs(atContact.vr - stationSpinRate) > spinTolerance
        samples.push({
          time: state.time + segT + contactH,
          range: 0,
          speed: atContact.vx,
          lateralOffset: atContact.z,
          lateralSpeed: atContact.vz,
          rollAngle: atContact.r,
          rollRate: atContact.vr,
          fuelMass: Math.max(0, atContact.fuel),
          thrust: derivative(atContact, segT + contactH, burn, g0).thrust,
        })
        event = classifyContact(contactSpeed, contactLateralOffset, spinMismatch, { safeSpeed, bounceSpeed, portRadius })
        if (event === 'bounce') {
          y = {
            x: 0,
            vx: -restitution * atContact.vx,
            z: atContact.z,
            vz: atContact.vz,
            r: atContact.r,
            vr: atContact.vr,
            fuel: Math.max(0, atContact.fuel),
          }
          samples.push({
            time: state.time + segT + contactH,
            range: 0,
            speed: y.vx,
            lateralOffset: y.z,
            lateralSpeed: y.vz,
            rollAngle: y.r,
            rollRate: y.vr,
            fuelMass: y.fuel,
            thrust: 0,
          })
        } else {
          y = atContact
          y.fuel = Math.max(0, y.fuel)
        }
        t = segT + contactH
        break outer
      }

      // Lost: range exceeds twice the starting range. Skipped when this
      // command starts exactly at the port (just after a bounce), where
      // startRange is 0 and any forward drift would otherwise trip this
      // immediately, with no samples yet recorded to play back.
      if (startRange > 0 && afterRange > startRange * 2) {
        y = next
        t = segT + h
        event = 'lost'
        break outer
      }

      y = next
      segT += h
      t = segT

      samples.push({
        time: state.time + t,
        range: -y.x,
        speed: y.vx,
        lateralOffset: y.z,
        lateralSpeed: y.vz,
        rollAngle: y.r,
        rollRate: y.vr,
        fuelMass: y.fuel,
        thrust: derivative(y, t, burn, g0).thrust,
      })
    }
  }

  if (!event && y.fuel <= 0 && y.vx <= 0 && -y.x > safeSpeed) {
    event = 'stranded'
  }

  const finalState = {
    position: [y.x, state.position[1], y.z],
    velocity: [y.vx, state.velocity[1], y.vz],
    rollAngle: y.r,
    rollRate: y.vr,
    dryMass: state.dryMass,
    cargoMass: state.cargoMass,
    fuelMass: y.fuel,
    time: state.time + t,
  }

  return {
    samples,
    finalState,
    event,
    ...(contactSpeed !== undefined ? { contactSpeed, contactLateralOffset } : {}),
  }
}

/**
 * Finds, by bisection, the largest step size h' <= h after which fuel has
 * not yet gone negative, so the step that crosses zero fuel is split there.
 * @returns {number}
 */
function bisectFuelExhaustion(y, t, h, burn, g0) {
  let lo = 0
  let hi = h
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    const probe = rk4Step(y, t, mid, burn, g0)
    if (probe.fuel < 0) {
      hi = mid
    } else {
      lo = mid
    }
  }
  return lo
}
