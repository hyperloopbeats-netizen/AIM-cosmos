import type { PlacedStructure, StructureKind } from './types';
import { PLANET_RADIUS } from './generators';

export interface GalacticBaseRecord {
  id: string;
  name: string;
  systemKey: string; // `${x}:${y}`
  systemX: number;
  systemY: number;
  systemName: string;
  sunIndex: number;
  planetIndex: number;
  planetId: string;
  planetName: string;
  anchorDir: [number, number, number];
  structureCount: number;
  hasWarpGate: boolean;
  hasSubspaceRelay: boolean;
  hasStarHarvester: boolean;
  hasColonyNexus: boolean;
  updatedAt: number;
}

export interface PlanetMapPin {
  id: string;
  label: string;
  kind: 'base' | 'beacon' | 'warp_gate' | 'nexus' | 'ship' | 'player' | 'pet';
  dir: [number, number, number];
  lon: number; // -180..180
  lat: number; // -90..90
  u: number; // 0..1 map X
  v: number; // 0..1 map Y
  count?: number;
  hasGate?: boolean;
}

export interface GalacticLinkEdge {
  fromId: string;
  toId: string;
  kind: 'warp_gate' | 'subspace' | 'nexus';
  fuelDiscount: number; // 0..0.85
}

export function isGalacticKind(kind: StructureKind): boolean {
  return (
    kind === 'base_beacon' ||
    kind === 'warp_gate' ||
    kind === 'subspace_relay' ||
    kind === 'star_harvester' ||
    kind === 'colony_nexus'
  );
}

// Converts unit sphere direction to equirectangular planet map coordinates (u, v in 0..1).
export function dirToPlanetMapUV(dir: [number, number, number]): {
  lon: number;
  lat: number;
  u: number;
  v: number;
} {
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const x = dir[0] / len;
  const y = Math.max(-1, Math.min(1, dir[1] / len));
  const z = dir[2] / len;
  const lat = (Math.asin(y) * 180) / Math.PI;
  const lon = (Math.atan2(x, z) * 180) / Math.PI;
  return {
    lon,
    lat,
    u: (lon + 180) / 360,
    v: (90 - lat) / 180,
  };
}

export function buildPlanetMapPins(
  planetStructures: PlacedStructure[],
  playerDir: [number, number, number],
  shipDir: [number, number, number] = [0, 1, 0],
  planetRadius = PLANET_RADIUS
): PlanetMapPin[] {
  const pins: PlanetMapPin[] = [];

  // Cluster structures within 16m into mapped base pins
  const clusters: Array<{
    sum: [number, number, number];
    count: number;
    hasBeacon: boolean;
    hasGate: boolean;
    hasNexus: boolean;
    firstId: string;
  }> = [];

  for (const s of planetStructures) {
    const len = Math.hypot(s.x, s.y, s.z);
    const dir: [number, number, number] =
      len > 0.75 && len < 1.35
        ? [s.x / len, s.y / len, s.z / len]
        : [s.x / Math.hypot(s.x, planetRadius, s.z), planetRadius / Math.hypot(s.x, planetRadius, s.z), s.z / Math.hypot(s.x, planetRadius, s.z)];

    let joined = false;
    for (const c of clusters) {
      const cLen = Math.hypot(c.sum[0], c.sum[1], c.sum[2]) || 1;
      const dot = Math.max(-1, Math.min(1, (c.sum[0] / cLen) * dir[0] + (c.sum[1] / cLen) * dir[1] + (c.sum[2] / cLen) * dir[2]));
      const dist = Math.acos(dot) * planetRadius;
      if (dist <= 16) {
        c.sum[0] += dir[0];
        c.sum[1] += dir[1];
        c.sum[2] += dir[2];
        c.count++;
        if (s.kind === 'base_beacon') c.hasBeacon = true;
        if (s.kind === 'warp_gate') c.hasGate = true;
        if (s.kind === 'colony_nexus') c.hasNexus = true;
        joined = true;
        break;
      }
    }
    if (!joined) {
      clusters.push({
        sum: [dir[0], dir[1], dir[2]],
        count: 1,
        hasBeacon: s.kind === 'base_beacon',
        hasGate: s.kind === 'warp_gate',
        hasNexus: s.kind === 'colony_nexus',
        firstId: s.id,
      });
    }
  }

  clusters.forEach((c, idx) => {
    const cLen = Math.hypot(c.sum[0], c.sum[1], c.sum[2]) || 1;
    const dir: [number, number, number] = [c.sum[0] / cLen, c.sum[1] / cLen, c.sum[2] / cLen];
    const uv = dirToPlanetMapUV(dir);
    pins.push({
      id: `base_${c.firstId}`,
      label: c.hasNexus
        ? `Colony Nexus #${idx + 1}`
        : c.hasGate
        ? `Warp Outpost #${idx + 1}`
        : c.hasBeacon
        ? `Mapped Base #${idx + 1}`
        : `Outpost #${idx + 1}`,
      kind: c.hasNexus ? 'nexus' : c.hasGate ? 'warp_gate' : c.hasBeacon ? 'beacon' : 'base',
      dir,
      ...uv,
      count: c.count,
      hasGate: c.hasGate,
    });
  });

  const shipUV = dirToPlanetMapUV(shipDir);
  pins.push({ id: 'ship', label: 'AETHER-01', kind: 'ship', dir: shipDir, ...shipUV });

  const playerUV = dirToPlanetMapUV(playerDir);
  pins.push({ id: 'player', label: 'You', kind: 'player', dir: playerDir, ...playerUV });

  return pins;
}

