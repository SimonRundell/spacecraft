/**
 * @file Scores a completed docking.
 */

/**
 * @param {Object} params
 * @param {number} params.contactSpeed Absolute speed at contact, m/s.
 * @param {number} params.safeSpeed
 * @param {number} params.fuelLeft Kilograms remaining at contact.
 * @param {number} params.fuelAtStart Kilograms at mission start.
 * @param {number} params.burns Number of burn commands fired.
 * @param {number} params.missionTime Seconds from start to contact.
 * @param {number} params.parTime Target mission time for a full punctuality score.
 * @param {number} params.bounces Number of bounces before docking.
 * @returns {{total: number, gentleness: number, fuel: number, economy: number, punctuality: number, penalty: number}}
 */
export function scoreDocking({
  contactSpeed,
  safeSpeed,
  fuelLeft,
  fuelAtStart,
  burns,
  missionTime,
  parTime,
  bounces,
}) {
  const gentleness = 500 * Math.max(0, 1 - contactSpeed / safeSpeed)
  const fuel = 300 * Math.max(0, fuelLeft / fuelAtStart)
  const economy = Math.max(0, 200 - 25 * Math.max(0, burns - 1))
  const punctuality = 200 * Math.min(1, parTime / missionTime)
  const penalty = 100 * bounces

  const total = Math.max(0, gentleness + fuel + economy + punctuality - penalty)

  return { total, gentleness, fuel, economy, punctuality, penalty }
}

/**
 * @param {number} score
 * @returns {0|1|2|3}
 */
export function starsForScore(score) {
  if (score >= 850) return 3
  if (score >= 600) return 2
  if (score > 0) return 1
  return 0
}
