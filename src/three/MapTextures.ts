import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();
const imagePromiseCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadUiTextureImage(fileName: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  const existing = imagePromiseCache.get(fileName);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${import.meta.env.BASE_URL}textures/${fileName}`;
  });
  imagePromiseCache.set(fileName, p);
  return p;
}

function hydrateCanvasTexture(
  tex: THREE.CanvasTexture,
  canvas: HTMLCanvasElement,
  fileName: string,
  options?: {
    tintColor?: string;
    tintAlpha?: number;
    grayscaleBump?: boolean;
  }
): void {
  void loadUiTextureImage(fileName).then((img) => {
    if (!img) return;
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    if (options?.tintColor && options?.tintAlpha) {
      ctx.save();
      ctx.globalAlpha = options.tintAlpha;
      ctx.fillStyle = options.tintColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (options?.grayscaleBump) {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const contrasted = Math.max(0, Math.min(255, (lum - 118) * 1.45 + 128));
        d[i] = contrasted;
        d[i + 1] = contrasted;
        d[i + 2] = contrasted;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    tex.needsUpdate = true;
  });
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
}

function toTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  cacheKey?: string
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  if (cacheKey) {
    textureCache.set(cacheKey, tex);
  }
  return tex;
}

function toBumpTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  cacheKey?: string
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  if (cacheKey) {
    textureCache.set(cacheKey, tex);
  }
  return tex;
}

export function createStonePaverBumpTexture(
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const key = `paver_bump_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#262626'; // recessed mortar
  ctx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const cellH = 256 / rows;
  const cols = 4;
  const cellW = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + 3;
      const y = r * cellH + 3;
      const tone = 188 + ((r * 17 + c * 29) % 38);
      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.beginPath();
      ctx.roundRect(x, y, cellW - 6, cellH - 6, 4);
      ctx.fill();

      // Subtle stone grain pits
      for (let s = 0; s < 10; s++) {
        const gx = x + 5 + ((s * 17 + r * 11 + c * 7) % Math.max(8, cellW - 14));
        const gy = y + 5 + ((s * 13 + c * 19) % Math.max(8, cellH - 14));
        ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(gx, gy, 3, 3);
      }
    }
  }
  const tex = toBumpTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'paver.webp', { grayscaleBump: true });
  return tex;
}

export function createBrickBumpTexture(
  repeatX = 3,
  repeatY = 2
): THREE.CanvasTexture {
  const key = `brick_bump_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#303030';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const h = 256 / rows;
  const w = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : w * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * w + off + 2;
      const by = r * h + 2;
      const v = 185 + ((r * 23 + c * 13) % 45);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(bx, by, w - 4, h - 4);
    }
  }
  const tex = toBumpTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'brick.webp', { grayscaleBump: true });
  return tex;
}

export function createAzulejoBumpTexture(
  repeatX = 4,
  repeatY = 2
): THREE.CanvasTexture {
  const key = `azulejo_bump_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(0, 0, 256, 256);

  const tileSize = 64;
  ctx.fillStyle = '#e5e5e5';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillRect(c * tileSize + 2, r * tileSize + 2, tileSize - 4, tileSize - 4);
    }
  }
  const tex = toBumpTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'azulejo.webp', { grayscaleBump: true });
  return tex;
}

export function createWoodGrainBumpTexture(
  repeatX = 1,
  repeatY = 3
): THREE.CanvasTexture {
  const key = `wood_bump_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 64; i++) {
    const x = (i * 11) % 128;
    const tone = 110 + ((i * 29) % 90);
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
    ctx.fillRect(x, 0, 2 + (i % 3), 256);
  }
  const tex = toBumpTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'counter-wood.webp', { grayscaleBump: true });
  return tex;
}

export function createCounterWoodTexture(
  repeatX = 1,
  repeatY = 3
): THREE.CanvasTexture {
  const key = `counter_wood_albedo_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#7c3814');
  grad.addColorStop(1, '#592409');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'counter-wood.webp', { tintColor: '#92400e', tintAlpha: 0.14 });
  return tex;
}

export function createOakBarrelTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const key = `oak_barrel_albedo_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#6f3e19';
  ctx.fillRect(0, 0, 256, 256);
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'oak-barrel.webp');
  return tex;
}

export function createOakBarrelBumpTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const key = `oak_barrel_bump_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, 256, 256);
  const tex = toBumpTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'oak-barrel.webp', { grayscaleBump: true });
  return tex;
}

export function createConcreteCurbTexture(repeatX = 4, repeatY = 1): THREE.CanvasTexture {
  const key = `concrete_curb_albedo_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9e9282';
  ctx.fillRect(0, 0, 256, 256);
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'sidewalk-concrete.webp');
  return tex;
}

export function createConcreteCurbBumpTexture(repeatX = 4, repeatY = 1): THREE.CanvasTexture {
  const key = `concrete_curb_bump_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  const tex = toBumpTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'sidewalk-concrete.webp', { grayscaleBump: true });
  return tex;
}

