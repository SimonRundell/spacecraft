/**
 * @file The engine shop: spend the cumulative score bank (every docking
 * adds its score, win or not-quite) to permanently unlock an engine.
 * Reachable from the level-select screen once level 3 is unlocked.
 */

import { Drawer } from './Drawer.jsx'
import { ENGINES } from '../data/engines.js'

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {{current: HTMLElement|null}} [props.returnFocusRef]
 * @param {string[]} props.ownedEngines
 * @param {number} props.scoreBank
 * @param {(key: string) => void} props.onBuy
 */
export function EngineShop({ open, onClose, returnFocusRef, ownedEngines, scoreBank, onBuy }) {
  return (
    <Drawer open={open} onClose={onClose} returnFocusRef={returnFocusRef} title="Engine shop">
      <p>
        Balance: <strong>{scoreBank.toFixed(0)}</strong> points, earned from every docking, good or merely safe.
        Buying an engine here is permanent: once bought, it is yours to fit on fore or aft in any level from 3 on.
      </p>
      <div className="shop__list">
        {Object.entries(ENGINES).map(([key, engine]) => {
          const owned = ownedEngines.includes(key)
          const affordable = scoreBank >= engine.cost
          return (
            <div className="shop__item" key={key}>
              <div className="shop__item-header">
                <strong>{engine.name}</strong>
                {owned ? (
                  <span className="shop__owned">Owned</span>
                ) : (
                  <span className="shop__cost">{engine.cost} pts</span>
                )}
              </div>
              <p className="hud__label">{engine.character}</p>
              <dl className="shop__stats">
                <div>
                  <dt>Thrust</dt>
                  <dd>{engine.maxThrust} N</dd>
                </div>
                <div>
                  <dt>Isp</dt>
                  <dd>{engine.isp} s</dd>
                </div>
                <div>
                  <dt>Spool</dt>
                  <dd>{engine.spool} s</dd>
                </div>
                <div>
                  <dt>Min power</dt>
                  <dd>{(engine.minPower * 100).toFixed(0)}%</dd>
                </div>
              </dl>
              {!owned && (
                <button type="button" className="btn btn--primary" disabled={!affordable} onClick={() => onBuy(key)}>
                  {affordable ? `Buy for ${engine.cost}` : `Need ${Math.ceil(engine.cost - scoreBank)} more`}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </Drawer>
  )
}
