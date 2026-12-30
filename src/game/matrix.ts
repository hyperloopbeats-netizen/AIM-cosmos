import type {
  MatrixCell,
  MatrixDiscipline,
  ResourceBag,
  ResourceId,
  ShipStats,
} from './types';
import { hashCoords, createRng } from './universe';
import { keystoneAt } from './keystones';

export const MATRIX_SIZE = 100; // 100 x 100 = 10,000 progressive items

export const MATRIX_DISCIPLINES: MatrixDiscipline[] = [
  'Propulsion',
  'Metallurgy',
  'Xenobotany',
  'Optics',
  'Cryogenics',
  'Quantum',
  'Acoustics',
  'Architecture',
  'Terramorphing',
  'Voidcraft',
];

const DISCIPLINE_PREFIX: Record<MatrixDiscipline, string[]> = {
  Propulsion: ['Vector', 'Ion', 'Plasma', 'Pulse', 'Helix', 'Flux', 'Slip', 'Drift', 'Orbital', 'Tachyon'],
  Metallurgy: ['Ferrite', 'Titanium', 'Carbide', 'Obsidian', 'Alloy', 'Lattice', 'Billet', 'Anvil', 'Slag', 'Cinder'],
  Xenobotany: ['Spore', 'Frond', 'Mycelial', 'Pollen', 'Root', 'Chloro', 'Bloom', 'Xylem', 'Nectar', 'Canopy'],
  Optics: ['Prism', 'Lens', 'Mirror', 'Laser', 'Spectral', 'Refract', 'Aperture', 'Focus', 'Photon', 'Halo'],
  Cryogenics: ['Frost', 'Kelvin', 'Glacial', 'Brine', 'Dewar', 'Quench', 'Vapour', 'Shroud', 'Zero', 'Drift'],
  Quantum: ['Qubit', 'Spin', 'Entangle', 'Tunnel', 'Phase', 'Wave', 'Collapse', 'Field', 'Coherent', 'Well'],
  Acoustics: ['Sonar', 'Harmonic', 'Resonator', 'Chime', 'Baffle', 'Echo', 'Tone', 'Cadence', 'Hertz', 'Pulse'],
  Architecture: ['Frame', 'Bulkhead', 'Truss', 'Dome', 'Airlock', 'Rib', 'Deck', 'Gantry', 'Spire', 'Arch'],
  Terramorphing: ['Crust', 'Mantle', 'Seismic', 'Basin', 'Plume', 'Baro', 'Cloud', 'Ozone', 'Atmo', 'Ridge'],
  Voidcraft: ['Null', 'Abyss', 'Singularity', 'Rift', 'Echo', 'Aether', 'Shroud', 'Crown', 'Anchor', 'Veil'],
};

const SUFFIXES = [
  'Core', 'Matrix', 'Coil', 'Conduit', 'Plate', 'Array', 'Valve', 'Node', 'Emitter', 'Chamber',
  'Anchor', 'Lens', 'Membrane', 'Spindle', 'Relay', 'Seal', 'Injector', 'Damper', 'Lattice', 'Shunt',
];

const BONUS_BY_DISCIPLINE: Record<MatrixDiscipline, MatrixCell['bonusType']> = {
  Propulsion: 'warp',
  Metallurgy: 'hull',
  Xenobotany: 'research',
  Optics: 'mining',
  Cryogenics: 'cargo',
  Quantum: 'daemon',
  Acoustics: 'research',
  Architecture: 'cargo',
  Terramorphing: 'mining',
  Voidcraft: 'credits',
};

const PRIMARY_RESOURCES: ResourceId[] = [
  'ferrite',
  'silicate',
  'helium3',
  'biopolymer',
  'aetherium',
  'xenocrystal',
  'darkmatter',
  'voidshard',
];

export function cellId(row: number, col: number): string {
  return `${row}:${col}`;
}

