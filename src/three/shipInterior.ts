import * as THREE from 'three';
import type { UpgradeId } from '../game/types';
import {
  createBulkheadTexture,
  createConsoleScreenTexture,
  createDeckGrateTexture,
  createRoomSignTexture,
} from './textures';

export interface ShipInteriorHandles {
  root: THREE.Group;
  holoCore: THREE.Group;
  warpRings: THREE.Mesh[];
  planetBackdrop: THREE.Mesh;
  updateUpgrades: (upgrades: Record<UpgradeId, number>) => void;
  animate: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

// Rich 4-zone walkable starship home interior for AETHER-01:
// 1. Command Bridge (panoramic viewport, pilot chair, AETHER-OS PC console, radar monitors)
// 2. Central Operations Hub (holographic Terrain/Atmos/Flora table, wall framing, signage)
// 3. Port Wing: Bio-Lab & Crew Quarters (bunk bed, reading lamp, hydroponics chamber, flora desk)
// 4. Starboard Wing: Cargo & Fabrication Workshop (ore crates, upgrade bench, tool rack)
// 5. Aft Bay: Animated Warp Core, Atmosphere Shield column, & Illuminated Exit Airlock Door
export function createShipInterior(anisotropy = 4): ShipInteriorHandles {
  const root = new THREE.Group();
  root.name = 'AETHER-01-Interior';

  const deckTex = createDeckGrateTexture(anisotropy);
  const bulkheadTex = createBulkheadTexture(anisotropy);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: deckTex,
    roughness: 0.48,
    metalness: 0.68,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bulkheadTex,
    roughness: 0.62,
    metalness: 0.42,
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0x162032,
    roughness: 0.72,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.88,
  });
  const consoleMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.36,
    metalness: 0.68,
  });
  const bedFabricMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.88,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const stripAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const stripCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const stripGreen = new THREE.MeshBasicMaterial({ color: 0x4ade80 });

  const makeScreenMat = (kind: 'radar' | 'nav' | 'terrain' | 'bio' | 'engineering') =>
    new THREE.MeshBasicMaterial({ map: createConsoleScreenTexture(kind, anisotropy) });

  const addSign = (text: string, x: number, y: number, z: number, rotY = 0, accent = '#f59e0b') => {
    const tex = createRoomSignTexture(text, accent, anisotropy);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 0.34),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    root.add(sign);
  };

  // === MAIN FLOOR & CEILING ===
  // Bridge + Central Hub (x: -3.5..3.5, z: -4.2..3.6)
  const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 8.2), floorMat);
  mainFloor.position.set(0, -0.1, -0.3);
  root.add(mainFloor);

  const mainCeil = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 8.2), ceilMat);
  mainCeil.position.set(0, 3.65, -0.3);
  root.add(mainCeil);

  // Port & Starboard wing floors & ceilings
  [-4.85, 4.85].forEach((wx) => {
    const wingFloor = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.2, 3.8), floorMat);
    wingFloor.position.set(wx, -0.1, 1.3);
    root.add(wingFloor);
    const wingCeil = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.2, 3.8), ceilMat);
    wingCeil.position.set(wx, 3.45, 1.3);
    root.add(wingCeil);
  });

  // Aft Bay floor & ceiling (x: -3.1..3.1, z: 3.6..7.1)
  const aftFloor = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.2, 3.8), floorMat);
  aftFloor.position.set(0, -0.1, 5.4);
  root.add(aftFloor);
  const aftCeil = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.2, 3.8), ceilMat);
  aftCeil.position.set(0, 3.55, 5.4);
  root.add(aftCeil);

  // Ceiling structural ribs & warm/cool lighting strips
  [-2.6, -0.6, 1.4, 3.0].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.22, 0.24), consoleMat);
    rib.position.set(0, 3.46, rz);
    root.add(rib);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.12), rz < 0 ? stripCyan : stripAmber);
    lamp.position.set(0, 3.34, rz);
    root.add(lamp);
  });

  // Illuminated floor walkway guide strips
  [-0.9, 0.9].forEach((gx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 9.6), stripAmber);
    strip.position.set(gx, 0.015, 1.3);
    root.add(strip);
  });

  // === WALLS & FRAMED DOORWAYS ===
  // Front panoramic viewport frame (Command Bridge facing -Z)
  [-3.5, -1.75, 1.75, 3.5].forEach((mx) => {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.65, 0.28), consoleMat);
    mullion.position.set(mx, 1.82, -4.15);
    root.add(mullion);
  });
  const sill = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.95, 0.45), consoleMat);
  sill.position.set(0, 0.48, -4.15);
  const header = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 0.42), consoleMat);
  header.position.set(0, 3.42, -4.15);
  root.add(sill, header);

  // Side walls with framed open doorways into Port Bio-Lab and Starboard Cargo/Workshop (door z: 0.25..2.15)
  [-3.45, 3.45].forEach((wx) => {
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.65, 4.4), wallMat);
    frontWall.position.set(wx, 1.82, -2.0);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.65, 1.5), wallMat);
    backWall.position.set(wx, 1.82, 2.95);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 2.1), consoleMat);
    lintel.position.set(wx, 3.22, 1.2);
    // Doorway jambs + glow strips
    [0.2, 2.2].forEach((jz) => {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.8, 0.16), consoleMat);
      jamb.position.set(wx, 1.4, jz);
      root.add(jamb);
    });
    const glowBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.08, 1.9),
      wx < 0 ? stripGreen : stripAmber
    );
    glowBar.position.set(wx, 2.75, 1.2);
    root.add(frontWall, backWall, lintel, glowBar);
  });

  addSign('BIO-FORGE & MEDBAY', -3.25, 2.94, 1.2, Math.PI / 2, '#4ade80');
  addSign('ARMORY & WORKSHOP', 3.25, 2.94, 1.2, -Math.PI / 2, '#f43f5e');

  // Aft bulkhead dividing Central Hub from Aft Airlock/Warp Bay (door x: -1.25..1.25)
  [-2.35, 2.35].forEach((bx) => {
    const bw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.65, 0.26), wallMat);
    bw.position.set(bx, 1.82, 3.6);
    root.add(bw);
  });
  const aftLintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.34), consoleMat);
  aftLintel.position.set(0, 3.22, 3.6);
  const aftGlow = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.36), stripCyan);
  aftGlow.position.set(0, 2.76, 3.6);
  root.add(aftLintel, aftGlow);
  addSign('AIRLOCK & WARP BAY', 0, 3.04, 3.42, Math.PI, '#38bdf8');

  // Outer perimeter walls for Port wing
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.45, 3.8), wallMat).translateX(-6.35).translateY(1.72).translateZ(1.3));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.45, 0.24), wallMat).translateX(-4.85).translateY(1.72).translateZ(-0.55));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.45, 0.24), wallMat).translateX(-4.85).translateY(1.72).translateZ(3.15));

  // Outer perimeter walls for Starboard wing
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.45, 3.8), wallMat).translateX(6.35).translateY(1.72).translateZ(1.3));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.45, 0.24), wallMat).translateX(4.85).translateY(1.72).translateZ(-0.55));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.45, 0.24), wallMat).translateX(4.85).translateY(1.72).translateZ(3.15));

  // Outer perimeter walls for Aft Airlock Bay
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.55, 3.8), wallMat).translateX(-3.1).translateY(1.77).translateZ(5.4));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.55, 3.8), wallMat).translateX(3.1).translateY(1.77).translateZ(5.4));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.55, 0.28), wallMat).translateX(0).translateY(1.77).translateZ(7.15));

  // === 1. COMMAND BRIDGE: Helm Console, AETHER-OS PC Screens & Pilot Chair ===
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.88, 1.15), consoleMat);
  desk.position.set(0, 0.44, -3.2);
  root.add(desk);

  const pcScreen = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.68, 0.08), makeScreenMat('nav'));
  pcScreen.position.set(0, 1.25, -3.35);
  pcScreen.rotation.x = -0.22;
  const radarScreen = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 0.08), makeScreenMat('radar'));
  radarScreen.position.set(-1.38, 1.18, -3.22);
  radarScreen.rotation.set(-0.22, 0.28, 0);
  const terrainScreen = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 0.08), makeScreenMat('terrain'));
  terrainScreen.position.set(1.38, 1.18, -3.22);
  terrainScreen.rotation.set(-0.22, -0.28, 0);
  root.add(pcScreen, radarScreen, terrainScreen);

  // Pilot chair on swivel base
  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 0.48, 12), trimMat);
  chairBase.position.set(0, 0.24, -1.9);
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.72), bedFabricMat);
  chairSeat.position.set(0, 0.54, -1.9);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.96, 0.14), bedFabricMat);
  chairBack.position.set(0, 1.06, -1.58);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.6), consoleMat);
  armL.position.set(-0.4, 0.72, -1.85);
  const armR = armL.clone();
  armR.position.x = 0.4;
  root.add(chairBase, chairSeat, chairBack, armL, armR);

  // Side bridge wall monitors
  const sideMonL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 1.25), makeScreenMat('bio'));
  sideMonL.position.set(-3.26, 1.55, -2.0);
  const sideMonR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 1.25), makeScreenMat('engineering'));
  sideMonR.position.set(3.26, 1.55, -2.0);
  root.add(sideMonL, sideMonR);

  // === 2. CENTRAL OPERATIONS HUB: Holographic Terrain/Atmos/Flora Table ===
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.08, 0.84, 16), consoleMat);
  ped.position.set(0, 0.42, 0.85);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.055, 8, 28), trimMat);
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.set(0, 0.85, 0.85);
  root.add(ped, pedRing);

  const holoCore = new THREE.Group();
  holoCore.position.set(0, 1.62, 0.85);
  const holoInner = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.38, 1),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
  );
  const holoRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.022, 8, 30),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  holoRing1.rotation.x = 0.75;
  const holoRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.018, 8, 30),
    new THREE.MeshBasicMaterial({ color: 0x4ade80 })
  );
  holoRing2.rotation.y = 0.85;
  holoCore.add(holoInner, holoRing1, holoRing2);
  root.add(holoCore);

  // === 3. PORT WING: Crew Bunk Quarters & Xenobotany Hydroponics Bio-Lab ===
  const bunkFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 2.35), consoleMat);
  bunkFrame.position.set(-5.55, 0.26, 2.0);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.18, 2.2), bedFabricMat);
  mattress.position.set(-5.55, 0.6, 2.0);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.14, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
  );
  pillow.position.set(-5.55, 0.72, 2.8);
  root.add(bunkFrame, mattress, pillow);

  // Hydroponics glass specimen pod
  const hydroBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 1.55), consoleMat);
  hydroBase.position.set(-5.5, 0.24, 0.3);
  const hydroGlass = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 1.4), glassMat);
  hydroGlass.position.set(-5.5, 1.4, 0.3);
  const bioPlant = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 0.45, roughness: 0.45 })
  );
  bioPlant.position.set(-5.5, 1.25, 0.3);
  const bioStem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.85, 8), new THREE.MeshStandardMaterial({ color: 0x166534 }));
  bioStem.position.set(-5.5, 0.75, 0.3);
  root.add(hydroBase, hydroGlass, bioPlant, bioStem);

  const bioScreen = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.64, 0.06), makeScreenMat('bio'));
  bioScreen.position.set(-4.65, 1.75, -0.4);
  root.add(bioScreen);

  // === 4. STARBOARD WING: Cargo Vault & Fabrication Workbench ===
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.88, 2.6), consoleMat);
  bench.position.set(5.55, 0.44, 0.7);
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 2.66), trimMat);
  benchTop.position.set(5.55, 0.9, 0.7);
  const workScreen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.62, 0.06), makeScreenMat('engineering'));
  workScreen.position.set(4.85, 1.72, -0.4);
  root.add(bench, benchTop, workScreen);

  // Cargo crates (always at least 2 present; extra crates unlock with cargoHold upgrade)
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.55 });
  const baseCrate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.95), crateMat);
  baseCrate.position.set(5.4, 0.36, 2.45);
  const baseCrateBand = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.1, 0.99), trimMat);
  baseCrateBand.position.set(5.4, 0.36, 2.45);
  root.add(baseCrate, baseCrateBand);

  // AEGIS Armory glowing weapon rack mounted on starboard wall
  const rackBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.85), consoleMat);
  rackBack.position.set(6.18, 1.5, 0.85);
  const rackStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.7), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  rackStrip.position.set(6.16, 2.18, 0.85);
  const rifle1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 1.15), trimMat);
  rifle1.position.set(6.05, 1.68, 0.85);
  const rifle2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 1.15), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  rifle2.position.set(6.05, 1.28, 0.85);
  root.add(rackBack, rackStrip, rifle1, rifle2);

  // === 5. AFT BAY: Warp Core, Shield Column & Illuminated Exit Airlock ===
  const exitFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.65, 0.25), consoleMat);
  exitFrame.position.set(0, 1.32, 6.95);
  const exitDoor = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 2.25),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.78 })
  );
  exitDoor.position.set(0, 1.15, 6.81);
  exitDoor.rotation.y = Math.PI;
  const exitGlow = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.14), stripAmber);
  exitGlow.position.set(0, 2.38, 6.81);
  root.add(exitFrame, exitDoor, exitGlow);
  addSign('EXIT TO SURFACE', 0, 2.72, 6.78, Math.PI, '#f59e0b');

  // Upgrade-reactive interior modules
  const warpRings: THREE.Mesh[] = [];
  const cabinUpgrades: Partial<Record<UpgradeId, THREE.Object3D>> = {};

  const warpBay = new THREE.Group();
  const warpCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 2.9, 18),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82 })
  );
  warpCol.position.set(-2.25, 1.5, 5.4);
  warpBay.add(warpCol);
  [0.85, 1.55, 2.25].forEach((ry) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 8, 22), trimMat);
    r.rotation.x = Math.PI / 2;
    r.position.set(-2.25, ry, 5.4);
    warpBay.add(r);
    warpRings.push(r);
  });
  cabinUpgrades.warpDrive = warpBay;
  root.add(warpBay);

  const shieldBay = new THREE.Group();
  const shieldCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 2.7, 16),
    new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.8 })
  );
  shieldCol.position.set(2.25, 1.4, 5.4);
  shieldBay.add(shieldCol);
  cabinUpgrades.atmosShield = shieldBay;
  root.add(shieldBay);

  const cargoExtra = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.62, 0.88), trimMat);
    c.position.set(5.4, 1.05 + i * 0.65, 2.45);
    cargoExtra.add(c);
  }
  cabinUpgrades.cargoHold = cargoExtra;
  root.add(cargoExtra);

  const bioExtra = new THREE.Group();
  const glowBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 0.18), stripGreen);
  glowBar.position.set(-4.85, 1.1, 0.3);
  bioExtra.add(glowBar);
  cabinUpgrades.bioScanner = bioExtra;
  root.add(bioExtra);

  // Interior warm/cool lighting rig (4 point lights max for GPU budget)
  const hubLight = new THREE.PointLight(0xffedd5, 2.8, 14, 1.1);
  hubLight.position.set(0, 3.1, 0.6);
  const bioLight = new THREE.PointLight(0x86efac, 1.8, 9, 1.2);
  bioLight.position.set(-5.0, 2.6, 1.1);
  const workLight = new THREE.PointLight(0xfde68a, 1.8, 9, 1.2);
  workLight.position.set(5.0, 2.6, 1.1);
  const aftLight = new THREE.PointLight(0x7dd3fc, 2.2, 10, 1.2);
  aftLight.position.set(0, 2.8, 5.4);
  root.add(hubLight, bioLight, workLight, aftLight);

  // Distant visible planet outside bridge panoramic window
  const planetBackdrop = new THREE.Mesh(
    new THREE.SphereGeometry(14, 24, 18),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.72, metalness: 0.08 })
  );
  planetBackdrop.position.set(7.5, -1.5, -31);
  root.add(planetBackdrop);

  const updateUpgrades = (upgrades: Record<UpgradeId, number>) => {
    (Object.keys(cabinUpgrades) as UpgradeId[]).forEach((id) => {
      const obj = cabinUpgrades[id];
      if (obj) obj.visible = (upgrades[id] ?? 0) > 0;
    });
  };

  const animate = (elapsed: number, dt: number) => {
    holoCore.rotation.y += dt * 0.6;
    planetBackdrop.rotation.y += dt * 0.03;
    warpRings.forEach((r, idx) => {
      r.position.y = 0.85 + idx * 0.7 + Math.sin(elapsed * 2.5 + idx) * 0.12;
      r.rotation.z += dt * (idx % 2 === 0 ? 0.5 : -0.5);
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
    deckTex.dispose();
    bulkheadTex.dispose();
  };

  return { root, holoCore, warpRings, planetBackdrop, updateUpgrades, animate, dispose };
}
