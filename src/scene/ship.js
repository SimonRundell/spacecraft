/**
 * @file Builds the ship from three.js primitives: a hull and, on levels with
 * lateral thrusters, up to four exhaust plumes (fore, aft, left, right)
 * whose size tracks actual thrust.
 */

import * as THREE from 'three'

/**
 * @returns {{
 *   group: THREE.Group,
 *   dispose: () => void,
 *   setThrust: (forePlume: number, aftPlume: number) => void,
 * }}
 */
export function createShip() {
  const group = new THREE.Group()
  const disposables = []

  const hullMaterial = new THREE.MeshStandardMaterial({ color: 0xc7d0e0, metalness: 0.6, roughness: 0.4 })
  const bodyGeometry = new THREE.CylinderGeometry(0.6, 0.6, 3, 12)
  bodyGeometry.rotateZ(Math.PI / 2)
  const body = new THREE.Mesh(bodyGeometry, hullMaterial)
  group.add(body)
  disposables.push(bodyGeometry, hullMaterial)

  const noseGeometry = new THREE.ConeGeometry(0.6, 1.2, 12)
  noseGeometry.rotateZ(-Math.PI / 2)
  const nose = new THREE.Mesh(noseGeometry, hullMaterial)
  nose.position.x = 2.1
  group.add(nose)
  disposables.push(noseGeometry)

  const strutMaterial = new THREE.MeshStandardMaterial({ color: 0x3a4262, metalness: 0.2, roughness: 0.8 })
  const panelGeometry = new THREE.BoxGeometry(1.6, 0.08, 2.2)
  const panelLeft = new THREE.Mesh(panelGeometry, strutMaterial)
  panelLeft.position.set(-0.3, 0, 1.6)
  const panelRight = new THREE.Mesh(panelGeometry, strutMaterial)
  panelRight.position.set(-0.3, 0, -1.6)
  group.add(panelLeft, panelRight)
  disposables.push(panelGeometry, strutMaterial)

  /**
   * One exhaust plume, a cone that points away from the hull and scales
   * with the ratio of actual thrust to the engine's maximum.
   * @param {number} xOffset Where the nozzle sits along the hull's axis.
   * @param {1|-1} direction Which way the plume points: +1 towards the nose, -1 towards the tail.
   * @param {number} colour
   */
  function makePlume(xOffset, direction, colour) {
    const geometry = new THREE.ConeGeometry(0.35, 1, 10, 1, true)
    geometry.rotateZ(direction > 0 ? -Math.PI / 2 : Math.PI / 2)
    geometry.translate((direction * 1) / 2, 0, 0)
    const material = new THREE.MeshBasicMaterial({
      color: colour,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.x = xOffset
    mesh.scale.setScalar(0.001)
    group.add(mesh)
    disposables.push(geometry, material)
    return mesh
  }

  /**
   * A lateral-thruster plume, mounted out on a side panel and firing
   * sideways (along z) instead of along the hull's own axis.
   * @param {number} zOffset Where the nozzle sits, on the hull's side.
   * @param {1|-1} direction Which way the plume fires: +1 towards +z, -1 towards -z.
   * @param {number} colour
   */
  function makeLateralPlume(zOffset, direction, colour) {
    const geometry = new THREE.ConeGeometry(0.22, 0.7, 10, 1, true)
    geometry.rotateX(direction > 0 ? Math.PI / 2 : -Math.PI / 2)
    geometry.translate(0, 0, (direction * 0.7) / 2)
    const material = new THREE.MeshBasicMaterial({
      color: colour,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(-0.3, 0, zOffset)
    mesh.scale.setScalar(0.001)
    group.add(mesh)
    disposables.push(geometry, material)
    return mesh
  }

  // Aft engine pushes the ship forward (+x): its plume fires out the back (-x).
  const aftPlume = makePlume(-1.7, -1, 0xffb060)
  // Fore engine brakes the ship: its plume fires out the front (+x).
  const forePlume = makePlume(2.8, 1, 0x60d0ff)
  // Left thruster pushes the ship towards -z: its plume fires out the +z side.
  const leftPlume = makeLateralPlume(1.7, 1, 0xd060ff)
  // Right thruster pushes the ship towards +z: its plume fires out the -z side.
  const rightPlume = makeLateralPlume(-1.7, -1, 0xd060ff)

  /**
   * @param {number} forePlumeRatio 0-1, thrust/maxThrust for the fore engine.
   * @param {number} aftPlumeRatio 0-1, thrust/maxThrust for the aft engine.
   * @param {number} [leftPlumeRatio] 0-1, thrust/maxThrust for the left thruster.
   * @param {number} [rightPlumeRatio] 0-1, thrust/maxThrust for the right thruster.
   */
  function setThrust(forePlumeRatio, aftPlumeRatio, leftPlumeRatio = 0, rightPlumeRatio = 0) {
    forePlume.material.opacity = forePlumeRatio > 0 ? 0.35 + 0.5 * forePlumeRatio : 0
    forePlume.scale.set(0.3 + forePlumeRatio * 1.2, 0.3 + forePlumeRatio, 0.3 + forePlumeRatio * 1.2)
    aftPlume.material.opacity = aftPlumeRatio > 0 ? 0.35 + 0.5 * aftPlumeRatio : 0
    aftPlume.scale.set(0.3 + aftPlumeRatio * 1.2, 0.3 + aftPlumeRatio, 0.3 + aftPlumeRatio * 1.2)
    leftPlume.material.opacity = leftPlumeRatio > 0 ? 0.35 + 0.5 * leftPlumeRatio : 0
    leftPlume.scale.set(0.3 + leftPlumeRatio * 1.2, 0.3 + leftPlumeRatio, 0.3 + leftPlumeRatio * 1.2)
    rightPlume.material.opacity = rightPlumeRatio > 0 ? 0.35 + 0.5 * rightPlumeRatio : 0
    rightPlume.scale.set(0.3 + rightPlumeRatio * 1.2, 0.3 + rightPlumeRatio, 0.3 + rightPlumeRatio * 1.2)
  }

  function dispose() {
    for (const d of disposables) d.dispose()
  }

  return { group, dispose, setThrust }
}
