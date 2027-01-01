/**
 * @file Classifies what happens at contact with the docking port.
 */

/**
 * @param {number} speed Absolute closing speed at the moment of contact, m/s.
 * @param {number} lateralOffset Sideways distance from the port's centre at contact, metres.
 * @param {boolean} spinMismatch Whether the ship's roll rate differs from the station's spin rate by more than the tolerance, on levels where that matters.
 * @param {{safeSpeed: number, bounceSpeed: number, portRadius: number}} docking
 * @returns {'docked'|'bounce'|'crash'|'missed'|'tumbled'}
 */
export function classifyContact(speed, lateralOffset, spinMismatch, docking) {
  if (Math.abs(lateralOffset) > docking.portRadius) return 'missed'
  if (spinMismatch) return 'tumbled'
  if (speed <= docking.safeSpeed) return 'docked'
  if (speed <= docking.bounceSpeed) return 'bounce'
  return 'crash'
}
