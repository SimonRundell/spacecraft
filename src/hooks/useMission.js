/**
 * @file Mission state: the ship, the flight log and the outcome, driven by a reducer.
 * Holds no playback timing; that is usePlayback's job.
 */

import { useCallback, useMemo, useReducer } from 'react'
import { runCommand } from '../sim/physics.js'
import { ENGINES, RCS_ENGINE } from '../data/engines.js'
import { FLIGHT_NOISE_FROM_LEVEL } from '../data/levels.js'

/**
 * @param {import('../data/levels.js').Level} level
 * @returns {import('../sim/physics.js').ShipState}
 */
function initialShipState(level) {
  return {
    position: [-level.range, 0, level.lateralOffset ?? 0],
    velocity: [level.closingSpeed, 0, level.lateralVelocity ?? 0],
    // The middle slot is the along-track axis: always 0 on a level with no
    // orbital rate, exactly as it has always implicitly been.
    rollAngle: 0,
    rollRate: 0,
    dryMass: 900,
    cargoMass: level.cargo,
    fuelMass: level.fuel,
    time: 0,
  }
}

/**
 * @param {import('../data/levels.js').Level} level
 * @returns {import('../sim/physics.js').Loadout}
 */
function loadoutFor(level) {
  const loadout = { fore: ENGINES[level.foreEngine], aft: ENGINES[level.aftEngine] }
  if (level.leftEngine) loadout.left = ENGINES[level.leftEngine]
  if (level.rightEngine) loadout.right = ENGINES[level.rightEngine]
  if (level.alongEngine) loadout.along = ENGINES[level.alongEngine]
  if (level.againstEngine) loadout.against = ENGINES[level.againstEngine]
  if (level.stationSpinRate !== undefined) {
    loadout.cw = RCS_ENGINE
    loadout.ccw = RCS_ENGINE
  }
  return loadout
}

/**
 * @param {import('../data/levels.js').Level} level
 */
function initialMissionState(level) {
  return {
    level,
    loadout: loadoutFor(level),
    ship: initialShipState(level),
    log: [],
    burns: 0,
    bounces: 0,
    event: null,
    pendingRun: null,
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'RETRY':
      return initialMissionState(state.level)
    case 'QUEUE_RUN':
      return { ...state, pendingRun: { command: action.command, result: action.result } }
    case 'COMMIT_RUN': {
      if (!state.pendingRun) return state
      const { command, result } = state.pendingRun
      const entry = {
        id: state.log.length,
        command,
        event: result.event,
        range: -result.finalState.position[0],
        speed: result.finalState.velocity[0],
        lateralOffset: result.finalState.position[2],
        lateralSpeed: result.finalState.velocity[2],
        alongOffset: result.finalState.position[1],
        alongSpeed: result.finalState.velocity[1],
        rollRate: result.finalState.rollRate,
        contactSpeed: result.contactSpeed,
        contactLateralOffset: result.contactLateralOffset,
        contactAlongOffset: result.contactAlongOffset,
        fuelMass: result.finalState.fuelMass,
        time: result.finalState.time,
      }
      return {
        ...state,
        ship: result.finalState,
        log: [...state.log, entry],
        burns: state.burns + (command.type === 'burn' ? 1 : 0),
        bounces: state.bounces + (result.event === 'bounce' ? 1 : 0),
        event: result.event === 'bounce' ? null : result.event,
        pendingRun: null,
      }
    }
    default:
      return state
  }
}

/**
 * @param {import('../data/levels.js').Level} level
 */
export function useMission(level) {
  const [state, dispatch] = useReducer(reducer, level, initialMissionState)

  /**
   * Runs a command against the current ship state and queues the result for
   * playback, without committing it to mission state yet.
   * @param {import('../sim/physics.js').Command} command
   * @returns {import('../sim/physics.js').RunResult}
   */
  const hasStickyValves = state.level.id >= FLIGHT_NOISE_FROM_LEVEL
  const stationSpinRate = state.level.stationSpinRate
  const orbitalRate = state.level.orbitalRate

  const fireCommand = useCallback(
    (command) => {
      const config = {
        ...__GAME_CONFIG__,
        docking: { ...__GAME_CONFIG__.docking, stationSpinRate, orbitalRate },
        noise: hasStickyValves ? __GAME_CONFIG__.noise : undefined,
      }
      const result = runCommand(state.ship, command, state.loadout, config)
      dispatch({ type: 'QUEUE_RUN', command, result })
      return result
    },
    [state.ship, state.loadout, hasStickyValves, stationSpinRate, orbitalRate],
  )

  const commitRun = useCallback(() => dispatch({ type: 'COMMIT_RUN' }), [])
  const retry = useCallback(() => dispatch({ type: 'RETRY' }), [])

  const fuelAtStart = state.level.fuel
  const range = -state.ship.position[0]
  const speed = state.ship.velocity[0]
  const lateralOffset = state.ship.position[2]
  const lateralSpeed = state.ship.velocity[2]
  const alongOffset = state.ship.position[1]
  const alongSpeed = state.ship.velocity[1]
  const hasLateralThrusters = Boolean(state.loadout.left)
  const hasRotatingStation = Boolean(state.loadout.cw)
  const hasOrbitalMotion = Boolean(state.loadout.along)
  const rollRate = state.ship.rollRate
  const hasSensorNoise = hasStickyValves

  const isStruggling = useMemo(
    () => state.event === null && range > 0 && state.ship.fuelMass <= 0 && speed <= 0,
    [state.event, range, speed, state.ship.fuelMass],
  )

  return {
    state,
    fireCommand,
    commitRun,
    retry,
    fuelAtStart,
    range,
    speed,
    lateralOffset,
    lateralSpeed,
    alongOffset,
    alongSpeed,
    hasLateralThrusters,
    hasRotatingStation,
    hasOrbitalMotion,
    stationSpinRate,
    rollRate,
    hasSensorNoise,
    isStruggling,
  }
}
