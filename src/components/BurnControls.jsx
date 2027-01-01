/**
 * @file Engine, power and duration controls for firing a burn or a coast.
 * Rejects blank, negative or non-numeric entries with a message next to the
 * field, and clamps power to the engine's usable range, saying so when it does.
 */

import { useState } from 'react'
import { BURN_DURATION } from '../data/engines.js'

/**
 * @param {string} value
 * @returns {number|null} Parsed non-negative finite number, or null if invalid.
 */
function parsePositive(value) {
  if (value.trim() === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return null
  return n
}

/**
 * @param {Object} props
 * @param {import('../sim/physics.js').Engine & {name: string}} props.foreEngine
 * @param {import('../sim/physics.js').Engine & {name: string}} props.aftEngine
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.leftEngine Present on levels with lateral drift.
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.rightEngine Present on levels with lateral drift.
 * @param {boolean} props.disabled
 * @param {(command: import('../sim/physics.js').Command) => void} props.onFire
 */
export function BurnControls({ foreEngine, aftEngine, leftEngine, rightEngine, disabled, onFire }) {
  const [engineKey, setEngineKey] = useState('aft')
  const [powerText, setPowerText] = useState('100')
  const [burnDurationText, setBurnDurationText] = useState('1')
  const [coastDurationText, setCoastDurationText] = useState('10')
  const [powerClampNote, setPowerClampNote] = useState('')
  const [errors, setErrors] = useState({})

  const engines = { fore: foreEngine, aft: aftEngine, left: leftEngine, right: rightEngine }
  const engine = engines[engineKey]

  function validateBurn() {
    const nextErrors = {}
    const power = parsePositive(powerText)
    const duration = parsePositive(burnDurationText)

    if (power === null) nextErrors.power = 'Enter a power percentage of 0 or more.'
    if (duration === null || duration <= 0) nextErrors.burnDuration = 'Enter a burn time greater than 0.'

    let clampedPower = power
    let note = ''
    if (power !== null) {
      const minPercent = engine.minPower * 100
      if (power < minPercent) {
        clampedPower = minPercent
        note = `Clamped up to the engine's minimum, ${minPercent.toFixed(0)}%.`
      } else if (power > 100) {
        clampedPower = 100
        note = "Clamped down to the engine's maximum, 100%."
      }
    }

    let clampedDuration = duration
    if (duration !== null) {
      if (duration < BURN_DURATION.min) clampedDuration = BURN_DURATION.min
      if (duration > BURN_DURATION.max) clampedDuration = BURN_DURATION.max
    }

    setErrors(nextErrors)
    setPowerClampNote(note)

    if (Object.keys(nextErrors).length > 0) return null
    return { power: clampedPower / 100, duration: clampedDuration }
  }

  function handleFire() {
    const parsed = validateBurn()
    if (!parsed) return
    onFire({ type: 'burn', engine: engineKey, power: parsed.power, duration: parsed.duration })
  }

  function handleCoast() {
    const duration = parsePositive(coastDurationText)
    if (duration === null || duration <= 0) {
      setErrors((prev) => ({ ...prev, coastDuration: 'Enter a coast time greater than 0.' }))
      return
    }
    setErrors((prev) => ({ ...prev, coastDuration: undefined }))
    onFire({ type: 'coast', duration })
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleFire()
    }
  }

  return (
    <div className="controls" onKeyDown={handleKeyDown}>
      <div className="controls__row">
        <div className="field">
          <span className="field__label" id="engine-label">
            Engine <span className="field__label-detail">({engine.name})</span>
          </span>
          <div className="engine-toggle" role="group" aria-labelledby="engine-label">
            <button
              type="button"
              className="engine-toggle__option"
              aria-pressed={engineKey === 'fore'}
              onClick={() => setEngineKey('fore')}
              disabled={disabled}
            >
              Fore
            </button>
            <button
              type="button"
              className="engine-toggle__option"
              aria-pressed={engineKey === 'aft'}
              onClick={() => setEngineKey('aft')}
              disabled={disabled}
            >
              Aft
            </button>
            {leftEngine && rightEngine && (
              <>
                <button
                  type="button"
                  className="engine-toggle__option"
                  aria-pressed={engineKey === 'left'}
                  onClick={() => setEngineKey('left')}
                  disabled={disabled}
                >
                  Left
                </button>
                <button
                  type="button"
                  className="engine-toggle__option"
                  aria-pressed={engineKey === 'right'}
                  onClick={() => setEngineKey('right')}
                  disabled={disabled}
                >
                  Right
                </button>
              </>
            )}
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="power-input">
            Power (%)
          </label>
          <input
            id="power-input"
            className="field__input"
            type="number"
            min="0"
            max="100"
            value={powerText}
            onChange={(e) => setPowerText(e.target.value)}
            disabled={disabled}
            aria-describedby="power-error power-note"
          />
          {errors.power && (
            <span className="field__error" id="power-error" role="alert">
              {errors.power}
            </span>
          )}
          {powerClampNote && (
            <span className="field__error" id="power-note" role="status">
              {powerClampNote}
            </span>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="burn-duration-input">
            Duration (s)
          </label>
          <input
            id="burn-duration-input"
            className="field__input"
            type="number"
            min={BURN_DURATION.min}
            max={BURN_DURATION.max}
            step={BURN_DURATION.step}
            value={burnDurationText}
            onChange={(e) => setBurnDurationText(e.target.value)}
            disabled={disabled}
            aria-describedby="burn-duration-error"
          />
          {errors.burnDuration && (
            <span className="field__error" id="burn-duration-error" role="alert">
              {errors.burnDuration}
            </span>
          )}
        </div>

        <button type="button" className="btn btn--primary" onClick={handleFire} disabled={disabled}>
          Fire
        </button>
      </div>

      <div className="controls__row">
        <div className="field">
          <label className="field__label" htmlFor="coast-duration-input">
            Coast (s)
          </label>
          <input
            id="coast-duration-input"
            className="field__input"
            type="number"
            min="0"
            step="0.1"
            value={coastDurationText}
            onChange={(e) => setCoastDurationText(e.target.value)}
            disabled={disabled}
            aria-describedby="coast-duration-error"
          />
          {errors.coastDuration && (
            <span className="field__error" id="coast-duration-error" role="alert">
              {errors.coastDuration}
            </span>
          )}
        </div>

        <button type="button" className="btn btn--secondary" onClick={handleCoast} disabled={disabled}>
          Coast
        </button>
      </div>
    </div>
  )
}
