import type { PlacedStructure, ResourceBag, StructureKind } from './types';
import { PLANET_RADIUS } from './generators';
import { BASE_PART_SPECS } from './baseBuilding';
import { canAffordStructure, getStructureBlueprint } from './gameplay';

export const PANEL_SIZE = 3.85;
export const HALF_PANEL = PANEL_SIZE / 2;
export const FLOOR_THICKNESS = 0.24;
export const WALL_HEIGHT = 2.9;
export const ELEVATION_STEP = 0.5;
export const MIN_ELEVATION = -1.5;
export const MAX_ELEVATION = 14.5;

export type Vec3Tuple = [number, number, number];

export interface SnapResult {
  dir: Vec3Tuple;
  rotationY: number;
  elevation: number;
  snapped: boolean;
  snapLabel: string;
  anchorDir: Vec3Tuple | null;
  anchorElevation: number;
  anchorKind: StructureKind | null;
  duplicateBlocked: boolean;
  storyLevel: number;
}

export interface BuildSuggestion {
  kind: StructureKind;
  name: string;
  reason: string;
  badge: 'SEAL' | 'LOCK' | 'POWER' | 'SHELTER' | 'COMFORT' | 'EXPAND';
  priority: number;
  affordable: boolean;
  autoAction: AutoBuildAction | null;
}

export interface AutoBuildAction {
  kind: StructureKind;
  dir: Vec3Tuple;
  rotationY: number;
  elevation: number;
  label: string;
  anchorDir: Vec3Tuple | null;
}

// === Pure Spherical Tangent Math (matches Three.js placeObjectOnSphere exact quaternion!) ===

export function normalizeVec3(v: Vec3Tuple): Vec3Tuple {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function dotVec3(a: Vec3Tuple, b: Vec3Tuple): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function surfaceArcDist(a: Vec3Tuple, b: Vec3Tuple, planetRadius: number): number {
  const na = normalizeVec3(a);
  const nb = normalizeVec3(b);
  const d = Math.max(-1, Math.min(1, dotVec3(na, nb)));
  return Math.acos(d) * planetRadius;
}

function quatFromUpToUnit(u: Vec3Tuple): [number, number, number, number] {
  const n = normalizeVec3(u);
  if (n[1] > 0.99999) return [0, 0, 0, 1];
  if (n[1] < -0.99999) return [1, 0, 0, 0];
  // cross((0,1,0), n) = (nz, 0, -nx)
  const qx = n[2];
  const qy = 0;
  const qz = -n[0];
  const qw = 1 + n[1];
  const l = Math.hypot(qx, qy, qz, qw) || 1;
  return [qx / l, qy / l, qz / l, qw / l];
}

function rotateVecByQuat(v: Vec3Tuple, q: [number, number, number, number]): Vec3Tuple {
  const [vx, vy, vz] = v;
  const [qx, qy, qz, qw] = q;
  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  return [
    vx + qw * tx + (qy * tz - qz * ty),
    vy + qw * ty + (qz * tx - qx * tz),
    vz + qw * tz + (qx * ty - qy * tx),
  ];
}

// Converts a local (dx, dz) offset in an anchor piece's rotated frame into a world unit direction on the sphere
export function offsetOnSphere(
  baseDir: Vec3Tuple,
  baseRotY: number,
  localDx: number,
  localDz: number,
  planetRadius: number
): Vec3Tuple {
  const dist = Math.hypot(localDx, localDz);
  if (dist < 1e-5) return normalizeVec3(baseDir);

  const cosY = Math.cos(baseRotY);
  const sinY = Math.sin(baseRotY);
  // Three.js rotation around +Y: x' = x*cos + z*sin, z' = -x*sin + z*cos
  const rx = localDx * cosY + localDz * sinY;
  const rz = -localDx * sinY + localDz * cosY;

  const q = quatFromUpToUnit(baseDir);
  const worldTangent = rotateVecByQuat([rx / dist, 0, rz / dist], q);
  const theta = dist / planetRadius;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const u = normalizeVec3(baseDir);
  return normalizeVec3([
    u[0] * c + worldTangent[0] * s,
    u[1] * c + worldTangent[1] * s,
    u[2] * c + worldTangent[2] * s,
  ]);
}

function getStructureUnitDir(s: PlacedStructure, planetRadius: number): Vec3Tuple {
  const len = Math.hypot(s.x, s.y, s.z);
  if (len > 0.75 && len < 1.35) {
    return [s.x / len, s.y / len, s.z / len];
  }
  return normalizeVec3([s.x, planetRadius, s.z]);
}

export function clampElevation(val: number): number {
  const rounded = Math.round(val * 20) / 20;
  return Math.max(MIN_ELEVATION, Math.min(MAX_ELEVATION, rounded));
}

export function getStoryLevel(elevation: number): number {
  return Math.max(1, Math.round(elevation / WALL_HEIGHT) + 1);
}

export function isFloorKind(kind: StructureKind): boolean {
  return kind === 'floor_tile' || kind === 'floor_carpet';
}

export function isWallKind(kind: StructureKind): boolean {
  return kind === 'wall_solid' || kind === 'wall_window' || kind === 'wall_door' || kind === 'wall_arch';
}

export function isDecorOrInteriorKind(kind: StructureKind): boolean {
  return (
    kind === 'gear_locker' ||
    kind === 'o2_scrubber' ||
    kind === 'med_pod' ||
    kind === 'shelter_core' ||
    kind === 'decor_lamp' ||
    kind === 'decor_table' ||
    kind === 'decor_bed' ||
    kind === 'decor_plant' ||
    kind === 'decor_rug' ||
    kind === 'decor_flag' ||
    kind === 'decor_sofa' ||
    kind === 'decor_shelf' ||
    kind === 'decor_screen' ||
    kind === 'decor_counter'
  );
}

function normalizeAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  return ((rad % twoPi) + twoPi) % twoPi;
}