// Computes cross-system galactic network edges & passive multipliers from all constructed galactic structures.
export function computeGalacticNetwork(
  allStructures: PlacedStructure[],
  baseRecords: GalacticBaseRecord[],
  /** Gate tier from matrix keystones: each tier adds 5% to gate and nexus discounts. */
  gateTier = 0
): {
  edges: GalacticLinkEdge[];
  warpGateCount: number;
  relayCount: number;
  harvesterCount: number;
  nexusCount: number;
  subspaceBonus: number;
  warpFuelDiscount: number;
  harvesterRatePerSec: number;
} {
  let warpGateCount = 0;
  let relayCount = 0;
  let harvesterCount = 0;
  let nexusCount = 0;

  for (const s of allStructures) {
    if (s.kind === 'warp_gate') warpGateCount++;
    else if (s.kind === 'subspace_relay') relayCount++;
    else if (s.kind === 'star_harvester') harvesterCount++;
    else if (s.kind === 'colony_nexus') nexusCount++;
  }

  const tierBonus = Math.max(0, Math.floor(gateTier)) * 0.05;
  const edges: GalacticLinkEdge[] = [];
  for (let i = 0; i < baseRecords.length; i++) {
    for (let j = i + 1; j < baseRecords.length; j++) {
      const a = baseRecords[i];
      const b = baseRecords[j];
      if (a.hasColonyNexus || b.hasColonyNexus) {
        edges.push({ fromId: a.id, toId: b.id, kind: 'nexus', fuelDiscount: Math.min(0.85, 0.78 + tierBonus) });
      } else if (a.hasWarpGate && b.hasWarpGate) {
        edges.push({ fromId: a.id, toId: b.id, kind: 'warp_gate', fuelDiscount: Math.min(0.85, 0.65 + tierBonus) });
      } else if (a.hasSubspaceRelay || b.hasSubspaceRelay) {
        edges.push({ fromId: a.id, toId: b.id, kind: 'subspace', fuelDiscount: 0.25 });
      }
    }
  }

  const subspaceBonus = 1 + relayCount * 0.45 + nexusCount * 0.6;
  const warpFuelDiscount = Math.min(0.85, nexusCount * 0.35 + warpGateCount * 0.25 + (warpGateCount + nexusCount > 0 ? tierBonus : 0));
  const harvesterRatePerSec = harvesterCount * 0.14 + nexusCount * 0.08;

  return {
    edges,
    warpGateCount,
    relayCount,
    harvesterCount,
    nexusCount,
    subspaceBonus,
    warpFuelDiscount,
    harvesterRatePerSec,
  };
}
