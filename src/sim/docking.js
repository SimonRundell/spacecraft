/**
 * @file Classifies what happens at contact with the docking port.
 */

/**
 * @param {number} speed Absolute closing speed at the moment of contact, m/s.
 * @param {{safeSpeed: number, bounceSpeed: number}} docking
 * @returns {'docked'|'bounce'|'crash'}
 */
export function classifyContact(speed, docking) {
  if (speed <= docking.safeSpeed) return 'docked'
  if (speed <= docking.bounceSpeed) return 'bounce'
  return 'crash'
}
