import type { DaemonSquad, DaemonState, PlanetInfo, ResourceBag, ShipStats } from './types';
import { daemonLevel, levelMult, levelUnits } from './daemonOps';

interface DaemonBlueprint {
  id: string;
  name: string;
  squad: DaemonSquad;
  role: string;
  intervalSec: number;
  powerDraw: number;
}

// Exactly 35 autonomous daemons across 7 squads of 5
export const DAEMON_BLUEPRINTS: DaemonBlueprint[] = [
  // Extraction Squad (5)
  { id: 'd01', name: 'Ore Harvester', squad: 'Extraction', role: 'Extracts ambient primary ore', intervalSec: 7.5, powerDraw: 1.4 },
  { id: 'd02', name: 'Regolith Sifter', squad: 'Extraction', role: 'Filters trace Silicate dust', intervalSec: 9.0, powerDraw: 0.9 },
  { id: 'd03', name: 'Isotope Collector', squad: 'Extraction', role: 'Skims atmospheric Helium-3', intervalSec: 11.5, powerDraw: 1.2 },
  { id: 'd04', name: 'Crust Drill', squad: 'Extraction', role: 'Core-samples deep Ferrite veins', intervalSec: 13.0, powerDraw: 1.6 },
  { id: 'd05', name: 'Crystal Resonator', squad: 'Extraction', role: 'Tunes Xenocrystal micro-shards', intervalSec: 15.0, powerDraw: 1.8 },

  // Navigation & Physics Squad (5)
  { id: 'd06', name: 'Ephemeris Solver', squad: 'Navigation', role: 'Refines Keplerian orbit paths', intervalSec: 8.0, powerDraw: 0.7 },
  { id: 'd07', name: 'Gravity Integrator', squad: 'Navigation', role: 'Balances orbital thrust drift', intervalSec: 10.0, powerDraw: 0.8 },
  { id: 'd08', name: 'Fuel Optimizer', squad: 'Navigation', role: 'Recovers trace warp fuel', intervalSec: 9.5, powerDraw: 0.6 },
  { id: 'd09', name: 'Drift Compensator', squad: 'Navigation', role: 'Stabilizes helm gyroscope', intervalSec: 12.0, powerDraw: 0.5 },
  { id: 'd10', name: 'Warp Calibrator', squad: 'Navigation', role: 'Pre-charges jump capacitors', intervalSec: 14.0, powerDraw: 1.3 },

  // Ecology & Generators Squad (5)
  { id: 'd11', name: 'Tectonic Surveyor', squad: 'Ecology', role: 'Maps ridge elevation profiles', intervalSec: 10.5, powerDraw: 0.6 },
  { id: 'd12', name: 'Cloud Advection', squad: 'Ecology', role: 'Tracks wind shear patterns', intervalSec: 11.0, powerDraw: 0.5 },
  { id: 'd13', name: 'Aurora Ionizer', squad: 'Ecology', role: 'Harvests magnetosphere flux', intervalSec: 13.5, powerDraw: 0.9 },
  { id: 'd14', name: 'Spore Dispersal', squad: 'Ecology', role: 'Catalogs airborne alien pollen', intervalSec: 12.5, powerDraw: 0.7 },
  { id: 'd15', name: 'Symbiosis Profiler', squad: 'Ecology', role: 'Cross-links biome genetics', intervalSec: 16.0, powerDraw: 1.1 },

  // Ship Home & Survival Squad (5)
  { id: 'd16', name: 'Thermal Regulator', squad: 'Ship Home', role: 'Stabilizes cabin temperature', intervalSec: 6.5, powerDraw: 0.8 },
  { id: 'd17', name: 'O₂ Scrubber', squad: 'Ship Home', role: 'Recycles habitat atmosphere', intervalSec: 7.0, powerDraw: 0.7 },
  { id: 'd18', name: 'Hull Self-Repair', squad: 'Ship Home', role: 'Patches micro-meteorite wear', intervalSec: 8.5, powerDraw: 1.2 },
  { id: 'd19', name: 'Hydroponics Tender', squad: 'Ship Home', role: 'Grows Bio-Polymer cultures', intervalSec: 12.0, powerDraw: 1.0 },
  { id: 'd20', name: 'Battery Balancer', squad: 'Ship Home', role: 'Equalizes reactor cell load', intervalSec: 9.0, powerDraw: 0.4 },

  // Matrix & Research Squad (5)
  { id: 'd21', name: 'Recipe Indexer', squad: 'Matrix', role: 'Evaluates 10k matrix nodes', intervalSec: 8.0, powerDraw: 0.6 },
  { id: 'd22', name: 'Prerequisite Watch', squad: 'Matrix', role: 'Checks unlock milestones', intervalSec: 10.0, powerDraw: 0.5 },
  { id: 'd23', name: 'Tier Synthesizer', squad: 'Matrix', role: 'Compiles research XP bursts', intervalSec: 11.5, powerDraw: 0.9 },
  { id: 'd24', name: 'Blueprint Compiler', squad: 'Matrix', role: 'Validates ship DSL modules', intervalSec: 14.5, powerDraw: 0.7 },
  { id: 'd25', name: 'Anomaly Decoder', squad: 'Matrix', role: 'Extracts credits from noise', intervalSec: 15.5, powerDraw: 1.1 },

  // Telemetry & Integrity Squad (5)
  { id: 'd26', name: 'Wasm Watchdog', squad: 'Integrity', role: 'Audits physics kernel cycles', intervalSec: 7.0, powerDraw: 0.4 },
  { id: 'd27', name: 'Save Checkpointer', squad: 'Integrity', role: 'Signals local auto-save', intervalSec: 20.0, powerDraw: 0.3 },
  { id: 'd28', name: 'Shader Cache Guard', squad: 'Integrity', role: 'Maintains GLSL uniform pool', intervalSec: 12.0, powerDraw: 0.4 },
  { id: 'd29', name: 'Cargo Sorter', squad: 'Integrity', role: 'Compacts ore bay density', intervalSec: 10.0, powerDraw: 0.5 },
  { id: 'd30', name: 'Cosmic Archivist', squad: 'Integrity', role: 'Logs visited sector hashes', intervalSec: 13.0, powerDraw: 0.5 },

  // AEGIS Survival & Combat Squad (5 NEW daemons)
  { id: 'd31', name: 'VITAL-31 MedSync', squad: 'Aegis', role: 'Regenerates pilot health & O₂ reserve', intervalSec: 8.5, powerDraw: 0.9 },
  { id: 'd32', name: 'SENTINEL-32 Guard', squad: 'Aegis', role: 'Boosts suit shield recharge & defense', intervalSec: 7.5, powerDraw: 1.1 },
  { id: 'd33', name: 'FORGE-33 FabBot', squad: 'Aegis', role: 'Synthesizes plasma ammo & primary ore', intervalSec: 10.5, powerDraw: 1.2 },
  { id: 'd34', name: 'ECOS-34 Biotracker', squad: 'Aegis', role: 'Tracks small, medium & large fauna', intervalSec: 12.0, powerDraw: 0.7 },
  { id: 'd35', name: 'CHRONOS-35 Bounty', squad: 'Aegis', role: 'Reconciles combat telemetry & credits', intervalSec: 14.0, powerDraw: 0.8 },
];

