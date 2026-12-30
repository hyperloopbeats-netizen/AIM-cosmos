import type { AggressionKind, CreatureSpec } from './combat';
import type { BiomeType, ResourceId } from './types';

export type GrowthStage = 'hatchling' | 'juvenile' | 'subadult' | 'adult';
export type BroodRole = 'parent' | 'baby';

export interface BroodCreatureMeta {
  broodId: string;
  role: BroodRole;
  parentId: number | null;
  growthProgress: number; // 0..1 (1 = full adult)
  growthStage: GrowthStage;
  growthRatePerSec: number;
  baseScale: number;
}

export interface SwarmCreatureSpec extends CreatureSpec {
  brood: BroodCreatureMeta;
}

export interface GrowthStepResult {
  growthProgress: number;
  stage: GrowthStage;
  scaleFactor: number;
  justMatured: boolean;
}

export interface MinimapBlip {
  x: number; // normalized -1..1 relative to player/ship frame
  y: number;
  kind: 'ship' | 'resource' | 'resource_secondary' | 'habitat' | 'parent' | 'baby' | 'tamed';
  label?: string;
}

export interface MinimapTelemetry {
  playerHeadingRad: number;
  shipDistM: number;
  shipRelX: number; // normalized -1..1 inside minimap radius
  shipRelY: number;
  radiusMeters: number;
  blips: MinimapBlip[];
  resourceCount: number;
  parentCount: number;
  babyCount: number;
}

export const TAME_LASER_RANGE = Infinity;

/** Compute lifecycle stage strictly from normalized growth progress [0..1]. */
export function getGrowthStage(progress: number): GrowthStage {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.28) return 'hatchling';
  if (p < 0.62) return 'juvenile';
  if (p < 0.94) return 'subadult';
  return 'adult';
}

/** Organic size scaling from tiny hatchling (0.38x) to full adult (1.0x). */
export function getGrowthScaleFactor(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  // Smooth ease-out curve so early growth is clearly noticeable
  const eased = 1 - Math.pow(1 - p, 1.5);
  return Number((0.38 + eased * 0.62).toFixed(3));
}

/** Advance a baby creature's organic growth over dt seconds. */
export function advanceOrganicGrowth(
  currentProgress: number,
  ratePerSec: number,
  dt: number,
  nutritionBonus = 1.0,
): GrowthStepResult {
  const prevStage = getGrowthStage(currentProgress);
  const next = Math.min(1, Math.max(0, currentProgress + Math.max(0, dt) * ratePerSec * nutritionBonus));
  const stage = getGrowthStage(next);
  return {
    growthProgress: next,
    stage,
    scaleFactor: getGrowthScaleFactor(next),
    justMatured: prevStage !== 'adult' && stage === 'adult',
  };
}

/** Deterministic PRNG helper for pure brood generation. */
function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PARENT_NAMES: Record<BiomeType, string[]> = {
  obsidian: ['Obsidian Matriarch', 'Basalt Alpha'],
  verdant: ['Moss Monarch', 'Canopy Elder'],
  cryo: ['Glacier Sovereign', 'Frost Matriarch'],
  amber: ['Sun-Horn Elder', 'Dune Matriarch'],
  pelagic: ['Tide Sovereign', 'Reef Elder'],
  volcanic: ['Cinder Titan', 'Magma Matriarch'],
  crystalline: ['Prism Sovereign', 'Quartz Stag'],
  fungal: ['Spore Matriarch', 'Mycelium Elder'],
};

const BABY_NAMES = ['Kit', 'Pip', 'Sprout', 'Fawn', 'Nymph', 'Wisp'];

/**
 * Generates rich parent-baby swarm broods around the sanctuary and planet habitats:
 * 2 large parent alphas each accompanied by a lively swarm of 6 organically growing babies.
 */