export function createAsphaltTexture(
  repeatX = 12,
  repeatY = 9
): THREE.CanvasTexture {
  const key = `asphalt_albedo_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#1e202c';
  ctx.fillRect(0, 0, 256, 256);
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'asphalt.webp', { tintColor: '#111827', tintAlpha: 0.25 });
  return tex;
}

export function createStonePaverTexture(
  altShade: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const key = `boteco_paver_${altShade}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = altShade ? '#54433a' : '#473830';
  ctx.fillRect(0, 0, 256, 256);

  const palette = altShade
    ? ['#8e7262', '#826758', '#987c6b', '#7c6253']
    : ['#7b6154', '#6f574b', '#856b5d', '#695246'];

  const rows = 4;
  const cellH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 32;
    const cols = 4;
    const cellW = 256 / cols;
    for (let c = -1; c <= cols; c++) {
      const color = palette[(r * 3 + c + 4) % palette.length];
      ctx.fillStyle = color;
      const x = c * cellW + offset + 3;
      const y = r * cellH + 3;
      ctx.beginPath();
      ctx.roundRect(x, y, cellW - 6, cellH - 6, 4);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 232, 200, 0.14)';
      ctx.fillRect(x + 2, y + 2, cellW - 10, 4);
      ctx.fillStyle = 'rgba(25, 14, 10, 0.16)';
      ctx.fillRect(x + 2, y + cellH - 11, cellW - 10, 4);

      for (let s = 0; s < 6; s++) {
        const gx = x + 6 + ((s * 19 + r * 11 + c * 7) % Math.max(8, cellW - 16));
        const gy = y + 8 + ((s * 13 + c * 17) % Math.max(8, cellH - 20));
        ctx.fillStyle = s % 2 === 0 ? 'rgba(255,245,230,0.08)' : 'rgba(30,20,15,0.1)';
        ctx.fillRect(gx, gy, 4, 3);
      }
    }
  }
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'paver.webp', {
    tintColor: altShade ? '#e8d5c0' : '#4a3228',
    tintAlpha: altShade ? 0.16 : 0.24,
  });
  return tex;
}

export function createAzulejoTexture(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const key = `azulejo_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 256);

  const tileSize = 64;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * tileSize;
      const y = r * tileSize;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#1d4ed8' : '#e2e8f0';
      ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
      if ((r + c) % 2 === 0) {
        ctx.fillStyle = '#93c5fd';
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, tileSize, tileSize);
    }
  }
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'azulejo.webp');
  return tex;
}

export function createAgedBotecoWallTexture(repeatX = 4, repeatY = 1.3): THREE.CanvasTexture {
  const key = `aged_wall_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#dfc7a5');
  grad.addColorStop(0.75, '#cfb28c');
  grad.addColorStop(1, '#9c8369');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Exposed brick patches showing through weathered plaster
  const drawBrickPatch = (px: number, py: number, rows: number, cols: number) => {
    const bw = 28;
    const bh = 14;
    ctx.fillStyle = '#d6c2b0';
    ctx.fillRect(px - 2, py - 2, cols * bw + 4, rows * bh + 4);
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 0 ? 0 : 10;
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#b84a28' : '#a33f20';
        ctx.fillRect(px + c * bw + off + 1, py + r * bh + 1, bw - 3, bh - 3);
      }
    }
  };
  drawBrickPatch(24, 154, 4, 3);
  drawBrickPatch(156, 48, 3, 2);

  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(95, 70, 48, 0.08)' : 'rgba(255, 245, 228, 0.08)';
    ctx.fillRect(x, y, 8 + (i % 10), 6 + (i % 8));
  }

  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'plaster-wall.webp', { tintColor: '#d97706', tintAlpha: 0.08 });
  return tex;
}

export function createTerracottaBumpTexture(repeatX = 1, repeatY = 6): THREE.CanvasTexture {
  const key = `terracotta_bump_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#999999';
  ctx.fillRect(0, 0, 256, 256);
  const tex = toBumpTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'terracotta.webp', { grayscaleBump: true });
  return tex;
}

export function createTerracottaTileTexture(repeatX = 1, repeatY = 6): THREE.CanvasTexture {
  const key = `terracotta_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  const shades = ['#c84b26', '#d95d32', '#b53f1e', '#cf522b'];
  const courses = 6;
  const courseH = 256 / courses;

  for (let r = 0; r < courses; r++) {
    const y = r * courseH;
    const g = ctx.createLinearGradient(0, y, 0, y + courseH);
    g.addColorStop(0, shades[(r + 1) % shades.length]);
    g.addColorStop(0.75, shades[r % shades.length]);
    g.addColorStop(1, '#7c240c');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, courseH);

    ctx.fillStyle = 'rgba(255, 210, 160, 0.15)';
    ctx.fillRect(0, y + 3, 256, 4);
    ctx.fillStyle = 'rgba(40, 14, 6, 0.25)';
    ctx.fillRect(0, y + courseH - 3, 256, 3);
  }
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'terracotta.webp');
  return tex;
}