export function createInitialDaemons(savedEnabled?: Record<string, boolean>, savedRuns?: Record<string, number>): DaemonState[] {
  return DAEMON_BLUEPRINTS.map((bp, index) => ({
    ...bp,
    index: index + 1,
    enabled: savedEnabled?.[bp.id] ?? true,
    progress: (index * 0.13) % 0.85,
    runs: savedRuns?.[bp.id] ?? 0,
    lastOutput: 'Standby',
  }));
}

export interface DaemonTickContext {
  dt: number;
  speedMult: number; // from matrix bonuses
  planet: PlanetInfo;
  resources: ResourceBag;
  stats: ShipStats;
  totalCargo: number;
  unlockedCount: number;
  /** Ship daemons the power budget runs. Leave out to run every enabled daemon. */
  powered?: Set<string>;
  /** Daemons posted at a colony or rig: they keep working and levelling there, with no ship output. */
  posted?: Record<string, unknown>;
  /** Speed by squad from crew trust (roadmap item 21): 1.1 loyal, 0.9 wary. */
  squadSpeed?: Partial<Record<DaemonSquad, number>>;
}

export interface DaemonTickResult {
  daemons: DaemonState[];
  resourceDeltas: Partial<ResourceBag>;
  fuelDelta: number;
  hullDelta: number;
  xpDelta: number;
  creditsDelta: number;
  ammoDelta: number;
  oxygenDelta: number;
  shieldDelta: number;
  healthDelta: number;
  shouldCheckpoint: boolean;
}