export function generateParentBabySwarms(
  seed: number,
  biome: BiomeType,
  primaryResource: ResourceId,
  secondaryResource: ResourceId,
  startId = 1000,
  broodCount = 2,
  babiesPerBrood = 6,
): SwarmCreatureSpec[] {
  const rng = seededRng(seed ^ 0x51a7beef);
  const out: SwarmCreatureSpec[] = [];
  let nextId = startId;

  const pNames = PARENT_NAMES[biome] ?? ['Alpha Sovereign', 'Elder Matriarch'];
  const baseBody =
    biome === 'verdant' ? '#2d6a4f' :
    biome === 'cryo' ? '#64748b' :
    biome === 'amber' ? '#8c5a3c' :
    biome === 'pelagic' ? '#1f6f78' :
    biome === 'volcanic' ? '#5c2c1d' :
    biome === 'crystalline' ? '#4e5d8c' :
    biome === 'fungal' ? '#6d4c7d' :
    '#3e4c5e';
  const baseAccent =
    biome === 'verdant' ? '#67e8f9' :
    biome === 'cryo' ? '#7dd3fc' :
    biome === 'amber' ? '#fde68a' :
    biome === 'pelagic' ? '#5eead4' :
    biome === 'volcanic' ? '#fb923c' :
    biome === 'crystalline' ? '#a5f3fc' :
    biome === 'fungal' ? '#d8b4fe' :
    '#93c5fd';

  // Brood anchor positions visible right from the Sanctuary landing overlook!
  const anchors: Array<[number, number, number]> = [
    [0.022, 0.9996, -0.015], // ~29m ahead-right of AETHER-01
    [-0.028, 0.9994, -0.02], // ~38m ahead-left near cave/lake
    [0.045, 0.9987, 0.024],
    [-0.052, 0.9982, 0.028],
  ];

  for (let b = 0; b < broodCount; b++) {
    const broodId = `brood_${seed}_${b}`;
    const anchor = anchors[b % anchors.length];
    const parentId = nextId++;
    const parentAggr: AggressionKind = b === 0 ? 'defensive' : 'territorial';

    const parentSpec: SwarmCreatureSpec = {
      id: parentId,
      name: pNames[b % pNames.length],
      tier: 'large',
      aggression: parentAggr,
      aggressionLevel: b === 0 ? 3 : 5,
      attackLevel: 6 + b,
      defenseLevel: 5 + b,
      attackStyle: 'charge',
      maxHp: 210 + b * 40,
      speed: 3.1,
      scale: 1.55,
      bodyColor: baseBody,
      accentColor: baseAccent,
      xpReward: 75,
      creditReward: 65,
      lootResource: b === 0 ? primaryResource : secondaryResource,
      lootAmount: 18,
      spawnDir: [...anchor],
      brood: {
        broodId,
        role: 'parent',
        parentId: null,
        growthProgress: 1,
        growthStage: 'adult',
        growthRatePerSec: 0,
        baseScale: 1.55,
      },
    };
    out.push(parentSpec);

    for (let k = 0; k < babiesPerBrood; k++) {
      const ang = (k / babiesPerBrood) * Math.PI * 2 + rng() * 0.4;
      const spread = 0.0045 + rng() * 0.0045;
      const initialGrowth = Number((0.08 + rng() * 0.48).toFixed(2));
      const stage = getGrowthStage(initialGrowth);
      const scaleFactor = getGrowthScaleFactor(initialGrowth);
      const baseBabyScale = 0.86 + rng() * 0.14;
      const babyName = `${parentSpec.name.split(' ')[0]} ${BABY_NAMES[k % BABY_NAMES.length]}`;

      out.push({
        id: nextId++,
        name: babyName,
        tier: 'small',
        aggression: 'passive',
        aggressionLevel: 1,
        attackLevel: 1,
        defenseLevel: 1,
        attackStyle: 'bite',
        maxHp: 26 + Math.round(initialGrowth * 34),
        speed: 4.1 + rng() * 0.8,
        scale: Number((baseBabyScale * scaleFactor).toFixed(3)),
        bodyColor: baseBody,
        accentColor: baseAccent,
        xpReward: 12,
        creditReward: 10,
        lootResource: primaryResource,
        lootAmount: 4,
        spawnDir: [
          anchor[0] + Math.cos(ang) * spread,
          anchor[1],
          anchor[2] + Math.sin(ang) * spread,
        ],
        brood: {
          broodId,
          role: 'baby',
          parentId,
          growthProgress: initialGrowth,
          growthStage: stage,
          growthRatePerSec: Number((0.008 + rng() * 0.009).toFixed(4)),
          baseScale: baseBabyScale,
        },
      });
    }
  }

  return out;
}

/**
 * Finds all untamed living baby creatures belonging to the same parent.
 * Taming a parent with the infinite-range Tame Laser adopts the entire swarm!
 */
export function collectUntamedBabiesForParent<
  T extends { alive: boolean; tamed?: boolean; brood?: BroodCreatureMeta; spec: { id: number; brood?: BroodCreatureMeta } },
>(creatures: T[], parentId: number): T[] {
  return creatures.filter((c) => {
    const meta = c.brood ?? c.spec.brood;
    return c.alive && !c.tamed && meta?.role === 'baby' && meta.parentId === parentId;
  });
}

/**
 * Infinite-range Tame Laser eligibility:
 * Works from ANY distance as long as the target is alive, untamed, and NOT takeLocked.
 */
export function canFireTameLaserAt(params: {
  alive: boolean;
  tamed: boolean;
  takeLocked: boolean;
}): { allowed: boolean; reason: string | null } {
  if (!params.alive) return { allowed: false, reason: 'Target inactive' };
  if (params.tamed) return { allowed: false, reason: 'Already tamed' };
  if (params.takeLocked) return { allowed: false, reason: 'Nest-Guided · Tame Locked Forever' };
  return { allowed: true, reason: null };
}
