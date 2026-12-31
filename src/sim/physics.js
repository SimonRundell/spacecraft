/**
 * @file Pure, frame-rate-independent physics for a one-axis docking burn.
 * Imports nothing from React or three.js. The whole command is integrated
 * at once with RK4, then the UI plays the resulting samples back.
 */

import { classifyContact } from './docking.js'

/**
 * @typedef {Object} ShipState
 * @property {[number, number, number]} position Metres. Port at the origin, ship starts at negative x.
 * @property {[number, number, number]} velocity Metres/second. Positive x is towards the station.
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
 */

/**
 * @typedef {Object} Command
 * @property {'burn'|'coast'} type
 * @property {'fore'|'aft'} [engine] Required when type is 'burn'.
 * @property {number} [power] 0-1, required when type is 'burn'.
 * @property {number} duration Commanded burn length, or coast length, in seconds.
 */

/**
 * @typedef {Object} Sample
 * @property {number} time
 * @property {number} range Distance to the port (metres); -position[0].
 * @property {number} speed Closing speed (m/s); velocity[0].
 * @property {number} fuelMass
 * @property {number} thrust Instantaneous thrust magnitude, newtons.
 */

/**
 * @typedef {Object} RunResult
 * @property {Sample[]} samples
 * @property {ShipState} finalState
 * @property {null|'docked'|'bounce'|'crash'|'stranded'|'lost'} event
 * @property {number} [contactSpeed] Present when event is 'docked', 'bounce' or 'crash'.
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
 * Derivative of state for RK4: velocity, acceleration and fuel burn rate.
 * @param {{x: number, v: number, fuel: number}} y
 * @param {number} tSinceIgnition
 * @param {{engine: Engine, commandedT: number, sign: 1|-1, dryMass: number, cargoMass: number}|null} burn Null for a coast.
 * @returns {{dx: number, dv: number, dfuel: number, thrust: number}}
 */
function derivative(y, tSinceIgnition, burn, g0) {
  if (!burn || y.fuel <= 0) {
    return { dx: y.v, dv: 0, dfuel: 0, thrust: 0 }
  }
  const { engine, commandedT, sign, dryMass, cargoMass, power } = burn
  const ramp = rampMultiplier(tSinceIgnition, commandedT, engine.spool)
  const thrust = power * engine.maxThrust * ramp
  const mass = dryMass + cargoMass + y.fuel
  const mdot = thrust / (engine.isp * g0)
  return { dx: y.v, dv: (sign * thrust) / mass, dfuel: -mdot, thrust }
}

/**
 * One RK4 step of fixed size h.
 * @returns {{x: number, v: number, fuel: number}}
 */
function rk4Step(y, t, h, burn, g0) {
  const k1 = derivative(y, t, burn, g0)
  const k2 = derivative(
    { x: y.x + (h / 2) * k1.dx, v: y.v + (h / 2) * k1.dv, fuel: y.fuel + (h / 2) * k1.dfuel },
    t + h / 2,
    burn,
    g0,
  )
  const k3 = derivative(
    { x: y.x + (h / 2) * k2.dx, v: y.v + (h / 2) * k2.dv, fuel: y.fuel + (h / 2) * k2.dfuel },
    t + h / 2,
    burn,
    g0,
  )
  const k4 = derivative(
    { x: y.x + h * k3.dx, v: y.v + h * k3.dv, fuel: y.fuel + h * k3.dfuel },
    t + h,
    burn,
    g0,
  )
  return {
    x: y.x + (h / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx),
    v: y.v + (h / 6) * (k1.dv + 2 * k2.dv + 2 * k3.dv + k4.dv),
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
 * @param {{physics: {timeStep: number, standardGravity: number}, docking: {safeSpeed: number, bounceSpeed: number, restitution: number}}} config
 * @returns {RunResult}
 */
export function runCommand(state, command, loadout, config) {
  const { timeStep, standardGravity: g0 } = config.physics
  const { safeSpeed, bounceSpeed, restitution } = config.docking

  const startRange = -state.position[0]
  const burn =
    command.type === 'burn'
      ? {
          engine: command.engine === 'fore' ? loadout.fore : loadout.aft,
          commandedT: command.duration,
          sign: command.engine === 'aft' ? 1 : -1,
          power: command.power,
          dryMass: state.dryMass,
          cargoMass: state.cargoMass,
        }
      : null

  const commandedEnd = command.duration
  const tauEnd = burn ? command.duration + burn.engine.spool : command.duration
  const totalDuration = burn ? tauEnd : commandedEnd

  let breakpoints
  if (burn) {
    breakpoints = [...new Set([0, Math.min(burn.engine.spool, burn.commandedT), burn.commandedT, tauEnd])]
      .filter((p) => p <= totalDuration + 1e-9)
      .sort((a, b) => a - b)
  } else {
    breakpoints = [0, totalDuration]
  }

  let y = { x: state.position[0], v: state.velocity[0], fuel: state.fuelMass }
  let t = 0
  const samples = []
  let event = null
  let contactSpeed

  samples.push({
    time: state.time,
    range: -y.x,
    speed: y.v,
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
        contactSpeed = Math.abs(atContact.v)
        samples.push({
          time: state.time + segT + contactH,
          range: 0,
          speed: atContact.v,
          fuelMass: Math.max(0, atContact.fuel),
          thrust: derivative(atContact, segT + contactH, burn, g0).thrust,
        })
        event = classifyContact(contactSpeed, { safeSpeed, bounceSpeed })
        if (event === 'bounce') {
          y = { x: 0, v: -restitution * atContact.v, fuel: Math.max(0, atContact.fuel) }
          samples.push({
            time: state.time + segT + contactH,
            range: 0,
            speed: y.v,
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

      // Lost: range exceeds twice the starting range.
      if (afterRange > startRange * 2) {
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
        speed: y.v,
        fuelMass: y.fuel,
        thrust: derivative(y, t, burn, g0).thrust,
      })
    }
  }

  if (!event && y.fuel <= 0 && y.v <= 0 && -y.x > safeSpeed) {
    event = 'stranded'
  }

  const finalState = {
    position: [y.x, state.position[1], state.position[2]],
    velocity: [y.v, state.velocity[1], state.velocity[2]],
    dryMass: state.dryMass,
    cargoMass: state.cargoMass,
    fuelMass: y.fuel,
    time: state.time + t,
  }

  return { samples, finalState, event, ...(contactSpeed !== undefined ? { contactSpeed } : {}) }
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
