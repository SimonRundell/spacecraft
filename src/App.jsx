/**
 * @file Top-level app: level select, mission screen and result screen.
 */

import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Hud } from './components/Hud.jsx'
import { BurnControls } from './components/BurnControls.jsx'
import { FlightPlanner } from './components/FlightPlanner.jsx'
import { FlightLog } from './components/FlightLog.jsx'
import { LevelSelect } from './components/LevelSelect.jsx'
import { ResultPanel } from './components/ResultPanel.jsx'
import { ViewCanvas } from './components/ViewCanvas.jsx'
import { InstructionsDrawer } from './components/InstructionsDrawer.jsx'
import { EngineShop } from './components/EngineShop.jsx'
import { LoadoutPicker } from './components/LoadoutPicker.jsx'
import { useMission } from './hooks/useMission.js'
import { usePlayback } from './hooks/usePlayback.js'
import { useSaveGame } from './hooks/useSaveGame.js'
import { scoreDocking, starsForScore } from './sim/scoring.js'
import { LEVELS, CUSTOM_LOADOUT_FROM_LEVEL, FLIGHT_PLAN_FROM_LEVEL } from './data/levels.js'
import CMFloatAd from './cmFloatAd.jsx'

const DOCKED_LIKE_EVENTS = new Set(['docked', 'crash', 'missed', 'tumbled', 'stranded', 'lost'])

