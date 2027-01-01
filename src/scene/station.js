/**
 * @file Builds the space station and its docking port from three.js primitives.
 * The port sits at the world origin; the ship approaches from -x.
 */

import * as THREE from 'three'

/**
 * @returns {{ group: THREE.Group, dispose: () => void }}
 */
export function createStation() {
  const group = new THREE.Group()
  const disposables = []

  const hullMaterial = new THREE.MeshStandardMaterial({ color: 0xaab2c8, metalness: 0.5, roughness: 0.5 })
  const coreGeometry = new THREE.CylinderGeometry(2.2, 2.2, 6, 16)
  coreGeometry.rotateZ(Math.PI / 2)
  const core = new THREE.Mesh(coreGeometry, hullMaterial)
  core.position.x = 4
  group.add(core)
  disposables.push(coreGeometry, hullMaterial)

  const ringMaterial = new THREE.MeshStandardMaterial({ color: 0x4ad8ff, emissive: 0x0c3a4a, metalness: 0.3, roughness: 0.6 })
  const ringGeometry = new THREE.TorusGeometry(3.4, 0.25, 12, 32)
  const ring = new THREE.Mesh(ringGeometry, ringMaterial)
  ring.rotation.y = Math.PI / 2
  ring.position.x = 4
  group.add(ring)
  disposables.push(ringGeometry, ringMaterial)

  // The docking port: a lit ring at the origin, facing the approach axis.
  const portMaterial = new THREE.MeshStandardMaterial({ color: 0xe0a030, emissive: 0x6a3d0a })
  const portGeometry = new THREE.TorusGeometry(0.9, 0.08, 10, 24)
  const port = new THREE.Mesh(portGeometry, portMaterial)
  port.rotation.y = Math.PI / 2
  group.add(port)
  disposables.push(portGeometry, portMaterial)

  const collarGeometry = new THREE.CylinderGeometry(0.7, 0.9, 1.5, 16)
  collarGeometry.rotateZ(Math.PI / 2)
  const collar = new THREE.Mesh(collarGeometry, hullMaterial)
  collar.position.x = 0.75
  group.add(collar)
  disposables.push(collarGeometry)

  // A radial marker, off-axis so the station's own spin (rotation about x)
  // is visible at all: every other part above is a solid of revolution
  // about x, so it would look identical while spinning without this.
  const markerMaterial = new THREE.MeshStandardMaterial({ color: 0xff4040, emissive: 0x5a0a0a })
  const markerGeometry = new THREE.BoxGeometry(0.2, 2.6, 0.2)
  const marker = new THREE.Mesh(markerGeometry, markerMaterial)
  marker.position.set(4, 3.6, 0)
  group.add(marker)
  disposables.push(markerGeometry, markerMaterial)

  function dispose() {
    for (const d of disposables) d.dispose()
  }

  return { group, dispose }
}