export function stepDaemons(daemons: DaemonState[], ctx: DaemonTickContext): DaemonTickResult {
  const resourceDeltas: Partial<ResourceBag> = {};
  let fuelDelta = 0;
  let hullDelta = 0;
  let xpDelta = 0;
  let creditsDelta = 0;
  let ammoDelta = 0;
  let oxygenDelta = 0;
  let shieldDelta = 0;
  let healthDelta = 0;
  let shouldCheckpoint = false;

  const cargoFree = Math.max(0, ctx.stats.cargoCapacity - ctx.totalCargo);
  let cargoUsedThisTick = 0;

  const addRes = (id: keyof ResourceBag, amount: number): number => {
    if (cargoUsedThisTick >= cargoFree) return 0;
    const take = Math.min(amount, cargoFree - cargoUsedThisTick);
    if (take <= 0) return 0;
    resourceDeltas[id] = (resourceDeltas[id] ?? 0) + take;
    cargoUsedThisTick += take;
    return take;
  };

  const next = daemons.map((d) => {
    const away = !!ctx.posted?.[d.id];
    if (!d.enabled && !away) return d;
    if (!away && ctx.powered && !ctx.powered.has(d.id)) {
      return d.lastOutput === 'No power' ? d : { ...d, lastOutput: 'No power' };
    }
    const effInterval = Math.max(2.5, d.intervalSec / ((1 + ctx.speedMult) * (ctx.squadSpeed?.[d.squad] ?? 1)));
    let progress = d.progress + ctx.dt / effInterval;
    if (progress < 1) {
      return { ...d, progress };
    }

    progress -= Math.floor(progress);
    let lastOutput = d.lastOutput;
    const runs = d.runs + 1;
    if (away) return { ...d, progress, runs, lastOutput: 'Working on site' };
    // Levels come from lifetime runs and scale what each run gives (roadmap item 20).
    const level = daemonLevel(d.runs);
    const m = levelMult(level);
    const units = levelUnits(level);
    const r1 = (n: number) => Math.round(n * m * 10) / 10;
    // XP and credits stay whole numbers.
    const ri = (n: number) => Math.max(1, Math.round(n * m));

    switch (d.id) {
      case 'd01': {
        const amt = addRes(ctx.planet.primaryResource, units);
        lastOutput = amt > 0 ? `+${amt} ${ctx.planet.primaryResource}` : 'Hold full';
        break;
      }
      case 'd02': {
        const amt = addRes('silicate', units);
        lastOutput = amt > 0 ? `+${amt} silicate` : 'Hold full';
        break;
      }
      case 'd03': {
        const amt = addRes('helium3', units);
        lastOutput = amt > 0 ? `+${amt} helium3` : 'Hold full';
        break;
      }
      case 'd04': {
        const amt = addRes('ferrite', units);
        lastOutput = amt > 0 ? `+${amt} ferrite` : 'Hold full';
        break;
      }
      case 'd05': {
        const amt = addRes(ctx.planet.secondaryResource, units);
        lastOutput = amt > 0 ? `+${amt} ${ctx.planet.secondaryResource}` : 'Hold full';
        break;
      }
      case 'd06':
        xpDelta += ri(1);
        lastOutput = `Orbit locked (+${ri(1)} XP)`;
        break;
      case 'd07': {
        const f = r1(0.1 * Math.min(2, Math.max(0.5, ctx.planet.gravityG)));
        fuelDelta += f;
        lastOutput = `g=${ctx.planet.gravityG.toFixed(2)} · +${f} fuel`;
        break;
      }
      case 'd08':
        // Trace recovery only: fuel comes mainly from fuel cells and refuelling now.
        fuelDelta += r1(0.3);
        lastOutput = `+${r1(0.3)} fuel`;
        break;
      case 'd09':
        lastOutput = `Flight fuel −${Math.round(5 * m)}%`;
        break;
      case 'd10':
        fuelDelta += r1(0.2);
        lastOutput = `Cap charged (+${r1(0.2)} fuel)`;
        break;
      case 'd11':
        xpDelta += ri(1);
        lastOutput = `Elev ×${ctx.planet.terrain.heightScale}`;
        break;
      case 'd12':
        xpDelta += ri(1);
        lastOutput = `Wind ${(ctx.planet.atmosphere.windSpeed * 100).toFixed(0)}% (+${ri(1)} XP)`;
        break;
      case 'd13':
        xpDelta += ri(1);
        lastOutput = `Aurora ${(ctx.planet.atmosphere.auroraIntensity * 100).toFixed(0)}%`;
        break;
      case 'd14':
        xpDelta += ri(1);
        lastOutput = `Flora ${ctx.planet.flora.style}`;
        break;
      case 'd15':
        xpDelta += ri(2);
        lastOutput = `+${ri(2)} XP`;
        break;
      case 'd16':
        lastOutput = `Night chill −${Math.round(Math.min(60, 30 * m))}%`;
        break;
      case 'd17':
        oxygenDelta += r1(2);
        lastOutput = `+${r1(2)} O₂`;
        break;
      case 'd18':
        hullDelta += r1(1);
        lastOutput = ctx.stats.hull < ctx.stats.maxHull ? `+${r1(1)} hull` : 'Hull intact';
        break;
      case 'd19': {
        const amt = addRes('biopolymer', units);
        lastOutput = amt > 0 ? `+${amt} biopolymer` : 'Hold full';
        break;
      }
      case 'd20':
        shieldDelta += r1(2);
        lastOutput = `Cells balanced (+${r1(2)} shield)`;
        break;
      case 'd21':
        xpDelta += ri(1);
        lastOutput = `${ctx.unlockedCount}/10000 (+${ri(1)} XP)`;
        break;
      case 'd22':
        xpDelta += ri(1);
        lastOutput = `Gates verified (+${ri(1)} XP)`;
        break;
      case 'd23':
        xpDelta += ri(2);
        lastOutput = `+${ri(2)} XP`;
        break;
      case 'd24':
        creditsDelta += ri(2);
        lastOutput = `Modules sold (+${ri(2)} cr)`;
        break;
      case 'd25':
        creditsDelta += ri(5);
        lastOutput = `+${ri(5)} cr`;
        break;
      case 'd26':
        hullDelta += r1(0.5);
        lastOutput = `Kernel ok (+${r1(0.5)} hull)`;
        break;
      case 'd27':
        shouldCheckpoint = true;
        lastOutput = 'Saved';
        break;
      case 'd28':
        xpDelta += ri(1);
        lastOutput = `GLSL warm (+${ri(1)} XP)`;
        break;
      case 'd29':
        lastOutput = `${ctx.totalCargo}/${ctx.stats.cargoCapacity} (+${4 * level} hold)`;
        break;
      case 'd30':
        creditsDelta += ri(2);
        lastOutput = `Sys #${ctx.stats.systemsVisited}`;
        break;
      case 'd31':
        oxygenDelta += r1(3);
        healthDelta += r1(2);
        lastOutput = `+${r1(3)} O₂ · +${r1(2)} HP`;
        break;
      case 'd32':
        shieldDelta += r1(5);
        lastOutput = `+${r1(5)} shield`;
        break;
      case 'd33': {
        ammoDelta += Math.round(3 * m);
        const amt = addRes(ctx.planet.primaryResource, units);
        lastOutput = amt > 0 ? `+${Math.round(3 * m)} ammo · +${amt} ${ctx.planet.primaryResource}` : `+${Math.round(3 * m)} ammo`;
        break;
      }
      case 'd34':
        xpDelta += ri(2);
        lastOutput = 'Fauna tracked';
        break;
      case 'd35':
        creditsDelta += ri(6);
        lastOutput = `+${ri(6)} bounty cr`;
        break;
    }

    return { ...d, progress, runs, lastOutput };
  });

  return {
    daemons: next,
    resourceDeltas,
    fuelDelta,
    hullDelta,
    xpDelta,
    creditsDelta,
    ammoDelta,
    oxygenDelta,
    shieldDelta,
    healthDelta,
    shouldCheckpoint,
  };
}
