/**
 * @file Pre-launch engine choice for level 3 on: pick which owned engine
 * sits fore and which sits aft, instead of the level fixing them. Defaults
 * to the level's own suggested pair where it is owned.
 */

import { useState } from 'react'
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
 * @param {Object} props
 * @param {import('../data/levels.js').Level} props.level
 * @param {string[]} props.ownedEngines
 * @param {() => void} props.onClose
 * @param {(loadout: {foreEngine: string, aftEngine: string}) => void} props.onLaunch
 * @param {{current: HTMLElement|null}} [props.returnFocusRef]
 */
export function LoadoutPicker({ level, ownedEngines, onClose, onLaunch, returnFocusRef }) {
  const [fore, setFore] = useState(() => defaultChoice(ownedEngines, level.foreEngine))
  const [aft, setAft] = useState(() => defaultChoice(ownedEngines, level.aftEngine))

  const ownedKeys = Object.keys(ENGINES).filter((key) => ownedEngines.includes(key))

  return (
    <Drawer open onClose={onClose} returnFocusRef={returnFocusRef} title={`Loadout: ${level.id}. ${level.name}`}>
      <p className="hud__label">
        Choose which engine sits fore and which sits aft before you launch. Bought engines are yours for every level
        from here on; visit the engine shop to unlock more.
      </p>

      <div className="field">
        <span className="field__label" id="loadout-fore-label">
          Fore (brakes)
        </span>
        <div className="engine-toggle" role="group" aria-labelledby="loadout-fore-label">
          {ownedKeys.map((key) => (
            <button
              key={key}
              type="button"
              className="engine-toggle__option"
              aria-pressed={fore === key}
              onClick={() => setFore(key)}
            >
              {ENGINES[key].name}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field__label" id="loadout-aft-label">
          Aft (accelerates)
        </span>
        <div className="engine-toggle" role="group" aria-labelledby="loadout-aft-label">
          {ownedKeys.map((key) => (
            <button
              key={key}
              type="button"
              className="engine-toggle__option"
              aria-pressed={aft === key}
              onClick={() => setAft(key)}
            >
              {ENGINES[key].name}
            </button>
          ))}
        </div>
      </div>

      <div className="result__actions">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => onLaunch({ foreEngine: fore, aftEngine: aft })}
        >
          Launch
        </button>
      </div>
    </Drawer>
  )
}
