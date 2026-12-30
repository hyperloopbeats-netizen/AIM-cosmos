import type { ResourceBag, ShipStats } from './types';
import type { MissionGoal } from './goals';
import { hashStr, seededUnit, subSeed } from './worldHierarchy';

/**
 * Missions, chapters and a main story arc (roadmap item 8).
 *
 * After the tutorial, two missions run at once:
 *  - the main story: nine beats in three acts that follow a precursor signal
 *    outward, each one checked against real game state (systems visited,
 *    worlds scanned, moons landed on, gas giants skimmed, structures built)
 *  - a side mission made from a template, with its starting value stored so
 *    progress is measured from when it was given
 *
 * Both come out as MissionGoal objects, so the existing goal panels and the
 * claim flow show and reward them unchanged.
 */

export type StoryObjective = 'visit' | 'scan_there' | 'land_moon' | 'skim' | 'build_there';

export interface StoryBeat {
  id: string;
  act: 1 | 2 | 3;
  chapter: string;
  title: string;
  /** The ship's log for this beat, shown as the mission summary. */
  log: string;
  objective: StoryObjective;
  /** Distance of the beat's system from the origin, in star-system pixels. */
  distance: number;
  rewardCredits: number;
  rewardXp: number;
  rewardResources?: Partial<ResourceBag>;
}

export const STORY: StoryBeat[] = [
  {
    id: 'story_1_1', act: 1, chapter: 'Act I · The Signal', title: 'A Faint Carrier Wave',
    log: 'The bio-lab picked up a repeating pulse under the background noise. VECTRA traces it to a nearby cluster. Jump there.',
    objective: 'visit', distance: 30, rewardCredits: 120, rewardXp: 80, rewardResources: { helium3: 10 },
  },
  {
    id: 'story_1_2', act: 1, chapter: 'Act I · The Signal', title: 'Echoes in the Rock',
    log: 'The pulse is stronger here but scattered. Scan a world in this system to find what is reflecting it.',
    objective: 'scan_there', distance: 30, rewardCredits: 140, rewardXp: 100,
  },
  {
    id: 'story_1_3', act: 1, chapter: 'Act I · The Signal', title: 'Moonlit Relay',
    log: 'The reflection comes from an old relay buried on a small moon. Land on any moon to listen up close.',
    objective: 'land_moon', distance: 30, rewardCredits: 160, rewardXp: 120, rewardResources: { aetherium: 6 },
  },
  {
    id: 'story_2_1', act: 2, chapter: 'Act II · The Builders', title: 'Coordinates in the Static',
    log: 'The relay held a set of coordinates far past your old range. Upgrade the warp drive or use your gates, then go.',
    objective: 'visit', distance: 140, rewardCredits: 260, rewardXp: 200, rewardResources: { xenocrystal: 10 },
  },
  {
    id: 'story_2_2', act: 2, chapter: 'Act II · The Builders', title: 'Fuel for the Long Dark',
    log: 'The builders refuelled in the clouds of giant worlds. Skim a gas giant and see what they saw.',
    objective: 'skim', distance: 140, rewardCredits: 280, rewardXp: 220,
  },
  {
    id: 'story_2_3', act: 2, chapter: 'Act II · The Builders', title: 'Listening Post',
    log: 'Raise a structure in the signal system so the ship can keep listening while you travel.',
    objective: 'build_there', distance: 140, rewardCredits: 320, rewardXp: 260, rewardResources: { darkmatter: 4 },
  },
  {
    id: 'story_3_1', act: 3, chapter: 'Act III · The Source', title: 'Past the Last Ring',
    log: 'The post triangulated the source. It sits beyond any normal jump. Only a tier 6 drive or a gate chain will reach it.',
    objective: 'visit', distance: 290, rewardCredits: 500, rewardXp: 400, rewardResources: { voidshard: 4 },
  },
  {
    id: 'story_3_2', act: 3, chapter: 'Act III · The Source', title: 'The Quiet World',
    log: 'One world in this system is silent in every band. Scan it.',
    objective: 'scan_there', distance: 290, rewardCredits: 560, rewardXp: 460,
  },
  {
    id: 'story_3_3', act: 3, chapter: 'Act III · The Source', title: 'The Builders’ Door',
    log: 'Build on the quiet world. Whatever the builders left, it only answers to someone who stays.',
    objective: 'build_there', distance: 290, rewardCredits: 800, rewardXp: 700, rewardResources: { voidshard: 8, darkmatter: 8 },
  },
];

export interface StoryTarget {
  x: number;
  y: number;
  sunIndex: number;
}

