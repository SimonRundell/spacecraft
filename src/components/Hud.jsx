/**
 * @file Top readout bar: level name, range, closing speed, fuel and mission
 * time, plus an optional nav computer showing time to contact.
 */

import { sensorNoise } from '../lib/sensorNoise.js'

/**
 * @param {Object} props
 * @param {string} props.levelName
 * @param {number} props.range Metres.
 * @param {number} props.speed Closing speed, m/s. Positive closes on the port.
 * @param {number} [props.lateralOffset] Metres, sideways from the port's centre. Only on levels with lateral thrusters.
 * @param {number} [props.alongOffset] Metres, along-track from the port. Only on levels with true orbital motion.
 * @param {number} [props.portRadius] Metres; beyond this combined offset, contact misses the port.
 * @param {boolean} [props.hasLateralThrusters]
 * @param {boolean} [props.hasOrbitalMotion]
 * @param {number} [props.rollRate] Radians/second, the ship's own roll rate. Only on levels with a rotating station.
 * @param {number} [props.stationSpinRate] Radians/second; the target the roll rate must match at contact.
 * @param {number} [props.spinTolerance] Radians/second; the allowed gap between the two.
 * @param {boolean} [props.hasRotatingStation]
 * @param {boolean} [props.hasSensorNoise] Whether range/speed are shown with a small cosmetic jitter.
 * @param {{sensorRangeJitter: number, sensorSpeedJitter: number}} [props.noise]
 * @param {number} props.fuelMass Kilograms.
 * @param {number} props.time Mission seconds.
 * @param {number} props.safeSpeed
 * @param {boolean} props.navComputer Whether the nav computer toggle is on.
 * @param {(value: boolean) => void} props.onNavComputerChange
 */
export function Hud({
  levelName,
  range,
  speed,
  lateralOffset,
  alongOffset,
  portRadius,
  hasLateralThrusters,
  hasOrbitalMotion,
  rollRate,
  stationSpinRate,
  spinTolerance,
  hasRotatingStation,
  hasSensorNoise,
  noise,
  fuelMass,
  time,
  safeSpeed,
  navComputer,
  onNavComputerChange,
}) {
  const shownRange = hasSensorNoise ? Math.max(0, range + sensorNoise(time, noise.sensorRangeJitter)) : range
  const shownSpeed = hasSensorNoise ? speed + sensorNoise(time * 1.37, noise.sensorSpeedJitter) : speed
  const shownLateralOffset = hasSensorNoise
    ? lateralOffset + sensorNoise(time * 2.11, noise.sensorRangeJitter * 0.1)
    : lateralOffset
  const shownAlongOffset = hasSensorNoise
    ? alongOffset + sensorNoise(time * 3.29, noise.sensorRangeJitter * 0.1)
    : alongOffset
  const readingPrefix = hasSensorNoise ? '\u2248 ' : ''
  // Warnings read off the same (possibly noisy) displayed values as the
  // player sees, not the exact ground truth: the instrument cannot be
  // trusted to the last digit for the number or for the warning either.
  const isHot = shownRange < 10 && Math.abs(shownSpeed) > safeSpeed
  const offDistance = Math.hypot(hasLateralThrusters ? shownLateralOffset : 0, hasOrbitalMotion ? shownAlongOffset : 0)
  const isOffCentre = (hasLateralThrusters || hasOrbitalMotion) && offDistance > portRadius
  const isSpinMismatched = hasRotatingStation && Math.abs(rollRate - stationSpinRate) > spinTolerance
  const timeToContact = shownSpeed > 0 ? shownRange / shownSpeed : null
  return (
    <div className="hud" role="status" aria-label="Mission readouts">
      <div className="hud__item">
        <span className="hud__label">Level</span>
        <span className="hud__value">{levelName}</span>
      </div>
      <div className="hud__item">
        <span className="hud__label">Range</span>
        <span className="hud__value">
          {readingPrefix}
          {shownRange.toFixed(2)} m
        </span>
      </div>
      <div className="hud__item">
        <span className="hud__label">Closing speed</span>
        <span className={`hud__value${isHot ? ' hud__value--warning' : ''}`}>
          {readingPrefix}
          {shownSpeed.toFixed(3)} m/s{isHot ? ' too fast' : ''}
        </span>
      </div>
      {hasLateralThrusters && (
        <div className="hud__item">
          <span className="hud__label">Lateral offset</span>
          <span className={`hud__value${isOffCentre ? ' hud__value--warning' : ''}`}>
            {readingPrefix}
            {shownLateralOffset.toFixed(2)} m{isOffCentre ? ' off the port' : ''}
          </span>
        </div>
      )}
      {hasOrbitalMotion && (
        <div className="hud__item">
          <span className="hud__label">Along-track offset</span>
          <span className={`hud__value${isOffCentre ? ' hud__value--warning' : ''}`}>
            {readingPrefix}
            {shownAlongOffset.toFixed(2)} m{isOffCentre ? ' off the port' : ''}
          </span>
        </div>
      )}
      {hasRotatingStation && (
        <div className="hud__item">
          <span className="hud__label">Ship spin (station {stationSpinRate.toFixed(3)})</span>
          <span className={`hud__value${isSpinMismatched ? ' hud__value--warning' : ''}`}>
            {rollRate.toFixed(3)} rad/s{isSpinMismatched ? ' mismatched' : ' matched'}
          </span>
        </div>
      )}
      <div className="hud__item">
        <span className="hud__label">Fuel</span>
        <span className="hud__value">{fuelMass.toFixed(2)} kg</span>
      </div>
      <div className="hud__item">
        <span className="hud__label">Time</span>
        <span className="hud__value">{time.toFixed(1)} s</span>
      </div>
      {navComputer && (
        <div className="hud__item">
          <span className="hud__label">Nav computer: time to contact</span>
          <span className="hud__value">{timeToContact === null ? '\u2014' : `${timeToContact.toFixed(1)} s`}</span>
        </div>
      )}
      <label className="nav-toggle">
        <input
          type="checkbox"
          checked={navComputer}
          onChange={(e) => onNavComputerChange(e.target.checked)}
        />
        <span className="field__label">Nav computer</span>
      </label>
    </div>
  )
}
