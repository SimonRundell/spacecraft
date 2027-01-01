/**
 * @file Shown once a mission ends: outcome, contact speed, score breakdown, Retry and Next.
 */

import { useEffect, useRef } from 'react'
import { starsForScore } from '../sim/scoring.js'

const TITLE = {
  docked: 'Docked',
  crash: 'Crashed',
  missed: 'Missed the port',
  tumbled: "Spin mismatch: sheared off",
  stranded: 'Stranded',
  lost: 'Lost',
}

/**
 * @param {Object} props
 * @param {'docked'|'crash'|'missed'|'tumbled'|'stranded'|'lost'} props.event
 * @param {number} [props.contactSpeed]
 * @param {number} [props.contactLateralOffset] Present when event is 'missed'.
 * @param {number} [props.contactAlongOffset] Present when event is 'missed', on a level with true orbital motion.
 * @param {number} [props.contactRollRate] Present when event is 'tumbled'.
 * @param {number} [props.stationSpinRate] Present when event is 'tumbled'.
 * @param {{total: number, gentleness: number, fuel: number, economy: number, punctuality: number, penalty: number}} [props.score]
 * @param {boolean} props.hasNext
 * @param {() => void} props.onRetry
 * @param {() => void} props.onNext
 */
export function ResultPanel({
  event,
  contactSpeed,
  contactLateralOffset,
  contactAlongOffset,
  contactRollRate,
  stationSpinRate,
  score,
  hasNext,
  onRetry,
  onNext,
}) {
  const stars = score ? starsForScore(score.total) : 0
  const headingRef = useRef(null)

  // Move focus to the result so keyboard and screen-reader users notice it
  // appeared, instead of focus staying on a now-hidden, disabled control.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <div className="result" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <h2
        id="result-title"
        ref={headingRef}
        tabIndex={-1}
        className={`result__title result__title--${event}`}
      >
        {TITLE[event] ?? event}
      </h2>
      {contactSpeed !== undefined && <p>Contact speed: {contactSpeed.toFixed(3)} m/s</p>}
      {event === 'missed' && contactLateralOffset !== undefined && (
        <p>
          {Math.hypot(contactLateralOffset, contactAlongOffset ?? 0).toFixed(2)} m off the port's centre, the wrong
          side of the ring
          {contactAlongOffset !== undefined && Math.abs(contactAlongOffset) > 0.01
            ? ` (${Math.abs(contactLateralOffset).toFixed(2)} m sideways, ${Math.abs(contactAlongOffset).toFixed(2)} m along-track)`
            : ''}
          .
        </p>
      )}
      {event === 'tumbled' && contactRollRate !== undefined && stationSpinRate !== undefined && (
        <p>
          Your roll rate was {contactRollRate.toFixed(3)} rad/s against the station's {stationSpinRate.toFixed(3)}{' '}
          rad/s, too far apart for the collar to take the shear.
        </p>
      )}
      {score && (
        <div className="result__breakdown">
          <span>Gentleness: {score.gentleness.toFixed(0)}</span>
          <span>Fuel: {score.fuel.toFixed(0)}</span>
          <span>Economy: {score.economy.toFixed(0)}</span>
          <span>Punctuality: {score.punctuality.toFixed(0)}</span>
          {score.penalty > 0 && <span>Bounce penalty: -{score.penalty.toFixed(0)}</span>}
          <span>
            <strong>Total: {score.total.toFixed(0)}</strong> {'\u2605'.repeat(stars)}
            {'\u2606'.repeat(3 - stars)}
          </span>
        </div>
      )}
      <div className="result__actions">
        <button type="button" className="btn btn--secondary" onClick={onRetry}>
          Retry
        </button>
        {hasNext && event === 'docked' && (
          <button type="button" className="btn btn--primary" onClick={onNext}>
            Next
          </button>
        )}
      </div>
    </div>
  )
}
