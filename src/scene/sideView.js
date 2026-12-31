/**
 * @file The side view: an orthographic camera that zooms so the ship and
 * the port stay framed, making the final metres large and readable.
 */

import * as THREE from 'three'

const VERTICAL_MARGIN = 6

/**
 * @param {number} aspect width/height
 * @returns {THREE.OrthographicCamera}
 */
export function createSideCamera(aspect) {
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 2000)
  camera.position.set(0, 4, 60)
  camera.lookAt(0, 0, 0)
  updateSideFraming(camera, 100, aspect)
  return camera
}

/**
 * Re-frames the orthographic frustum so the ship (at -range) and the port
 * (at 0) both stay in view, with the final few metres rendered large.
 * @param {THREE.OrthographicCamera} camera
 * @param {number} range Current distance to the port, metres.
 * @param {number} aspect width/height
 */
export function updateSideFraming(camera, range, aspect) {
  const halfWidth = Math.max(range * 0.62, 4)
  const halfHeight = Math.max(halfWidth / aspect, VERTICAL_MARGIN)
  camera.left = -halfWidth
  camera.right = halfWidth
  camera.top = halfHeight
  camera.bottom = -halfHeight
  // Keep the midpoint between ship and port roughly centred.
  camera.position.x = -range / 2 + range * 0.08
  camera.updateProjectionMatrix()
}

/**
 * Metres a one-unit scale-bar tick currently represents, rounded to a tidy number.
 * @param {number} range
 * @returns {number}
 */
export function scaleBarStep(range) {
  const raw = Math.max(range, 4) / 5
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const normalised = raw / magnitude
  const niceSteps = [1, 2, 5, 10]
  const nice = niceSteps.find((s) => normalised <= s) ?? 10
  return nice * magnitude
}
