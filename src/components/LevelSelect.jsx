/**
 * @file A grid of level cards: name, lesson, lock state and best stars.
 */

import { LEVELS } from '../data/levels.js'

/**
 * @param {Object} props
 * @param {(levelId: number) => boolean} props.isUnlocked
 * @param {Record<number, {score: number, stars: number}>} props.bestScores
 * @param {(level: import('../data/levels.js').Level) => void} props.onSelect
 */
export function LevelSelect({ isUnlocked, bestScores, onSelect }) {
  return (
    <div className="level-grid" role="list" aria-label="Levels">
      {LEVELS.map((level) => {
        const unlocked = isUnlocked(level.id)
        const best = bestScores[level.id]
        return (
          <button
            key={level.id}
            type="button"
            className="level-card"
            disabled={!unlocked}
            onClick={() => onSelect(level)}
            aria-label={`${level.name}, ${unlocked ? 'unlocked' : 'locked'}${best ? `, best score ${best.score.toFixed(0)}` : ''}`}
          >
            <strong>
              {level.id}. {level.name}
            </strong>
            <span className="hud__label">{level.lesson}</span>
            <p className="level-card__description">{level.description}</p>
            {unlocked ? (
              <span className="level-card__stars">
                {best ? '\u2605'.repeat(best.stars) + '\u2606'.repeat(3 - best.stars) : 'Not yet flown'}
              </span>
            ) : (
              <span className="hud__label">Locked</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
