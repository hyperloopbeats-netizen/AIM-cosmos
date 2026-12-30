import type { PlacedStructure, StructureKind } from './types';
import { PLANET_RADIUS } from './generators';
import { PANEL_SIZE, dotVec3, normalizeVec3, offsetOnSphere, surfaceArcDist, type Vec3Tuple } from './buildSnap';

// Pure spherical solid-collision solver preventing player & wild creatures from walking through walls,
// closed doors, furniture, machinery, or the parked AETHER-01 ship hull on curved planets.

export interface SolidCollider {
  dir: Vec3Tuple;
  rotationY: number;
  kind: 'wall_box' | 'cylinder';
  halfWidth: number;
  halfDepth: number;
  radius: number;
  elevation: number;
  minY: number;
  maxY: number;
}

const SOLID_RADIUS_BY_KIND: Partial<Record<StructureKind, { radius: number; height: number }>> = {
  shelter_core: { radius: 1.35, height: 3.1 },
  gear_locker: { radius: 0.9, height: 2.3 },
  o2_scrubber: { radius: 0.85, height: 2.3 },
  med_pod: { radius: 1.15, height: 1.8 },
  decor_table: { radius: 0.9, height: 1.2 },
  decor_bed: { radius: 1.1, height: 1.0 },
  decor_sofa: { radius: 1.0, height: 1.1 },
  decor_shelf: { radius: 0.72, height: 2.2 },
  decor_counter: { radius: 0.95, height: 1.2 },
  solar_array: { radius: 1.65, height: 2.4 },
  mining_beacon: { radius: 1.05, height: 3.5 },
  auto_drill: { radius: 1.55, height: 4.5 },
  orbital_uplink: { radius: 1.65, height: 4.5 },
  bio_planter: { radius: 1.15, height: 1.5 },
  cargo_silo: { radius: 1.45, height: 3.8 },
  defense_turret: { radius: 1.05, height: 2.6 },
  base_beacon: { radius: 0.75, height: 3.5 },
  subspace_relay: { radius: 1.55, height: 5.5 },
  star_harvester: { radius: 1.8, height: 5.2 },
  colony_nexus: { radius: 1.95, height: 6.0 },
  hab_dome: { radius: 3.6, height: 3.8 },
};

function getLocalXZFromSphere(
  centerDir: Vec3Tuple,
  rotY: number,
  targetDir: Vec3Tuple,
  planetRadius: number
): { lx: number; lz: number; dist: number } {
  const dist = surfaceArcDist(centerDir, targetDir, planetRadius);
  if (dist < 1e-4) return { lx: 0, lz: 0, dist: 0 };
  // Project targetDir - centerDir onto center's local tangent axes
  const east = offsetOnSphere(centerDir, rotY, 1.0, 0, planetRadius);
  const south = offsetOnSphere(centerDir, rotY, 0, 1.0, planetRadius);
  const ex = east[0] - centerDir[0];
  const ey = east[1] - centerDir[1];
  const ez = east[2] - centerDir[2];
  const el = Math.hypot(ex, ey, ez) || 1;
  const sx = south[0] - centerDir[0];
  const sy = south[1] - centerDir[1];
  const sz = south[2] - centerDir[2];
  const sl = Math.hypot(sx, sy, sz) || 1;

  const dx = targetDir[0] - centerDir[0];
  const dy = targetDir[1] - centerDir[1];
  const dz = targetDir[2] - centerDir[2];

  const lx = ((dx * ex + dy * ey + dz * ez) / el) * planetRadius;
  const lz = ((dx * sx + dy * sy + dz * sz) / sl) * planetRadius;
  return { lx, lz, dist };
}

function getStructureUnitDir(s: PlacedStructure, planetRadius: number): Vec3Tuple {
  const len = Math.hypot(s.x, s.y, s.z);
  if (len > 0.75 && len < 1.35) return [s.x / len, s.y / len, s.z / len];
  return normalizeVec3([s.x, planetRadius, s.z]);
}

