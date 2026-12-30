// Pure procedural Monster Sprite Generator supporting 5 distinct monster archetypes
// and 12 evenly spaced movement axes (0°..330°, 30° increments) × 4 animation frames.
// Generates deterministic RGBA pixel buffers so sheets work both in Node tests and HTML5 Canvas.

export type MonsterTypeId = 'stalker' | 'titan' | 'weaver' | 'drake' | 'scuttler';

export type SpritePaletteId = 'biome' | 'crimson' | 'cryo' | 'toxic' | 'void' | 'solar';

export interface MovementAxisSpec {
  index: number; // 0..11
  code: string;
  label: string;
  angleDeg: number; // 0..330
  angleRad: number;
  dx: number; // unit screen X
  dy: number; // unit screen Y
}

export const MOVEMENT_AXES_12: MovementAxisSpec[] = [
  { index: 0, code: 'E', label: 'East', angleDeg: 0, angleRad: 0, dx: 1, dy: 0 },
  { index: 1, code: 'ENE', label: 'East-Northeast', angleDeg: 30, angleRad: Math.PI / 6, dx: 0.866, dy: -0.5 },
  { index: 2, code: 'NNE', label: 'North-Northeast', angleDeg: 60, angleRad: Math.PI / 3, dx: 0.5, dy: -0.866 },
  { index: 3, code: 'N', label: 'North', angleDeg: 90, angleRad: Math.PI / 2, dx: 0, dy: -1 },
  { index: 4, code: 'NNW', label: 'North-Northwest', angleDeg: 120, angleRad: (2 * Math.PI) / 3, dx: -0.5, dy: -0.866 },
  { index: 5, code: 'WNW', label: 'West-Northwest', angleDeg: 150, angleRad: (5 * Math.PI) / 6, dx: -0.866, dy: -0.5 },
  { index: 6, code: 'W', label: 'West', angleDeg: 180, angleRad: Math.PI, dx: -1, dy: 0 },
  { index: 7, code: 'WSW', label: 'West-Southwest', angleDeg: 210, angleRad: (7 * Math.PI) / 6, dx: -0.866, dy: 0.5 },
  { index: 8, code: 'SSW', label: 'South-Southwest', angleDeg: 240, angleRad: (4 * Math.PI) / 3, dx: -0.5, dy: 0.866 },
  { index: 9, code: 'S', label: 'South', angleDeg: 270, angleRad: (3 * Math.PI) / 2, dx: 0, dy: 1 },
  { index: 10, code: 'SSE', label: 'South-Southeast', angleDeg: 300, angleRad: (5 * Math.PI) / 3, dx: 0.5, dy: 0.866 },
  { index: 11, code: 'ESE', label: 'East-Southeast', angleDeg: 330, angleRad: (11 * Math.PI) / 6, dx: 0.866, dy: 0.5 },
];

export const ANIMATION_FRAMES = ['Idle', 'Stride A', 'Peak', 'Stride B'] as const;

export interface MonsterTypeSpec {
  id: MonsterTypeId;
  name: string;
  archetype: string;
  summary: string;
  defaultBody: string;
  defaultAccent: string;
  defaultGlow: string;
  baseSpeed: number;
  baseHp: number;
  locomotion: 'quadruped' | 'biped' | 'hover' | 'winged' | 'skitter';
}

