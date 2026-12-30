// Declarative Shipbuilding & Building-Block DSL ("AetherScript")
// Players can edit text blocks in the Kernel drawer to customize structural accents on AETHER-01.

export type BlockKind =
  | 'hull_fin'
  | 'cargo_pod'
  | 'beacon'
  | 'solar_vane'
  | 'shield_coil'
  | 'sensor_dish'
  // Parts unlocked by upgrade tiers (roadmap item 11).
  | 'reactor'
  | 'fuel_tank'
  | 'mining_rig'
  | 'thruster';

export interface ShipBlockNode {
  kind: BlockKind;
  x: number;
  y: number;
  z: number;
  scale: number;
  color: string;
}

export const DEFAULT_SHIP_BLUEPRINT = `# AIM Cosmos Ship Building-Block DSL
# Syntax: <part> <x> <y> <z> <scale> <#hexcolor>
# Each part has mass, power and a job. See the Ship DSL tab for what each one does.
hull_fin -2.2 0.3 -1.2 1.0 #334155
hull_fin 2.2 0.3 -1.2 1.0 #334155
cargo_pod -1.5 -0.35 0.6 0.9 #d97706
cargo_pod 1.5 -0.35 0.6 0.9 #d97706
solar_vane -2.9 0.7 -0.2 1.1 #0284c7
solar_vane 2.9 0.7 -0.2 1.1 #0284c7
shield_coil 0.0 1.45 -0.9 0.85 #38bdf8
sensor_dish 0.0 1.65 1.3 0.75 #f59e0b
beacon -2.6 0.55 -2.2 0.6 #22d3ee
beacon 2.6 0.55 -2.2 0.6 #22d3ee`;

const ALLOWED_KINDS = new Set<BlockKind>([
  'hull_fin',
  'cargo_pod',
  'beacon',
  'solar_vane',
  'shield_coil',
  'sensor_dish',
  'reactor',
  'fuel_tank',
  'mining_rig',
  'thruster',
]);

export function parseShipBlueprint(source: string): { blocks: ShipBlockNode[]; errors: string[] } {
  const blocks: ShipBlockNode[] = [];
  const errors: string[] = [];
  const lines = source.split('\n');

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const parts = line.split(/\s+/);
    const kind = parts[0] as BlockKind;
    if (!ALLOWED_KINDS.has(kind)) {
      errors.push(`Line ${idx + 1}: Unknown block "${parts[0]}"`);
      return;
    }
    const x = Number(parts[1] ?? 0);
    const y = Number(parts[2] ?? 0);
    const z = Number(parts[3] ?? 0);
    const scale = Math.min(2.2, Math.max(0.3, Number(parts[4] ?? 1)));
    const colorRaw = parts[5] ?? '#94a3b8';
    const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : '#94a3b8';
    if (![x, y, z, scale].every(Number.isFinite)) {
      errors.push(`Line ${idx + 1}: Invalid numeric transform`);
      return;
    }
    blocks.push({
      kind,
      x: Math.max(-5, Math.min(5, x)),
      y: Math.max(-2, Math.min(4, y)),
      z: Math.max(-5, Math.min(5, z)),
      scale,
      color,
    });
  });

  return { blocks: blocks.slice(0, 24), errors };
}
