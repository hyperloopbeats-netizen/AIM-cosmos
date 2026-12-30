import * as THREE from 'three';
import type { StructureKind } from '../game/types';

// Builds composite multi-part 3D outpost, modular home, shelter, decoration, and mining rig structures grounded at y = 0.
export function createStructureMesh(kind: StructureKind, ghost = false): THREE.Group {
  const g = new THREE.Group();
  g.name = `structure_${kind}`;

  const whiteHull = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.52 });
  const warmPanel = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.58, metalness: 0.25 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.82 });
  const slateDeck = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.48 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.34, metalness: 0.88 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.9, metalness: 0.05 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.92, metalness: 0.04 });
  const blueGlass = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.12,
    transparent: true,
    opacity: 0.56,
    clearcoat: 1,
  });
  const greenBio = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 0.48,
    roughness: 0.5,
  });
  const solarBlue = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.22, metalness: 0.88 });
  const amberGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const warmLight = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  switch (kind) {
    // === MODULAR HOME PARTS ===
    case 'floor_tile': {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.24, 3.86), slateDeck);
      slab.position.y = 0.12;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.08, 3.92), darkMetal);
      trim.position.y = 0.2;
      const seamX = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.04, 0.08), brass);
      seamX.position.y = 0.25;
      const seamZ = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 3.8), brass);
      seamZ.position.y = 0.25;
      // Foundation skirt & corner leveling piers anchor flat floors seamlessly onto curved planet surfaces!
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.85, 3.7), darkMetal);
      skirt.position.y = -0.42;
      g.add(slab, trim, seamX, seamZ, skirt);
      [
        [-1.72, -1.72],
        [1.72, -1.72],
        [-1.72, 1.72],
        [1.72, 1.72],
      ].forEach(([px, pz]) => {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.45, 6), slateDeck);
        pier.position.set(px, -0.72, pz);
        g.add(pier);
      });
      break;
    }
    case 'floor_carpet': {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.24, 3.86), slateDeck);
      slab.position.y = 0.12;
      const weave = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.06, 3.55), rugMat);
      weave.position.y = 0.26;
      const border = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.04, 3.84), brass);
      border.position.y = 0.24;
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.85, 3.7), darkMetal);
      skirt.position.y = -0.42;
      g.add(slab, weave, border, skirt);
      break;
    }
    case 'wall_arch': {
      [-1.42, 1.42].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.9, 0.32), whiteHull);
        pillar.position.set(px, 1.45, 0);
        g.add(pillar);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.65, 0.34), darkMetal);
      lintel.position.y = 2.58;
      const accent = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.38), cyanGlow);
      accent.position.y = 2.26;
      g.add(lintel, accent);
      break;
    }
    case 'wall_solid': {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.9, 0.28), whiteHull);
      wall.position.y = 1.45;
      const baseboard = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.34, 0.34), darkMetal);
      baseboard.position.y = 0.17;
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.24, 0.34), darkMetal);
      topBeam.position.y = 2.86;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.12, 0.31), brass);
      stripe.position.y = 1.65;
      g.add(wall, baseboard, topBeam, stripe);
      break;
    }
    case 'wall_window': {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.95, 0.28), whiteHull);
      lower.position.y = 0.475;
      const header = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.55, 0.28), darkMetal);
      header.position.y = 2.68;
      [-1.72, 1.72].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.6, 0.32), darkMetal);
        post.position.set(px, 1.7, 0);
        g.add(post);
      });
      const glass = new THREE.Mesh(new THREE.BoxGeometry(3.02, 1.48, 0.08), blueGlass);
      glass.position.y = 1.68;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.16), brass);
      mullion.position.y = 1.68;
      g.add(lower, header, glass, mullion);
      break;
    }
    case 'wall_door': {
      [-1.32, 1.32].forEach((px) => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.9, 0.3), whiteHull);
        side.position.set(px, 1.45, 0);
        g.add(side);
      });
      const header = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.34), darkMetal);
      header.position.y = 2.54;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.38), amberGlow);
      lintel.position.y = 2.2;
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.18, 0.16), slateDeck);
      doorLeaf.position.set(0, 1.09, 0);
      doorLeaf.userData.doorLeaf = true;
      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.2), blueGlass);
      doorGlass.position.set(0, 0.35, 0);
      doorLeaf.add(doorGlass);
      const lockLight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.22), cyanGlow);
      lockLight.position.set(0.45, 0.05, 0);
      doorLeaf.add(lockLight);
      g.add(header, lintel, doorLeaf);
      break;
    }
    case 'roof_panel': {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 4.0), darkMetal);
      cap.position.y = 3.04;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 3.4), whiteHull);
      crown.position.y = 3.24;
      const skylight = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 1.55), blueGlass);
      skylight.position.y = 3.28;
      // Corner corner support pins for clear visual grounding when placed standalone
      [
        [-1.82, -1.82],
        [1.82, -1.82],
        [-1.82, 1.82],
        [1.82, 1.82],
      ].forEach(([cx, cz]) => {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.04, 6), slateDeck);
        pin.position.set(cx, 1.52, cz);
        g.add(pin);
      });
      g.add(cap, crown, skylight);
      break;
    }
    case 'ramp_stair': {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 2.8), slateDeck);
      ramp.position.set(0, 0.42, 0);
      ramp.rotation.x = 0.28;
      [-1.06, 1.06].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 2.85), amberGlow);
        rail.position.set(rx, 0.56, 0);
        rail.rotation.x = 0.28;
        g.add(rail);
      });
      g.add(ramp);
      break;
    }

    // === PROTECTION & GEAR SYSTEMS ===
    case 'shelter_core': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 0.35, 8), darkMetal);
      base.position.y = 0.175;
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.1, 10), whiteHull);
      pylon.position.y = 1.4;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 1), cyanGlow);
      orb.position.y = 2.85;
      orb.userData.spin = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 22), cyanGlow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 2.1;
      ring.userData.spin = true;
      g.add(base, pylon, orb, ring);
      break;
    }
    case 'gear_locker': {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.25, 0.85), darkMetal);
      cab.position.y = 1.125;
      const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.98, 0.08), whiteHull);
      doorL.position.set(-0.4, 1.12, 0.45);
      const doorR = doorL.clone();
      doorR.position.x = 0.4;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), amberGlow);
      lock.position.set(0, 1.15, 0.5);
      g.add(cab, doorL, doorR, lock);
      break;
    }
    case 'o2_scrubber': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.1), darkMetal);
      base.position.y = 0.2;
      [-0.32, 0.32].forEach((tx) => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.75, 12), cyanGlow);
        tank.position.set(tx, 1.25, 0);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12), brass);
        cap.position.set(tx, 2.15, 0);
        g.add(tank, cap);
      });
      const fan = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.45, 0.3), slateDeck);
      fan.position.set(0, 2.0, 0.42);
      g.add(base, fan);
      break;
    }
    case 'med_pod': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.62, 2.35), whiteHull);
      base.position.y = 0.31;
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 2.1), new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.7 }));
      mattress.position.y = 0.68;
      const hood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 1.9, 12, 1, false, 0, Math.PI),
        blueGlass
      );
      hood.rotation.z = Math.PI / 2;
      hood.rotation.y = Math.PI / 2;
      hood.position.set(0, 0.75, -0.05);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.12), greenBio);
      cross.position.set(0, 1.5, -0.8);
      g.add(base, mattress, hood, cross);
      break;
    }

    // === INTERIOR DECORATIONS ===
    case 'decor_lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 10), darkMetal);
      base.position.y = 0.07;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.0, 8), brass);
      pole.position.y = 1.07;
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.36, 12), warmLight);
      shade.position.y = 2.05;
      g.add(base, pole, shade);
      break;
    }
    case 'decor_table': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.95), warmPanel);
      top.position.y = 0.85;
      [-0.82, 0.82].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.78), darkMetal);
        leg.position.set(lx, 0.41, 0);
        g.add(leg);
      });
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.08), cyanGlow);
      monitor.position.set(0, 1.24, -0.22);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), fabric);
      seat.position.set(0, 0.52, 0.88);
      const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.46, 8), darkMetal);
      chairStem.position.set(0, 0.23, 0.88);
      g.add(top, monitor, seat, chairStem);
      break;
    }
    case 'decor_bed': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.36, 2.25), darkMetal);
      frame.position.y = 0.18;
      const mat = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 2.1), fabric);
      mat.position.y = 0.44;
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 0.42), whiteHull);
      pillow.position.set(0, 0.62, -0.75);
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.92, 0.16), brass);
      headboard.position.set(0, 0.48, -1.08);
      g.add(frame, mat, pillow, headboard);
      break;
    }
    case 'decor_plant': {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.56, 10), darkMetal);
      pot.position.y = 0.28;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 6), slateDeck);
      stem.position.y = 0.72;
      const leaf1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), greenBio);
      leaf1.position.y = 1.25;
      const leaf2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), greenBio);
      leaf2.position.set(0.28, 0.98, 0.18);
      g.add(pot, stem, leaf1, leaf2);
      break;
    }
    case 'decor_rug': {
      const mat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 1.9), rugMat);
      mat.position.y = 0.26;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.03, 2.02), brass);
      trim.position.y = 0.245;
      g.add(trim, mat);
      break;
    }
    case 'decor_flag': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.22, 8), darkMetal);
      base.position.y = 0.11;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.8, 8), brass);
      pole.position.y = 1.95;
      const banner = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.85, 0.06), amberGlow);
      banner.position.set(0.68, 3.32, 0);
      g.add(base, pole, banner);
      break;
    }

    // === OUTPOST & MINING OPERATIONS ===
    case 'hab_dome': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.95, 0.55, 16), darkMetal);
      base.position.y = 0.275;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.45, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        whiteHull
      );
      dome.position.y = 0.5;
      const airlock = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.65, 1.1), darkMetal);
      airlock.position.set(0, 0.82, 2.45);
      const doorLight = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.12), amberGlow);
      doorLight.position.set(0, 1.62, 3.0);
      const skylight = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), blueGlass);
      skylight.position.y = 2.28;
      g.add(base, dome, airlock, doorLight, skylight);
      break;
    }
    case 'solar_array': {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 0.35, 10), darkMetal);
      plinth.position.y = 0.175;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.6, 10), brass);
      pole.position.y = 1.5;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 2.0), solarBlue);
      panel.position.y = 2.75;
      panel.rotation.x = 0.38;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.06, 2.16), darkMetal);
      frame.position.y = 2.72;
      frame.rotation.x = 0.38;
      g.add(plinth, pole, frame, panel);
      break;
    }
    case 'mining_beacon': {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 0.32, 8), darkMetal);
      pad.position.y = 0.16;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 2.3, 8), brass);
      body.position.y = 1.4;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.8, 8), darkMetal);
      mast.position.y = 3.2;
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), amberGlow);
      beacon.position.y = 4.25;
      beacon.userData.spin = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 20), amberGlow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.1;
      g.add(pad, body, mast, beacon, ring);
      break;
    }
    case 'auto_drill': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 0.45, 8), darkMetal);
      base.position.y = 0.225;
      [-1.1, 1.1].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 0.35), brass);
        leg.position.set(lx, 1.85, 0);
        g.add(leg);
      });
      const gantry = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.55, 1.2), slateDeck);
      gantry.position.y = 3.55;
      const bit = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.9, 8), amberGlow);
      bit.rotation.x = Math.PI;
      bit.position.y = 1.85;
      bit.userData.spin = true;
      const hopper = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 1.0), whiteHull);
      hopper.position.set(1.4, 0.95, 0.85);
      g.add(base, gantry, bit, hopper);
      break;
    }
    case 'orbital_uplink': {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.42, 10), darkMetal);
      pad.position.y = 0.21;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.62, 2.6, 10), whiteHull);
      tower.position.y = 1.65;
      const dishGroup = new THREE.Group();
      dishGroup.position.y = 3.15;
      dishGroup.userData.spin = true;
      const dish = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.85, 18, 1, true), whiteHull);
      dish.rotation.x = Math.PI * 0.72;
      const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), cyanGlow);
      emitter.position.set(0, 0.55, 0.45);
      dishGroup.add(dish, emitter);
      g.add(pad, tower, dishGroup);
      break;
    }
    case 'landing_pad': {
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4.15, 0.24, 8), darkMetal);
      slab.position.y = 0.12;
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.95, 32), amberGlow);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.26;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.65, 8), brass);
        post.position.set(Math.cos(a) * 3.55, 0.38, Math.sin(a) * 3.55);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), amberGlow);
        lamp.position.set(Math.cos(a) * 3.55, 0.76, Math.sin(a) * 3.55);
        g.add(post, lamp);
      }
      g.add(slab, ring);
      break;
    }
    case 'bio_planter': {
      const tub = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 2.0), darkMetal);
      tub.position.y = 0.35;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.12, 2.12), brass);
      trim.position.y = 0.72;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 1.8), blueGlass);
      canopy.position.y = 1.4;
      for (let i = -1; i <= 1; i++) {
        const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), greenBio);
        plant.position.set(i * 0.72, 1.12, 0);
        g.add(plant);
      }
      g.add(tub, trim, canopy);
      break;
    }
    case 'defense_turret': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.55, 8), darkMetal);
      base.position.y = 0.275;
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.25, 10), whiteHull);
      pedestal.position.y = 1.1;
      const head = new THREE.Group();
      head.position.y = 1.95;
      head.userData.spin = true;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.55, 1.18), darkMetal);
      const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.45, 8), brass);
      barrelL.rotation.x = Math.PI / 2;
      barrelL.position.set(-0.26, 0.05, 0.88);
      const barrelR = barrelL.clone();
      barrelR.position.x = 0.26;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
      eye.position.set(0, 0.08, 0.6);
      head.add(housing, barrelL, barrelR, eye);
      g.add(base, pedestal, head);
      break;
    }
    // === NEW INDOOR FURNITURE ===
    case 'decor_sofa': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.92), darkMetal);
      base.position.y = 0.21;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 0.8), fabric);
      cushion.position.set(0, 0.5, 0.04);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.65, 0.22), fabric);
      back.position.set(0, 0.82, -0.34);
      [-0.98, 0.98].forEach((ax) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 0.88), warmPanel);
        arm.position.set(ax, 0.62, 0);
        g.add(arm);
      });
      g.add(base, cushion, back);
      break;
    }
    case 'decor_shelf': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.2, 0.48), darkMetal);
      frame.position.y = 1.1;
      [0.55, 1.15, 1.72].forEach((sy) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.46), brass);
        shelf.position.set(0, sy, 0.03);
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.34), sy === 1.15 ? cyanGlow : whiteHull);
        crate.position.set(sy === 1.15 ? 0.3 : -0.32, sy + 0.21, 0.04);
        g.add(shelf, crate);
      });
      g.add(frame);
      break;
    }
    case 'decor_screen': {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.95, 0.32), darkMetal);
      stand.position.y = 0.475;
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.15, 0.1), darkMetal);
      bezel.position.y = 1.48;
      const display = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.96, 0.12), cyanGlow);
      display.position.y = 1.48;
      g.add(stand, bezel, display);
      break;
    }
    case 'decor_counter': {
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.92, 0.78), whiteHull);
      cabinet.position.y = 0.46;
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.1, 0.86), darkMetal);
      top.position.y = 0.96;
      const sink = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.48), slateDeck);
      sink.position.set(-0.45, 1.01, 0);
      const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 6), brass);
      faucet.position.set(-0.45, 1.15, -0.2);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.22, 8), amberGlow);
      pot.position.set(0.55, 1.12, 0);
      g.add(cabinet, top, sink, faucet, pot);
      break;
    }
    // === PLANETARY & GALACTIC LINK BUILDS ===
    case 'base_beacon': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 0.38, 8), darkMetal);
      base.position.y = 0.19;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 3.2, 8), whiteHull);
      mast.position.y = 1.95;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), amberGlow);
      orb.position.y = 3.75;
      orb.userData.spin = true;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.32, 16, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 11.5;
      g.add(base, mast, orb, beam);
      break;
    }
    case 'warp_gate': {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 2.2), darkMetal);
      plinth.position.y = 0.225;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.28, 10, 28),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 })
      );
      ring.position.y = 2.65;
      const portal = new THREE.Mesh(
        new THREE.CircleGeometry(2.05, 28),
        new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
      );
      portal.position.y = 2.65;
      const inner = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xd8b4fe })
      );
      inner.position.y = 2.65;
      inner.userData.spin = true;
      g.add(plinth, ring, portal, inner);
      break;
    }
    case 'subspace_relay': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.75, 0.5, 8), darkMetal);
      base.position.y = 0.25;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.55, 4.4, 8), whiteHull);
      spire.position.y = 2.7;
      const dish = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.65, 16, 1, true), solarBlue);
      dish.position.y = 4.6;
      dish.rotation.x = Math.PI;
      dish.userData.spin = true;
      const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.06, 8, 24), cyanGlow);
      pulseRing.rotation.x = Math.PI / 2;
      pulseRing.position.y = 3.4;
      pulseRing.userData.spin = true;
      g.add(base, spire, dish, pulseRing);
      break;
    }
    case 'star_harvester': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 0.55, 8), darkMetal);
      base.position.y = 0.275;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.78, 3.6, 10), brass);
      core.position.y = 2.3;
      const wings = new THREE.Group();
      wings.position.y = 3.4;
      wings.userData.spin = true;
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.85), solarBlue);
        panel.position.set(Math.cos(angle) * 1.9, 0, Math.sin(angle) * 1.9);
        panel.rotation.y = -angle;
        wings.add(panel);
      }
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), warmLight);
      crown.position.y = 4.35;
      g.add(base, core, wings, crown);
      break;
    }
    case 'colony_nexus': {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.45, 12), darkMetal);
      pad.position.y = 0.225;
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.2, 4.2, 8), whiteHull);
      pylon.position.y = 2.55;
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.12, 8, 28), cyanGlow);
      ringA.position.y = 3.4;
      ringA.userData.spin = true;
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.1, 8, 24), amberGlow);
      ringB.rotation.x = Math.PI / 2;
      ringB.position.y = 4.55;
      ringB.userData.spin = true;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), cyanGlow);
      gem.position.y = 5.1;
      gem.userData.spin = true;
      g.add(pad, pylon, ringA, ringB, gem);
      break;
    }
    default: {
      // cargo_silo
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.35, 12), darkMetal);
      base.position.y = 0.175;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 3.2, 16), whiteHull);
      tank.position.y = 1.95;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), brass);
      cap.position.y = 3.55;
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.49, 0.08, 8, 22), new THREE.MeshBasicMaterial({ color: 0xa78bfa }));
      band.rotation.x = Math.PI / 2;
      band.position.y = 2.0;
      g.add(base, tank, cap, band);
      break;
    }
  }

  if (ghost) {
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.44,
      wireframe: true,
      depthWrite: false,
    });
    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.material = ghostMat;
      }
    });
  }

  return g;
}