export const MONSTER_TYPES: MonsterTypeSpec[] = [
  {
    id: 'stalker',
    name: 'Void Stalker',
    archetype: 'Predator',
    summary: 'Low-slung four-legged hunter with swept dorsal crest and articulated tail.',
    defaultBody: '#3b2f63',
    defaultAccent: '#a78bfa',
    defaultGlow: '#38bdf8',
    baseSpeed: 1.4,
    baseHp: 85,
    locomotion: 'quadruped',
  },
  {
    id: 'titan',
    name: 'Magma Titan',
    archetype: 'Colossus',
    summary: 'Heavy horned brute with broad armored shoulders and glowing chest reactor.',
    defaultBody: '#4a2520',
    defaultAccent: '#d97706',
    defaultGlow: '#fb923c',
    baseSpeed: 0.72,
    baseHp: 210,
    locomotion: 'biped',
  },
  {
    id: 'weaver',
    name: 'Spore Weaver',
    archetype: 'Bio-Float',
    summary: 'Translucent bulbous drifter trailed by six undulating spore tendrils.',
    defaultBody: '#1e3a4c',
    defaultAccent: '#2dd4bf',
    defaultGlow: '#86efac',
    baseSpeed: 0.95,
    baseHp: 70,
    locomotion: 'hover',
  },
  {
    id: 'drake',
    name: 'Solar Drake',
    archetype: 'Sky Wyvern',
    summary: 'Aerial striker with wide flapping membranes, horned head, and barbed tail.',
    defaultBody: '#5c2418',
    defaultAccent: '#f59e0b',
    defaultGlow: '#fef08a',
    baseSpeed: 1.65,
    baseHp: 135,
    locomotion: 'winged',
  },
  {
    id: 'scuttler',
    name: 'Cryo Scuttler',
    archetype: 'Arthropod',
    summary: 'Six-legged armored crawler sporting twin snapping pincers and ice spines.',
    defaultBody: '#1f3b52',
    defaultAccent: '#67e8f9',
    defaultGlow: '#e0f2fe',
    baseSpeed: 1.15,
    baseHp: 110,
    locomotion: 'skitter',
  },
];

export const SPRITE_PALETTES: Record<
  SpritePaletteId,
  { label: string; body: string; accent: string; glow: string }
> = {
  biome: { label: 'Biome', body: '#2d4f43', accent: '#6ee7b7', glow: '#facc15' },
  crimson: { label: 'Crimson', body: '#4c1d24', accent: '#fb7185', glow: '#fde047' },
  cryo: { label: 'Cryo', body: '#1e3a5f', accent: '#7dd3fc', glow: '#f0f9ff' },
  toxic: { label: 'Toxic', body: '#283d1c', accent: '#a3e635', glow: '#d9f99d' },
  void: { label: 'Void', body: '#2e1f47', accent: '#c084fc', glow: '#38bdf8' },
  solar: { label: 'Solar', body: '#522a14', accent: '#fbbf24', glow: '#fef9c3' },
};

export interface MonsterSpriteOptions {
  type: MonsterTypeId;
  axisIndex: number; // 0..11
  frameIndex: number; // 0..3
  size: number; // 24, 32, or 48
  seed: number;
  bodyColor: string;
  accentColor: string;
  glowColor: string;
  outline: boolean;
  glow: boolean;
}

