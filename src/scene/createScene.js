/**
 * @file Assembles the shared scene: lights, starfield, ship and station.
 * Nothing here is view-specific; sideView.js and frontView.js add cameras.
 */

import * as THREE from 'three'
import { createShip } from './ship.js'
import { createStation } from './station.js'

/**
 * @param {number} count
 * @returns {{ points: THREE.Points, dispose: () => void }}
 */
function createStarfield(count = 1500) {
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const radius = 400 + Math.random() * 400
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = radius * Math.cos(phi)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const material = new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false })
  const points = new THREE.Points(geometry, material)
  return {
    points,
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}

/**
 * @returns {{
 *   scene: THREE.Scene,
 *   ship: ReturnType<typeof createShip>,
 *   station: ReturnType<typeof createStation>,
 *   dispose: () => void,
 * }}
 */
export function createScene() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x05070c)

  const ambient = new THREE.AmbientLight(0x30364a, 1.2)
  const sun = new THREE.DirectionalLight(0xffffff, 1.5)
  sun.position.set(5, 6, 8)
  scene.add(ambient, sun)

  const starfield = createStarfield()
  scene.add(starfield.points)

  const ship = createShip()
  scene.add(ship.group)

  const station = createStation()
  scene.add(station.group)

  function dispose() {
    starfield.dispose()
    ship.dispose()
    station.dispose()
  }

  return { scene, ship, station, dispose }
}
