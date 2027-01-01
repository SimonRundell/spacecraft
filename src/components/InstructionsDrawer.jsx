/**
 * @file A right-hand slide-in drawer covering the controls and the flight
 * physics, reachable from both the level-select and mission screens via a
 * persistent help button.
 */

import { useEffect, useRef } from 'react'

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {{current: HTMLElement|null}} [props.returnFocusRef] Element to return focus to on close.
 */
export function InstructionsDrawer({ open, onClose, returnFocusRef }) {
  const panelRef = useRef(null)
  const { safeSpeed, bounceSpeed } = __GAME_CONFIG__.docking

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
    const trigger = returnFocusRef?.current
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      trigger?.focus()
    }
  }, [open, onClose, returnFocusRef])

  if (!open) return null

  return (
    <div className="drawer-scrim" onClick={onClose}>
      <div
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="instructions-title"
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer__header">
          <h2 id="instructions-title">How to play</h2>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="drawer__body">
          <section>
            <h3>The controls</h3>
            <p>
              Each turn you choose one engine, fore or aft, set a power and a duration, then press{' '}
              <strong>Fire</strong>. Or press <strong>Coast</strong> to let the ship drift at its current speed for
              however long you like. Either way, the clock runs, the ship moves, and then it stops and waits for your
              next command.
            </p>
            <p>
              The <strong>aft</strong> engine sits at the back and pushes the ship towards the station, so firing it
              speeds you up. The <strong>fore</strong> engine sits at the nose and pushes back towards where you came
              from, so firing it slows you down, it is your brake.
            </p>
            <p>
              The readouts along the top tell you what matters: <strong>range</strong> (distance left to the port),{' '}
              <strong>closing speed</strong> (how fast you are approaching it), <strong>fuel</strong> and{' '}
              <strong>time</strong>. Closing speed turns amber and says "too fast" once you are within 10 metres and
              still above {safeSpeed.toFixed(2)} m/s, the safe docking speed, that is your cue to be braking, not
              firing more forward thrust.
            </p>
            <p>
              The <strong>flight log</strong> keeps a running record of every command and what it did, so you can
              look back at what worked. While a command is playing out you can press <strong>Skip</strong> to jump
              straight to the end of it. Turning on the <strong>nav computer</strong> adds one more readout: time to
              contact at your current speed, handy for judging how long you actually have left.
            </p>
          </section>

          <section>
            <h3>Flight physics</h3>
            <p>
              An engine's thrust is a force, and a force on a mass gives an acceleration: <code>F = ma</code>. The
              heavier your ship, the less that force does for you, so a full tank and a hold full of cargo both make
              the ship more sluggish to push around. As a burn uses up fuel, the ship gets lighter, so the same
              engine, same power, accelerates it a little more as the burn goes on.
            </p>
            <p>
              How much your speed changes from a burn comes down to its <strong>impulse</strong>, roughly thrust
              multiplied by time. Double the duration and you roughly double the change in speed (for a short burn
              where the ship's mass barely changes). That is why a long gentle burn and a short hard one can cancel
              out the same amount of speed, but they use different amounts of fuel and time to do it.
            </p>
            <p>
              Real engines do not switch on and off instantly, they <strong>spool up</strong>. A slow engine ramps
              its thrust up over a second or more, and ramps back down again after you cut it off. Command a burn
              shorter than that spool time and it never reaches full thrust at all, you only get a small triangle of
              push instead of the full rectangle you asked for. The lesson: a sluggish engine needs to start braking
              earlier than you think, because its thrust is still building while your range is shrinking.
            </p>
            <p>
              Coasting is Newton's first law doing the work for you: out in space there is no air to slow you down,
              so with no thrust firing your speed simply stays whatever it last was. That makes coasting free, in
              fuel terms, which is why the right move is often a long coast followed by one well-timed brake, not a
              string of small corrections.
            </p>
            <p>
              Touching the port at {safeSpeed.toFixed(2)} m/s or under means you dock. Faster than that, up to{' '}
              {bounceSpeed.toFixed(2)} m/s, and you bounce off instead, the ship's velocity reverses and shrinks
              (some of the energy is lost in the bounce), and you get another go at it, the mission is not over.
              Faster still and it is a crash, mission over. So the closer you get, the more that closing speed number
              matters, and it is always shown in the flight log as the speed at contact, not whatever the ship ends
              up doing afterwards.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
