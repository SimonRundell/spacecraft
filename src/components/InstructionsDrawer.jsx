/**
 * @file The "How to play" drawer: the controls and the flight physics,
 * reachable from both the level-select and mission screens via a persistent
 * help button.
 */

import { Drawer } from './Drawer.jsx'

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {{current: HTMLElement|null}} [props.returnFocusRef]
 */
export function InstructionsDrawer({ open, onClose, returnFocusRef }) {
  const { safeSpeed, bounceSpeed, portRadius, spinTolerance } = __GAME_CONFIG__.docking
  const { valvePowerJitter, sensorRangeJitter } = __GAME_CONFIG__.noise

  return (
    <Drawer open={open} onClose={onClose} returnFocusRef={returnFocusRef} title="How to play">
      <section>
        <h3>The controls</h3>
        <p>
          Each turn you choose one engine, fore or aft, set a power and a duration, then press <strong>Fire</strong>.
          Or press <strong>Coast</strong> to let the ship drift at its current speed for however long you like.
          Either way, the clock runs, the ship moves, and then it stops and waits for your next command.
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
        <p>
          From level 3 on, you choose your own fore and aft engines before launch instead of the level fixing them
          for you, from whichever engines you have bought in the <strong>engine shop</strong> on the level-select
          screen. Docking a mission, any mission, adds its score to your shop balance, so flying well pays for the
          next engine.
        </p>
        <p>
          Some missions drift sideways too. When they do, two more buttons appear, <strong>left</strong> and{' '}
          <strong>right</strong>, firing a thruster that pushes you that way without touching your closing speed.
          The front view's crosshair marks dead ahead; if the port drifts away from it, or the{' '}
          <strong>lateral offset</strong> readout grows, you are sliding off to one side and need to correct it.
          Touch down more than {portRadius.toFixed(1)} m off the port's centre, whatever your closing speed, and
          you miss it altogether rather than dock or bounce.
        </p>
        <p>
          From level 6 on, a <strong>flight plan mode</strong> toggle appears above the controls. Switch it on and
          instead of firing one command at a time, you queue up several burns and coasts, check the list, remove
          anything wrong, then press <strong>Run plan</strong> to fly the whole sequence in one go. Useful once a
          mission's best approach is a long, predictable coast followed by a brake you can plan in advance.
        </p>
        <p>
          From level 7 on, nothing is quite exact any more. <strong>Sticky valves</strong> mean a commanded burn's
          actual power and length drift by up to about {(valvePowerJitter * 100).toFixed(0)}% from what you asked
          for, silently, every time, genuinely changing how much the ship speeds up or slows down. <strong>Sensor noise</strong> is different:
          the range and speed you are shown (marked with a leading {'\u2248'}) wander by up to about{' '}
          {(sensorRangeJitter * 100).toFixed(0)} cm on range, but only on the display, the real ship is exactly
          where the physics says it is underneath, and contact and scoring always use the true values. Either way,
          the lesson is the same: leave yourself more margin than the numbers strictly demand.
        </p>
        <p>
          A few missions have a station that is genuinely spinning. Two more buttons appear, <strong>CW</strong>{' '}
          and <strong>CCW</strong>, firing a small roll thruster that speeds up or slows down your own ship's spin
          without touching your range or closing speed at all, the rotational equivalent of the fore and aft
          engines. The <strong>ship spin</strong> readout shows your own roll rate against the station's; get
          within {spinTolerance.toFixed(2)} rad/s of it before you touch down, or the docking collar cannot take
          the shear and you get a new outcome, a <strong>tumble</strong>, whatever your closing speed was. Once you
          stop firing a roll thruster your spin rate holds steady, the same Newton's first law as coasting along
          the approach axis, so spin up, let it settle, then make your final approach.
        </p>
        <p>
          On the furthest-out missions you are far enough from the station that its own orbit starts to matter.
          Coasting no longer holds your speed and position steady forever: even with every engine off, the ship
          quietly drifts sideways along the station's direction of travel, an effect of genuinely orbiting together
          rather than simply floating in open space. Two more buttons appear, <strong>Along</strong> and{' '}
          <strong>Against</strong>, to push with or against that drift; an <strong>along-track offset</strong>{' '}
          readout shows how far off that axis you have wandered. Cancel it early, the same as the lateral offset on
          a drifting-station mission, rather than leaving a big correction for the final approach.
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
    </Drawer>
  )
}
