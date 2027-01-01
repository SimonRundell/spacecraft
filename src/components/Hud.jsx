/**
 * @file Top readout bar: level name, range, closing speed, fuel and mission
 * time, plus an optional nav computer showing time to contact.
 */

/**
 * @param {Object} props
 * @param {string} props.levelName
 * @param {number} props.range Metres.
 * @param {number} props.speed Closing speed, m/s. Positive closes on the port.
 * @param {number} [props.lateralOffset] Metres, sideways from the port's centre. Only on levels with lateral thrusters.
 * @param {number} [props.portRadius] Metres; beyond this lateral offset, contact misses the port.
 * @param {boolean} [props.hasLateralThrusters]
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
  portRadius,
  hasLateralThrusters,
  fuelMass,
  time,
  safeSpeed,
  navComputer,
  onNavComputerChange,
}) {
  const isHot = range < 10 && Math.abs(speed) > safeSpeed
  const isOffCentre = hasLateralThrusters && Math.abs(lateralOffset) > portRadius
  const timeToContact = speed > 0 ? range / speed : null
  return (
    <div className="hud" role="status" aria-label="Mission readouts">
      <div className="hud__item">
        <span className="hud__label">Level</span>
        <span className="hud__value">{levelName}</span>
      </div>
      <div className="hud__item">
        <span className="hud__label">Range</span>
        <span className="hud__value">{range.toFixed(2)} m</span>
      </div>
      <div className="hud__item">
        <span className="hud__label">Closing speed</span>
        <span className={`hud__value${isHot ? ' hud__value--warning' : ''}`}>
          {speed.toFixed(3)} m/s{isHot ? ' too fast' : ''}
        </span>
      </div>
      {hasLateralThrusters && (
        <div className="hud__item">
          <span className="hud__label">Lateral offset</span>
          <span className={`hud__value${isOffCentre ? ' hud__value--warning' : ''}`}>
            {lateralOffset.toFixed(2)} m{isOffCentre ? ' off the port' : ''}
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
