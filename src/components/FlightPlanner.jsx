/**
 * @file Flight plan mode: queue several burns and coasts before running any
 * of them, rather than firing one command at a time. Available from level 6
 * on. Shares its input validation with BurnControls.
 */

import { useState } from 'react'
import { BURN_DURATION } from '../data/engines.js'
import { parsePositive, validateBurnInputs } from '../lib/commandInput.js'
import { describeCommand, ENGINE_LABEL } from '../lib/commandDisplay.js'

/**
 * @param {Object} props
 * @param {import('../sim/physics.js').Engine & {name: string}} props.foreEngine
 * @param {import('../sim/physics.js').Engine & {name: string}} props.aftEngine
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.leftEngine
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.rightEngine
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.cwEngine Present on levels with a rotating station.
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.ccwEngine Present on levels with a rotating station.
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.alongEngine Present on levels with true orbital motion.
 * @param {(import('../sim/physics.js').Engine & {name: string})|undefined} props.againstEngine Present on levels with true orbital motion.
 * @param {Array<{id: number, command: import('../sim/physics.js').Command}>} props.plan
 * @param {(command: import('../sim/physics.js').Command) => void} props.onAdd
 * @param {(id: number) => void} props.onRemove
 * @param {() => void} props.onRun
 * @param {boolean} props.disabled Whether adding to or editing the plan is disabled (a leg is playing, or the mission has ended).
 * @param {boolean} props.isRunning Whether the plan itself is currently running.
 */
export function FlightPlanner({
  foreEngine,
  aftEngine,
  leftEngine,
  rightEngine,
  cwEngine,
  ccwEngine,
  alongEngine,
  againstEngine,
  plan,
  onAdd,
  onRemove,
  onRun,
  disabled,
  isRunning,
}) {
  const [engineKey, setEngineKey] = useState('aft')
  const [powerText, setPowerText] = useState('100')
  const [burnDurationText, setBurnDurationText] = useState('1')
  const [coastDurationText, setCoastDurationText] = useState('10')
  const [powerClampNote, setPowerClampNote] = useState('')
  const [errors, setErrors] = useState({})

  const engines = {
    fore: foreEngine,
    aft: aftEngine,
    left: leftEngine,
    right: rightEngine,
    cw: cwEngine,
    ccw: ccwEngine,
    along: alongEngine,
    against: againstEngine,
  }
  const engine = engines[engineKey]

  function handleAddBurn() {
    const { errors: nextErrors, clampNote, parsed } = validateBurnInputs(powerText, burnDurationText, engine)
    setErrors(nextErrors)
    setPowerClampNote(clampNote)
    if (!parsed) return
    onAdd({ type: 'burn', engine: engineKey, power: parsed.power, duration: parsed.duration })
  }

  function handleAddCoast() {
    const duration = parsePositive(coastDurationText)
    if (duration === null || duration <= 0) {
      setErrors((prev) => ({ ...prev, coastDuration: 'Enter a coast time greater than 0.' }))
      return
    }
    setErrors((prev) => ({ ...prev, coastDuration: undefined }))
    onAdd({ type: 'coast', duration })
  }

  return (
    <div className="controls">
      <div className="controls__row">
        <div className="field">
          <span className="field__label" id="plan-engine-label">
            Engine <span className="field__label-detail">({engine.name})</span>
          </span>
          <div className="engine-toggle" role="group" aria-labelledby="plan-engine-label">
            {['fore', 'aft', 'left', 'right', 'cw', 'ccw', 'along', 'against']
              .filter((key) => engines[key])
              .map((key) => (
                <button
                  key={key}
                  type="button"
                  className="engine-toggle__option"
                  aria-pressed={engineKey === key}
                  onClick={() => setEngineKey(key)}
                  disabled={disabled}
                >
                  {ENGINE_LABEL[key]}
                </button>
              ))}
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="plan-power-input">
            Power (%)
          </label>
          <input
            id="plan-power-input"
            className="field__input"
            type="number"
            min="0"
            max="100"
            value={powerText}
            onChange={(e) => setPowerText(e.target.value)}
            disabled={disabled}
            aria-describedby="plan-power-error plan-power-note"
          />
          {errors.power && (
            <span className="field__error" id="plan-power-error" role="alert">
              {errors.power}
            </span>
          )}
          {powerClampNote && (
            <span className="field__error" id="plan-power-note" role="status">
              {powerClampNote}
            </span>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="plan-burn-duration-input">
            Duration (s)
          </label>
          <input
            id="plan-burn-duration-input"
            className="field__input"
            type="number"
            min={BURN_DURATION.min}
            max={BURN_DURATION.max}
            step={BURN_DURATION.step}
            value={burnDurationText}
            onChange={(e) => setBurnDurationText(e.target.value)}
            disabled={disabled}
            aria-describedby="plan-burn-duration-error"
          />
          {errors.burnDuration && (
            <span className="field__error" id="plan-burn-duration-error" role="alert">
              {errors.burnDuration}
            </span>
          )}
        </div>

        <button type="button" className="btn btn--secondary" onClick={handleAddBurn} disabled={disabled}>
          Add burn
        </button>
      </div>

      <div className="controls__row">
        <div className="field">
          <label className="field__label" htmlFor="plan-coast-duration-input">
            Coast (s)
          </label>
          <input
            id="plan-coast-duration-input"
            className="field__input"
            type="number"
            min="0"
            step="0.1"
            value={coastDurationText}
            onChange={(e) => setCoastDurationText(e.target.value)}
            disabled={disabled}
            aria-describedby="plan-coast-duration-error"
          />
          {errors.coastDuration && (
            <span className="field__error" id="plan-coast-duration-error" role="alert">
              {errors.coastDuration}
            </span>
          )}
        </div>

        <button type="button" className="btn btn--secondary" onClick={handleAddCoast} disabled={disabled}>
          Add coast
        </button>
      </div>

      <ol className="flight-plan__queue" aria-label="Flight plan queue">
        {plan.length === 0 && <p className="hud__label">No commands queued yet.</p>}
        {plan.map((item, index) => (
          <li key={item.id} className="flight-plan__item">
            <span className="flight-plan__item-index">{index + 1}.</span>
            <span>{describeCommand(item.command)}</span>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => onRemove(item.id)}
              disabled={disabled}
              aria-label={`Remove step ${index + 1}, ${describeCommand(item.command)}`}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>

      <button type="button" className="btn btn--primary" onClick={onRun} disabled={disabled || plan.length === 0}>
        {isRunning ? 'Running plan\u2026' : 'Run plan'}
      </button>
    </div>
  )
}
