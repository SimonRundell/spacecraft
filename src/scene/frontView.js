/**
 * @file The front view: a perspective camera at the ship's nose, looking
 * straight ahead along the approach axis. A fixed crosshair (drawn in CSS,
 * over the canvas) marks dead ahead; the port, fixed at the world origin,
 * drifts away from it on screen whenever the ship is laterally misaligned.
 */

import * as THREE from 'three'

/**
 * How far ahead of the ship's pivot its nose tip sits (see scene/ship.js),
 * so the front camera can sit just past it instead of inside the hull mesh.
 */
const NOSE_OFFSET = 2.8

/**
 * @param {number} aspect width/height
 * @returns {THREE.PerspectiveCamera}
 */
export function createFrontCamera(aspect) {
  const camera = new THREE.PerspectiveCamera(50, aspect, 0.05, 2000)
  camera.position.set(-100 + NOSE_OFFSET, 0, 0)
  camera.lookAt(0, 0, 0)
  return camera
}

/**
 * @param {THREE.PerspectiveCamera} camera
 * @param {number} range Current distance to the port, metres.
 * @param {number} [lateralOffset] The ship's sideways distance from the port's centre, metres.
 * @param {number} [alongOffset] The ship's along-track distance from the port, metres. Only nonzero on levels with true orbital motion.
 */
export function updateFrontPosition(camera, range, lateralOffset = 0, alongOffset = 0) {
  const offset = Math.min(NOSE_OFFSET, range * 0.9)
  const camX = -range + offset
  camera.position.set(camX, alongOffset, lateralOffset)
  // Look straight ahead, parallel to the approach axis, not at the port: when
  // the ship drifts sideways or along-track the port should drift off the
  // crosshair, not stay locked to it.
  camera.lookAt(camX + 100, alongOffset, lateralOffset)
}
