/**
 * @file Classifies what happens at contact with the docking port.
 */

/**
 * @param {number} speed Absolute closing speed at the moment of contact, m/s.
 * @param {number} offDistance Distance from the port's centre axis at contact, metres; the straight-line
 *   sideways offset on levels with only a cross-track (lateral) axis, or the combined cross-track and
 *   along-track distance on levels with true orbital motion, where both are real spatial displacements.
 * @param {boolean} spinMismatch Whether the ship's roll rate differs from the station's spin rate by more than the tolerance, on levels where that matters.
 * @param {{safeSpeed: number, bounceSpeed: number, portRadius: number}} docking
 * @returns {'docked'|'bounce'|'crash'|'missed'|'tumbled'}
 */
export function classifyContact(speed, offDistance, spinMismatch, docking) {
  if (Math.abs(offDistance) > docking.portRadius) return 'missed'
  if (spinMismatch) return 'tumbled'
  if (speed <= docking.safeSpeed) return 'docked'
  if (speed <= docking.bounceSpeed) return 'bounce'
  return 'crash'
}