export function getMatrixCell(row: number, col: number): MatrixCell {
  const r = Math.max(0, Math.min(MATRIX_SIZE - 1, Math.trunc(row)));
  const c = Math.max(0, Math.min(MATRIX_SIZE - 1, Math.trunc(col)));
  const seed = hashCoords(r, c, 100100);
  const rng = createRng(seed);

  const disciplineIdx = Math.floor(r / 10) % 10;
  const discipline = MATRIX_DISCIPLINES[disciplineIdx];
  const tier = Math.min(10, Math.max(1, Math.floor(Math.hypot(r * 0.65, c * 0.65) / 8.5) + 1));
  const prefixList = DISCIPLINE_PREFIX[discipline];
  const pWord = prefixList[(c + r) % prefixList.length];
  const sWord = SUFFIXES[Math.floor(rng() * SUFFIXES.length)];
  const code = `M${String(r).padStart(2, '0')}·${String(c).padStart(2, '0')}`;
  const name = `${pWord} ${sWord} ${tier}`;

  // Resource costs scale gently from early starter corner (0,0) outward to tier 10
  const dist = r + c;
  const cost: Partial<ResourceBag> = {};
  if (dist === 0) {
    cost.ferrite = 5;
  } else {
    const res1 = PRIMARY_RESOURCES[Math.min(PRIMARY_RESOURCES.length - 1, Math.floor((tier - 1) * 0.85))];
    cost[res1] = Math.round(4 + tier * 5 + rng() * 6);
    if (tier >= 2) {
      const res2 = PRIMARY_RESOURCES[Math.min(PRIMARY_RESOURCES.length - 1, Math.floor(rng() * Math.min(tier, 7)))];
      cost[res2] = (cost[res2] ?? 0) + Math.round(2 + tier * 3);
    }
  }

  const bonusType = BONUS_BY_DISCIPLINE[discipline];
  const bonusValue =
    bonusType === 'credits'
      ? 25 * tier
      : bonusType === 'cargo'
      ? 10 * tier
      : bonusType === 'hull'
      ? 6 * tier
      : Number((0.02 + tier * 0.015).toFixed(3));

  const bonusLabel =
    bonusType === 'mining'
      ? `+${Math.round(bonusValue * 100)}% Mining Yield`
      : bonusType === 'warp'
      ? `+${Math.round(bonusValue * 100)}% Warp Efficiency`
      : bonusType === 'daemon'
      ? `+${Math.round(bonusValue * 100)}% Daemon Speed`
      : bonusType === 'research'
      ? `+${Math.round(bonusValue * 100)}% Research XP`
      : bonusType === 'cargo'
      ? `+${bonusValue} Cargo Hold`
      : bonusType === 'hull'
      ? `+${bonusValue} Max Hull`
      : `+${bonusValue} Credits`;

  // Gradual task prerequisite, drawn from everything the game now counts.
  let task = pickTask(tier, dist, r, c);
  const keystone = keystoneAt(r, c);
  let name2 = name;
  let xpCost = dist === 0 ? 0 : Math.round(8 + tier * tier * 6);
  if (keystone) {
    name2 = keystone.name;
    xpCost = Math.round(xpCost * 3 + 40);
    for (const k of Object.keys(cost) as ResourceId[]) cost[k] = Math.round((cost[k] ?? 0) * 1.5);
    task = keystoneTask(tier);
  }
  const { taskMetric, taskTarget, taskLabel } = task;

  return {
    row: r,
    col: c,
    id: cellId(r, c),
    code,
    name: name2,
    discipline,
    tier,
    cost,
    bonusLabel,
    bonusType,
    bonusValue,
    taskLabel,
    taskMetric,
    taskTarget,
    xpCost,
    ...(keystone ? { keystoneLabel: keystone.label } : {}),
  };
}