function angleDiffModPi(a: number, b: number): number {
  const d = Math.abs(normalizeAngle(a) - normalizeAngle(b)) % Math.PI;
  return Math.min(d, Math.PI - d);
}

function isSameSlotGroup(a: StructureKind, b: StructureKind): boolean {
  if (a === b) return true;
  if (isWallKind(a) && isWallKind(b)) return true;
  if (isFloorKind(a) && isFloorKind(b)) return true;
  return false;
}

// Checks whether a nearly identical piece already locks the exact socket
function isSocketOccupied(
  dir: Vec3Tuple,
  elevation: number,
  rotY: number,
  kind: StructureKind,
  existing: PlacedStructure[],
  planetRadius: number
): boolean {
  for (const s of existing) {
    if (!isSameSlotGroup(s.kind, kind)) continue;
    const sDir = getStructureUnitDir(s, planetRadius);
    const sElev = s.elevation ?? 0;
    const dist = surfaceArcDist(dir, sDir, planetRadius);
    if (Math.abs(sElev - elevation) > 0.75) continue;
    if (isWallKind(kind)) {
      if (dist < 0.7 && angleDiffModPi(s.rotationY, rotY) < 0.45) return true;
    } else if (kind === 'floor_tile' || kind === 'roof_panel') {
      if (dist < 1.35) return true;
    } else if (kind === 'ramp_stair') {
      if (dist < 1.1) return true;
    } else if (dist < 0.55) {
      return true;
    }
  }
  return false;
}

interface CandidateSocket {
  dir: Vec3Tuple;
  rotationY: number;
  elevation: number;
  label: string;
  anchorDir: Vec3Tuple;
  anchorElevation: number;
  anchorKind: StructureKind;
  dist: number;
  score: number;
}

const CARDINAL_EDGES: Array<{ dx: number; dz: number; rotOffset: number; label: string }> = [
  { dx: 0, dz: HALF_PANEL, rotOffset: 0, label: 'South Edge' },
  { dx: 0, dz: -HALF_PANEL, rotOffset: 0, label: 'North Edge' },
  { dx: HALF_PANEL, dz: 0, rotOffset: Math.PI / 2, label: 'East Edge' },
  { dx: -HALF_PANEL, dz: 0, rotOffset: Math.PI / 2, label: 'West Edge' },
];

const FLOOR_NEIGHBORS: Array<{ dx: number; dz: number; label: string }> = [
  { dx: PANEL_SIZE, dz: 0, label: 'East Tile' },
  { dx: -PANEL_SIZE, dz: 0, label: 'West Tile' },
  { dx: 0, dz: PANEL_SIZE, label: 'South Tile' },
  { dx: 0, dz: -PANEL_SIZE, label: 'North Tile' },
];

