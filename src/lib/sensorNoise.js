/**
 * @file A small, deterministic pseudo-random jitter for sensor-noise display.
 * Deterministic in the seed (mission time) so a paused or replayed readout
 * does not flicker on every re-render, but still wanders smoothly as time
 * advances. Cosmetic only: never used for contact, scoring or anything else
 * that must stay exact.
 */

/**
 * @param {number} seed Usually mission time, or time times a small constant to decorrelate two readouts.
 * @param {number} amplitude The jitter's half-range; the result lies in [-amplitude, amplitude].
 * @returns {number}
 */
export function sensorNoise(seed, amplitude) {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  const frac = x - Math.floor(x)
  return (frac - 0.5) * 2 * amplitude
}