interface CellTask {
  taskMetric: MatrixCell['taskMetric'];
  taskTarget: number;
  taskLabel: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function pickTask(tier: number, dist: number, r: number, c: number): CellTask {
  const alt = (r + c) % 2 === 0;
  if (tier === 1 && dist <= 3) return { taskMetric: 'unlockedCount', taskTarget: 0, taskLabel: 'No prerequisite' };
  if (tier <= 2) {
    const n = Math.min(10, Math.floor(dist / 3));
    return { taskMetric: 'nodesMined', taskTarget: n, taskLabel: `Mine ${plural(n, 'resource node', 'resource nodes')}` };
  }
  if (tier === 3) {
    return alt
      ? { taskMetric: 'creaturesDefeated', taskTarget: 4, taskLabel: 'Defeat 4 creatures' }
      : { taskMetric: 'cratesLooted', taskTarget: 3, taskLabel: 'Loot 3 supply crates' };
  }
  if (tier === 4) return { taskMetric: 'planetsLanded', taskTarget: 3, taskLabel: 'Land on 3 planets' };
  if (tier <= 6) {
    if (alt) return { taskMetric: 'systemsVisited', taskTarget: tier - 2, taskLabel: `Visit ${tier - 2} star systems` };
    return c % 3 === 0
      ? { taskMetric: 'beltRuns', taskTarget: tier - 3, taskLabel: `Prospect a belt ${plural(tier - 3, 'time', 'times')}` }
      : { taskMetric: 'unitsSold', taskTarget: (tier - 3) * 40, taskLabel: `Sell ${(tier - 3) * 40} units at trade terminals` };
  }
  if (tier <= 8) {
    if (alt) return { taskMetric: 'floraScanned', taskTarget: tier, taskLabel: `Scan ${tier} flora specimens` };
    return c % 3 === 0
      ? { taskMetric: 'gasGiantsSkimmed', taskTarget: tier - 5, taskLabel: `Skim gas giants ${plural(tier - 5, 'time', 'times')}` }
      : { taskMetric: 'moonLandings', taskTarget: tier - 5, taskLabel: `Land on moons ${plural(tier - 5, 'time', 'times')}` };
  }
  return { taskMetric: 'unlockedCount', taskTarget: (tier - 1) * 8, taskLabel: `Unlock ${(tier - 1) * 8} matrix items` };
}

/** Keystones ask for a bigger feat than the nodes around them. */
function keystoneTask(tier: number): CellTask {
  if (tier <= 2) return { taskMetric: 'nodesMined', taskTarget: 8, taskLabel: 'Mine 8 resource nodes' };
  if (tier <= 4) return { taskMetric: 'creaturesDefeated', taskTarget: 10, taskLabel: 'Defeat 10 creatures' };
  if (tier <= 6) return { taskMetric: 'systemsVisited', taskTarget: 6, taskLabel: 'Visit 6 star systems' };
  return { taskMetric: 'floraScanned', taskTarget: 14, taskLabel: 'Scan 14 flora specimens' };
}

export type CellStatus = 'unlocked' | 'available' | 'locked';

export function isAdjacentOrOrigin(row: number, col: number, unlocked: Set<string>): boolean {
  if (row === 0 && col === 0) return true;
  if (row <= 1 && col <= 1) return true;
  // Also allow starting column 0 of each discipline once 2 items are unlocked
  if (col === 0 && row % 10 === 0 && unlocked.size >= 2) return true;
  const neighbors = [
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ];
  for (const [nr, nc] of neighbors) {
    if (nr >= 0 && nc >= 0 && nr < MATRIX_SIZE && nc < MATRIX_SIZE && unlocked.has(cellId(nr, nc))) {
      return true;
    }
  }
  return false;
}

export function meetsTask(cell: MatrixCell, stats: ShipStats, unlockedCount: number): boolean {
  if (cell.taskTarget <= 0) return true;
  if (cell.taskMetric === 'unlockedCount') return unlockedCount >= cell.taskTarget;
  return (stats[cell.taskMetric] ?? 0) >= cell.taskTarget;
}

export function canAffordCell(cell: MatrixCell, resources: ResourceBag): boolean {
  for (const [k, v] of Object.entries(cell.cost)) {
    const key = k as ResourceId;
    if ((resources[key] ?? 0) < (v ?? 0)) return false;
  }
  return true;
}

export function getCellStatus(
  row: number,
  col: number,
  unlocked: Set<string>,
  stats: ShipStats,
  resources: ResourceBag
): CellStatus {
  if (unlocked.has(cellId(row, col))) return 'unlocked';
  if (!isAdjacentOrOrigin(row, col, unlocked)) return 'locked';
  const cell = getMatrixCell(row, col);
  if (!meetsTask(cell, stats, unlocked.size)) return 'locked';
  if (!canAffordCell(cell, resources)) return 'locked';
  if ((stats.researchXp ?? 0) < cell.xpCost) return 'locked';
  return 'available';
}

export interface MatrixBonuses {
  miningMult: number;
  warpEfficiency: number;
  daemonSpeedMult: number;
  researchMult: number;
  cargoAdd: number;
  hullAdd: number;
  creditBonus: number;
}

export function aggregateMatrixBonuses(unlockedIds: Iterable<string>): MatrixBonuses {
  let miningMult = 0;
  let warpEfficiency = 0;
  let daemonSpeedMult = 0;
  let researchMult = 0;
  let cargoAdd = 0;
  let hullAdd = 0;
  let creditBonus = 0;

  for (const id of unlockedIds) {
    const [rStr, cStr] = id.split(':');
    const r = Number(rStr);
    const c = Number(cStr);
    if (!Number.isInteger(r) || !Number.isInteger(c)) continue;
    const cell = getMatrixCell(r, c);
    switch (cell.bonusType) {
      case 'mining':
        miningMult += cell.bonusValue;
        break;
      case 'warp':
        warpEfficiency += cell.bonusValue;
        break;
      case 'daemon':
        daemonSpeedMult += cell.bonusValue;
        break;
      case 'research':
        researchMult += cell.bonusValue;
        break;
      case 'cargo':
        cargoAdd += cell.bonusValue;
        break;
      case 'hull':
        hullAdd += cell.bonusValue;
        break;
      case 'credits':
        creditBonus += cell.bonusValue;
        break;
    }
  }

  return {
    miningMult,
    warpEfficiency,
    daemonSpeedMult,
    researchMult,
    cargoAdd,
    hullAdd,
    creditBonus,
  };
}
