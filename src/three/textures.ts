import * as THREE from 'three';
import { BIOME_PALETTES } from '../game/generators';
import type { BiomeType } from '../game/types';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPlanetMapTexture(seed: number, biome: BiomeType, anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const pal = BIOME_PALETTES[biome];
  const rng = createRng(seed);

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, pal.groundPeak);
  grad.addColorStop(0.22, pal.groundHigh);
  grad.addColorStop(0.52, pal.groundMid);
  grad.addColorStop(0.78, pal.groundLow);
  grad.addColorStop(1, pal.groundPeak);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Continents / bands
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 3 === 0 ? pal.waterHex : i % 2 === 0 ? pal.groundHigh : pal.accentHex;
    ctx.globalAlpha = i % 3 === 0 ? 0.34 : 0.16;
    const x = rng() * canvas.width;
    const y = rng() * canvas.height;
    const rx = 12 + rng() * 38;
    const ry = 4 + rng() * 14;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Soft cloud wisps
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 28; i++) {
    ctx.globalAlpha = 0.08 + rng() * 0.1;
    ctx.beginPath();
    ctx.ellipse(rng() * canvas.width, rng() * canvas.height, 24 + rng() * 44, 2 + rng() * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSurfaceBumpTexture(seed: number, anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(seed ^ 0x45d9f3b);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const shade = Math.floor(85 + rng() * 90);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.globalAlpha = 0.18 + rng() * 0.25;
    const r = 2 + rng() * 18;
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = anisotropy;
  return tex;
}

export function createHullPanelTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cfd8e3';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal streaks
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.05)';
    ctx.fillRect(0, y, 256, 1);
  }

  // Panel seams & rivets
  ctx.strokeStyle = 'rgba(30,41,59,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.strokeRect(132, 4, 120, 120);
  ctx.strokeRect(4, 132, 248, 120);

  // Subtle warm brass hazard stripe
  ctx.fillStyle = '#d97706';
  ctx.fillRect(12, 232, 64, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createDeckGrateTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#182234';
  ctx.fillRect(0, 0, 256, 256);

  // Brushed deck plates
  ctx.strokeStyle = '#293548';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.strokeRect(132, 4, 120, 120);
  ctx.strokeRect(4, 132, 120, 120);
  ctx.strokeRect(132, 132, 120, 120);

  // Subtle anti-slip tread ribs
  ctx.fillStyle = 'rgba(148,163,184,0.1)';
  for (let y = 16; y < 256; y += 16) {
    for (let x = 16; x < 256; x += 32) {
      ctx.fillRect(x, y, 16, 4);
    }
  }
  // Corner bolts
  ctx.fillStyle = '#64748b';
  [12, 116, 140, 244].forEach((bx) => {
    [12, 116, 140, 244].forEach((by) => {
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 5);
  tex.anisotropy = anisotropy;
  return tex;
}

export function createBulkheadTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#222e42';
  ctx.fillRect(0, 0, 256, 256);

  // Upper matte wall + lower scuff rail
  ctx.fillStyle = '#1b2537';
  ctx.fillRect(0, 175, 256, 81);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 170, 256, 4);

  // Vertical structural ribs
  ctx.fillStyle = '#2c3b54';
  for (let x = 0; x < 256; x += 64) {
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + 6, 0, 2, 256);
    ctx.fillStyle = '#2c3b54';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createConsoleScreenTexture(
  kind: 'radar' | 'nav' | 'terrain' | 'bio' | 'engineering',
  anisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#06101f';
  ctx.fillRect(0, 0, 256, 144);

  // Crisp subtle grid
  ctx.strokeStyle = 'rgba(56,189,248,0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 144); ctx.stroke();
  }
  for (let y = 0; y <= 144; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 136);

  if (kind === 'radar') {
    ctx.strokeStyle = '#38bdf8';
    [18, 34, 50].forEach((r) => {
      ctx.beginPath(); ctx.arc(92, 76, r, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(106, 54, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(72, 90, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('ORBITAL', 162, 34);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('LOCK: OK', 162, 58);
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('WARP: RDY', 162, 82);
  } else if (kind === 'nav') {
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('AETHER-OS PC', 18, 28);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(18, 42, 220, 2);
    [72, 118, 95, 165, 140].forEach((w, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f59e0b';
      ctx.fillRect(18, 56 + i * 16, w, 8);
    });
  } else if (kind === 'terrain') {
    ctx.strokeStyle = '#4ade80';
    ctx.beginPath();
    for (let x = 14; x < 242; x += 6) {
      const y = 84 + Math.sin(x * 0.06) * 24 + Math.cos(x * 0.14) * 10;
      if (x === 14) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.beginPath();
    for (let x = 14; x < 242; x += 6) {
      const y = 94 + Math.sin(x * 0.045 + 1.2) * 18;
      if (x === 14) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('TERRAIN DESIGNER', 18, 26);
  } else if (kind === 'bio') {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 18; x < 238; x += 4) {
      const y = 76 + Math.sin(x * 0.08) * 24;
      if (x === 18) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#22d3ee';
    ctx.beginPath();
    for (let x = 18; x < 238; x += 4) {
      const y = 76 - Math.sin(x * 0.08) * 24;
      if (x === 18) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('FLORA BIO-LAB', 18, 26);
  } else {
    ctx.fillStyle = '#a78bfa';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('WARP & POWER', 18, 26);
    for (let i = 0; i < 6; i++) {
      const h = 28 + ((i * 29) % 62);
      ctx.fillStyle = i > 3 ? '#f59e0b' : '#38bdf8';
      ctx.fillRect(24 + i * 36, 122 - h, 22, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createRoomSignTexture(title: string, accent = '#f59e0b', anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1322';
  ctx.fillRect(0, 0, 256, 56);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 250, 50);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 29);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}
