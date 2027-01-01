/**
 * @file Shared parsing and clamping for the burn/coast input fields, used by
 * both the single-fire controls and the flight plan queue's add-command form.
 */

import { BURN_DURATION } from '../data/engines.js'

/**
 * @param {string} value
 * @returns {number|null} Parsed non-negative finite number, or null if invalid.
 */
export function parsePositive(value) {
  if (value.trim() === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return null
  return n
}

/**
 * Validates and clamps a burn's power and duration text against an engine's
 * usable range and the game's burn-duration limits.
 * @param {string} powerText
 * @param {string} durationText
 * @param {import('../sim/physics.js').Engine} engine
 * @returns {{errors: {power?: string, burnDuration?: string}, clampNote: string, parsed: {power: number, duration: number}|null}}
 */
export function validateBurnInputs(powerText, durationText, engine) {
  const errors = {}
  const power = parsePositive(powerText)
  const duration = parsePositive(durationText)

  if (power === null) errors.power = 'Enter a power percentage of 0 or more.'
  if (duration === null || duration <= 0) errors.burnDuration = 'Enter a burn time greater than 0.'

  let clampedPower = power
  let clampNote = ''
  if (power !== null) {
    const minPercent = engine.minPower * 100
    if (power < minPercent) {
      clampedPower = minPercent
      clampNote = `Clamped up to the engine's minimum, ${minPercent.toFixed(0)}%.`
    } else if (power > 100) {
      clampedPower = 100
      clampNote = "Clamped down to the engine's maximum, 100%."
    }
  }

  let clampedDuration = duration
  if (duration !== null) {
    if (duration < BURN_DURATION.min) clampedDuration = BURN_DURATION.min
    if (duration > BURN_DURATION.max) clampedDuration = BURN_DURATION.max
  }

  if (Object.keys(errors).length > 0) return { errors, clampNote, parsed: null }
  return { errors, clampNote, parsed: { power: clampedPower / 100, duration: clampedDuration } }
}