/** @param {import('./data/levels.js').Level} level */
function Mission({ level, recordResult, onExit, onNext }) {
  const mission = useMission(level)
  const playback = usePlayback(__GAME_CONFIG__.playback)
  const [activeEngine, setActiveEngine] = useState(null)
  const [navComputer, setNavComputer] = useState(false)
  const [planMode, setPlanMode] = useState(false)
  const [plan, setPlan] = useState([])
  const [isRunningPlan, setIsRunningPlan] = useState(false)
  const nextPlanIdRef = useRef(0)

  const canUsePlanMode = level.id >= FLIGHT_PLAN_FROM_LEVEL

  // Runs one command and plays it back, then calls onDone with its result
  // once playback finishes, whether fired directly or as one leg of a plan.
  const runOne = useCallback(
    (command, onDone) => {
      const result = mission.fireCommand(command)
      setActiveEngine(command.type === 'burn' ? command.engine : null)
      playback.play(result.samples, () => {
        mission.commitRun()
        onDone?.(result)
      })
    },
    [mission, playback],
  )

  const handleFire = useCallback((command) => runOne(command), [runOne])

  const handleAddToPlan = useCallback((command) => {
    const id = nextPlanIdRef.current++
    setPlan((prev) => [...prev, { id, command }])
  }, [])

  const handleRemoveFromPlan = useCallback((id) => {
    setPlan((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const handleRunPlan = useCallback(() => {
    setIsRunningPlan(true)
    const steps = plan
    function step(index) {
      if (index >= steps.length) {
        setPlan([])
        setIsRunningPlan(false)
        return
      }
      runOne(steps[index].command, (result) => {
        if (result.event && result.event !== 'bounce') {
          setPlan([])
          setIsRunningPlan(false)
          return
        }
        step(index + 1)
      })
    }
    step(0)
  }, [plan, runOne])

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
    lateralOffset: mission.lateralOffset,
    alongOffset: mission.alongOffset,
    rollAngle: mission.state.ship.rollAngle,
    rollRate: mission.rollRate,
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
        lateralOffset={point.lateralOffset}
        alongOffset={point.alongOffset}
        portRadius={__GAME_CONFIG__.docking.portRadius}
        hasLateralThrusters={mission.hasLateralThrusters}
        hasOrbitalMotion={mission.hasOrbitalMotion}
        rollRate={point.rollRate}
        stationSpinRate={mission.stationSpinRate}
        spinTolerance={__GAME_CONFIG__.docking.spinTolerance}
        hasRotatingStation={mission.hasRotatingStation}
        hasSensorNoise={mission.hasSensorNoise}
        noise={__GAME_CONFIG__.noise}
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
        stationSpinRate={mission.stationSpinRate ?? 0}
        rate={playback.rate}
        isPlaying={playback.isPlaying}
      />
      {canUsePlanMode && (
        <label className="nav-toggle">
          <input
            type="checkbox"
            checked={planMode}
            onChange={(e) => setPlanMode(e.target.checked)}
            disabled={playback.isPlaying || isRunningPlan || finished}
          />
          <span className="field__label">Flight plan mode</span>
        </label>
      )}
      {planMode && canUsePlanMode ? (
        <FlightPlanner
          foreEngine={mission.state.loadout.fore}
          aftEngine={mission.state.loadout.aft}
          leftEngine={mission.state.loadout.left}
          rightEngine={mission.state.loadout.right}
          cwEngine={mission.state.loadout.cw}
          ccwEngine={mission.state.loadout.ccw}
          alongEngine={mission.state.loadout.along}
          againstEngine={mission.state.loadout.against}
          plan={plan}
          onAdd={handleAddToPlan}
          onRemove={handleRemoveFromPlan}
          onRun={handleRunPlan}
          disabled={playback.isPlaying || isRunningPlan || finished}
          isRunning={isRunningPlan}
        />
      ) : (
        <BurnControls
          foreEngine={mission.state.loadout.fore}
          aftEngine={mission.state.loadout.aft}
          leftEngine={mission.state.loadout.left}
          rightEngine={mission.state.loadout.right}
          cwEngine={mission.state.loadout.cw}
          ccwEngine={mission.state.loadout.ccw}
          alongEngine={mission.state.loadout.along}
          againstEngine={mission.state.loadout.against}
          disabled={playback.isPlaying || finished}
          onFire={handleFire}
        />
      )}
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
          contactLateralOffset={mission.state.ship.position[2]}
          contactAlongOffset={mission.state.ship.position[1]}
          contactRollRate={mission.state.ship.rollRate}
          stationSpinRate={mission.stationSpinRate}
          score={score}
          hasNext={Boolean(nextLevel)}
          onRetry={() => {
            playback.reset()
            setActiveEngine(null)
            setPlan([])
            setIsRunningPlan(false)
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
  const { save, isUnlocked, recordResult, buyEngine } = useSaveGame()
  const [currentLevel, setCurrentLevel] = useState(null)
  const [pendingLevel, setPendingLevel] = useState(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const helpButtonRef = useRef(null)
  const shopButtonRef = useRef(null)
  const loadoutTriggerRef = useRef(null)

  const shopUnlocked = isUnlocked(CUSTOM_LOADOUT_FROM_LEVEL)

  /** @param {import('./data/levels.js').Level} level */
  function handleSelectLevel(level) {
    // Whichever element was just clicked (a level card, or the result panel's
    // Next button) is still the active element at this point in the handler,
    // so this gets focus back there when the loadout picker closes, without
    // LevelSelect or ResultPanel needing to know about it.
    loadoutTriggerRef.current = document.activeElement
    if (level.id >= CUSTOM_LOADOUT_FROM_LEVEL) {
      setPendingLevel(level)
    } else {
      setCurrentLevel(level)
    }
  }

  /** @param {{foreEngine: string, aftEngine: string}} loadout */
  function handleLaunch(loadout) {
    setCurrentLevel({ ...pendingLevel, ...loadout })
    setPendingLevel(null)
  }

  const overlayOpen = helpOpen || shopOpen || Boolean(pendingLevel)

  return (
    <div className="app">
      {/* inert removes this whole region from the tab order and the accessibility tree while
          a drawer is open, so keyboard and screen-reader focus can't leak behind it. */}
      <div inert={overlayOpen || undefined}>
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
            onNext={handleSelectLevel}
          />
        ) : (
          <>
          <div className="app__banner">
            <img src="/favicon.png" alt="Soft Dock logo" className="app__logo" />
            <h1>Soft Dock</h1>
            <div className="hud__label">Burn, coast, and bring her in gently.</div>
            </div>
            {shopUnlocked && (
              <button
                type="button"
                className="btn btn--secondary shop-button"
                onClick={() => setShopOpen(true)}
                ref={shopButtonRef}
              >
                Engine shop ({save.scoreBank.toFixed(0)} pts)
              </button>
            )}
            <LevelSelect isUnlocked={isUnlocked} bestScores={save.bestScores} onSelect={handleSelectLevel} />
          </>
        )}
      </main>
      <footer className="app__footer">
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">
          <img src="/CC_BY_NC_SA.png" alt="Creative Commons Attribution-NonCommercial-ShareAlike 4.0" />
        </a>
        <span>Soft Dock was created by Simon Rundell and is released under CC BY-NC-SA 4.0.</span>
      </footer>
      </div>
      <InstructionsDrawer open={helpOpen} onClose={() => setHelpOpen(false)} returnFocusRef={helpButtonRef} />
      <EngineShop
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        returnFocusRef={shopButtonRef}
        ownedEngines={save.ownedEngines}
        scoreBank={save.scoreBank}
        onBuy={buyEngine}
      />
      {pendingLevel && (
        <LoadoutPicker
          key={pendingLevel.id}
          level={pendingLevel}
          ownedEngines={save.ownedEngines}
          onClose={() => setPendingLevel(null)}
          onLaunch={handleLaunch}
          returnFocusRef={loadoutTriggerRef}
        />
      )}
    </div>
  )
}
