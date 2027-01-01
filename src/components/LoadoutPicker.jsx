/**
 * @file Pre-launch engine choice for level 3 on: pick which owned engine
 * sits at each mount the level has (fore and aft always; left and right on
 * levels with lateral drift; along and against on levels with true orbital
 * motion), instead of the level fixing them. Defaults to the level's own
 * suggested engine at each mount where it is owned.
 */

import { useId, useState } from 'react'
import { Drawer } from './Drawer.jsx'
import { ENGINES } from '../data/engines.js'

/**
 * @param {string[]} ownedEngines
 * @param {string} suggested Key into ENGINES.
 * @returns {string} suggested if owned, otherwise the always-owned starting engine.
 */
function defaultChoice(ownedEngines, suggested) {
  return ownedEngines.includes(suggested) ? suggested : 'puffer'
}

/**
 * One mount's labelled toggle group of owned engines.
 * @param {Object} props
 * @param {string} props.label
 * @param {string[]} props.ownedKeys
 * @param {string} props.value
 * @param {(key: string) => void} props.onChange
 */
function MountPicker({ label, ownedKeys, value, onChange }) {
  const labelId = useId()
  return (
    <div className="field">
      <span className="field__label" id={labelId}>
        {label}
      </span>
      <div className="engine-toggle" role="group" aria-labelledby={labelId}>
        {ownedKeys.map((key) => (
          <button
            key={key}
            type="button"
            className="engine-toggle__option"
            aria-pressed={value === key}
            onClick={() => onChange(key)}
          >
            {ENGINES[key].name}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * @param {Object} props
 * @param {import('../data/levels.js').Level} props.level
 * @param {string[]} props.ownedEngines
 * @param {() => void} props.onClose
 * @param {(loadout: {foreEngine: string, aftEngine: string, leftEngine?: string, rightEngine?: string, alongEngine?: string, againstEngine?: string}) => void} props.onLaunch
 * @param {{current: HTMLElement|null}} [props.returnFocusRef]
 */
export function LoadoutPicker({ level, ownedEngines, onClose, onLaunch, returnFocusRef }) {
  const hasLateral = Boolean(level.leftEngine && level.rightEngine)
  const hasOrbital = Boolean(level.alongEngine && level.againstEngine)
  const [fore, setFore] = useState(() => defaultChoice(ownedEngines, level.foreEngine))
  const [aft, setAft] = useState(() => defaultChoice(ownedEngines, level.aftEngine))
  const [left, setLeft] = useState(() => defaultChoice(ownedEngines, level.leftEngine ?? 'puffer'))
  const [right, setRight] = useState(() => defaultChoice(ownedEngines, level.rightEngine ?? 'puffer'))
  const [along, setAlong] = useState(() => defaultChoice(ownedEngines, level.alongEngine ?? 'puffer'))
  const [against, setAgainst] = useState(() => defaultChoice(ownedEngines, level.againstEngine ?? 'puffer'))

  const ownedKeys = Object.keys(ENGINES).filter((key) => ownedEngines.includes(key))

  function handleLaunch() {
    onLaunch({
      foreEngine: fore,
      aftEngine: aft,
      ...(hasLateral ? { leftEngine: left, rightEngine: right } : {}),
      ...(hasOrbital ? { alongEngine: along, againstEngine: against } : {}),
    })
  }

  return (
    <Drawer open onClose={onClose} returnFocusRef={returnFocusRef} title={`Loadout: ${level.id}. ${level.name}`}>
      <div className="loadout-form">
        <p className="hud__label">
          Choose which engine sits at each mount before you launch. Bought engines are yours for every level from
          here on; visit the engine shop to unlock more.
        </p>

        <MountPicker label="Fore (brakes)" ownedKeys={ownedKeys} value={fore} onChange={setFore} />
        <MountPicker label="Aft (accelerates)" ownedKeys={ownedKeys} value={aft} onChange={setAft} />
        {hasLateral && (
          <>
            <MountPicker label="Left thruster" ownedKeys={ownedKeys} value={left} onChange={setLeft} />
            <MountPicker label="Right thruster" ownedKeys={ownedKeys} value={right} onChange={setRight} />
          </>
        )}
        {hasOrbital && (
          <>
            <MountPicker label="Along (with the orbit)" ownedKeys={ownedKeys} value={along} onChange={setAlong} />
            <MountPicker
              label="Against (against the orbit)"
              ownedKeys={ownedKeys}
              value={against}
              onChange={setAgainst}
            />
          </>
        )}

        <div className="result__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={handleLaunch}>
            Launch
          </button>
        </div>
      </div>
    </Drawer>
  )
}
