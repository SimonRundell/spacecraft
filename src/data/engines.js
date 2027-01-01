/**
 * @file Engine data. Fore and aft are fitted separately, so mixed pairs are possible.
 */

/** @typedef {import('../sim/physics.js').Engine} Engine */

/** @type {Record<string, Engine & {character: string, cost: number}>} */
export const ENGINES = {
  puffer: {
    name: 'Puffer',
    maxThrust: 200,
    isp: 70,
    spool: 0,
    minPower: 0.01,
    character: 'Cold gas. Predictable, thirsty.',
    cost: 0,
  },
  mule: {
    name: 'Mule',
    maxThrust: 800,
    isp: 220,
    spool: 0.5,
    minPower: 0.1,
    character: 'Monopropellant. Good all-rounder, slight lag.',
    cost: 800,
  },
  whisper: {
    name: 'Whisper',
    maxThrust: 20,
    isp: 3000,
    spool: 5,
    minPower: 0.1,
    character: 'Ion. Sips fuel, needs planning.',
    cost: 1800,
  },
  brute: {
    name: 'Brute',
    maxThrust: 4000,
    isp: 300,
    spool: 0.2,
    minPower: 0.4,
    character: 'Bipropellant. Powerful and twitchy.',
    cost: 2800,
  },
}

/** Engine owned by every new save, free of charge. */
export const STARTING_ENGINE = 'puffer'

/** Burn duration limits shared by every engine, in seconds. */
export const BURN_DURATION = { min: 0.1, max: 600, step: 0.1 }
