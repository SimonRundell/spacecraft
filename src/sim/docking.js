/**
 * @file Classifies what happens at contact with the docking port.
 */

/**
 * @param {number} speed Absolute closing speed at the moment of contact, m/s.
 * @param {number} lateralOffset Sideways distance from the port's centre at contact, metres.
 * @param {{safeSpeed: number, bounceSpeed: number, portRadius: number}} docking
 * @returns {'docked'|'bounce'|'crash'|'missed'}
 */
export function classifyContact(speed, lateralOffset, docking) {
  if (Math.abs(lateralOffset) > docking.portRadius) return 'missed'
  if (speed <= docking.safeSpeed) return 'docked'
  if (speed <= docking.bounceSpeed) return 'bounce'
  return 'crash'
}
