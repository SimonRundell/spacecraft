/**
 * @file Lists each command fired, and the range and speed after it.
 */

/**
 * @param {import('../sim/physics.js').Command} command
 * @returns {string}
 */
function describeCommand(command) {
  if (command.type === 'coast') return `Coast ${command.duration.toFixed(1)}s`
  return `${command.engine === 'fore' ? 'Fore' : 'Aft'} burn, ${(command.power * 100).toFixed(0)}% for ${command.duration.toFixed(1)}s`
}

const EVENT_LABEL = {
  docked: 'Docked',
  bounce: 'Bounced',
  crash: 'Crashed',
  stranded: 'Stranded, out of fuel',
  lost: 'Lost, drifted away',
}

/**
 * @param {Object} props
 * @param {Array<{id: number, command: import('../sim/physics.js').Command, event: string|null, range: number, speed: number, contactSpeed: number|undefined, time: number}>} props.entries
 */
export function FlightLog({ entries }) {
  return (
    <div className="flight-log" aria-label="Flight log">
      {entries.length === 0 && <p className="hud__label">No commands fired yet.</p>}
      {entries.map((entry) => {
        // For a bounce, the ship's velocity reverses and shrinks on contact, so
        // entry.speed (the state after the command) is the rebound, not the
        // speed that actually triggered the bounce. Show contact speed instead,
        // the number that decided docked/bounce/crash, and the rebound alongside it.
        const contactSpeed = entry.event ? (entry.contactSpeed ?? entry.speed) : entry.speed
        return (
          <div key={entry.id} className={`flight-log__entry${entry.event ? ' flight-log__entry--event' : ''}`}>
            <span>{describeCommand(entry.command)}</span>
            <span>range {entry.range.toFixed(2)} m</span>
            <span>{entry.event ? 'contact speed' : 'speed'} {contactSpeed.toFixed(3)} m/s</span>
            <span>t={entry.time.toFixed(1)}s</span>
            {entry.event === 'bounce' && <span>rebounds at {entry.speed.toFixed(3)} m/s</span>}
            {entry.event && <span>{EVENT_LABEL[entry.event] ?? entry.event}</span>}
          </div>
        )
      })}
    </div>
  )
}