// Resolves player/entity movement on the sphere against all solid walls, closed doors,
// furniture, machinery, and the parked AETHER-01 ship hull (leaving open doors & ship ramp passable!).
export function resolveSphereCollisions(
  candidateDir: Vec3Tuple,
  entityAlt: number,
  entityRadius: number,
  structures: PlacedStructure[],
  openDoorIds: Set<string>,
  planetRadius = PLANET_RADIUS,
  includeShipHull = true
): Vec3Tuple {
  let dir = normalizeVec3(candidateDir);

  // 1. Parked AETHER-01 ship solid fuselage & wing collision at North Pole (0, 1, 0)
  // Leave the south boarding ramp doorway open (|lx| < 1.85 and lz > 2.2) so players can enter smoothly!
  if (includeShipHull && entityAlt < 4.4) {
    const shipDir: Vec3Tuple = [0, 1, 0];
    const { lx, lz, dist } = getLocalXZFromSphere(shipDir, 0, dir, planetRadius);
    if (dist < 10.5) {
      const inBoardingCorridor = Math.abs(lx) < 2.05 && lz > 2.1;
      if (!inBoardingCorridor) {
        const hw = 4.55 + entityRadius;
        const hd = 3.85 + entityRadius;
        if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
          const penX = hw - Math.abs(lx);
          const penZ = hd - Math.abs(lz);
          if (penX < penZ) {
            const pushX = lx >= 0 ? penX : -penX;
            dir = offsetOnSphere(dir, 0, pushX, 0, planetRadius);
          } else {
            const pushZ = lz >= 0 ? penZ : -penZ;
            dir = offsetOnSphere(dir, 0, 0, pushZ, planetRadius);
          }
        }
      }
    }
  }

  // 2. Placed structures (solid walls, closed doors, arch pillars, furniture, galactic builds)
  for (const s of structures) {
    const elev = s.elevation ?? 0;
    // Skip floors/rugs/roofs so player walks smoothly over/under them
    if (
      s.kind === 'floor_tile' ||
      s.kind === 'floor_carpet' ||
      s.kind === 'roof_panel' ||
      s.kind === 'ramp_stair' ||
      s.kind === 'decor_rug' ||
      s.kind === 'decor_lamp' ||
      s.kind === 'decor_plant' ||
      s.kind === 'decor_flag' ||
      s.kind === 'decor_screen' ||
      s.kind === 'landing_pad'
    ) {
      continue;
    }

    const sDir = getStructureUnitDir(s, planetRadius);
    const { lx, lz, dist } = getLocalXZFromSphere(sDir, s.rotationY, dir, planetRadius);
    if (dist > 6.5) continue;

    // Oriented box wall collision (solid wall, window wall, CLOSED door)
    if (s.kind === 'wall_solid' || s.kind === 'wall_window' || s.kind === 'wall_door') {
      if (entityAlt > elev + 3.1 || entityAlt + 1.4 < elev) continue;
      const isDoorOpen = s.kind === 'wall_door' && openDoorIds.has(s.id);
      if (isDoorOpen) {
        // Side jambs still solid so player walks cleanly through the open doorway!
        if (Math.abs(lx) < 0.72) continue;
      }
      const hw = PANEL_SIZE * 0.5 + entityRadius * 0.7;
      const hd = 0.24 + entityRadius;
      if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
        const pushZ = lz >= 0 ? hd - lz : -(hd + lz);
        dir = offsetOnSphere(dir, s.rotationY, 0, pushZ, planetRadius);
      }
      continue;
    }

    // Interior wall_arch leaves a generous walk-through doorway center
    if (s.kind === 'wall_arch') {
      if (entityAlt > elev + 3.1 || entityAlt + 1.4 < elev) continue;
      if (Math.abs(lx) < 0.95) continue;
      const hw = PANEL_SIZE * 0.5 + entityRadius * 0.5;
      const hd = 0.24 + entityRadius;
      if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
        const pushZ = lz >= 0 ? hd - lz : -(hd + lz);
        dir = offsetOnSphere(dir, s.rotationY, 0, pushZ, planetRadius);
      }
      continue;
    }

    // Warp Gate leaves its portal center open so players can walk right into the ring!
    if (s.kind === 'warp_gate') {
      if (Math.abs(lx) < 1.35) continue;
      const hw = 2.6 + entityRadius;
      const hd = 0.65 + entityRadius;
      if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
        const pushZ = lz >= 0 ? hd - lz : -(hd + lz);
        dir = offsetOnSphere(dir, s.rotationY, 0, pushZ, planetRadius);
      }
      continue;
    }

    // Cylindrical solid collision for furniture, machinery, galactic builds
    const solidSpec = SOLID_RADIUS_BY_KIND[s.kind];
    if (!solidSpec) continue;
    if (entityAlt > elev + solidSpec.height + 0.3 || entityAlt + 1.2 < elev) continue;

    // Hab Dome has an open front doorway along +Z so players can step inside!
    if (s.kind === 'hab_dome') {
      if (lz > 1.8 && Math.abs(lx) < 1.1) continue;
    }

    const minDist = solidSpec.radius + entityRadius;
    if (dist < minDist && dist > 1e-4) {
      const pushMag = minDist - dist;
      const tx = dir[0] - sDir[0];
      const ty = dir[1] - sDir[1];
      const tz = dir[2] - sDir[2];
      const proj = dotVec3([tx, ty, tz], sDir);
      const px = tx - sDir[0] * proj;
      const py = ty - sDir[1] * proj;
      const pz = tz - sDir[2] * proj;
      const pl = Math.hypot(px, py, pz) || 1;
      const stepTheta = pushMag / planetRadius;
      dir = normalizeVec3([
        dir[0] + (px / pl) * stepTheta,
        dir[1] + (py / pl) * stepTheta,
        dir[2] + (pz / pl) * stepTheta,
      ]);
    }
  }

  return dir;
}
