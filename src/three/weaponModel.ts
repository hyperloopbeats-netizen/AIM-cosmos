import * as THREE from 'three';
import { WEAPON_TIERS } from '../game/combat';

export interface WeaponViewmodelHandle {
  root: THREE.Group;
  muzzleFlash: THREE.Mesh;
  updateTier: (tier: number) => void;
  triggerRecoil: () => void;
  animate: (dt: number, elapsed: number, moveMag: number) => void;
  dispose: () => void;
}

// First-person handheld upgradable weapon viewmodel attached to the camera.
export function createWeaponViewmodel(): WeaponViewmodelHandle {
  const root = new THREE.Group();
  root.scale.setScalar(0.56);
  root.position.set(0.22, -0.25, -0.68);
  root.rotation.set(0.03, 0.08, -0.02);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.84,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.72,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Main receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.56), bodyMat);
  const underRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.48), frameMat);
  underRail.position.set(0, -0.08, 0.02);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.1), frameMat);
  grip.position.set(0, -0.14, 0.14);
  grip.rotation.x = 0.25;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.038, 0.44, 10), frameMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -0.44);
  const energyCore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.28), coreMat);
  energyCore.position.set(0, 0.035, -0.06);

  // Tier-unlocked attachments
  const tier2Wing = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.035, 0.22), frameMat);
  tier2Wing.position.set(0, 0.07, -0.26);
  const tier3Rail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.58, 8), coreMat);
  tier3Rail.rotation.x = Math.PI / 2;
  tier3Rail.position.set(0, 0.08, -0.46);
  const tier4Ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.014, 8, 18), coreMat);
  tier4Ring.position.set(0, 0.02, -0.34);
  const tier5ProngL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.36), coreMat);
  tier5ProngL.position.set(-0.07, 0.02, -0.58);
  const tier5ProngR = tier5ProngL.clone();
  tier5ProngR.position.x = 0.07;

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.1, 0),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 })
  );
  muzzleFlash.position.set(0, 0.02, -0.72);
  muzzleFlash.visible = false;

  root.add(
    receiver,
    underRail,
    grip,
    barrel,
    energyCore,
    tier2Wing,
    tier3Rail,
    tier4Ring,
    tier5ProngL,
    tier5ProngR,
    muzzleFlash
  );

  let recoil = 0;
  let flashTimer = 0;
  let currentTier = 1;

  const updateTier = (tier: number) => {
    currentTier = Math.max(1, Math.min(WEAPON_TIERS.length, tier));
    const spec = WEAPON_TIERS[currentTier - 1];
    coreMat.color.set(spec.color);
    (muzzleFlash.material as THREE.MeshBasicMaterial).color.set(spec.color);
    tier2Wing.visible = currentTier >= 2;
    tier3Rail.visible = currentTier >= 3;
    tier4Ring.visible = currentTier >= 4;
    tier5ProngL.visible = currentTier >= 5;
    tier5ProngR.visible = currentTier >= 5;
  };
  updateTier(1);

  return {
    root,
    muzzleFlash,
    updateTier,
    triggerRecoil: () => {
      recoil = 1.0;
      flashTimer = 0.08;
      muzzleFlash.visible = true;
      muzzleFlash.rotation.z = Math.random() * Math.PI;
    },
    animate: (dt, elapsed, moveMag) => {
      recoil = Math.max(0, recoil - dt * 8.5);
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) muzzleFlash.visible = false;
      }
      const bobX = Math.sin(elapsed * 5.2) * 0.008 * moveMag;
      const bobY = Math.abs(Math.cos(elapsed * 5.2)) * 0.009 * moveMag;
      root.position.set(0.22 + bobX, -0.25 - bobY + recoil * 0.02, -0.68 + recoil * 0.07);
      root.rotation.x = 0.03 + recoil * 0.14;
      tier4Ring.rotation.z = elapsed * 2.4;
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
}