/** The system a beat points at. Beats in the same act share a system, so the act stays in one place. */
export function storyTarget(beat: Pick<StoryBeat, 'act' | 'distance'>): StoryTarget {
  const seed = hashStr(`aim-cosmos-story-act-${beat.act}`);
  const angle = seededUnit(subSeed(seed, 'angle')) * Math.PI * 2;
  return {
    x: Math.round(Math.cos(angle) * beat.distance),
    y: Math.round(Math.sin(angle) * beat.distance),
    sunIndex: 0,
  };
}

export interface MissionContext {
  stats: ShipStats;
  visitedSystems: Set<string>;
  scannedPlanets: Set<string>;
  /** Planet ids that have at least one placed structure. */
  builtPlanetIds: Set<string>;
  claimedGoals: Set<string>;
}

function storyProgress(beat: StoryBeat, ctx: MissionContext): { current: number; target: number; unit: string } {
  const t = storyTarget(beat);
  const sysKey = `${t.x}:${t.y}`;
  const inSystem = (id: string) => id.startsWith(`${sysKey}:`);
  switch (beat.objective) {
    case 'visit':
      return { current: ctx.visitedSystems.has(sysKey) ? 1 : 0, target: 1, unit: 'system' };
    case 'scan_there':
      return { current: [...ctx.scannedPlanets].some(inSystem) ? 1 : 0, target: 1, unit: 'scan' };
    case 'land_moon':
      return { current: Math.min(1, ctx.stats.moonLandings ?? 0), target: 1, unit: 'landing' };
    case 'skim':
      return { current: Math.min(1, ctx.stats.gasGiantsSkimmed ?? 0), target: 1, unit: 'pass' };
    case 'build_there':
      return { current: [...ctx.builtPlanetIds].some(inSystem) ? 1 : 0, target: 1, unit: 'structure' };
  }
}

/** The current story beat (the first one not yet claimed), or null when the story is finished. */
export function currentStoryBeat(claimed: Set<string>): StoryBeat | null {
  return STORY.find((b) => !claimed.has(b.id)) ?? null;
}

export function storyGoal(ctx: MissionContext): MissionGoal | null {
  const beat = currentStoryBeat(ctx.claimedGoals);
  if (!beat) return null;
  const t = storyTarget(beat);
  const p = storyProgress(beat, ctx);
  const needsTravel = beat.objective === 'visit' || beat.objective === 'scan_there' || beat.objective === 'build_there';
  return {
    id: beat.id,
    title: `${beat.chapter}: ${beat.title}`,
    summary: beat.log,
    current: p.current,
    target: p.target,
    unit: p.unit,
    rewardCredits: beat.rewardCredits,
    rewardXp: beat.rewardXp,
    rewardResources: beat.rewardResources,
    actionType: beat.objective === 'build_there' ? 'enter_build_mode' : beat.objective === 'land_moon' || beat.objective === 'skim' ? 'open_atlas' : 'open_atlas',
    actionLabel: beat.objective === 'build_there' ? 'Build Here' : 'Open Star Atlas',
    ...(needsTravel ? { recommendedSystem: { x: t.x, y: t.y, sunIndex: t.sunIndex, label: `Signal (${t.x}, ${t.y})` } } : {}),
  };
}

// ---------- side missions ----------

type CounterKey = 'nodesMined' | 'floraScanned' | 'creaturesDefeated' | 'cratesLooted' | 'systemsVisited' | 'planetsLanded' | 'gasGiantsSkimmed' | 'beltRuns' | 'unitsSold';

interface SideTemplate {
  kind: string;
  counter: CounterKey;
  min: number;
  max: number;
  title: string;
  summary: (n: number) => string;
  unit: string;
  creditsPer: number;
  xpPer: number;
  actionType: MissionGoal['actionType'];
  actionLabel: string;
}

