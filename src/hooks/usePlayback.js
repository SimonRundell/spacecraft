/**
 * @file Plays back a command's samples over real time at a computed rate.
 * The running position lives in a ref so the 3D views can read it every
 * animation frame without forcing React to re-render the whole page; this
 * hook also exposes a throttled snapshot for text readouts that do need to
 * re-render, at a gentler pace.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

const HUD_UPDATE_INTERVAL_MS = 50

/**
 * @typedef {Object} PlaybackPoint
 * @property {number} time Mission time, seconds.
 * @property {number} range
 * @property {number} speed
 * @property {number} lateralOffset
 * @property {number} lateralSpeed
 * @property {number} alongOffset
 * @property {number} alongSpeed
 * @property {number} rollAngle
 * @property {number} rollRate
 * @property {number} fuelMass
 * @property {number} thrust
 */

/**
 * @param {import('../sim/physics.js').Sample[]} samples
 * @param {number} missionTime
 * @param {{current: number}} cursor Mutable search start index, advanced as time increases.
 * @returns {PlaybackPoint}
 */
function sampleAt(samples, missionTime, cursor) {
  if (samples.length < 2) {
    const only = samples[0]
    return { ...only, time: missionTime }
  }
  const last = samples.length - 1
  let i = Math.min(cursor.current, last - 1)
  while (i < last - 1 && samples[i + 1].time < missionTime) i++
  cursor.current = i
  const a = samples[i]
  const b = samples[Math.min(i + 1, last)]
  const span = b.time - a.time
  const frac = span > 0 ? Math.min(1, Math.max(0, (missionTime - a.time) / span)) : 1
  return {
    time: missionTime,
    range: a.range + (b.range - a.range) * frac,
    speed: a.speed + (b.speed - a.speed) * frac,
    lateralOffset: a.lateralOffset + (b.lateralOffset - a.lateralOffset) * frac,
    lateralSpeed: a.lateralSpeed + (b.lateralSpeed - a.lateralSpeed) * frac,
    alongOffset: a.alongOffset + (b.alongOffset - a.alongOffset) * frac,
    alongSpeed: a.alongSpeed + (b.alongSpeed - a.alongSpeed) * frac,
    rollAngle: a.rollAngle + (b.rollAngle - a.rollAngle) * frac,
    rollRate: a.rollRate + (b.rollRate - a.rollRate) * frac,
    fuelMass: a.fuelMass + (b.fuelMass - a.fuelMass) * frac,
    thrust: a.thrust + (b.thrust - a.thrust) * frac,
  }
}

/**
 * @param {{maxSecondsPerCommand: number, minRate: number}} playbackConfig
 */
export function usePlayback(playbackConfig) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [rate, setRate] = useState(1)
  const [point, setPoint] = useState(null)

  const pointRef = useRef(null)
  const samplesRef = useRef([])
  const cursorRef = useRef({ current: 0 })
  const rateRef = useRef(1)
  const simTimeRef = useRef(0)
  const lastFrameRef = useRef(null)
  const lastHudUpdateRef = useRef(0)
  const rafRef = useRef(null)
  const onCompleteRef = useRef(null)

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }, [])

  const publish = useCallback((p, force) => {
    pointRef.current = p
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (force || now - lastHudUpdateRef.current >= HUD_UPDATE_INTERVAL_MS) {
      lastHudUpdateRef.current = now
      setPoint(p)
    }
  }, [])

  const frame = useCallback(
    (now) => {
      const samples = samplesRef.current
      if (lastFrameRef.current === null) lastFrameRef.current = now
      const deltaMs = now - lastFrameRef.current
      lastFrameRef.current = now
      simTimeRef.current += (deltaMs / 1000) * rateRef.current

      const lastTime = samples[samples.length - 1].time
      if (simTimeRef.current >= lastTime) {
        publish(sampleAt(samples, lastTime, cursorRef.current), true)
        stopLoop()
        setIsPlaying(false)
        const done = onCompleteRef.current
        onCompleteRef.current = null
        done?.()
        return
      }

      publish(sampleAt(samples, simTimeRef.current, cursorRef.current))
      // eslint-disable-next-line react-hooks/exhaustive-deps -- recursive rAF loop, safe: by the time this runs, `frame` is already assigned.
      rafRef.current = requestAnimationFrame(frame)
    },
    [publish, stopLoop],
  )

  /**
   * @param {import('../sim/physics.js').Sample[]} samples
   * @param {() => void} onComplete
   */
  const play = useCallback(
    (samples, onComplete) => {
      stopLoop()
      samplesRef.current = samples
      cursorRef.current.current = 0
      simTimeRef.current = samples[0].time
      lastFrameRef.current = null
      onCompleteRef.current = onComplete
      const commandDuration = Math.max(0, samples[samples.length - 1].time - samples[0].time)
      const computedRate = Math.max(playbackConfig.minRate, commandDuration / playbackConfig.maxSecondsPerCommand)
      rateRef.current = computedRate
      setRate(computedRate)
      publish(sampleAt(samples, samples[0].time, cursorRef.current), true)
      setIsPlaying(true)
      rafRef.current = requestAnimationFrame(frame)
    },
    [frame, playbackConfig.maxSecondsPerCommand, playbackConfig.minRate, publish, stopLoop],
  )

  const skip = useCallback(() => {
    const samples = samplesRef.current
    if (!samples.length) return
    stopLoop()
    const lastTime = samples[samples.length - 1].time
    publish(sampleAt(samples, lastTime, cursorRef.current), true)
    setIsPlaying(false)
    const done = onCompleteRef.current
    onCompleteRef.current = null
    done?.()
  }, [publish, stopLoop])

  const reset = useCallback(() => {
    stopLoop()
    onCompleteRef.current = null
    pointRef.current = null
    setPoint(null)
    setIsPlaying(false)
  }, [stopLoop])

  useEffect(() => stopLoop, [stopLoop])

  return { isPlaying, rate, point, pointRef, play, skip, reset }
}
