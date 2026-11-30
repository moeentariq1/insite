'use client';
// Loading scene: the stick runner runs at a finish tape held at stomach height and breaks it.
// The ground and the finish move at the speed his planted foot pushes back, so nothing slides.
// The app opens just after the tape breaks; a slow load keeps looping. Still under reduced motion.
import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../charts/chart-utils';
import { RunnerPose } from './Runner';

const STRIDES_PER_S = 2.4;
/** Scene units per second: the planted foot covers about 57 units per half stride at this scale. */
const SPEED = 114 * STRIDES_PER_S;
const RUNNER_SCALE = 1.15;
const RUNNER_X = 80;
const RUNNER_Y = 52;
/** Where the runner's stomach meets the tape. */
const STOMACH_X = 156;

const NEAR_GROUND_Y = 188;
const FAR_GROUND_Y = 160;
/** The far post sits this far right of the near one (the scene is seen from a little above). */
const DEPTH_X = 60;
/** Tape height above the ground at each post: stomach height for this runner. */
const TAPE_H = 58;
const POST_ABOVE_TAPE = 12;

const CONTACT_S = 1.0;
/** The tape snaps the moment its near end reaches the runner. */
const START_X = STOMACH_X + SPEED * CONTACT_S;
const END_X = -DEPTH_X - 20;
const LOOP_S = (START_X - END_X) / SPEED;
/** The app holds the loading screen until just after the tape breaks. */
export const INTRO_MS = (CONTACT_S + 0.45) * 1000;
const STILL_T = CONTACT_S - 0.12;

let clockStart: number | null = null;
/** Ms since the scene first appeared on this page load. Shared, so a remount carries on rather than restarting. */
function sceneElapsedMs(): number {
  const now = performance.now();
  clockStart ??= now;
  return now - clockStart;
}

/** True once the runner has crossed the line, or straight away under reduced motion. */
export function useIntroDone(): boolean {
  const [done, setDone] = useState(() => typeof window !== 'undefined' && prefersReducedMotion());
  useEffect(() => {
    if (done) return;
    const id = window.setTimeout(() => setDone(true), Math.max(0, INTRO_MS - sceneElapsedMs()));
    return () => window.clearTimeout(id);
  }, [done]);
  return done;
}

export function FinishLine() {
  const [t, setT] = useState(STILL_T);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0;
    const tick = () => {
      setT(sceneElapsedMs() / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const gx = START_X - SPEED * (t % LOOP_S);
  const broken = gx <= STOMACH_X;
  const near = { x: gx, ground: NEAR_GROUND_Y, tape: NEAR_GROUND_Y - TAPE_H };
  const far = { x: gx + DEPTH_X, ground: FAR_GROUND_Y, tape: FAR_GROUND_Y - TAPE_H };

  return (
    <svg className="finish-scene" viewBox="0 0 360 200" aria-hidden="true">
      <line className="fs-edge" x1="0" y1={NEAR_GROUND_Y} x2="360" y2={NEAR_GROUND_Y} />
      <line className="fs-lane" x1="0" y1="181" x2="360" y2="181" strokeDashoffset={((t * SPEED) % 40).toFixed(1)} />
      <line className="fs-line" x1={near.x} y1={near.ground} x2={far.x} y2={far.ground} />

      <line className="fs-post" x1={far.x} y1={far.ground} x2={far.x} y2={far.tape - POST_ABOVE_TAPE} />
      {broken && <path className="fs-tape" d={`M${far.x} ${far.tape} q 12 10 8 28`} />}

      <g className="fs-runner" transform={`translate(${RUNNER_X} ${RUNNER_Y}) scale(${RUNNER_SCALE})`}>
        <RunnerPose phase={(t * STRIDES_PER_S) % 1} />
      </g>

      {!broken && <line className="fs-tape" x1={near.x} y1={near.tape} x2={far.x} y2={far.tape} />}
      <line className="fs-post" x1={near.x} y1={near.ground} x2={near.x} y2={near.tape - POST_ABOVE_TAPE} />
      {broken && <path className="fs-tape" d={`M${near.x} ${near.tape} q 12 10 8 28`} />}
    </svg>
  );
}
