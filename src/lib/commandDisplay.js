/**
 * @file Shared human-readable labelling for a command, used by the flight
 * log and the flight plan queue.
 */

export const ENGINE_LABEL = {
  fore: 'Fore',
  aft: 'Aft',
  left: 'Left',
  right: 'Right',
  cw: 'CW',
  ccw: 'CCW',
  along: 'Along',
  against: 'Against',
}

/**
 * @param {import('../sim/physics.js').Command} command
 * @returns {string}
 */
export function describeCommand(command) {
  if (command.type === 'coast') return `Coast ${command.duration.toFixed(1)}s`
  return `${ENGINE_LABEL[command.engine]} burn, ${(command.power * 100).toFixed(0)}% for ${command.duration.toFixed(1)}s`
}
