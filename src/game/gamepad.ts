/**
 * Game controller support (extra item E9).
 *
 * Reads a standard-layout controller (Xbox, PlayStation, Switch Pro and most
 * others in a browser) into the same controls the touch sticks use. Sticks
 * get a dead zone so a resting stick doesn't drift. Buttons report the moment
 * they are pressed, or that they are held, as each control needs.
 */
export type PadHold = 'mine' | 'fire' | 'tame' | 'thrustUp' | 'thrustDown' | 'sprint';
export type PadPress = 'jump' | 'flight' | 'scan' | 'build' | 'place' | 'pause' | 'nextView' | 'prevView' | 'atlas';

export interface PadSnapshot {
  axes: readonly number[];
  /** Button values from 0 to 1 (triggers are analogue). */
  buttons: readonly number[];
}

export interface PadFrame {
  move: [number, number];
  look: [number, number];
  held: Set<PadHold>;
  pressed: PadPress[];
}

export const DEAD_ZONE = 0.18;

/** Standard layout button numbers. */
const PRESS: Partial<Record<number, PadPress>> = { 0: 'jump', 1: 'flight', 2: 'scan', 3: 'build', 8: 'atlas', 9: 'pause', 14: 'prevView', 15: 'nextView', 10: 'place' };
const HOLD: Partial<Record<number, PadHold>> = { 4: 'mine', 5: 'sprint', 6: 'tame', 7: 'fire', 12: 'thrustUp', 13: 'thrustDown' };

/** A stick with a radial dead zone, rescaled so movement starts smoothly at its edge. */
export function deadZone(x: number, y: number, dz = DEAD_ZONE): [number, number] {
  const m = Math.hypot(x, y);
  if (m < dz) return [0, 0];
  const k = Math.min(1, (m - dz) / (1 - dz)) / m;
  return [x * k, y * k];
}

const down = (v: number | undefined) => (v ?? 0) > 0.5;

/**
 * One frame of controller input. `prev` is last frame's buttons, so a press
 * counts once. Stick y is flipped so up is positive, as the touch sticks give it.
 */
export function readPad(pad: PadSnapshot, prev: readonly number[] | null): PadFrame {
  const [mx, my] = deadZone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
  const [lx, ly] = deadZone(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
  const held = new Set<PadHold>();
  const pressed: PadPress[] = [];
  pad.buttons.forEach((v, i) => {
    const h = HOLD[i];
    if (h && down(v)) held.add(h);
    const p = PRESS[i];
    if (p && down(v) && !down(prev?.[i])) pressed.push(p);
  });
  return { move: [mx, -my || 0], look: [lx, -ly || 0], held, pressed };
}

/** What a frame changes compared with the last one, so the engine is told only about changes. */
export function heldChanges(prev: Set<PadHold>, next: Set<PadHold>): { on: PadHold[]; off: PadHold[] } {
  return { on: [...next].filter((h) => !prev.has(h)), off: [...prev].filter((h) => !next.has(h)) };
}

/** A plain list of the controls, for the help screen. */
export const PAD_HELP: [string, string][] = [
  ['Left stick', 'Move'],
  ['Right stick', 'Look'],
  ['A / Cross', 'Jump'],
  ['B / Circle', 'Fly or walk'],
  ['X / Square', 'Scan'],
  ['Y / Triangle', 'Build mode'],
  ['Left stick click', 'Place a structure'],
  ['LB / L1', 'Mine'],
  ['RB / R1', 'Sprint'],
  ['LT / L2', 'Tame'],
  ['RT / R2', 'Fire'],
  ['D-pad up and down', 'Thrust up and down'],
  ['D-pad left and right', 'Change view'],
  ['View / Select', 'Atlas'],
  ['Menu / Start', 'Pause'],
];