export function createBrickTexture(repeatX = 3, repeatY = 2): THREE.CanvasTexture {
  const key = `brick_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d6c2b0';
  ctx.fillRect(0, 0, 256, 256);

  const brickColors = ['#b84a28', '#a33f20', '#c75732', '#9c3a1d'];
  const rows = 8;
  const cols = 4;
  const h = 256 / rows;
  const w = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : w * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * w + off + 2;
      const by = r * h + 2;
      ctx.fillStyle = brickColors[(r * 5 + c + 8) % brickColors.length];
      ctx.fillRect(bx, by, w - 4, h - 4);
      ctx.fillStyle = 'rgba(255, 220, 190, 0.12)';
      ctx.fillRect(bx, by, w - 4, 3);
      ctx.fillStyle = 'rgba(30, 10, 5, 0.16)';
      ctx.fillRect(bx, by + h - 7, w - 4, 3);
    }
  }
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'brick.webp');
  return tex;
}

export function createPlasterWallTexture(repeatX = 4, repeatY = 1): THREE.CanvasTexture {
  const key = `plaster_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, '#d8c5aa');
  baseGrad.addColorStop(0.78, '#cbb597');
  baseGrad.addColorStop(1, '#9d8972');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 480; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(95, 74, 52, 0.08)' : 'rgba(255, 246, 232, 0.08)';
    ctx.fillRect(x, y, 8 + (i % 10), 6 + (i % 8));
  }
  const tex = toTex(canvas, repeatX, repeatY, key);
  hydrateCanvasTexture(tex, canvas, 'plaster-wall.webp');
  return tex;
}

export function createAquelaBrejaNeonTexture(): THREE.CanvasTexture {
  const key = 'aquela_breja_neon';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(1024, 320);
  ctx.fillStyle = '#381508';
  ctx.fillRect(0, 0, 1024, 320);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 300);

  // Glowing cursive "Aquela Breja"
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 24;
  ctx.font = 'italic 900 120px Georgia, serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('Aquela', 390, 105);
  ctx.fillText('Breja', 410, 220);
  ctx.shadowBlur = 0;

  // Foaming Beer Mug
  ctx.save();
  ctx.translate(765, 58);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(105, 112, 36, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(14, 52, 92, 134, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (const [fx, fy, fr] of [
    [28, 44, 24],
    [60, 32, 28],
    [92, 44, 24],
    [46, 52, 18],
    [76, 52, 18],
  ]) {
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return toTex(canvas, 1, 1, key);
}

export function createBotecoRoofSignTexture(): THREE.CanvasTexture {
  const key = 'operacao_boteco_roof_sign';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(1024, 280);
  ctx.fillStyle = '#2d1408';
  ctx.beginPath();
  ctx.roundRect(10, 14, 1004, 252, 24);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  ctx.font = '900 108px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#451a03';
  ctx.strokeText('OPERAÇÃO BOTECO', 512, 96);

  const grad = ctx.createLinearGradient(0, 30, 0, 150);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad;
  ctx.fillText('OPERAÇÃO BOTECO', 512, 96);

  // Lower banner strip: SEGURA A PATROA!
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.roundRect(180, 165, 664, 72, 14);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SEGURA A PATROA!', 512, 202);

  return toTex(canvas, 1, 1, key);
}

export function createAquelaBrejaFreezerHeaderTexture(): THREE.CanvasTexture {
  const key = 'freezer_aquela_breja';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 96);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'italic 900 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aquela Breja', 128, 48);
  return toTex(canvas, 1, 1, key);
}

export function createFiadoSignTexture(): THREE.CanvasTexture {
  const key = 'fiado_sign';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 160);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FIADO', 128, 56);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SÓ AMANHÃ!', 128, 108);
  return toTex(canvas, 1, 1, key);
}

export function createPorcoesBoardTexture(): THREE.CanvasTexture {
  const key = 'porcoes_board';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#5c2d16';
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(12, 12, 232, 168);

  ctx.fillStyle = '#facc15';
  ctx.font = '900 32px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PORÇÕES', 128, 50);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('• BATATA FRITA', 128, 92);
  ctx.fillText('• CALABRESA', 128, 124);
  ctx.fillText('• TORRESMO', 128, 156);
  return toTex(canvas, 1, 1, key);
}

