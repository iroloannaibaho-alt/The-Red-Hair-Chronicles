import * as THREE from 'three';

export interface GameTextures {
  stoneFloor: THREE.CanvasTexture;
  oceanWater: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  hakiCrack: THREE.CanvasTexture;
  sandTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): GameTextures {
  // 1. Weathered coastal stone plaza texture
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 512;
  stoneCanvas.height = 512;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#2b323d';
  sCtx.fillRect(0, 0, 512, 512);

  // Draw stone tiles with weathered edges
  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
      const tx = (x + offset) % 512;
      const shade = 38 + Math.floor(Math.random() * 18);
      sCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
      sCtx.fillRect(tx + 2, y + 2, tile - 4, tile - 4);
      // Subtle highlight
      sCtx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      sCtx.lineWidth = 1;
      sCtx.strokeRect(tx + 2.5, y + 2.5, tile - 5, tile - 5);
    }
  }
  // Surface grain
  for (let i = 0; i < 3200; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const alpha = 0.04 + Math.random() * 0.08;
    sCtx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    sCtx.fillRect(gx, gy, 2, 2);
  }
  const stoneFloor = new THREE.CanvasTexture(stoneCanvas);
  stoneFloor.colorSpace = THREE.SRGBColorSpace;
  stoneFloor.wrapS = THREE.RepeatWrapping;
  stoneFloor.wrapT = THREE.RepeatWrapping;
  stoneFloor.repeat.set(7, 7);
  stoneFloor.anisotropy = maxAnisotropy;

  // 2. Ocean water texture
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 512;
  waterCanvas.height = 512;
  const wCtx = waterCanvas.getContext('2d')!;
  wCtx.fillStyle = '#0c2742';
  wCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 24 + Math.random() * 68;
    const h = 4 + Math.random() * 10;
    wCtx.fillStyle = i % 3 === 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(14, 116, 144, 0.22)';
    wCtx.beginPath();
    wCtx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    wCtx.fill();
  }
  const oceanWater = new THREE.CanvasTexture(waterCanvas);
  oceanWater.colorSpace = THREE.SRGBColorSpace;
  oceanWater.wrapS = THREE.RepeatWrapping;
  oceanWater.wrapT = THREE.RepeatWrapping;
  oceanWater.repeat.set(14, 14);
  oceanWater.anisotropy = maxAnisotropy;

  // 3. Coastal sand texture
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 256;
  sandCanvas.height = 256;
  const saCtx = sandCanvas.getContext('2d')!;
  saCtx.fillStyle = '#a89371';
  saCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    saCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,245,220,0.09)' : 'rgba(65,50,30,0.09)';
    saCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sandTexture = new THREE.CanvasTexture(sandCanvas);
  sandTexture.colorSpace = THREE.SRGBColorSpace;
  sandTexture.wrapS = THREE.RepeatWrapping;
  sandTexture.wrapT = THREE.RepeatWrapping;
  sandTexture.repeat.set(6, 6);
  sandTexture.anisotropy = maxAnisotropy;

  // 4. Radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 5. Haki Ground Crack Decal
  const crackCanvas = document.createElement('canvas');
  crackCanvas.width = 256;
  crackCanvas.height = 256;
  const cCtx = crackCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;
  const ringGrad = cCtx.createRadialGradient(cx, cy, 4, cx, cy, 120);
  ringGrad.addColorStop(0, 'rgba(220, 38, 38, 0.55)');
  ringGrad.addColorStop(0.4, 'rgba(153, 27, 27, 0.28)');
  ringGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  cCtx.fillStyle = ringGrad;
  cCtx.fillRect(0, 0, 256, 256);

  for (let b = 0; b < 14; b++) {
    let angle = (b / 14) * Math.PI * 2 + Math.random() * 0.25;
    let px = cx;
    let py = cy;
    cCtx.strokeStyle = b % 2 === 0 ? 'rgba(239, 68, 68, 0.9)' : 'rgba(15, 10, 12, 0.92)';
    cCtx.lineWidth = b % 2 === 0 ? 2.5 : 4;
    cCtx.beginPath();
    cCtx.moveTo(px, py);
    for (let s = 0; s < 6; s++) {
      angle += (Math.random() - 0.5) * 0.55;
      const step = 14 + Math.random() * 10;
      px += Math.cos(angle) * step;
      py += Math.sin(angle) * step;
      cCtx.lineTo(px, py);
    }
    cCtx.stroke();
  }
  const hakiCrack = new THREE.CanvasTexture(crackCanvas);
  hakiCrack.colorSpace = THREE.SRGBColorSpace;

  return {
    stoneFloor,
    oceanWater,
    contactShadow,
    hakiCrack,
    sandTexture,
    dispose: () => {
      stoneFloor.dispose();
      oceanWater.dispose();
      contactShadow.dispose();
      hakiCrack.dispose();
      sandTexture.dispose();
    },
  };
}
