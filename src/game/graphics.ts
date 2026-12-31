/**
 * Graphics quality (extra item I5).
 *
 * Auto picks a level from the device: phones and low-memory devices get a
 * lighter setting, desktops the full one. You can also pick Low, Medium or
 * High yourself in the pause menu. If the browser drops the 3D view, which
 * phones do under memory pressure, the game restores it and steps quality
 * down one level so it is less likely to happen again.
 */
export type QualityLevel = 'auto' | 'low' | 'medium' | 'high';
export type ResolvedLevel = Exclude<QualityLevel, 'auto'>;

export interface QualitySettings {
  level: ResolvedLevel;
  /** Highest device pixel ratio to render at. */
  maxPixelRatio: number;
  shadows: boolean;
  antialias: boolean;
}

export interface DeviceInfo {
  mobile: boolean;
  /** navigator.deviceMemory in GB, when the browser tells. */
  memoryGb?: number;
  cores?: number;
}

const PRESETS: Record<ResolvedLevel, Omit<QualitySettings, 'level'>> = {
  low: { maxPixelRatio: 1, shadows: false, antialias: false },
  medium: { maxPixelRatio: 1.5, shadows: false, antialias: true },
  high: { maxPixelRatio: 2, shadows: true, antialias: true },
};

export function autoLevel(d: DeviceInfo): ResolvedLevel {
  if ((d.memoryGb !== undefined && d.memoryGb <= 2) || (d.cores !== undefined && d.cores <= 2)) return 'low';
  if (d.mobile || (d.memoryGb !== undefined && d.memoryGb <= 4)) return 'medium';
  return 'high';
}

export function resolveQuality(level: QualityLevel, d: DeviceInfo): QualitySettings {
  const lv = level === 'auto' ? autoLevel(d) : level;
  return { level: lv, ...PRESETS[lv] };
}

/** One step down, after the 3D view was lost. Low stays low. */
export function stepDown(level: ResolvedLevel): ResolvedLevel {
  return level === 'high' ? 'medium' : 'low';
}

export function describeDevice(): DeviceInfo {
  if (typeof navigator === 'undefined') return { mobile: false };
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { mobile?: boolean } };
  const mobile = nav.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent);
  return { mobile, memoryGb: nav.deviceMemory, cores: nav.hardwareConcurrency };
}

const KEY = 'aim-cosmos-quality';
const LEVELS: QualityLevel[] = ['auto', 'low', 'medium', 'high'];

export function loadQualityLevel(): QualityLevel {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    return (LEVELS as string[]).includes(v ?? '') ? (v as QualityLevel) : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveQualityLevel(level: QualityLevel) {
  try {
    globalThis.localStorage?.setItem(KEY, level);
  } catch {
    /* storage may be unavailable */
  }
}