export interface SpriteSheetAtlas {
  monsterType: MonsterTypeId;
  frameSize: number;
  axes: MovementAxisSpec[];
  framesPerAxis: number;
  sheetWidth: number;
  sheetHeight: number;
  seed: number;
  cells: Array<{
    axisIndex: number;
    axisCode: string;
    angleDeg: number;
    frameIndex: number;
    frameLabel: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }>;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface Primitive3D {
  x: number; // local right
  y: number; // local up
  z: number; // local forward (+z = facing nose)
  rx: number;
  ry: number;
  rz: number;
  color: RGB;
  kind?: 'body' | 'accent' | 'glow' | 'eye' | 'dark';
}

function hashSeed(seed: number, salt: number): number {
  let h = (seed ^ (salt * 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 120, g: 140, b: 180 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function shade(c: RGB, factor: number): RGB {
  return {
    r: Math.max(0, Math.min(255, Math.round(c.r * factor))),
    g: Math.max(0, Math.min(255, Math.round(c.g * factor))),
    b: Math.max(0, Math.min(255, Math.round(c.b * factor))),
  };
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  };
}

function buildMonsterPrimitives(opts: MonsterSpriteOptions): Primitive3D[] {
  const body = hexToRgb(opts.bodyColor);
  const accent = hexToRgb(opts.accentColor);
  const glow = hexToRgb(opts.glowColor);
  const dark = shade(body, 0.56);

  const seedScale = 0.92 + hashSeed(opts.seed, 1) * 0.16;
  const hornBoost = 0.85 + hashSeed(opts.seed, 2) * 0.35;
  const stridePhase = (opts.frameIndex / 4) * Math.PI * 2;
  const swing = Math.sin(stridePhase);
  const lift = Math.abs(Math.cos(stridePhase));
  const bob = opts.frameIndex === 2 ? 0.06 : opts.frameIndex === 0 ? -0.02 : 0.02;

  const prims: Primitive3D[] = [];

  if (opts.type === 'stalker') {
    // Low sleek hunter torso
    prims.push({ x: 0, y: 0.02 + bob, z: -0.05, rx: 0.28 * seedScale, ry: 0.2, rz: 0.42, color: body, kind: 'body' });
    // Head pushed forward with jaws & crest
    prims.push({ x: 0, y: 0.14 + bob * 1.2, z: 0.42, rx: 0.2, ry: 0.16, rz: 0.26, color: body, kind: 'body' });
    prims.push({ x: 0, y: 0.28 + bob, z: 0.34, rx: 0.08, ry: 0.14 * hornBoost, rz: 0.18, color: accent, kind: 'accent' });
    // Eyes
    prims.push({ x: -0.11, y: 0.18 + bob, z: 0.58, rx: 0.055, ry: 0.045, rz: 0.05, color: glow, kind: 'eye' });
    prims.push({ x: 0.11, y: 0.18 + bob, z: 0.58, rx: 0.055, ry: 0.045, rz: 0.05, color: glow, kind: 'eye' });
    // Dorsal spines
    for (let i = 0; i < 3; i++) {
      prims.push({ x: 0, y: 0.24 - i * 0.03 + bob, z: 0.12 - i * 0.22, rx: 0.05, ry: 0.11 * hornBoost, rz: 0.08, color: accent, kind: 'accent' });
    }
    // Articulated tail
    for (let i = 1; i <= 3; i++) {
      prims.push({
        x: Math.sin(stridePhase + i * 0.7) * 0.08 * i,
        y: -0.01 + i * 0.05 + bob * 0.6,
        z: -0.36 - i * 0.17,
        rx: 0.1 - i * 0.018,
        ry: 0.085 - i * 0.014,
        rz: 0.12,
        color: i === 3 ? glow : dark,
        kind: i === 3 ? 'glow' : 'dark',
      });
    }
    // Four fast legs
    const legSpecs = [
      { sx: -0.22, sz: 0.22, ph: 0 },
      { sx: 0.22, sz: 0.22, ph: Math.PI },
      { sx: -0.23, sz: -0.24, ph: Math.PI },
      { sx: 0.23, sz: -0.24, ph: 0 },
    ];
    for (const l of legSpecs) {
      const f = Math.sin(stridePhase + l.ph);
      const u = Math.max(0, Math.cos(stridePhase + l.ph)) * 0.08;
      prims.push({ x: l.sx, y: -0.2 + u, z: l.sz + f * 0.16, rx: 0.075, ry: 0.2, rz: 0.085, color: dark, kind: 'dark' });
      prims.push({ x: l.sx, y: -0.38 + u * 1.4, z: l.sz + f * 0.24, rx: 0.085, ry: 0.06, rz: 0.11, color: accent, kind: 'accent' });
    }
  } else if (opts.type === 'titan') {
    // Broad armored colossus
    prims.push({ x: 0, y: 0.08 + bob, z: 0, rx: 0.42 * seedScale, ry: 0.34, rz: 0.3, color: body, kind: 'body' });
    // Glowing chest core
    prims.push({ x: 0, y: 0.08 + bob, z: 0.26, rx: 0.14, ry: 0.14, rz: 0.08, color: glow, kind: 'glow' });
    // Massive pauldrons / shoulder plates
    prims.push({ x: -0.44, y: 0.26 + bob, z: 0.02, rx: 0.2, ry: 0.2, rz: 0.2, color: accent, kind: 'accent' });
    prims.push({ x: 0.44, y: 0.26 + bob, z: 0.02, rx: 0.2, ry: 0.2, rz: 0.2, color: accent, kind: 'accent' });
    // Head & curving horns
    prims.push({ x: 0, y: 0.4 + bob * 1.3, z: 0.08, rx: 0.2, ry: 0.17, rz: 0.2, color: body, kind: 'body' });
    prims.push({ x: -0.2, y: 0.54 + bob, z: 0.1, rx: 0.07, ry: 0.16 * hornBoost, rz: 0.07, color: accent, kind: 'accent' });
    prims.push({ x: 0.2, y: 0.54 + bob, z: 0.1, rx: 0.07, ry: 0.16 * hornBoost, rz: 0.07, color: accent, kind: 'accent' });
    prims.push({ x: -0.08, y: 0.42 + bob, z: 0.25, rx: 0.045, ry: 0.035, rz: 0.04, color: glow, kind: 'eye' });
    prims.push({ x: 0.08, y: 0.42 + bob, z: 0.25, rx: 0.045, ry: 0.035, rz: 0.04, color: glow, kind: 'eye' });
    // Heavy swinging arms
    prims.push({ x: -0.5, y: -0.04 + bob + swing * 0.04, z: 0.06 - swing * 0.16, rx: 0.14, ry: 0.28, rz: 0.14, color: dark, kind: 'dark' });
    prims.push({ x: 0.5, y: -0.04 + bob - swing * 0.04, z: 0.06 + swing * 0.16, rx: 0.14, ry: 0.28, rz: 0.14, color: dark, kind: 'dark' });
    // Pillar legs
    prims.push({ x: -0.22, y: -0.34, z: swing * 0.18, rx: 0.14, ry: 0.24, rz: 0.16, color: dark, kind: 'dark' });
    prims.push({ x: 0.22, y: -0.34, z: -swing * 0.18, rx: 0.14, ry: 0.24, rz: 0.16, color: dark, kind: 'dark' });
  } else if (opts.type === 'weaver') {
    // Floating bulbous bio-mantle
    const floatY = Math.sin(stridePhase) * 0.08;
    const pulse = 1 + Math.cos(stridePhase) * 0.07;
    prims.push({ x: 0, y: 0.22 + floatY, z: 0, rx: 0.36 * pulse * seedScale, ry: 0.26, rz: 0.36 * pulse, color: body, kind: 'body' });
    prims.push({ x: 0, y: 0.36 + floatY, z: 0, rx: 0.22 * hornBoost, ry: 0.14, rz: 0.22, color: accent, kind: 'accent' });
    prims.push({ x: 0, y: 0.18 + floatY, z: 0.24, rx: 0.12, ry: 0.1, rz: 0.1, color: glow, kind: 'glow' });
    // Cluster of 3 glowing eyes
    prims.push({ x: -0.14, y: 0.2 + floatY, z: 0.31, rx: 0.045, ry: 0.045, rz: 0.04, color: glow, kind: 'eye' });
    prims.push({ x: 0, y: 0.26 + floatY, z: 0.34, rx: 0.05, ry: 0.05, rz: 0.04, color: glow, kind: 'eye' });
    prims.push({ x: 0.14, y: 0.2 + floatY, z: 0.31, rx: 0.045, ry: 0.045, rz: 0.04, color: glow, kind: 'eye' });
    // 6 undulating tendrils
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sway = Math.sin(stridePhase + i * 1.1) * 0.11;
      const bx = Math.cos(a) * 0.24;
      const bz = Math.sin(a) * 0.24;
      prims.push({ x: bx, y: -0.05 + floatY, z: bz, rx: 0.06, ry: 0.18, rz: 0.06, color: accent, kind: 'accent' });
      prims.push({ x: bx + sway, y: -0.3 + floatY * 0.5, z: bz + sway * 0.4, rx: 0.045, ry: 0.18, rz: 0.045, color: i % 2 === 0 ? glow : dark, kind: i % 2 === 0 ? 'glow' : 'dark' });
    }
  } else if (opts.type === 'drake') {
    // Winged solar wyvern
    const flap = Math.sin(stridePhase) * 0.28;
    const hover = Math.cos(stridePhase) * 0.07;
    prims.push({ x: 0, y: 0.06 + hover, z: 0, rx: 0.22 * seedScale, ry: 0.18, rz: 0.36, color: body, kind: 'body' });
    // Neck & horned head
    prims.push({ x: 0, y: 0.22 + hover, z: 0.34, rx: 0.13, ry: 0.14, rz: 0.2, color: body, kind: 'body' });
    prims.push({ x: 0, y: 0.32 + hover, z: 0.44, rx: 0.12, ry: 0.11, rz: 0.18, color: accent, kind: 'accent' });
    prims.push({ x: -0.09, y: 0.34 + hover, z: 0.55, rx: 0.04, ry: 0.035, rz: 0.04, color: glow, kind: 'eye' });
    prims.push({ x: 0.09, y: 0.34 + hover, z: 0.55, rx: 0.04, ry: 0.035, rz: 0.04, color: glow, kind: 'eye' });
    // Broad articulated flapping wings (inner + outer panels)
    for (const side of [-1, 1]) {
      prims.push({ x: side * 0.38, y: 0.18 + hover + flap * 0.6, z: 0.02, rx: 0.24, ry: 0.08, rz: 0.24, color: accent, kind: 'accent' });
      prims.push({ x: side * 0.64, y: 0.22 + hover + flap * 1.15, z: -0.06, rx: 0.2, ry: 0.06, rz: 0.26, color: glow, kind: 'glow' });
    }
    // Barbed tail
    for (let i = 1; i <= 3; i++) {
      prims.push({
        x: Math.sin(stridePhase + i * 0.6) * 0.07 * i,
        y: -0.02 - i * 0.06 + hover,
        z: -0.32 - i * 0.16,
        rx: 0.09 - i * 0.015,
        ry: 0.08 - i * 0.015,
        rz: 0.12,
        color: i === 3 ? glow : dark,
        kind: i === 3 ? 'glow' : 'dark',
      });
    }
  } else {
    // Cryo Scuttler: wide armored carapace + twin pincers + 6 skittering legs
    prims.push({ x: 0, y: -0.02 + bob, z: -0.04, rx: 0.38 * seedScale, ry: 0.2, rz: 0.34, color: body, kind: 'body' });
    // Cryo dorsal shards
    prims.push({ x: -0.14, y: 0.22 + bob, z: -0.06, rx: 0.07, ry: 0.16 * hornBoost, rz: 0.07, color: glow, kind: 'glow' });
    prims.push({ x: 0.14, y: 0.2 + bob, z: -0.12, rx: 0.065, ry: 0.14 * hornBoost, rz: 0.065, color: accent, kind: 'accent' });
    prims.push({ x: 0, y: 0.26 + bob, z: -0.18, rx: 0.075, ry: 0.19 * hornBoost, rz: 0.075, color: glow, kind: 'glow' });
    // Eyes
    prims.push({ x: -0.14, y: 0.06 + bob, z: 0.29, rx: 0.05, ry: 0.04, rz: 0.05, color: glow, kind: 'eye' });
    prims.push({ x: 0.14, y: 0.06 + bob, z: 0.29, rx: 0.05, ry: 0.04, rz: 0.05, color: glow, kind: 'eye' });
    // Snapping pincers
    const snap = lift * 0.06;
    prims.push({ x: -0.26 + snap, y: -0.06 + bob, z: 0.42, rx: 0.11, ry: 0.09, rz: 0.18, color: accent, kind: 'accent' });
    prims.push({ x: 0.26 - snap, y: -0.06 + bob, z: 0.42, rx: 0.11, ry: 0.09, rz: 0.18, color: accent, kind: 'accent' });
    // 6 skittering legs
    for (let i = 0; i < 3; i++) {
      const zOff = 0.2 - i * 0.22;
      for (const side of [-1, 1]) {
        const ph = (i % 2 === 0 ? 0 : Math.PI) + (side === 1 ? Math.PI : 0);
        const stepZ = Math.sin(stridePhase + ph) * 0.1;
        const stepY = Math.max(0, Math.cos(stridePhase + ph)) * 0.07;
        prims.push({
          x: side * 0.48,
          y: -0.18 + stepY,
          z: zOff + stepZ,
          rx: 0.16,
          ry: 0.06,
          rz: 0.06,
          color: dark,
          kind: 'dark',
        });
        prims.push({
          x: side * 0.58,
          y: -0.32 + stepY,
          z: zOff + stepZ,
          rx: 0.06,
          ry: 0.14,
          rz: 0.06,
          color: accent,
          kind: 'accent',
        });
      }
    }
  }

  return prims;
}

// Renders one frame of a monster facing along one of the 12 movement axes into an RGBA Uint8ClampedArray.
export function renderMonsterFrame(opts: MonsterSpriteOptions): Uint8ClampedArray {
  const s = Math.max(16, Math.min(64, Math.floor(opts.size)));
  const buf = new Uint8ClampedArray(s * s * 4);
  const axis = MOVEMENT_AXES_12[((opts.axisIndex % 12) + 12) % 12];
  // Convert screen-axis angle (0°=East/+X, 90°=North/away from viewer) into 3D yaw around Y axis
  // yaw = 0 faces +X (right), yaw = PI/2 faces -Z (away/North), yaw = -PI/2 faces +Z (toward/South)
  const yaw = Math.PI / 2 - axis.angleRad;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const tiltX = 0.36; // slight top-down 3/4 RPG camera view so all 12 axes read unmistakably
  const cosT = Math.cos(tiltX);
  const sinT = Math.sin(tiltX);

  const prims = buildMonsterPrimitives(opts);
  const depthBuf = new Float32Array(s * s);
  depthBuf.fill(-1e9);

  // Rotate primitives into camera space (camZ positive = closer to viewer)
  const projected = prims.map((p) => {
    const rx = p.x * cosY + p.z * sinY;
    const rz0 = -p.x * sinY + p.z * cosY;
    const ry = p.y * cosT - rz0 * sinT;
    const rz = p.y * sinT + rz0 * cosT;
    return { ...p, cx: rx, cy: ry, cz: rz };
  });

  // Sort back-to-front
  projected.sort((a, b) => a.cz - b.cz);

  // Ground shadow ellipse
  const shCx = s * 0.5;
  const shCy = s * 0.78;
  for (let py = Math.floor(s * 0.68); py < Math.min(s, Math.ceil(s * 0.88)); py++) {
    for (let px = Math.floor(s * 0.22); px < Math.min(s, Math.ceil(s * 0.78)); px++) {
      const nx = (px + 0.5 - shCx) / (s * 0.26);
      const ny = (py + 0.5 - shCy) / (s * 0.08);
      if (nx * nx + ny * ny <= 1) {
        const i = (py * s + px) * 4;
        buf[i] = 4;
        buf[i + 1] = 8;
        buf[i + 2] = 16;
        buf[i + 3] = 110;
      }
    }
  }

  // Rasterize each 3D ellipsoid into crisp pixel art with directional lighting & Z-buffer
  const scale = s * 0.48;
  const centerX = s * 0.5;
  const centerY = s * 0.48;
  const lightX = -0.45;
  const lightY = 0.72;
  const lightZ = 0.52;

  for (const p of projected) {
    const pxCenter = centerX + p.cx * scale;
    const pyCenter = centerY - p.cy * scale;
    const prx = Math.max(0.75, p.rx * scale);
    const pry = Math.max(0.75, p.ry * scale);
    const prz = Math.max(0.05, p.rz);

    const minX = Math.max(0, Math.floor(pxCenter - prx));
    const maxX = Math.min(s - 1, Math.ceil(pxCenter + prx));
    const minY = Math.max(0, Math.floor(pyCenter - pry));
    const maxY = Math.min(s - 1, Math.ceil(pyCenter + pry));

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const nx = (px + 0.5 - pxCenter) / prx;
        const ny = (pyCenter - (py + 0.5)) / pry;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1) continue;
        const nz = Math.sqrt(Math.max(0, 1 - r2));
        const depth = p.cz + nz * prz * 0.65;
        const idx = py * s + px;
        if (depth <= depthBuf[idx]) continue;
        depthBuf[idx] = depth;

        const i = idx * 4;
        let col = p.color;
        if (p.kind !== 'eye' && p.kind !== 'glow') {
          const ndl = Math.max(0, nx * lightX + ny * lightY + nz * lightZ);
          const shadeStep = ndl > 0.68 ? 1.24 : ndl > 0.32 ? 0.96 : 0.68;
          col = shade(p.color, shadeStep);
        } else if (opts.glow) {
          col = mixRgb(p.color, { r: 255, g: 255, b: 255 }, 0.22);
        }
        buf[i] = col.r;
        buf[i + 1] = col.g;
        buf[i + 2] = col.b;
        buf[i + 3] = 255;
      }
    }
  }

  // Optional crisp 1px dark silhouette outline around opaque sprite pixels
  if (opts.outline) {
    const out = new Uint8ClampedArray(buf);
    for (let py = 1; py < s - 1; py++) {
      for (let px = 1; px < s - 1; px++) {
        const idx = (py * s + px) * 4;
        if (buf[idx + 3] === 255) continue;
        const hasNeighbor =
          buf[((py - 1) * s + px) * 4 + 3] === 255 ||
          buf[((py + 1) * s + px) * 4 + 3] === 255 ||
          buf[(py * s + px - 1) * 4 + 3] === 255 ||
          buf[(py * s + px + 1) * 4 + 3] === 255;
        if (hasNeighbor) {
          out[idx] = 8;
          out[idx + 1] = 11;
          out[idx + 2] = 20;
          out[idx + 3] = 255;
        }
      }
    }
    return out;
  }

  return buf;
}

