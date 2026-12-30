import type { ResourceBag, ShipStats } from './types';

export type GoalActionType =
  | 'open_surface'
  | 'open_cabin'
  | 'open_atlas'
  | 'open_terrain_designer'
  | 'open_upgrades'
  | 'open_matrix'
  | 'open_agents'
  | 'enter_build_mode'
  | 'toggle_flight'
  | 'open_market';

export interface MissionGoal {
  id: string;
  title: string;
  summary: string;
  current: number;
  target: number;
  unit: string;
  rewardCredits: number;
  rewardXp: number;
  rewardResources?: Partial<ResourceBag>;
  actionType: GoalActionType;
  actionLabel: string;
  recommendedSystem?: { x: number; y: number; sunIndex: number; label: string };
}

export interface GoalContext {
  stats: ShipStats;
  unlockedMatrixCount: number;
  placedStructuresCount: number;
  upgradeLevelsTotal: number;
  hasCustomTerrain: boolean;
  visitedCabin: boolean;
  usedFlight: boolean;
  claimedGoals: Set<string>;
}

export function evaluateGoals(ctx: GoalContext): MissionGoal[] {
  const goals: MissionGoal[] = [
    {
      id: 'goal_board_ship',
      title: 'Step Inside AETHER-01',
      summary: 'Walk up the illuminated boarding ramp or open Cabin mode to inspect the bridge, bio-lab, and airlock.',
      current: ctx.visitedCabin ? 1 : 0,
      target: 1,
      unit: 'visit',
      rewardCredits: 45,
      rewardXp: 20,
      rewardResources: { ferrite: 10 },
      actionType: 'open_cabin',
      actionLabel: 'Enter Ship',
    },
    {
      id: 'goal_mine_node',
      title: 'Extract Planetary Ore',
      summary: 'Deploy to a planet surface and deplete your first ore deposit with the mining beam.',
      current: ctx.stats.nodesMined,
      target: 1,
      unit: 'node',
      rewardCredits: 60,
      rewardXp: 35,
      rewardResources: { silicate: 12, helium3: 6 },
      actionType: 'open_surface',
      actionLabel: 'Deploy to Surface',
    },
    {
      id: 'goal_flight_survey',
      title: 'Aerial Jetpack Survey',
      summary: 'Switch to Flight mode on any surface and survey your landing clearing from above.',
      current: ctx.usedFlight ? 1 : 0,
      target: 1,
      unit: 'flight',
      rewardCredits: 40,
      rewardXp: 25,
      actionType: 'toggle_flight',
      actionLabel: 'Launch Flight',
    },
    {
      id: 'goal_sculpt_terrain',
      title: 'Sculpt a Planet Landscape',
      summary: 'Open the Terrain Designer and paint a custom ridge, crater, or plateau directly onto the heightmap.',
      current: ctx.hasCustomTerrain ? 1 : 0,
      target: 1,
      unit: 'world',
      rewardCredits: 55,
      rewardXp: 30,
      rewardResources: { aetherium: 4 },
      actionType: 'open_terrain_designer',
      actionLabel: 'Open Terrain Designer',
    },
    {
      id: 'goal_build_outpost',
      title: 'Build Your First Outpost Module',
      summary: 'Enter Build Mode on the surface and place a Hab Dome, Solar Array, or Mining Beacon.',
      current: ctx.placedStructuresCount,
      target: 1,
      unit: 'structure',
      rewardCredits: 75,
      rewardXp: 40,
      rewardResources: { ferrite: 15, biopolymer: 8 },
      actionType: 'enter_build_mode',
      actionLabel: 'Start Building',
    },
    {
      id: 'goal_scan_flora',
      title: 'Catalog Alien Flora',
      summary: 'Use your bio-scanner [F] or the Scan thumb button on a planet surface to record flora samples.',
      current: ctx.stats.floraScanned,
      target: 2,
      unit: 'scans',
      rewardCredits: 65,
      rewardXp: 45,
      rewardResources: { xenocrystal: 4 },
      actionType: 'open_surface',
      actionLabel: 'Scan Surface',
    },
    {
      id: 'goal_upgrade_ship',
      title: 'Install 2 Modular Upgrades',
      summary: 'Expand AETHER-01 hardware with two upgrade tiers to unlock new exterior and interior bays.',
      current: ctx.upgradeLevelsTotal,
      target: 2,
      unit: 'tiers',
      rewardCredits: 110,
      rewardXp: 60,
      rewardResources: { aetherium: 6, helium3: 10 },
      actionType: 'open_upgrades',
      actionLabel: 'Open Upgrades',
    },
    {
      id: 'goal_matrix_node',
      title: 'Unlock 3 Matrix Nodes',
      summary: 'Advance through the 100×100 progression matrix to stack permanent bonuses across the cosmos.',
      current: ctx.unlockedMatrixCount,
      target: 3,
      unit: 'nodes',
      rewardCredits: 120,
      rewardXp: 80,
      actionType: 'open_matrix',
      actionLabel: 'Open Matrix',
    },
    {
      id: 'goal_warp_frontier',
      title: 'Warp to a New Star System',
      summary: 'Travel beyond your home coordinates to chart a fresh system containing billions of suns.',
      current: ctx.stats.systemsVisited,
      target: 2,
      unit: 'systems',
      rewardCredits: 140,
      rewardXp: 90,
      rewardResources: { darkmatter: 2 },
      actionType: 'open_atlas',
      actionLabel: 'Open Star Atlas',
      recommendedSystem: { x: 14, y: -9, sunIndex: 1024, label: 'Sector (14, -9)' },
    },
    {
      id: 'goal_deep_expedition',
      title: 'Establish a 3-Structure Colony',
      summary: 'Expand your planetary outpost with three distinct structures to anchor deep-space operations.',
      current: ctx.placedStructuresCount,
      target: 3,
      unit: 'structures',
      rewardCredits: 200,
      rewardXp: 120,
      rewardResources: { voidshard: 1, darkmatter: 2 },
      actionType: 'enter_build_mode',
      actionLabel: 'Expand Outpost',
      recommendedSystem: { x: -18, y: 12, sunIndex: 88412, label: 'Sector (-18, 12)' },
    },
  ];

  return goals;
}

export function getNextActiveGoal(goals: MissionGoal[], claimedGoals: Set<string>): MissionGoal | null {
  // Prioritize claimable goals first, then first incomplete goal
  const claimable = goals.find((g) => g.current >= g.target && !claimedGoals.has(g.id));
  if (claimable) return claimable;
  const incomplete = goals.find((g) => !claimedGoals.has(g.id));
  return incomplete ?? null;
}

export const RECOMMENDED_DESTINATIONS: Array<{
  x: number;
  y: number;
  sunIndex: number;
  label: string;
  note: string;
}> = [
  { x: 0, y: 0, sunIndex: 42819, label: 'Home Origin', note: 'Balanced starter cluster' },
  { x: 14, y: -9, sunIndex: 1024, label: 'Helios Drift', note: 'High-density filament hub' },
  { x: -18, y: 12, sunIndex: 88412, label: 'Vespera Reach', note: 'Cryo & crystalline worlds' },
  { x: 26, y: 15, sunIndex: 519002, label: 'Cinder Veil', note: 'Rich metallic caldera belts' },
  { x: -31, y: -14, sunIndex: 73011, label: 'Verdant Arc', note: 'Dense alien biospheres' },
];
