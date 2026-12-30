import type { DaemonSquad, DaemonState, PlanetInfo, ResourceBag, ShipStats } from './types';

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

export function createInitialDaemons(savedEnabled?: Record<string, boolean>): DaemonState[] {
  return DAEMON_BLUEPRINTS.map((bp, index) => ({
    ...bp,
    index: index + 1,
    enabled: savedEnabled?.[bp.id] ?? true,
    progress: (index * 0.13) % 0.85,
    runs: 0,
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
    if (!d.enabled) return d;
    const effInterval = Math.max(2.5, d.intervalSec / (1 + ctx.speedMult));
    let progress = d.progress + ctx.dt / effInterval;
    if (progress < 1) {
      return { ...d, progress };
    }

    progress -= Math.floor(progress);
    let lastOutput = d.lastOutput;
    const runs = d.runs + 1;

    switch (d.id) {
      case 'd01': {
        const amt = addRes(ctx.planet.primaryResource, 1);
        lastOutput = amt > 0 ? `+${amt} ${ctx.planet.primaryResource}` : 'Hold full';
        break;
      }
      case 'd02': {
        const amt = addRes('silicate', 1);
        lastOutput = amt > 0 ? `+${amt} silicate` : 'Hold full';
        break;
      }
      case 'd03': {
        const amt = addRes('helium3', 1);
        lastOutput = amt > 0 ? `+${amt} helium3` : 'Hold full';
        break;
      }
      case 'd04': {
        const amt = addRes('ferrite', 1);
        lastOutput = amt > 0 ? `+${amt} ferrite` : 'Hold full';
        break;
      }
      case 'd05': {
        const amt = addRes(ctx.planet.secondaryResource, 1);
        lastOutput = amt > 0 ? `+${amt} ${ctx.planet.secondaryResource}` : 'Hold full';
        break;
      }
      case 'd06':
        xpDelta += 1;
        lastOutput = 'Orbit locked';
        break;
      case 'd07':
        lastOutput = `g=${ctx.planet.gravityG.toFixed(2)}`;
        break;
      case 'd08':
        // Trace recovery only: fuel comes mainly from fuel cells and refuelling now.
        fuelDelta += 0.3;
        lastOutput = '+0.3 fuel';
        break;
      case 'd09':
        lastOutput = 'Helm steady';
        break;
      case 'd10':
        fuelDelta += 0.2;
        lastOutput = 'Cap charged (+0.2 fuel)';
        break;
      case 'd11':
        xpDelta += 1;
        lastOutput = `Elev ×${ctx.planet.terrain.heightScale}`;
        break;
      case 'd12':
        lastOutput = `Wind ${(ctx.planet.atmosphere.windSpeed * 100).toFixed(0)}%`;
        break;
      case 'd13':
        xpDelta += 1;
        lastOutput = `Aurora ${(ctx.planet.atmosphere.auroraIntensity * 100).toFixed(0)}%`;
        break;
      case 'd14':
        xpDelta += 1;
        lastOutput = `Flora ${ctx.planet.flora.style}`;
        break;
      case 'd15':
        xpDelta += 2;
        lastOutput = '+2 XP';
        break;
      case 'd16':
        lastOutput = '21.4°C nominal';
        break;
      case 'd17':
        lastOutput = 'O₂ 99.2%';
        break;
      case 'd18':
        hullDelta += 1;
        lastOutput = ctx.stats.hull < ctx.stats.maxHull ? '+1 hull' : 'Hull intact';
        break;
      case 'd19': {
        const amt = addRes('biopolymer', 1);
        lastOutput = amt > 0 ? `+${amt} biopolymer` : 'Hold full';
        break;
      }
      case 'd20':
        lastOutput = 'Cells balanced';
        break;
      case 'd21':
        lastOutput = `${ctx.unlockedCount}/10000`;
        break;
      case 'd22':
        lastOutput = 'Gates verified';
        break;
      case 'd23':
        xpDelta += 2;
        lastOutput = '+2 XP';
        break;
      case 'd24':
        lastOutput = 'DSL ok';
        break;
      case 'd25':
        creditsDelta += 5;
        lastOutput = '+5 cr';
        break;
      case 'd26':
        lastOutput = 'WASM ok';
        break;
      case 'd27':
        shouldCheckpoint = true;
        lastOutput = 'Saved';
        break;
      case 'd28':
        lastOutput = 'GLSL warm';
        break;
      case 'd29':
        lastOutput = `${ctx.totalCargo}/${ctx.stats.cargoCapacity}`;
        break;
      case 'd30':
        creditsDelta += 2;
        lastOutput = `Sys #${ctx.stats.systemsVisited}`;
        break;
      case 'd31':
        oxygenDelta += 3;
        healthDelta += 2;
        lastOutput = '+3 O₂ · +2 HP';
        break;
      case 'd32':
        shieldDelta += 5;
        lastOutput = '+5 shield';
        break;
      case 'd33': {
        ammoDelta += 3;
        const amt = addRes(ctx.planet.primaryResource, 1);
        lastOutput = amt > 0 ? `+3 ammo · +1 ${ctx.planet.primaryResource}` : '+3 ammo';
        break;
      }
      case 'd34':
        xpDelta += 2;
        lastOutput = 'Fauna tracked';
        break;
      case 'd35':
        creditsDelta += 6;
        lastOutput = '+6 bounty cr';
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
