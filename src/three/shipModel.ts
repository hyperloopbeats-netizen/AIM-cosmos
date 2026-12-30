import * as THREE from 'three';
import type { UpgradeId } from '../game/types';
import type { ShipBlockNode } from '../game/shipDsl';
import { createHullPanelTexture } from './textures';

export interface ShipModelHandles {
  root: THREE.Group;
  dslGroup: THREE.Group;
  beaconRing: THREE.Mesh;
  updateUpgrades: (upgrades: Record<UpgradeId, number>) => void;
  updateDslBlocks: (blocks: ShipBlockNode[]) => void;
  animate: (elapsed: number) => void;
  dispose: () => void;
}

// Upgraded composite 25+ part personal starship/home "AETHER-01" grounded at bottom-center (landing feet at y = 0).
export function createAetherShipModel(anisotropy = 4): ShipModelHandles {
  const root = new THREE.Group();
  root.name = 'AETHER-01';

  const hullTex = createHullPanelTexture(anisotropy);
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hullTex,
    roughness: 0.34,
    metalness: 0.72,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1b2434,
    roughness: 0.56,
    metalness: 0.85,
  });
  const slateTrimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.76,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.9,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.58,
    clearcoat: 1.0,
  });
  const thrusterGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const thrusterCoreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const airlockGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const shieldGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });
  const portLightMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const starboardLightMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });

  // 1. Primary sculpted fuselage (ExtrudeGeometry with bevel)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.85, 0);
  hullShape.lineTo(1.85, 0);
  hullShape.lineTo(2.35, 0.8);
  hullShape.lineTo(1.55, 2.05);
  hullShape.lineTo(-1.55, 2.05);
  hullShape.lineTo(-2.35, 0.8);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 6.4,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.18,
    bevelThickness: 0.28,
  });
  hullGeo.translate(0, 0.92, -3.2);
  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Lower keel armor plate
  const keel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 5.8), darkMetalMat);
  keel.position.set(0, 0.78, -0.1);
  root.add(keel);

  // Lateral armor ribs for layered sci-fi silhouette
  [-2.25, 2.25].forEach((sx) => {
    const flank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.82, 4.9), slateTrimMat);
    flank.position.set(sx, 1.55, -0.4);
    root.add(flank);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 3.6), brassMat);
    stripe.position.set(sx, 1.55, -0.4);
    root.add(stripe);
  });

  // 2. Forward nose cone & intake chins (raised cleanly above front airlock doorway!)
  const noseGeo = new THREE.CylinderGeometry(0.52, 1.48, 2.2, 6);
  noseGeo.rotateX(Math.PI / 2);
  noseGeo.rotateZ(Math.PI / 6);
  const noseMesh = new THREE.Mesh(noseGeo, hullMat);
  noseMesh.position.set(0, 2.7, 3.35);
  noseMesh.scale.set(1.02, 0.56, 1.0);
  noseMesh.castShadow = true;
  root.add(noseMesh);

  // 3. Recessed cockpit interior + framed glass canopy
  const cockpitGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.45, 1.2),
    new THREE.MeshBasicMaterial({ color: 0x0c4a6e })
  );
  cockpitGlow.position.set(0, 2.85, 2.1);
  root.add(cockpitGlow);

  const canopyGeo = new THREE.SphereGeometry(1.22, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  canopyGeo.scale(1.18, 0.72, 1.88);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 2.82, 1.95);
  root.add(canopyMesh);

  // Canopy framing ribs
  [-0.58, 0.58].forEach((rx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 2.1), darkMetalMat);
    rib.position.set(rx, 3.12, 2.05);
    rib.rotation.x = 0.25;
    root.add(rib);
  });

  // 4. Swept delta wings with twin VTOL thruster pods & wingtip navigation lights
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(3.8, -1.65);
  wingShape.lineTo(3.8, -3.35);
  wingShape.lineTo(0, -3.8);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.06,
    bevelSegments: 1,
  });
  wingGeo.rotateX(Math.PI / 2);

  [-1, 1].forEach((dir) => {
    const wing = new THREE.Mesh(wingGeo, darkMetalMat);
    wing.scale.x = dir;
    wing.position.set(dir * 1.85, 1.85, 0.9);
    wing.rotation.z = -dir * 0.09;
    wing.castShadow = true;
    root.add(wing);

    // Wingtip stabilizer vertical fin
    const tipFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 1.65), slateTrimMat);
    tipFin.position.set(dir * 5.65, 2.1, -1.65);
    tipFin.rotation.z = dir * 0.22;
    root.add(tipFin);

    // Navigation strobe
    const strobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      dir < 0 ? portLightMat : starboardLightMat
    );
    strobe.position.set(dir * 5.75, 1.6, -1.2);
    root.add(strobe);

    // Under-wing VTOL thruster pod
    const vtol = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 0.58, 12), brassMat);
    vtol.position.set(dir * 3.85, 1.25, -1.15);
    root.add(vtol);
    const vtolGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12), thrusterGlowMat);
    vtolGlow.position.set(dir * 3.85, 0.94, -1.15);
    root.add(vtolGlow);
  });

  // 5. Twin rear engine nacelles + incandescent inner plasma cores
  const nacelleGeo = new THREE.CylinderGeometry(0.74, 0.92, 3.9, 18);
  nacelleGeo.rotateX(Math.PI / 2);
  const nozzleGeo = new THREE.CylinderGeometry(0.6, 0.45, 0.38, 16);
  nozzleGeo.rotateX(Math.PI / 2);

  const plumeMeshes: THREE.Mesh[] = [];
  const plumeGeo = new THREE.ConeGeometry(0.46, 2.2, 12);
  plumeGeo.rotateX(-Math.PI / 2);
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  [-2.25, 2.25].forEach((nx) => {
    const nac = new THREE.Mesh(nacelleGeo, darkMetalMat);
    nac.position.set(nx, 1.75, -2.7);
    nac.castShadow = true;
    root.add(nac);

    const trim1 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.08, 8, 22), brassMat);
    trim1.position.set(nx, 1.75, -4.35);
    root.add(trim1);

    const trim2 = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 22), slateTrimMat);
    trim2.position.set(nx, 1.75, -2.1);
    root.add(trim2);

    const nozzle = new THREE.Mesh(nozzleGeo, thrusterGlowMat);
    nozzle.position.set(nx, 1.75, -4.65);
    root.add(nozzle);

    const core = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), thrusterCoreMat);
    core.position.set(nx, 1.75, -4.85);
    core.rotation.y = Math.PI;
    root.add(core);

    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.set(nx, 1.75, -5.85);
    root.add(plume);
    plumeMeshes.push(plume);
  });

  // 6. Illuminated Airlock Doorway + Hydraulic Boarding Ramp touching y = 0
  const airlockFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.15, 0.45), darkMetalMat);
  airlockFrame.position.set(0, 1.48, 3.45);
  root.add(airlockFrame);

  const airlockPortal = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.72),
    new THREE.MeshBasicMaterial({ color: 0x0c2b45 })
  );
  airlockPortal.position.set(0, 1.42, 3.69);
  root.add(airlockPortal);

  // Subtle recessed interior deck glow lines inviting entry
  const bayFloorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 0.28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
  );
  bayFloorGlow.position.set(0, 0.78, 3.70);
  const bayMidStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.07),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.58 })
  );
  bayMidStrip.position.set(0, 1.45, 3.70);
  const bayTopGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.65 })
  );
  bayTopGlow.position.set(0, 2.1, 3.70);
  root.add(bayFloorGlow, bayMidStrip, bayTopGlow);

  // Warm illuminated doorway threshold strips
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.76, 0.08), airlockGlowMat);
  jambL.position.set(-0.8, 1.44, 3.68);
  const jambR = jambL.clone();
  jambR.position.x = 0.8;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.09, 0.09), airlockGlowMat);
  lintel.position.set(0, 2.34, 3.68);
  root.add(jambL, jambR, lintel);

  const rampGeo = new THREE.BoxGeometry(1.66, 0.14, 2.95);
  const ramp = new THREE.Mesh(rampGeo, slateTrimMat);
  ramp.position.set(0, 0.46, 5.05);
  ramp.rotation.x = 0.31;
  ramp.receiveShadow = true;
  root.add(ramp);

  // Illuminated guide rails along boarding ramp
  [-0.78, 0.78].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.9), airlockGlowMat);
    rail.position.set(rx, 0.56, 5.05);
    rail.rotation.x = 0.31;
    root.add(rail);
  });

  // Ground boarding halo ring inviting player to walk up & enter AETHER-01
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.38, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.set(0, 0.06, 6.45);
  root.add(beaconRing);

  // 7. Four grounded articulated landing struts flush at y = 0
  const footGeo = new THREE.CylinderGeometry(0.36, 0.54, 0.18, 12);
  const strutGeo = new THREE.CylinderGeometry(0.12, 0.16, 1.15, 10);
  [
    [-2.05, 1.85],
    [2.05, 1.85],
    [-2.4, -2.1],
    [2.4, -2.1],
  ].forEach(([sx, sz]) => {
    const foot = new THREE.Mesh(footGeo, brassMat);
    foot.position.set(sx, 0.09, sz);
    root.add(foot);
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.position.set(sx, 0.68, sz);
    root.add(strut);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), brassMat);
    collar.position.set(sx, 0.38, sz);
    root.add(collar);
  });

  // 8. Dorsal comms spine & amber trim rail + antenna mast
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 4.8), brassMat);
  spine.position.set(0, 3.12, -0.95);
  root.add(spine);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.35, 8), darkMetalMat);
  mast.position.set(0, 3.9, -2.6);
  root.add(mast);
  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), airlockGlowMat);
  mastLight.position.set(0, 4.6, -2.6);
  root.add(mastLight);

  // Upgrade-gated modular 3D attachments
  const upgradeModules: Record<UpgradeId, THREE.Group> = {
    miningLaser: new THREE.Group(),
    cargoHold: new THREE.Group(),
    hullPlating: new THREE.Group(),
    warpDrive: new THREE.Group(),
    atmosShield: new THREE.Group(),
    bioScanner: new THREE.Group(),
  };

  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.35, 10), darkMetalMat);
  turretBase.position.set(1.25, 0.85, 3.55);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.5, 8), brassMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(1.25, 0.82, 4.3);
  upgradeModules.miningLaser.add(turretBase, barrel);

  [-1.32, 1.32].forEach((cx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.65, 2.5), brassMat);
    pod.position.set(cx, 0.66, -0.35);
    upgradeModules.cargoHold.add(pod);
  });

  [-2.42, 2.42].forEach((px) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 4.1), hullMat);
    plate.position.set(px, 1.9, 0.4);
    upgradeModules.hullPlating.add(plate);
  });

  const warpRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.15, 12, 44), shieldGlowMat);
  warpRing.position.set(0, 1.95, -3.75);
  upgradeModules.warpDrive.add(warpRing);

  const shieldCoil = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.09, 10, 26), shieldGlowMat);
  shieldCoil.rotation.x = Math.PI / 2;
  shieldCoil.position.set(0, 3.65, -1.6);
  upgradeModules.atmosShield.add(shieldCoil);

  const bioDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.82, 16, 12),
    new THREE.MeshPhysicalMaterial({ color: 0x4ade80, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.62 })
  );
  bioDome.position.set(0, 3.55, -0.2);
  upgradeModules.bioScanner.add(bioDome);

  Object.values(upgradeModules).forEach((g) => root.add(g));

  // Dynamic AetherScript DSL attachment group
  const dslGroup = new THREE.Group();
  dslGroup.name = 'AETHER-DSL-Blocks';
  root.add(dslGroup);

  const updateUpgrades = (upgrades: Record<UpgradeId, number>) => {
    (Object.keys(upgradeModules) as UpgradeId[]).forEach((id) => {
      const lvl = upgrades[id] ?? 0;
      upgradeModules[id].visible = lvl > 0;
      const s = 0.85 + Math.min(8, lvl) * 0.08;
      upgradeModules[id].scale.setScalar(s);
    });
  };

  const blockGeos = {
    hull_fin: new THREE.BoxGeometry(0.16, 0.85, 1.35),
    cargo_pod: new THREE.BoxGeometry(0.65, 0.55, 1.05),
    beacon: new THREE.OctahedronGeometry(0.26, 0),
    solar_vane: new THREE.BoxGeometry(1.15, 0.06, 0.68),
    shield_coil: new THREE.TorusGeometry(0.55, 0.07, 8, 20),
    sensor_dish: new THREE.ConeGeometry(0.45, 0.28, 12),
    reactor: new THREE.CylinderGeometry(0.32, 0.32, 0.7, 14),
    fuel_tank: new THREE.CapsuleGeometry(0.28, 0.8, 4, 10),
    mining_rig: new THREE.ConeGeometry(0.22, 0.75, 8),
    thruster: new THREE.CylinderGeometry(0.18, 0.34, 0.6, 12),
  } satisfies Record<ShipBlockNode['kind'], THREE.BufferGeometry>;

  const updateDslBlocks = (blocks: ShipBlockNode[]) => {
    while (dslGroup.children.length > 0) {
      const child = dslGroup.children[0] as THREE.Mesh;
      if (child.material instanceof THREE.Material) child.material.dispose();
      dslGroup.remove(child);
    }
    blocks.forEach((b) => {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.color),
        roughness: b.kind === 'beacon' ? 0.15 : 0.42,
        metalness: b.kind === 'solar_vane' ? 0.8 : 0.55,
        emissive: b.kind === 'beacon' || b.kind === 'reactor' ? new THREE.Color(b.color) : new THREE.Color(0x000000),
        emissiveIntensity: b.kind === 'beacon' ? 0.8 : b.kind === 'reactor' ? 0.45 : 0,
      });
      const mesh = new THREE.Mesh(blockGeos[b.kind], mat);
      mesh.position.set(b.x, b.y + 1.65, b.z);
      mesh.scale.setScalar(b.scale);
      if (b.kind === 'shield_coil') mesh.rotation.x = Math.PI / 2;
      if (b.kind === 'sensor_dish') mesh.rotation.x = -Math.PI / 2.2;
      if (b.kind === 'fuel_tank' || b.kind === 'thruster') mesh.rotation.x = Math.PI / 2;
      if (b.kind === 'mining_rig') mesh.rotation.x = Math.PI;
      dslGroup.add(mesh);
    });
  };

  const animate = (elapsed: number) => {
    const s = 0.94 + Math.sin(elapsed * 2.6) * 0.07;
    beaconRing.scale.setScalar(s);
    warpRing.rotation.z = elapsed * 0.35;
    plumeMeshes.forEach((p, idx) => {
      const flicker = 0.88 + Math.sin(elapsed * 18 + idx * 1.4) * 0.14;
      p.scale.set(1, 1, flicker);
    });
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    Object.values(blockGeos).forEach((g) => g.dispose());
    hullTex.dispose();
  };

  return { root, dslGroup, beaconRing, updateUpgrades, updateDslBlocks, animate, dispose };
}
