/**
 * @file Persists unlocked levels, best scores, the shop balance and owned
 * engines to localStorage.
 */

import { useCallback, useState } from 'react'
import { ENGINES, STARTING_ENGINE } from '../data/engines.js'

const STORAGE_KEY = __GAME_CONFIG__.storageKey

/**
 * @typedef {Object} SaveData
 * @property {number[]} unlockedLevels Level ids the player can play.
 * @property {Record<number, {score: number, stars: number}>} bestScores Keyed by level id.
 * @property {number} scoreBank Cumulative score from every docking, spent in the engine shop.
 * @property {string[]} ownedEngines Keys into ENGINES the player has bought (or started with).
 */

/** @returns {SaveData} */
function defaultSave() {
  return { unlockedLevels: [1], bestScores: {}, scoreBank: 0, ownedEngines: [STARTING_ENGINE] }
}

/** @returns {SaveData} */
function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultSave()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed.unlockedLevels) || typeof parsed.bestScores !== 'object') {
      return defaultSave()
    }
    // Merge onto the defaults so a save from before the shop existed still loads cleanly.
    return { ...defaultSave(), ...parsed }
  } catch {
    return defaultSave()
  }
}

/**
 * @param {SaveData} data
 */
function persist(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Storage may be unavailable (private browsing, quota); progress just won't persist.
  }
}

/**
 * Hook exposing the player's save data and ways to record a level's result.
 * @returns {{
 *   save: SaveData,
 *   isUnlocked: (levelId: number) => boolean,
 *   recordResult: (levelId: number, nextLevelId: number|null, score: number, stars: number) => void,
 *   buyEngine: (key: string) => void,
 *   resetSave: () => void,
 * }}
 */
export function useSaveGame() {
  const [save, setSave] = useState(loadSave)

  const isUnlocked = useCallback((levelId) => save.unlockedLevels.includes(levelId), [save])

  const recordResult = useCallback((levelId, nextLevelId, score, stars) => {
    setSave((prev) => {
      const best = prev.bestScores[levelId]
      const bestScores = {
        ...prev.bestScores,
        [levelId]: best && best.score >= score ? best : { score, stars },
      }
      const unlockedLevels =
        nextLevelId && !prev.unlockedLevels.includes(nextLevelId)
          ? [...prev.unlockedLevels, nextLevelId]
          : prev.unlockedLevels
      const next = { ...prev, unlockedLevels, bestScores, scoreBank: prev.scoreBank + score }
      persist(next)
      return next
    })
  }, [])

  const buyEngine = useCallback((key) => {
    setSave((prev) => {
      const engine = ENGINES[key]
      if (!engine || prev.ownedEngines.includes(key) || prev.scoreBank < engine.cost) return prev
      const next = {
        ...prev,
        scoreBank: prev.scoreBank - engine.cost,
        ownedEngines: [...prev.ownedEngines, key],
      }
      persist(next)
      return next
    })
  }, [])

  const resetSave = useCallback(() => {
    const fresh = defaultSave()
    persist(fresh)
    setSave(fresh)
  }, [])

  return { save, isUnlocked, recordResult, buyEngine, resetSave }
}
