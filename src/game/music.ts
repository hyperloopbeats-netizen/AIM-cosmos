/**
 * Music that follows the moment (extra item E8).
 *
 * A small procedural score with five moods: cruising in space, walking a
 * surface, the minute after a landing, the moment of a discovery, and danger.
 * This file picks the mood and writes the notes; audio.ts plays them.
 */
export type MusicMood = 'cruise' | 'surface' | 'landing' | 'discovery' | 'danger';

export interface MoodSpec {
  /** Seconds between arpeggio notes. */
  step: number;
  /** Root note in Hz. */
  root: number;
  /** Scale as semitones above the root. */
  scale: number[];
  /** Chords as scale degrees, one per bar of 8 steps. */
  chords: number[][];
  wave: OscillatorType;
  padGain: number;
  arpGain: number;
  /** Lowpass cutoff for the pad, in Hz. */
  brightness: number;
}

export const MOODS: Record<MusicMood, MoodSpec> = {
  // Open fifths over a slow lydian drift: wide and calm.
  cruise: { step: 0.75, root: 110, scale: [0, 2, 4, 6, 7, 9, 11], chords: [[0, 4], [3, 6], [1, 5], [4, 1]], wave: 'sine', padGain: 0.018, arpGain: 0.012, brightness: 900 },
  // Warmer pentatonic, a little quicker.
  surface: { step: 0.55, root: 130.81, scale: [0, 2, 4, 7, 9], chords: [[0, 2], [3, 0], [1, 3], [4, 2]], wave: 'triangle', padGain: 0.016, arpGain: 0.011, brightness: 1300 },
  // Rising major arpeggio after touchdown.
  landing: { step: 0.4, root: 146.83, scale: [0, 4, 7, 11, 14], chords: [[0, 2], [1, 3], [2, 4], [0, 2]], wave: 'triangle', padGain: 0.02, arpGain: 0.014, brightness: 1800 },
  // Bright and shimmering.
  discovery: { step: 0.3, root: 174.61, scale: [0, 2, 4, 7, 9, 12], chords: [[0, 2], [2, 4], [1, 3], [3, 5]], wave: 'sine', padGain: 0.02, arpGain: 0.016, brightness: 2600 },
  // Low minor pulse with a tritone.
  danger: { step: 0.22, root: 82.41, scale: [0, 1, 3, 6, 7, 10], chords: [[0, 3], [1, 3], [0, 2], [3, 5]], wave: 'sawtooth', padGain: 0.016, arpGain: 0.01, brightness: 700 },
};

export interface MoodInput {
  viewMode: string;
  inCombat: boolean;
  stormActive: boolean;
  healthPct: number;
  now: number;
  /** When something new was last found, in ms. */
  discoveryAt: number;
  /** When the ship last touched down, in ms. */
  landedAt: number;
}

export const DISCOVERY_MS = 25_000;
export const LANDING_MS = 30_000;

/** Danger wins, then a fresh discovery, then a fresh landing, then where you are. */
export function pickMood(i: MoodInput): MusicMood {
  if (i.inCombat || i.healthPct < 0.25 || (i.stormActive && i.viewMode !== 'surface' && i.viewMode !== 'cabin')) return 'danger';
  if (i.now - i.discoveryAt < DISCOVERY_MS) return 'discovery';
  if (i.viewMode === 'surface' && i.now - i.landedAt < LANDING_MS) return 'landing';
  return i.viewMode === 'surface' ? 'surface' : 'cruise';
}

const freqOf = (root: number, semis: number) => root * Math.pow(2, semis / 12);

/** Pad chord for a bar, as frequencies. */
export function chordAt(mood: MusicMood, bar: number): number[] {
  const m = MOODS[mood];
  const degrees = m.chords[((bar % m.chords.length) + m.chords.length) % m.chords.length];
  return degrees.map((d) => freqOf(m.root, m.scale[d % m.scale.length] + 12 * Math.floor(d / m.scale.length)));
}

/** The arpeggio note for a step: up and down the scale, an octave above the pad, with the odd rest. */
export function arpNoteAt(mood: MusicMood, step: number): number | null {
  const m = MOODS[mood];
  const n = m.scale.length;
  const span = n * 2 - 2;
  const pos = ((step % span) + span) % span;
  const degree = pos < n ? pos : span - pos;
  // A rest every 7th step keeps the line from feeling mechanical.
  if (step % 7 === 6) return null;
  return freqOf(m.root * 2, m.scale[degree]);
}
