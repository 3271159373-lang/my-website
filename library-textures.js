import * as THREE from 'three';

function hash(x, y, seed) {
  const bits = Math.imul(x + seed, 374761393) + Math.imul(y - seed, 668265263);
  const mixed = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967295;
}

function noise(u, v, columns, rows, seed) {
  const x = u * columns;
  const y = v * rows;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = THREE.MathUtils.smoothstep(x - ix, 0, 1);
  const ty = THREE.MathUtils.smoothstep(y - iy, 0, 1);
  const a = ix % columns;
  const b = (ix + 1) % columns;
  const c = iy % rows;
  const d = (iy + 1) % rows;
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(a, c, seed), hash(b, c, seed), tx),
    THREE.MathUtils.lerp(hash(a, d, seed), hash(b, d, seed), tx),
    ty,
  );
}

function makeCanvasTexture(name, width, height, paint, colorSpace = THREE.SRGBColorSpace) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  paint(image.data);
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = name;
  texture.colorSpace = colorSpace;
  return texture;
}

function surfaceTextures(name, size, pattern, tone, tiling, relief) {
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) height[y * size + x] = pattern(x / size, y / size);
  }
  const color = makeCanvasTexture(name, size, size, (pixels) => {
    for (let i = 0; i < height.length; i += 1) {
      const value = 255 - tone * height[i];
      pixels.set([value, value, value, 255], i * 4);
    }
  });
  const normal = makeCanvasTexture(name + ' microtexture', size, size, (pixels) => {
    const sample = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
    const vector = new THREE.Vector3();
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        vector.set(sample(x - 1, y) - sample(x + 1, y), sample(x, y + 1) - sample(x, y - 1), 1).normalize();
        pixels.set([128 + vector.x * 127, 128 + vector.y * 127, 128 + vector.z * 127, 255], (y * size + x) * 4);
      }
    }
  }, THREE.NoColorSpace);
  color.wrapS = color.wrapT = normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  color.anisotropy = normal.anisotropy = 4;
  return { color, normal, tiling, relief };
}

export function createLibrarySurfaces() {
  const oak = surfaceTextures('Oak grain', 192, (u, v) => {
    const curl = (noise(u, v, 3, 7, 34) - 0.5) * 0.14;
    const grain = 0.5 + 0.5 * Math.sin((v + curl) * Math.PI * 58);
    return grain * 0.27 + noise(u, v, 5, 33, 17) * 0.55 + noise(u, v, 8, 67, 11) * 0.18;
  }, 33, [0.58, 1.88], 0.42);
  const stone = surfaceTextures('Fine slate aggregate', 160, (u, v) => (
    0.45 * noise(u, v, 7, 7, 8) + 0.31 * noise(u, v, 25, 25, 12) + 0.24 * noise(u, v, 72, 72, 36)
  ), 45, [1.17, 1.17], 0.47);
  const fabric = surfaceTextures('Woven upholstery', 96, (u, v) => {
    const threads = (Math.sin(u * Math.PI * 56) * Math.sin(v * Math.PI * 56) + 1) / 2;
    return 0.55 * threads + 0.45 * noise(u, v, 7, 8, 19);
  }, 29, [2.9, 2.9], 0.3);
  return { oak, stone, fabric };
}

export function createFloorShade(plan, index, width, depth) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 336;
  const brush = canvas.getContext('2d');
  brush.scale(canvas.width / width, canvas.height / depth);
  brush.translate(width / 2, depth / 2);
  function pool(x, z, rx, rz, opacity) {
    brush.save();
    brush.translate(x, z);
    brush.scale(rx, rz);
    brush.globalAlpha = opacity;
    const gradient = brush.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, '#190b05');
    gradient.addColorStop(0.55, '#190b05b3');
    gradient.addColorStop(1, '#190b0500');
    brush.fillStyle = gradient;
    brush.fillRect(-1, -1, 2, 2);
    brush.restore();
  }
  for (const [x, z, span] of plan.cases) {
    for (let t = -span / 2 + 0.15; t < span / 2; t += 0.29) pool(x + t, z, 0.58, 0.72, 0.34);
  }
  for (const [x, z, span] of plan.tables) {
    pool(x, z, span * 0.79, 1.30, 0.51);
    for (const side of [-1, 1]) {
      for (const sign of [-1, 1]) {
        pool(x + side * 0.43, z + sign * 0.82, 0.49, 0.53, 0.51);
        pool(x + side * (span / 2 - 0.15), z + sign * 0.43, 0.18, 0.19, 0.56);
      }
    }
  }
  for (const [x, z, size] of plan.plants) pool(x, z, size * 0.62, size * 0.51, 0.65);
  if (index === 0) pool(0.5, -0.85, 2.04, 0.91, 0.75);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createStormSky() {
  const width = 384;
  const height = 192;
  const texture = makeCanvasTexture('Rainy blue-hour sky', width, height, (pixels) => {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const u = x / width;
        const v = y / height;
        const horizon = Math.exp(-Math.pow((v - 0.49) / 0.21, 2));
        const cloud = 0.53 * noise(u, v, 6, 11, 3)
          + 0.29 * noise(u, v, 11, 21, 37)
          + 0.18 * noise(u, v, 23, 39, 47);
        const glow = Math.pow(0.5 + 0.5 * Math.cos((u - 0.63) * Math.PI * 2), 3);
        const light = horizon * (35 + 28 * glow) + (cloud - 0.48) * 45;
        pixels.set([13 + light * 0.86, 22 + light, 37 + light * 1.09, 255], (y * width + x) * 4);
      }
    }
  });
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}
