/**
 * @file A small, self-contained three.js viewport that loads an engine's
 * .glb model and spins it steadily in place, as if it were on a turntable
 * in a showroom. Used by the engine shop so each engine can be looked at
 * before it is bought.
 *
 * The renderer only exists while the card is actually on screen: keeping
 * several live WebGL contexts resident at once (one per shop item) was
 * already wasteful, and these source models each carry full-resolution PBR
 * texture sets (several maps, some multiple thousand pixels on a side) far
 * beyond what a small turntable thumbnail needs. At native resolution even
 * one or two loaded at once exhausted this machine's GPU memory outright
 * and crashed the whole tab's WebGL context, this viewer's and the main
 * docking view's alike. An IntersectionObserver creates the renderer only
 * when the card is actually in view and disposes it as soon as it leaves,
 * and every texture is downscaled to a thumbnail-appropriate size the first
 * time it is used, in place, so every later viewer of the same engine
 * benefits from the same, much smaller, upload.
 */

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/** Loaded models are cached by URL so scrolling a card back into view does not re-download it. */
const modelCache = new Map()

/** Upper bound, in pixels, for any texture's longer side once downscaled for this small preview. */
const MAX_TEXTURE_SIZE = 512

/**
 * Shrinks a texture's backing image in place if it is larger than
 * {@link MAX_TEXTURE_SIZE}, so a handful of these models can be resident in
 * GPU memory at once without exhausting it. Safe to call more than once on
 * the same texture; a texture already at or under the cap is left alone.
 * @param {THREE.Texture} texture
 */
function downscaleTexture(texture) {
  const image = texture.image
  if (!image || !image.width || !image.height) return
  const longestSide = Math.max(image.width, image.height)
  if (longestSide <= MAX_TEXTURE_SIZE) return
  const scale = MAX_TEXTURE_SIZE / longestSide
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  texture.image = canvas
  texture.needsUpdate = true
}

/**
 * Walks every material on a loaded model and downscales every texture map
 * it finds, once each (materials and textures are shared across clones of
 * the same cached model, so this only does real work the first time).
 * @param {THREE.Object3D} root
 */
function downscaleModelTextures(root) {
  const seen = new Set()
  root.traverse((node) => {
    if (!node.isMesh || !node.material) return
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value && value.isTexture && !seen.has(value)) {
          seen.add(value)
          downscaleTexture(value)
        }
      }
    }
  })
}

/**
 * @param {string} src
 * @returns {Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>}
 */
function loadModel(src) {
  if (!modelCache.has(src)) {
    modelCache.set(src, new GLTFLoader().loadAsync(src))
  }
  return modelCache.get(src)
}

/**
 * @param {Object} props
 * @param {string} props.src Path to the engine's .glb model.
 * @param {string} props.label Engine name, for the accessible label and the text fallback.
 */
export function EngineViewer({ src, label }) {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const [visible, setVisible] = useState(false)
  const [renderFailed, setRenderFailed] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.01,
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !visible) return undefined

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let stopped = false
    let frameId = 0
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch (error) {
      // A WebGL context can fail to start on a machine that is low on GPU
      // resources, or, as here, one still recovering from an earlier crash.
      // Fall back to text rather than taking the rest of the app down with
      // an uncaught error.
      console.warn('EngineViewer: WebGL unavailable, falling back to text.', error)
      setRenderFailed(true)
      return undefined
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
    camera.position.set(0, 0.4, 4)
    camera.lookAt(0, 0, 0)

    scene.add(new THREE.AmbientLight(0xffffff, 1.2))
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404050, 0.8))
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2)
    keyLight.position.set(3, 4, 5)
    scene.add(keyLight)
    const fillLight = new THREE.DirectionalLight(0xffffff, 1.2)
    fillLight.position.set(-3, 1, 4)
    scene.add(fillLight)
    const rimLight = new THREE.DirectionalLight(0x6fbfff, 1.1)
    rimLight.position.set(-4, -2, -3)
    scene.add(rimLight)

    const turntable = new THREE.Group()
    scene.add(turntable)

    function resize() {
      const { clientWidth, clientHeight } = canvas
      if (clientWidth === 0 || clientHeight === 0) return
      renderer.setSize(clientWidth, clientHeight, false)
      camera.aspect = clientWidth / clientHeight
      camera.updateProjectionMatrix()
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    resize()

    loadModel(src).then((gltf) => {
      if (stopped) return
      const model = gltf.scene.clone(true)
      downscaleModelTextures(model)
      const box = new THREE.Box3().setFromObject(model)
      const size = box.getSize(new THREE.Vector3())
      const centre = box.getCenter(new THREE.Vector3())
      const maxDimension = Math.max(size.x, size.y, size.z) || 1
      const scale = 2.2 / maxDimension
      model.scale.setScalar(scale)
      model.position.sub(centre.multiplyScalar(scale))
      turntable.add(model)
      canvas.classList.add('engine-viewer--loaded')
    })

    function render() {
      if (stopped) return
      if (!prefersReducedMotion) {
        turntable.rotation.y += 0.008
      }
      renderer.render(scene, camera)
      frameId = requestAnimationFrame(render)
    }
    frameId = requestAnimationFrame(render)

    return () => {
      stopped = true
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      renderer.dispose()
      canvas.classList.remove('engine-viewer--loaded')
    }
  }, [src, visible])

  if (renderFailed) {
    return (
      <div ref={containerRef} className="engine-viewer engine-viewer--fallback">
        <span>{label}</span>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="engine-viewer" role="img" aria-label={`${label} engine, rotating`}>
      {visible && <canvas ref={canvasRef} className="engine-viewer__canvas" />}
    </div>
  )
}
