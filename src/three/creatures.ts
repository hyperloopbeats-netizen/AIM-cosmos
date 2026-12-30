import * as THREE from 'three';
import type { CreatureSpec } from '../game/combat';

export interface CreatureMeshHandle {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Mesh[];
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  flashTimer: number;
  animate: (elapsed: number, moving: boolean, hpRatio: number, dt: number) => void;
  hitFlash: () => void;
  dispose: () => void;
}

const AGGRESSION_RING_COLOR: Record<CreatureSpec['aggression'], number> = {
  passive: 0x4ade80,
  defensive: 0x38bdf8,
  territorial: 0xf59e0b,
  hostile: 0xf97316,
  apex: 0xf43f5e,
};

// Articulated procedural 3D meshes for Small, Medium, and Large alien creatures.
export function createCreatureMesh(spec: CreatureSpec): CreatureMeshHandle {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.bodyColor),
    roughness: 0.56,
    metalness: spec.tier === 'large' ? 0.35 : 0.14,
  });
  const accentColor = new THREE.Color(spec.accentColor);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: spec.aggression === 'apex' ? 0.95 : 0.5,
    roughness: 0.25,
    metalness: 0.4,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: spec.aggression === 'passive' ? 0xe0f2fe : AGGRESSION_RING_COLOR[spec.aggression],
  });

  const legs: THREE.Mesh[] = [];
  let hpHeight = 1.6;

  if (spec.tier === 'small') {
    // Small glowing skitterer / hopper
    hpHeight = 1.3;
    const carapace = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), bodyMat);
    carapace.scale.set(1.0, 0.72, 1.32);
    carapace.position.y = 0.42;
    body.add(carapace);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentMat);
    gem.position.set(0, 0.72, -0.08);
    body.add(gem);

    [-0.18, 0.18].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), eyeMat);
      eye.position.set(ex, 0.48, 0.46);
      body.add(eye);
    });

    const legGeo = new THREE.BoxGeometry(0.08, 0.36, 0.08);
    [
      [-0.36, 0.22], [0.36, 0.22],
      [-0.36, -0.22], [0.36, -0.22],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 0.18, lz);
      body.add(leg);
      legs.push(leg);
    });
  } else if (spec.tier === 'medium') {
    // Medium armored stalker / quadruped strider
    hpHeight = 2.45;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.65), bodyMat);
    torso.position.y = 1.05;
    body.add(torso);

    const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.65, 4), accentMat);
    dorsalFin.position.set(0, 1.55, -0.1);
    dorsalFin.rotation.x = -0.35;
    body.add(dorsalFin);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.52, 0.72), bodyMat);
    head.position.set(0, 1.28, 1.08);
    body.add(head);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 4), accentMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 1.2, 1.58);
    body.add(snout);

    [-0.22, 0.22].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), eyeMat);
      eye.position.set(ex, 1.38, 1.42);
      body.add(eye);
    });

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 5), bodyMat);
    tail.rotation.x = -Math.PI / 2.4;
    tail.position.set(0, 1.02, -1.2);
    body.add(tail);

    const legGeo = new THREE.BoxGeometry(0.22, 0.96, 0.24);
    [
      [-0.46, 0.58], [0.46, 0.58],
      [-0.46, -0.58], [0.46, -0.58],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 0.48, lz);
      body.add(leg);
      legs.push(leg);
    });
  } else {
    // Large towering Behemoth / Apex Colossus
    hpHeight = 4.9;
    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), bodyMat);
    chest.scale.set(1.12, 1.0, 1.35);
    chest.position.y = 2.45;
    body.add(chest);

    const armorCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), accentMat);
    armorCore.position.set(0, 2.75, 0.95);
    body.add(armorCore);

    // Shoulder spikes & crest
    [-1.25, 1.25].forEach((sx) => {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.35, 5), accentMat);
      spike.position.set(sx, 3.65, 0.25);
      spike.rotation.z = sx > 0 ? -0.4 : 0.4;
      body.add(spike);
    });

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 1.35), bodyMat);
    head.position.set(0, 3.25, 1.65);
    body.add(head);

    [-0.42, 0.42].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 5), accentMat);
      horn.position.set(hx, 3.9, 1.85);
      horn.rotation.x = 0.45;
      body.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), eyeMat);
      eye.position.set(hx, 3.3, 2.34);
      body.add(eye);
    });

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 6), bodyMat);
    tail.rotation.x = -Math.PI / 2.3;
    tail.position.set(0, 2.1, -2.35);
    body.add(tail);

    const legGeo = new THREE.BoxGeometry(0.56, 2.1, 0.62);
    [
      [-1.08, 0.85], [1.08, 0.85],
      [-1.08, -0.85], [1.08, -0.85],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 1.05, lz);
      body.add(leg);
      legs.push(leg);
    });
  }

  // Threat ring beneath creature showing aggression tier
  const ringRadius = spec.tier === 'large' ? 1.85 : spec.tier === 'medium' ? 1.05 : 0.56;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(ringRadius * 0.84, ringRadius, 18),
    new THREE.MeshBasicMaterial({
      color: AGGRESSION_RING_COLOR[spec.aggression],
      side: THREE.DoubleSide,
      transparent: true,
      opacity: spec.aggression === 'passive' ? 0.3 : 0.58,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  root.add(ring);

  // Overhead compact HP bar (visible when damaged or large/hostile)
  const barWidth = spec.tier === 'large' ? 2.4 : spec.tier === 'medium' ? 1.4 : 0.9;
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barWidth, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x05080f, side: THREE.DoubleSide })
  );
  hpBarBg.position.y = hpHeight;
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(barWidth - 0.06, 0.085),
    new THREE.MeshBasicMaterial({ color: AGGRESSION_RING_COLOR[spec.aggression], side: THREE.DoubleSide })
  );
  hpBarFill.position.set(0, hpHeight, 0.01);
  root.add(hpBarBg, hpBarFill);

  root.scale.setScalar(spec.scale);

  let flashTimer = 0;
  const handle: CreatureMeshHandle = {
    root,
    body,
    legs,
    hpBarBg,
    hpBarFill,
    flashTimer: 0,
    hitFlash: () => {
      flashTimer = 0.16;
      bodyMat.emissive.setHex(0xffffff);
      bodyMat.emissiveIntensity = 0.9;
    },
    animate: (elapsed, moving, hpRatio, dt) => {
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          bodyMat.emissive.setHex(0x000000);
          bodyMat.emissiveIntensity = 0;
        }
      }
      const freq = spec.tier === 'small' ? 11 : spec.tier === 'medium' ? 7 : 4.2;
      const amp = moving ? (spec.tier === 'small' ? 0.52 : 0.36) : 0.04;
      legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(elapsed * freq + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? 1.2 : 0)) * amp;
      });
      if (moving) {
        body.position.y = Math.abs(Math.sin(elapsed * freq)) * (spec.tier === 'small' ? 0.14 : 0.09);
      } else {
        body.position.y = Math.sin(elapsed * 2.2 + spec.id) * 0.04;
      }
      const clamped = Math.max(0.01, Math.min(1, hpRatio));
      hpBarFill.scale.x = clamped;
      hpBarFill.position.x = -((1 - clamped) * (barWidth - 0.06)) / 2;
      const showBar = clamped < 0.99 || spec.tier === 'large' || spec.aggression === 'apex';
      hpBarBg.visible = showBar;
      hpBarFill.visible = showBar;
    },
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m?.dispose();
        }
      });
    },
  };
  return handle;
}

export function createSupplyCrateMesh(variant = 0): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0x334155 : variant === 1 ? 0x1e3a5f : 0x3f3f46,
    roughness: 0.45,
    metalness: 0.65,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0xf59e0b : variant === 1 ? 0x38bdf8 : 0x4ade80,
    emissive: variant === 0 ? 0xd97706 : variant === 1 ? 0x0284c7 : 0x16a34a,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.7,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.78), baseMat);
  box.position.y = 0.36;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.84), baseMat);
  lid.position.y = 0.74;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 0.86), bandMat);
  stripe.position.y = 0.42;
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: variant === 0 ? 0xfbbf24 : variant === 1 ? 0x7dd3fc : 0x86efac })
  );
  beacon.position.y = 1.05;
  beacon.userData.spin = true;
  g.add(box, lid, stripe, beacon);
  return g;
}