export function createChalkboardTexture(): THREE.CanvasTexture {
  const key = 'chalkboard';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(16, 16, 224, 224);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CERVEJA', 128, 72);
  ctx.fillText('GELADA', 128, 114);

  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const cx = 128;
  const cy = 180;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.stroke();
  }
  return toTex(canvas, 1, 1, key);
}

export function createBrazilFlagTexture(): THREE.CanvasTexture {
  const key = 'brazil_flag';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(384, 256);
  ctx.fillStyle = '#009c3b';
  ctx.fillRect(0, 0, 384, 256);

  ctx.fillStyle = '#ffdf00';
  ctx.beginPath();
  ctx.moveTo(192, 26);
  ctx.lineTo(352, 128);
  ctx.lineTo(192, 230);
  ctx.lineTo(32, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#002776';
  ctx.beginPath();
  ctx.arc(192, 128, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(192, 128, 56, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(178, 198, 92, -Math.PI * 0.72, -Math.PI * 0.22);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  for (const [sx, sy] of [
    [182, 102],
    [168, 142],
    [192, 146],
    [214, 140],
    [198, 158],
    [206, 120],
  ]) {
    ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }
  return toTex(canvas, 1, 1, key);
}

export function createAquelaBrejaMuralTexture(): THREE.CanvasTexture {
  const key = 'aquela_breja_mural';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = 'rgba(234, 88, 12, 0.2)';
  ctx.beginPath();
  ctx.arc(256, 260, 220, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#7f1d1d';
  ctx.font = 'italic 900 84px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aquela', 256, 86);
  ctx.fillText('Breja', 256, 170);

  return toTex(canvas, 1, 1, key);
}

export function createCrateLabelTexture(bgHex: string, textHex: string): THREE.CanvasTexture {
  const key = `crate_${bgHex}_${textHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = textHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = textHex;
  ctx.font = 'italic bold 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aquela Breja', 128, 64);
  return toTex(canvas, 1, 1, key);
}

export function createSoccerBallTexture(): THREE.CanvasTexture {
  const key = 'soccer_ball';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#111827';
  const spots = [
    [32, 32],
    [96, 32],
    [160, 32],
    [224, 32],
    [64, 88],
    [128, 88],
    [192, 88],
  ];
  for (const [x, y] of spots) {
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(canvas, 1, 1, key);
}

export function createManholeTexture(): THREE.CanvasTexture {
  const key = 'manhole_cover';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.stroke();
  for (let r = 20; r <= 48; r += 14) {
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  return toTex(canvas, 1, 1, key);
}

export function createStormDrainTexture(): THREE.CanvasTexture {
  const key = 'storm_drain';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#475569';
  for (let x = 10; x < 118; x += 22) {
    ctx.fillRect(x, 12, 12, 104);
  }
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);
  return toTex(canvas, 1, 1, key);
}

export interface SoccerTvController {
  texture: THREE.CanvasTexture;
  update: (time: number, showScoreboard?: boolean) => void;
}

export function createSoccerTvController(): SoccerTvController {
  const [canvas, ctx] = makeCanvas(256, 160);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;

  let lastDraw = -1;
  let lastScoreboard = false;

  const update = (time: number, showScoreboard = false) => {
    if (showScoreboard === lastScoreboard && lastDraw >= 0 && time - lastDraw < 0.125) return;
    lastDraw = time;
    lastScoreboard = showScoreboard;

    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
      ctx.fillRect(i * 32, 0, 32, 160);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 12, 236, 136);
    ctx.beginPath();
    ctx.moveTo(128, 12);
    ctx.lineTo(128, 148);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 80, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(10, 44, 32, 72);
    ctx.strokeRect(214, 44, 32, 72);

    for (let p = 0; p < 5; p++) {
      const px = 45 + p * 36 + Math.sin(time * 2.2 + p) * 14;
      const py = 45 + ((p * 29) % 70) + Math.cos(time * 2.6 + p) * 12;
      ctx.fillStyle = p % 2 === 0 ? '#facc15' : '#2563eb';
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const bx = 128 + Math.sin(time * 3.1) * 78;
    const by = 80 + Math.cos(time * 4.3) * 38;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(14, 14, showScoreboard ? 152 : 78, showScoreboard ? 31 : 22);
    ctx.fillStyle = '#facc15';
    ctx.font = showScoreboard ? 'bold 24px system-ui, sans-serif' : 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(showScoreboard ? 'BRA  2 × 0' : 'BRA 2x0', 20, showScoreboard ? 29 : 25);

    texture.needsUpdate = true;
  };

  update(0);
  return { texture, update };
}
