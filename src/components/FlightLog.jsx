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
 * @param {Array<{id: number, command: import('../sim/physics.js').Command, event: string|null, range: number, speed: number, time: number}>} props.entries
 */
export function FlightLog({ entries }) {
  return (
    <div className="flight-log" aria-label="Flight log">
      {entries.length === 0 && <p className="hud__label">No commands fired yet.</p>}
      {entries.map((entry) => (
        <div key={entry.id} className={`flight-log__entry${entry.event ? ' flight-log__entry--event' : ''}`}>
          <span>{describeCommand(entry.command)}</span>
          <span>range {entry.range.toFixed(2)} m</span>
          <span>speed {entry.speed.toFixed(3)} m/s</span>
          <span>t={entry.time.toFixed(1)}s</span>
          {entry.event && <span>{EVENT_LABEL[entry.event] ?? entry.event}</span>}
        </div>
      ))}
    </div>
  )
}
