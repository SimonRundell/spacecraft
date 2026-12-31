/**
 * @file The front view: a perspective camera at the ship's nose, looking
 * towards the port, which grows larger as the ship approaches. A fixed
 * crosshair (drawn in CSS, over the canvas) stays centred in version 1.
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
 */
export function updateFrontPosition(camera, range) {
  const offset = Math.min(NOSE_OFFSET, range * 0.9)
  camera.position.set(-range + offset, 0, 0)
  camera.lookAt(0, 0, 0)
}