export function buildSpriteSheetAtlas(opts: Omit<MonsterSpriteOptions, 'axisIndex' | 'frameIndex'>): {
  pixels: Uint8ClampedArray;
  atlas: SpriteSheetAtlas;
} {
  const s = Math.max(16, Math.min(64, Math.floor(opts.size)));
  const framesPerAxis = ANIMATION_FRAMES.length;
  const sheetWidth = s * framesPerAxis;
  const sheetHeight = s * MOVEMENT_AXES_12.length;
  const pixels = new Uint8ClampedArray(sheetWidth * sheetHeight * 4);
  const cells: SpriteSheetAtlas['cells'] = [];

  for (let a = 0; a < MOVEMENT_AXES_12.length; a++) {
    const axis = MOVEMENT_AXES_12[a];
    for (let f = 0; f < framesPerAxis; f++) {
      const frameBuf = renderMonsterFrame({ ...opts, size: s, axisIndex: a, frameIndex: f });
      const ox = f * s;
      const oy = a * s;
      for (let y = 0; y < s; y++) {
        const srcStart = y * s * 4;
        const dstStart = ((oy + y) * sheetWidth + ox) * 4;
        pixels.set(frameBuf.subarray(srcStart, srcStart + s * 4), dstStart);
      }
      cells.push({
        axisIndex: a,
        axisCode: axis.code,
        angleDeg: axis.angleDeg,
        frameIndex: f,
        frameLabel: ANIMATION_FRAMES[f],
        x: ox,
        y: oy,
        w: s,
        h: s,
      });
    }
  }

  return {
    pixels,
    atlas: {
      monsterType: opts.type,
      frameSize: s,
      axes: MOVEMENT_AXES_12,
      framesPerAxis,
      sheetWidth,
      sheetHeight,
      seed: opts.seed,
      cells,
    },
  };
}
