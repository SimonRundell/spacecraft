/**
 * @file One canvas, one WebGLRenderer, split into side and front viewports
 * with the scissor test. Reads playback position from a ref every frame so
 * React never re-renders for this animation.
 */

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createScene } from '../scene/createScene.js'
import { createSideCamera, updateSideFraming, scaleBarStep } from '../scene/sideView.js'
import { createFrontCamera, updateFrontPosition } from '../scene/frontView.js'

/**
 * @param {Object} props
 * @param {{current: {range: number, speed: number, lateralOffset: number, alongOffset: number, rollAngle: number, thrust: number, time: number}}} props.pointRef Playback position, updated every frame.
 * @param {'fore'|'aft'|'left'|'right'|'cw'|'ccw'|'along'|'against'|null} props.activeEngine Which engine the current/last command used.
 * @param {import('../sim/physics.js').Loadout} props.loadout
 * @param {number} props.startRange The level's starting range, for the initial camera framing.
 * @param {number} [props.stationSpinRate] Radians/second; 0 on levels without a rotating station.
 * @param {number} props.rate Playback rate, e.g. 12 for "x12".
 * @param {boolean} props.isPlaying
 */
export function ViewCanvas({ pointRef, activeEngine, loadout, startRange, stationSpinRate = 0, rate, isPlaying }) {
  const wrapperRef = useRef(null)
  const canvasRef = useRef(null)
  const scaleBarRef = useRef(null)
  const propsRef = useRef({ pointRef, activeEngine, loadout, startRange, stationSpinRate })
  const [renderFailed, setRenderFailed] = useState(false)
  useEffect(() => {
    propsRef.current = { pointRef, activeEngine, loadout, startRange, stationSpinRate }
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const wrapper = wrapperRef.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    } catch (err) {
      console.warn('ViewCanvas: could not create a WebGL context, falling back to text readouts.', err)
      setRenderFailed(true)
      return undefined
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    const { scene, ship, station, dispose } = createScene()
    let aspectHalf = 1
    const sideCamera = createSideCamera(aspectHalf)
    const frontCamera = createFrontCamera(aspectHalf)

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    let frameId
    let stopped = false

    function resize() {
      const { clientWidth, clientHeight } = wrapper
      if (clientWidth === 0 || clientHeight === 0) return
      renderer.setSize(clientWidth, clientHeight, false)
      const stacked = clientWidth < 900
      aspectHalf = stacked ? clientWidth / (clientHeight / 2) : clientWidth / 2 / clientHeight
      sideCamera.aspect = aspectHalf
      frontCamera.aspect = aspectHalf
      frontCamera.updateProjectionMatrix()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(wrapper)
    resize()

    function render(now) {
      if (stopped) return
      const {
        pointRef: pRef,
        activeEngine: engine,
        loadout: currentLoadout,
        startRange: fallbackRange,
        stationSpinRate: spinRate,
      } = propsRef.current
      const p = pRef.current ?? { range: fallbackRange, speed: 0, lateralOffset: 0, rollAngle: 0, thrust: 0, time: 0 }

      ship.group.position.x = -p.range
      ship.group.position.y = p.alongOffset ?? 0
      ship.group.position.z = p.lateralOffset ?? 0
      ship.group.rotation.x = p.rollAngle ?? 0
      station.group.rotation.x = spinRate * (p.time ?? 0)
      updateSideFraming(sideCamera, Math.max(p.range, 2), aspectHalf)
      updateFrontPosition(frontCamera, Math.max(p.range, 0.5), p.lateralOffset ?? 0, p.alongOffset ?? 0)

      const flicker = reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(now / 90)
      const ratio = Math.min(1, Math.abs(p.thrust) / (currentLoadout[engine ?? 'aft']?.maxThrust || 1)) * flicker
      ship.setThrust(
        engine === 'fore' ? ratio : 0,
        engine === 'aft' ? ratio : 0,
        engine === 'left' ? ratio : 0,
        engine === 'right' ? ratio : 0,
      )

      if (scaleBarRef.current) {
        const step = scaleBarStep(Math.max(p.range, 2))
        scaleBarRef.current.textContent = `${step < 1 ? step.toFixed(1) : step.toFixed(0)} m / tick`
      }

      const { clientWidth, clientHeight } = wrapper
      const stacked = clientWidth < 900
      renderer.setScissorTest(true)
      if (stacked) {
        const h = Math.floor(clientHeight / 2)
        renderer.setViewport(0, clientHeight - h, clientWidth, h)
        renderer.setScissor(0, clientHeight - h, clientWidth, h)
        renderer.render(scene, sideCamera)
        renderer.setViewport(0, 0, clientWidth, clientHeight - h)
        renderer.setScissor(0, 0, clientWidth, clientHeight - h)
        renderer.render(scene, frontCamera)
      } else {
        const w = Math.floor(clientWidth / 2)
        renderer.setViewport(0, 0, w, clientHeight)
        renderer.setScissor(0, 0, w, clientHeight)
        renderer.render(scene, sideCamera)
        renderer.setViewport(w, 0, clientWidth - w, clientHeight)
        renderer.setScissor(w, 0, clientWidth - w, clientHeight)
        renderer.render(scene, frontCamera)
      }

      frameId = requestAnimationFrame(render)
    }
    frameId = requestAnimationFrame(render)

    return () => {
      stopped = true
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      dispose()
      renderer.dispose()
    }
  }, [])

  if (renderFailed) {
    return (
      <div className="view-canvas view-canvas--fallback" ref={wrapperRef}>
        <p>
          This browser could not create a 3D view. The HUD above and the flight log below still show every reading,
          so you can fly by the numbers.
        </p>
      </div>
    )
  }

  return (
    <div className="view-canvas" ref={wrapperRef}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <div className="view-canvas__panes" aria-hidden="true">
        <div className="view-canvas__pane view-canvas__pane--side">
          <span className="view-canvas__label">Side view</span>
        </div>
        <div className="view-canvas__pane view-canvas__pane--front">
          <span className="view-canvas__label">Front view</span>
          <span className="view-canvas__crosshair" />
        </div>
      </div>
      <span className="view-canvas__rate">{isPlaying ? `\u00d7${rate.toFixed(0)}` : 'Ready'}</span>
      <span className="view-canvas__scale" ref={scaleBarRef} />
    </div>
  )
}