const SIDE_TEMPLATES: SideTemplate[] = [
  { kind: 'mine', counter: 'nodesMined', min: 3, max: 6, title: 'Ore Contract', summary: (n) => `A refinery wants ore. Deplete ${n} deposits on any world.`, unit: 'nodes', creditsPer: 30, xpPer: 18, actionType: 'open_surface', actionLabel: 'Deploy to Surface' },
  { kind: 'scan', counter: 'floraScanned', min: 2, max: 5, title: 'Specimen Survey', summary: (n) => `The bio-lab is short of samples. Scan ${n} plants.`, unit: 'scans', creditsPer: 26, xpPer: 24, actionType: 'open_surface', actionLabel: 'Deploy to Surface' },
  { kind: 'hunt', counter: 'creaturesDefeated', min: 2, max: 5, title: 'Pest Control', summary: (n) => `Predators keep circling the outposts. Defeat ${n} creatures.`, unit: 'creatures', creditsPer: 34, xpPer: 22, actionType: 'open_surface', actionLabel: 'Deploy to Surface' },
  { kind: 'loot', counter: 'cratesLooted', min: 2, max: 4, title: 'Salvage Run', summary: (n) => `Old supply drops are scattered across the surface. Recover ${n} crates.`, unit: 'crates', creditsPer: 28, xpPer: 16, actionType: 'open_surface', actionLabel: 'Deploy to Surface' },
  { kind: 'explore', counter: 'systemsVisited', min: 1, max: 2, title: 'Chart New Space', summary: (n) => `Cartographers will pay for fresh charts. Visit ${n} new system${n > 1 ? 's' : ''}.`, unit: 'systems', creditsPer: 70, xpPer: 50, actionType: 'open_atlas', actionLabel: 'Open Star Atlas' },
  { kind: 'land', counter: 'planetsLanded', min: 2, max: 3, title: 'Touch and Go', summary: (n) => `Test the landing gear. Make ${n} landings.`, unit: 'landings', creditsPer: 22, xpPer: 14, actionType: 'open_atlas', actionLabel: 'Open Star Atlas' },
  { kind: 'skim', counter: 'gasGiantsSkimmed', min: 1, max: 3, title: 'Helium Harvest', summary: (n) => `A fuel depot is running dry. Make ${n} skim pass${n > 1 ? 'es' : ''} through a gas giant.`, unit: 'passes', creditsPer: 45, xpPer: 30, actionType: 'open_atlas', actionLabel: 'Open Star Atlas' },
  { kind: 'prospect', counter: 'beltRuns', min: 1, max: 3, title: 'Belt Prospecting', summary: (n) => `Assay an asteroid belt ${n} time${n > 1 ? 's' : ''} for a mining guild.`, unit: 'runs', creditsPer: 40, xpPer: 26, actionType: 'open_atlas', actionLabel: 'Open Star Atlas' },
  { kind: 'freight', counter: 'unitsSold', min: 20, max: 50, title: 'Freight Contract', summary: (n) => `A trading house wants goods moving. Sell ${n} units at trade terminals.`, unit: 'units', creditsPer: 3, xpPer: 2, actionType: 'open_market', actionLabel: 'Open Trade Terminal' },
];

export interface SideMission {
  id: string;
  kind: string;
  counter: CounterKey;
  /** The counter's value when the mission was given. */
  baseline: number;
  target: number;
}

/** Makes the n-th side mission. Seeded by n, so the order is the same for every player. */
export function generateSideMission(n: number, stats: ShipStats): SideMission {
  const seed = hashStr(`aim-cosmos-side-${n}`);
  const tpl = SIDE_TEMPLATES[Math.floor(seededUnit(subSeed(seed, 'kind')) * SIDE_TEMPLATES.length)];
  const target = tpl.min + Math.floor(seededUnit(subSeed(seed, 'n')) * (tpl.max - tpl.min + 1));
  return { id: `side_${n}_${tpl.kind}`, kind: tpl.kind, counter: tpl.counter, baseline: stats[tpl.counter] ?? 0, target };
}

export function sideGoal(m: SideMission, stats: ShipStats): MissionGoal {
  const tpl = SIDE_TEMPLATES.find((t) => t.kind === m.kind) ?? SIDE_TEMPLATES[0];
  const done = Math.max(0, (stats[m.counter] ?? 0) - m.baseline);
  return {
    id: m.id,
    title: `Side job: ${tpl.title}`,
    summary: tpl.summary(m.target),
    current: Math.min(m.target, done),
    target: m.target,
    unit: tpl.unit,
    rewardCredits: tpl.creditsPer * m.target,
    rewardXp: tpl.xpPer * m.target,
    actionType: tpl.actionType,
    actionLabel: tpl.actionLabel,
  };
}

/** How many side missions have been claimed, which numbers the next one. */
export function sideMissionsClaimed(claimed: Set<string>): number {
  let n = 0;
  for (const id of claimed) if (id.startsWith('side_')) n++;
  return n;
}

export function isSideMission(value: unknown): value is SideMission {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' && typeof v.kind === 'string' && typeof v.counter === 'string' &&
    typeof v.baseline === 'number' && typeof v.target === 'number' &&
    SIDE_TEMPLATES.some((t) => t.kind === v.kind && t.counter === v.counter)
  );
}