const RAMP_EDGES: Array<{ dx: number; dz: number; rotOffset: number; label: string }> = [
  { dx: 0, dz: HALF_PANEL + 1.28, rotOffset: 0, label: 'South Ramp' },
  { dx: 0, dz: -(HALF_PANEL + 1.28), rotOffset: Math.PI, label: 'North Ramp' },
  { dx: HALF_PANEL + 1.28, dz: 0, rotOffset: Math.PI / 2, label: 'East Ramp' },
  { dx: -(HALF_PANEL + 1.28), dz: 0, rotOffset: -Math.PI / 2, label: 'West Ramp' },
];

export interface ResolveBuildParams {
  rawDir: Vec3Tuple;
  kind: StructureKind;
  existing: PlacedStructure[];
  planetRadius?: number;
  elevationOffset?: number;
  manualRotY?: number;
  autoSnap?: boolean;
  autoLevel?: boolean;
  snapRadius?: number;
}

// Resolves final placement position, auto-locked rotation, and leveled elevation for point-and-snap building.
export function resolveBuildPlacement(params: ResolveBuildParams): SnapResult {
  const {
    rawDir,
    kind,
    existing,
    planetRadius = PLANET_RADIUS,
    elevationOffset = 0,
    manualRotY = 0,
    autoSnap = true,
    autoLevel = true,
    snapRadius = 4.6,
  } = params;

  const normRaw = normalizeVec3(rawDir);
  const baseElevation = clampElevation(elevationOffset);

  if (!autoSnap || existing.length === 0) {
    const blocked = isSocketOccupied(normRaw, baseElevation, manualRotY, kind, existing, planetRadius);
    return {
      dir: normRaw,
      rotationY: normalizeAngle(manualRotY),
      elevation: baseElevation,
      snapped: false,
      snapLabel: baseElevation !== 0 ? `Free · ${baseElevation >= 0 ? '+' : ''}${baseElevation.toFixed(1)}m` : 'Free placement',
      anchorDir: null,
      anchorElevation: 0,
      anchorKind: null,
      duplicateBlocked: blocked,
      storyLevel: getStoryLevel(baseElevation),
    };
  }

  const candidates: CandidateSocket[] = [];

  for (const s of existing) {
    const sDir = getStructureUnitDir(s, planetRadius);
    const sElev = s.elevation ?? 0;
    const baseDist = surfaceArcDist(normRaw, sDir, planetRadius);
    if (baseDist > snapRadius + PANEL_SIZE * 1.15) continue;

    // 1. DECK / LOUNGE FLOOR edge-to-edge locking
    if (isFloorKind(kind) && isFloorKind(s.kind)) {
      for (const n of FLOOR_NEIGHBORS) {
        const cDir = offsetOnSphere(sDir, s.rotationY, n.dx, n.dz, planetRadius);
        const d = surfaceArcDist(normRaw, cDir, planetRadius);
        if (d > snapRadius) continue;
        const elev = autoLevel ? clampElevation(sElev + elevationOffset) : clampElevation(elevationOffset);
        if (isSocketOccupied(cDir, elev, s.rotationY, kind, existing, planetRadius)) continue;
        const levelTag = elev > 0.5 ? ` · Lv.${getStoryLevel(elev)}` : '';
        candidates.push({
          dir: cDir,
          rotationY: normalizeAngle(s.rotationY),
          elevation: clampElevation(elev),
          label: `Edge-locked · ${n.label}${levelTag}`,
          anchorDir: sDir,
          anchorElevation: sElev,
          anchorKind: s.kind,
          dist: d,
          score: d,
        });
      }
    }

    // 2. WALL / WINDOW / DOOR / ARCH snapping onto Deck Floor perimeter edges
    if (isWallKind(kind) && isFloorKind(s.kind)) {
      for (const edge of CARDINAL_EDGES) {
        const cDir = offsetOnSphere(sDir, s.rotationY, edge.dx, edge.dz, planetRadius);
        const d = surfaceArcDist(normRaw, cDir, planetRadius);
        if (d > snapRadius * 0.92) continue;
        const cRot = normalizeAngle(s.rotationY + edge.rotOffset);
        const elev = autoLevel ? clampElevation(sElev + elevationOffset) : clampElevation(elevationOffset);
        if (isSocketOccupied(cDir, elev, cRot, kind, existing, planetRadius)) continue;
        candidates.push({
          dir: cDir,
          rotationY: cRot,
          elevation: clampElevation(elev),
          label: `Locked · ${edge.label}`,
          anchorDir: sDir,
          anchorElevation: sElev,
          anchorKind: s.kind,
          dist: d,
          score: d * 0.92, // slight preference for floor edges
        });
      }
    }

    // 3. WALL chaining end-to-end OR stacking for 2nd story
    if (isWallKind(kind) && isWallKind(s.kind)) {
      // Inline extension left/right
      for (const dx of [-PANEL_SIZE, PANEL_SIZE]) {
        const cDir = offsetOnSphere(sDir, s.rotationY, dx, 0, planetRadius);
        const d = surfaceArcDist(normRaw, cDir, planetRadius);
        if (d > snapRadius * 0.9) continue;
        const elev = autoLevel ? clampElevation(sElev + elevationOffset) : clampElevation(elevationOffset);
        if (isSocketOccupied(cDir, elev, s.rotationY, kind, existing, planetRadius)) continue;
        candidates.push({
          dir: cDir,
          rotationY: normalizeAngle(s.rotationY),
          elevation: clampElevation(elev),
          label: 'Flush wall joint',
          anchorDir: sDir,
          anchorElevation: sElev,
          anchorKind: s.kind,
          dist: d,
          score: d,
        });
      }
      // 90° corner snaps
      for (const endX of [-HALF_PANEL, HALF_PANEL]) {
        for (const outZ of [-HALF_PANEL, HALF_PANEL]) {
          const cDir = offsetOnSphere(sDir, s.rotationY, endX, outZ, planetRadius);
          const d = surfaceArcDist(normRaw, cDir, planetRadius);
          if (d > snapRadius * 0.8) continue;
          const cRot = normalizeAngle(s.rotationY + Math.PI / 2);
          const elev = autoLevel ? clampElevation(sElev + elevationOffset) : clampElevation(elevationOffset);
          if (isSocketOccupied(cDir, elev, cRot, kind, existing, planetRadius)) continue;
          candidates.push({
            dir: cDir,
            rotationY: cRot,
            elevation: clampElevation(elev),
            label: '90° corner lock',
            anchorDir: sDir,
            anchorElevation: sElev,
            anchorKind: s.kind,
            dist: d,
            score: d + 0.15,
          });
        }
      }
      // Stack directly on top when elevationOffset requests upper level OR cursor is very close
      if (elevationOffset >= WALL_HEIGHT - 0.6 || baseDist < 1.15) {
        const stackElev = clampElevation(sElev + WALL_HEIGHT);
        if (!isSocketOccupied(sDir, stackElev, s.rotationY, kind, existing, planetRadius)) {
          const scoreBonus = elevationOffset >= WALL_HEIGHT - 0.6 ? -0.9 : 0.35;
          candidates.push({
            dir: sDir,
            rotationY: normalizeAngle(s.rotationY),
            elevation: stackElev,
            label: `Stacked · Lv.${getStoryLevel(stackElev)} (+${stackElev.toFixed(1)}m)`,
            anchorDir: sDir,
            anchorElevation: sElev,
            anchorKind: s.kind,
            dist: baseDist,
            score: baseDist + scoreBonus,
          });
        }
      }
    }

    // 4. ROOF PANEL auto-lock directly over Deck Floor or adjacent Roof Panel
    if (kind === 'roof_panel' && (s.kind === 'floor_tile' || s.kind === 'roof_panel')) {
      if (s.kind === 'floor_tile') {
        const elev = autoLevel ? clampElevation(sElev + elevationOffset) : clampElevation(elevationOffset);
        if (baseDist <= snapRadius && !isSocketOccupied(sDir, elev, s.rotationY, kind, existing, planetRadius)) {
          candidates.push({
            dir: sDir,
            rotationY: normalizeAngle(s.rotationY),
            elevation: clampElevation(elev),
            label: elev > 0.5 ? `Roof cap · Lv.${getStoryLevel(elev)}` : 'Roof cap locked',
            anchorDir: sDir,
            anchorElevation: sElev,
            anchorKind: s.kind,
            dist: baseDist,
            score: baseDist * 0.85,
          });
        }
      }
      if (s.kind === 'roof_panel') {
        for (const n of FLOOR_NEIGHBORS) {
          const cDir = offsetOnSphere(sDir, s.rotationY, n.dx, n.dz, planetRadius);
          const d = surfaceArcDist(normRaw, cDir, planetRadius);
          if (d > snapRadius) continue;
          const elev = autoLevel ? clampElevation(sElev + elevationOffset) : clampElevation(elevationOffset);
          if (isSocketOccupied(cDir, elev, s.rotationY, kind, existing, planetRadius)) continue;
          candidates.push({
            dir: cDir,
            rotationY: normalizeAngle(s.rotationY),
            elevation: clampElevation(elev),
            label: `Roof seam · ${n.label}`,
            anchorDir: sDir,
            anchorElevation: sElev,
            anchorKind: s.kind,
            dist: d,
            score: d,
          });
        }
      }
    }

    // 5. ENTRY RAMP docks flush to Deck Floor outer edge
    if (kind === 'ramp_stair' && s.kind === 'floor_tile') {
      for (const re of RAMP_EDGES) {
        const cDir = offsetOnSphere(sDir, s.rotationY, re.dx, re.dz, planetRadius);
        const d = surfaceArcDist(normRaw, cDir, planetRadius);
        if (d > snapRadius) continue;
        const cRot = normalizeAngle(s.rotationY + re.rotOffset);
        const elev = autoLevel ? clampElevation(sElev + elevationOffset) : clampElevation(elevationOffset);
        if (isSocketOccupied(cDir, elev, cRot, kind, existing, planetRadius)) continue;
        candidates.push({
          dir: cDir,
          rotationY: cRot,
          elevation: clampElevation(elev),
          label: `Docked · ${re.label}`,
          anchorDir: sDir,
          anchorElevation: sElev,
          anchorKind: s.kind,
          dist: d,
          score: d * 0.9,
        });
      }
    }

    // 6. INTERIOR DECOR & PROTECTION auto-seats flush on top of Deck/Lounge Floor slab
    if (isDecorOrInteriorKind(kind) && isFloorKind(s.kind)) {
      if (baseDist <= HALF_PANEL + 0.35) {
        const seatElev = clampElevation(sElev + (autoLevel ? FLOOR_THICKNESS : elevationOffset + FLOOR_THICKNESS));
        candidates.push({
          dir: normRaw,
          rotationY: normalizeAngle(s.rotationY + Math.round((manualRotY - s.rotationY) / (Math.PI / 2)) * (Math.PI / 2)),
          elevation: seatElev,
          label: 'Seated on Deck Floor',
          anchorDir: sDir,
          anchorElevation: sElev,
          anchorKind: s.kind,
          dist: baseDist,
          score: baseDist,
        });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.score - b.score);
    const best = candidates[0];
    return {
      dir: best.dir,
      rotationY: best.rotationY,
      elevation: best.elevation,
      snapped: true,
      snapLabel: best.label,
      anchorDir: best.anchorDir,
      anchorElevation: best.anchorElevation,
      anchorKind: best.anchorKind,
      duplicateBlocked: false,
      storyLevel: getStoryLevel(best.elevation),
    };
  }

  const blocked = isSocketOccupied(normRaw, baseElevation, manualRotY, kind, existing, planetRadius);
  return {
    dir: normRaw,
    rotationY: normalizeAngle(manualRotY),
    elevation: baseElevation,
    snapped: false,
    snapLabel: blocked ? 'Socket occupied' : baseElevation !== 0 ? `Free · ${baseElevation >= 0 ? '+' : ''}${baseElevation.toFixed(1)}m` : 'Free placement',
    anchorDir: null,
    anchorElevation: 0,
    anchorKind: null,
    duplicateBlocked: blocked,
    storyLevel: getStoryLevel(baseElevation),
  };
}

// Finds the single best open socket for a specific structure kind near the player/aim direction.
function findBestOpenAutoSlot(
  kind: StructureKind,
  focusDir: Vec3Tuple,
  existing: PlacedStructure[],
  planetRadius: number
): AutoBuildAction | null {
  const floors = existing.filter((s) => s.kind === 'floor_tile');
  const normFocus = normalizeVec3(focusDir);

  if (floors.length === 0) {
    if (kind === 'floor_tile') {
      return {
        kind: 'floor_tile',
        dir: normFocus,
        rotationY: 0,
        elevation: 0,
        label: 'Starter Deck Floor',
        anchorDir: null,
      };
    }
    return null;
  }

  let best: { action: AutoBuildAction; dist: number } | null = null;

  for (const f of floors) {
    const fDir = getStructureUnitDir(f, planetRadius);
    const fElev = f.elevation ?? 0;
    const fDist = surfaceArcDist(normFocus, fDir, planetRadius);
    if (fDist > 26) continue;

    if (isWallKind(kind)) {
      for (const edge of CARDINAL_EDGES) {
        const cDir = offsetOnSphere(fDir, f.rotationY, edge.dx, edge.dz, planetRadius);
        const cRot = normalizeAngle(f.rotationY + edge.rotOffset);
        if (isSocketOccupied(cDir, fElev, cRot, kind, existing, planetRadius)) continue;
        // Also ignore edges shared with an adjacent floor tile (interior wall gap)
        const outsideCheck = offsetOnSphere(fDir, f.rotationY, edge.dx * 2, edge.dz * 2, planetRadius);
        const hasNeighborFloor = floors.some(
          (o) =>
            o.id !== f.id &&
            Math.abs((o.elevation ?? 0) - fElev) < 0.7 &&
            surfaceArcDist(outsideCheck, getStructureUnitDir(o, planetRadius), planetRadius) < 1.35
        );
        if (hasNeighborFloor) continue;
        const d = surfaceArcDist(normFocus, cDir, planetRadius);
        if (!best || d < best.dist) {
          best = {
            dist: d,
            action: {
              kind,
              dir: cDir,
              rotationY: cRot,
              elevation: fElev,
              label: `${BASE_PART_SPECS[kind].name} · ${edge.label}`,
              anchorDir: fDir,
            },
          };
        }
      }
    } else if (kind === 'roof_panel') {
      if (!isSocketOccupied(fDir, fElev, f.rotationY, 'roof_panel', existing, planetRadius)) {
        if (!best || fDist < best.dist) {
          best = {
            dist: fDist,
            action: {
              kind: 'roof_panel',
              dir: fDir,
              rotationY: normalizeAngle(f.rotationY),
              elevation: fElev,
              label: 'Roof Panel · Cap Deck',
              anchorDir: fDir,
            },
          };
        }
      }
    } else if (kind === 'floor_tile') {
      for (const n of FLOOR_NEIGHBORS) {
        const cDir = offsetOnSphere(fDir, f.rotationY, n.dx, n.dz, planetRadius);
        if (isSocketOccupied(cDir, fElev, f.rotationY, 'floor_tile', existing, planetRadius)) continue;
        const d = surfaceArcDist(normFocus, cDir, planetRadius);
        if (!best || d < best.dist) {
          best = {
            dist: d,
            action: {
              kind: 'floor_tile',
              dir: cDir,
              rotationY: normalizeAngle(f.rotationY),
              elevation: fElev,
              label: `Deck Floor · ${n.label}`,
              anchorDir: fDir,
            },
          };
        }
      }
    } else if (kind === 'ramp_stair') {
      for (const re of RAMP_EDGES) {
        const cDir = offsetOnSphere(fDir, f.rotationY, re.dx, re.dz, planetRadius);
        const cRot = normalizeAngle(f.rotationY + re.rotOffset);
        if (isSocketOccupied(cDir, fElev, cRot, 'ramp_stair', existing, planetRadius)) continue;
        const d = surfaceArcDist(normFocus, cDir, planetRadius);
        if (!best || d < best.dist) {
          best = {
            dist: d,
            action: {
              kind: 'ramp_stair',
              dir: cDir,
              rotationY: cRot,
              elevation: fElev,
              label: `Entry Ramp · ${re.label}`,
              anchorDir: fDir,
            },
          };
        }
      }
    } else if (isDecorOrInteriorKind(kind)) {
      const slotOffset =
        kind === 'gear_locker'
          ? { dx: -0.95, dz: -0.95 }
          : kind === 'o2_scrubber'
          ? { dx: 0.95, dz: -0.95 }
          : kind === 'med_pod'
          ? { dx: 0.85, dz: 0.55 }
          : kind === 'decor_bed'
          ? { dx: -0.85, dz: 0.6 }
          : { dx: 0, dz: 0 };
      const cDir = offsetOnSphere(fDir, f.rotationY, slotOffset.dx, slotOffset.dz, planetRadius);
      const seatElev = clampElevation(fElev + FLOOR_THICKNESS);
      if (isSocketOccupied(cDir, seatElev, f.rotationY, kind, existing, planetRadius)) continue;
      if (!best || fDist < best.dist) {
        best = {
          dist: fDist,
          action: {
            kind,
            dir: cDir,
            rotationY: normalizeAngle(f.rotationY),
            elevation: seatElev,
            label: `${BASE_PART_SPECS[kind].name} · Interior`,
            anchorDir: fDir,
          },
        };
      }
    }
  }

  return best ? best.action : null;
}

// Analyzes the player's current planetary home and suggests the smartest next parts to snap & build!
export function suggestNextBuildParts(
  focusDir: Vec3Tuple,
  existing: PlacedStructure[],
  resources: ResourceBag,
  powerOnline: boolean,
  planetRadius = PLANET_RADIUS
): BuildSuggestion[] {
  const floors = existing.filter((s) => s.kind === 'floor_tile');
  const walls = existing.filter((s) => isWallKind(s.kind));
  const doors = existing.filter((s) => s.kind === 'wall_door');
  const roofs = existing.filter((s) => s.kind === 'roof_panel');
  const hasShelterCore = existing.some((s) => s.kind === 'shelter_core');
  const hasLocker = existing.some((s) => s.kind === 'gear_locker');
  const hasO2 = existing.some((s) => s.kind === 'o2_scrubber');
  const hasBed = existing.some((s) => s.kind === 'decor_bed' || s.kind === 'med_pod');

  const suggestions: BuildSuggestion[] = [];
  const push = (
    kind: StructureKind,
    reason: string,
    badge: BuildSuggestion['badge'],
    priority: number
  ) => {
    const bp = getStructureBlueprint(kind);
    suggestions.push({
      kind,
      name: bp.name,
      reason,
      badge,
      priority,
      affordable: canAffordStructure(kind, resources),
      autoAction: findBestOpenAutoSlot(kind, focusDir, existing, planetRadius),
    });
  };

  if (!powerOnline) {
    push('solar_array', 'Restore grid power (+12 kW)', 'POWER', 110);
  }

  if (floors.length === 0) {
    push('floor_tile', 'Start leveled home foundation', 'EXPAND', 100);
    push('hab_dome', 'Quick instant pressurized shelter', 'SHELTER', 88);
    push('solar_array', 'Add surplus base power (+12 kW)', 'POWER', 72);
  } else {
    // Count open perimeter wall slots
    const wallAction = findBestOpenAutoSlot('wall_solid', focusDir, existing, planetRadius);
    const doorAction = findBestOpenAutoSlot('wall_door', focusDir, existing, planetRadius);
    const roofAction = findBestOpenAutoSlot('roof_panel', focusDir, existing, planetRadius);

    if (doors.length === 0 && doorAction) {
      push('wall_door', 'Add sealing entry doorway', 'SEAL', 98);
    }
    if (wallAction && walls.length < floors.length * 4) {
      push('wall_solid', 'Enclose next open deck edge', 'LOCK', 94);
      push('wall_window', 'Panoramic storm-glass wall', 'LOCK', 86);
    }
    if (roofAction && walls.length >= 2 && roofs.length < floors.length) {
      push('roof_panel', 'Cap roof to seal weather out', 'SEAL', 96);
    }
    if (!hasShelterCore) {
      push('shelter_core', 'Pressurize entire home perimeter', 'SHELTER', 85);
    }
    if (!hasLocker) {
      push('gear_locker', 'Protect cargo (+30 capacity)', 'SHELTER', 80);
    }
    if (!hasO2) {
      push('o2_scrubber', 'Auto-refill O₂ & flush toxins', 'SHELTER', 76);
    }
    if (!hasBed) {
      push('decor_bed', 'Rest station for stamina & sleep', 'COMFORT', 70);
    }
    push('floor_tile', 'Expand adjacent deck foundation', 'EXPAND', 64);
  }

  return suggestions.sort((a, b) => b.priority - a.priority).slice(0, 4);
}

// One-click auto-placement helper: returns the top affordable auto-locked socket action near the player.
export function computeAutoBuildAction(
  focusDir: Vec3Tuple,
  existing: PlacedStructure[],
  resources: ResourceBag,
  powerOnline: boolean,
  preferredKind?: StructureKind,
  planetRadius = PLANET_RADIUS
): AutoBuildAction | null {
  if (preferredKind && canAffordStructure(preferredKind, resources)) {
    const direct = findBestOpenAutoSlot(preferredKind, focusDir, existing, planetRadius);
    if (direct) return direct;
  }
  const ranked = suggestNextBuildParts(focusDir, existing, resources, powerOnline, planetRadius);
  for (const s of ranked) {
    if (s.affordable && s.autoAction) {
      return s.autoAction;
    }
  }
  return null;
}
