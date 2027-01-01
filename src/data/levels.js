/**
 * @file Level data. All ships have a 900 kg dry mass.
 */

/**
 * @typedef {Object} Level
 * @property {number} id
 * @property {string} name
 * @property {number} range Starting distance to the port, metres.
 * @property {number} closingSpeed Starting closing speed, m/s.
 * @property {number} fuel Starting fuel, kg.
 * @property {number} cargo Cargo mass, kg.
 * @property {string} foreEngine Key into ENGINES.
 * @property {string} aftEngine Key into ENGINES.
 * @property {string} [leftEngine] Key into ENGINES. Present on levels with lateral drift.
 * @property {string} [rightEngine] Key into ENGINES. Present on levels with lateral drift.
 * @property {number} [lateralOffset] Starting sideways distance from the port's centre, metres. Default 0.
 * @property {number} [lateralVelocity] Starting sideways speed, m/s. Default 0.
 * @property {number} [stationSpinRate] Radians/second. Present on levels with a rotating station; the ship's own roll rate must match it within a tolerance at contact.
 * @property {string} [alongEngine] Key into ENGINES. Present on levels with true orbital motion.
 * @property {string} [againstEngine] Key into ENGINES. Present on levels with true orbital motion.
 * @property {number} [orbitalRate] Radians/second. Present on levels with true relative orbital motion (the
 *   Clohessy-Wiltshire equations); couples the approach and along-track axes, and turns coasting from "holds
 *   forever" into a genuine orbital drift. Default 0.
 * @property {string} lesson
 * @property {number} parTime Target mission time for full punctuality score, seconds.
 */

const DRY_MASS = 900

/** @type {Level[]} */
export const LEVELS = [
  {
    id: 1,
    name: 'First Contact',
    range: 100,
    closingSpeed: 1.0,
    fuel: 100,
    cargo: 0,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    lesson: 'Brake and coast',
    parTime: 150,
  },
  {
    id: 2,
    name: 'Hot Approach',
    range: 200,
    closingSpeed: 3.0,
    fuel: 100,
    cargo: 0,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    lesson: 'Stopping distance',
    parTime: 110,
  },
  {
    id: 3,
    name: 'Thin Tank',
    range: 150,
    closingSpeed: 1.5,
    fuel: 2.2,
    cargo: 0,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    lesson: 'Fuel budget',
    parTime: 140,
  },
  {
    id: 4,
    name: 'Heavy Load',
    range: 150,
    closingSpeed: 1.5,
    fuel: 100,
    cargo: 1500,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    lesson: 'Mass matters',
    parTime: 170,
  },
  {
    id: 5,
    name: 'Kick in the Back',
    range: 200,
    closingSpeed: 2.0,
    fuel: 80,
    cargo: 0,
    foreEngine: 'mule',
    aftEngine: 'mule',
    lesson: 'Spool-up lag',
    parTime: 130,
  },
  {
    id: 6,
    name: 'Patience',
    range: 150,
    closingSpeed: 1.0,
    fuel: 10,
    cargo: 0,
    foreEngine: 'whisper',
    aftEngine: 'whisper',
    lesson: 'Plan far ahead',
    parTime: 240,
  },
  {
    id: 7,
    name: 'Brute Force',
    range: 150,
    closingSpeed: 2.0,
    fuel: 60,
    cargo: 0,
    foreEngine: 'brute',
    aftEngine: 'brute',
    lesson: 'Tiny burns',
    parTime: 120,
  },
  {
    id: 8,
    name: 'Mixed Bag',
    range: 250,
    closingSpeed: 2.5,
    fuel: 40,
    cargo: 500,
    foreEngine: 'mule',
    aftEngine: 'puffer',
    lesson: 'Choose the right tool',
    parTime: 160,
  },
  {
    id: 9,
    name: 'Side Slip',
    range: 150,
    closingSpeed: 1.0,
    fuel: 60,
    cargo: 0,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    leftEngine: 'puffer',
    rightEngine: 'puffer',
    lateralOffset: 0,
    lateralVelocity: 0.15,
    lesson: 'Cancel lateral drift early',
    parTime: 170,
  },
  {
    id: 10,
    name: 'Off Axis',
    range: 180,
    closingSpeed: 1.2,
    fuel: 60,
    cargo: 0,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    leftEngine: 'puffer',
    rightEngine: 'puffer',
    lateralOffset: 4,
    lateralVelocity: 0,
    lesson: 'Translate across, then stop',
    parTime: 170,
  },
  {
    id: 11,
    name: 'Spin Match',
    range: 150,
    closingSpeed: 1.0,
    fuel: 60,
    cargo: 0,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    stationSpinRate: 0.05,
    lesson: "Match the station's spin before you touch down",
    parTime: 300,
  },
  {
    id: 12,
    name: 'Orbital Drift',
    range: 200,
    closingSpeed: 1.0,
    fuel: 80,
    cargo: 0,
    foreEngine: 'puffer',
    aftEngine: 'puffer',
    alongEngine: 'puffer',
    againstEngine: 'puffer',
    orbitalRate: 0.00003,
    lesson: 'Even a straight coast drifts now',
    parTime: 300,
  },
]

export { DRY_MASS }

/** From this level on, the player picks fore/aft from owned engines instead of the level fixing them. */
export const CUSTOM_LOADOUT_FROM_LEVEL = 3

/** From this level on (Patience, the plan-far-ahead ion engine level), flight plan mode is available. */
export const FLIGHT_PLAN_FROM_LEVEL = 6

/** From this level on (Brute Force, already flown as powerful and twitchy), sticky valves and sensor noise are in play. */
export const FLIGHT_NOISE_FROM_LEVEL = 7
