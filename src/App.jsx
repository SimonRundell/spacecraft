/**
 * @file Top-level app: level select, mission screen and result screen.
 */

import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Hud } from './components/Hud.jsx'
import { BurnControls } from './components/BurnControls.jsx'
import { FlightLog } from './components/FlightLog.jsx'
import { LevelSelect } from './components/LevelSelect.jsx'
import { ResultPanel } from './components/ResultPanel.jsx'
import { ViewCanvas } from './components/ViewCanvas.jsx'
import { InstructionsDrawer } from './components/InstructionsDrawer.jsx'
import { useMission } from './hooks/useMission.js'
import { usePlayback } from './hooks/usePlayback.js'
import { useSaveGame } from './hooks/useSaveGame.js'
import { scoreDocking, starsForScore } from './sim/scoring.js'
import { LEVELS } from './data/levels.js'
import CMFloatAd from './cmFloatAd.jsx'

const DOCKED_LIKE_EVENTS = new Set(['docked', 'crash', 'stranded', 'lost'])

/** @param {import('./data/levels.js').Level} level */
function Mission({ level, recordResult, onExit, onNext }) {
  const mission = useMission(level)
  const playback = usePlayback(__GAME_CONFIG__.playback)
  const [activeEngine, setActiveEngine] = useState(null)
  const [navComputer, setNavComputer] = useState(false)

  const handleFire = useCallback(
    (command) => {
      const result = mission.fireCommand(command)
      setActiveEngine(command.type === 'burn' ? command.engine : null)
      playback.play(result.samples, () => mission.commitRun())
    },
    [mission, playback],
  )

  const nextLevel = LEVELS.find((l) => l.id === level.id + 1) ?? null
  const finished = mission.state.event !== null

  const score =
    finished && mission.state.event === 'docked'
      ? scoreDocking({
          contactSpeed: Math.abs(mission.state.ship.velocity[0]),
          safeSpeed: __GAME_CONFIG__.docking.safeSpeed,
          fuelLeft: mission.state.ship.fuelMass,
          fuelAtStart: mission.fuelAtStart,
          burns: mission.state.burns,
          missionTime: mission.state.ship.time,
          parTime: level.parTime,
          bounces: mission.state.bounces,
        })
      : null

  useEffect(() => {
    if (mission.state.event === 'docked' && score) {
      recordResult(level.id, nextLevel?.id ?? null, score.total, starsForScore(score.total))
    }
  }, [mission.state.event]) // eslint-disable-line react-hooks/exhaustive-deps

  const point = playback.point ?? {
    range: mission.range,
    speed: mission.speed,
    fuelMass: mission.state.ship.fuelMass,
    time: mission.state.ship.time,
    thrust: 0,
  }

  return (
    <Fragment>
      <Hud
        levelName={`${level.id}. ${level.name}`}
        range={point.range}
        speed={point.speed}
        fuelMass={point.fuelMass}
        time={point.time}
        safeSpeed={__GAME_CONFIG__.docking.safeSpeed}
        navComputer={navComputer}
        onNavComputerChange={setNavComputer}
      />
      <ViewCanvas
        pointRef={playback.pointRef}
        activeEngine={activeEngine}
        loadout={mission.state.loadout}
        startRange={level.range}
        rate={playback.rate}
        isPlaying={playback.isPlaying}
      />
      <BurnControls
        foreEngine={mission.state.loadout.fore}
        aftEngine={mission.state.loadout.aft}
        disabled={playback.isPlaying || finished}
        onFire={handleFire}
      />
      {playback.isPlaying && (
        <button type="button" className="btn btn--secondary" onClick={playback.skip}>
          Skip
        </button>
      )}
      <FlightLog entries={mission.state.log} />
      {finished && DOCKED_LIKE_EVENTS.has(mission.state.event) && (
        <ResultPanel
          event={mission.state.event}
          contactSpeed={Math.abs(mission.state.ship.velocity[0])}
          score={score}
          hasNext={Boolean(nextLevel)}
          onRetry={() => {
            playback.reset()
            setActiveEngine(null)
            mission.retry()
          }}
          onNext={() => (nextLevel ? onNext(nextLevel) : onExit())}
        />
      )}
      <button type="button" className="btn btn--secondary" onClick={onExit}>
        Back to levels
      </button>
    </Fragment>
  )
}

export default function App() {
  const { save, isUnlocked, recordResult } = useSaveGame()
  const [currentLevel, setCurrentLevel] = useState(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const helpButtonRef = useRef(null)

  return (
    <div className="app">
      {/* inert removes this whole region from the tab order and the accessibility tree while
          the instructions drawer is open, so keyboard and screen-reader focus can't leak behind it. */}
      <div inert={helpOpen || undefined}>
      <button
        type="button"
        className="btn help-button"
        onClick={() => setHelpOpen(true)}
        ref={helpButtonRef}
        aria-label="How to play"
      >
        ?
      </button>
      <main className="app__main">
        {currentLevel ? (
          <Mission
            key={currentLevel.id}
            level={currentLevel}
            recordResult={recordResult}
            onExit={() => setCurrentLevel(null)}
            onNext={setCurrentLevel}
          />
        ) : (
          <>
          <div className="app__banner">
            <img src="/favicon.png" alt="Soft Dock logo" className="app__logo" />
            <h1>Soft Dock</h1>
            <div className="hud__label">Burn, coast, and bring her in gently.</div>
            </div>
            <LevelSelect isUnlocked={isUnlocked} bestScores={save.bestScores} onSelect={setCurrentLevel} />
          </>
        )}
      </main>
      <footer className="app__footer">
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">
          <img src="/CC_BY_NC_SA.png" alt="Creative Commons Attribution-NonCommercial-ShareAlike 4.0" />
        </a>
        <span>Soft Dock is released under CC BY-NC-SA 4.0.</span>
      </footer>
      </div>
      <InstructionsDrawer open={helpOpen} onClose={() => setHelpOpen(false)} returnFocusRef={helpButtonRef} />
    </div>
  )
}
