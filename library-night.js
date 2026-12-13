import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function wetWindows(model) {
  const time = { value: 0 };
  const glass = model.getObjectByName('All-glass walls, doors, and roof');
  for (const pane of glass.children) {
    // The indoor stair rails share the base glass material but stay dry.
    pane.material = pane.material.clone();
    pane.material.onBeforeCompile = (shader) => {
      shader.uniforms.rainSeconds = time;
      shader.vertexShader = 'varying vec2 vPane;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vPane = abs(normal.x) > 0.5 ? position.zy : position.xy;
        if (abs(normal.y) > 0.5) vPane = position.xz;
      `);
      shader.fragmentShader = `
        varying vec2 vPane;
        uniform float rainSeconds;
        float bead(vec2 uv, float seconds) {
          vec2 cell = floor(uv);
          float n = fract(sin(dot(cell, vec2(53.17, 73.57))) * 4289.36);
          vec2 p = fract(uv) - vec2(0.19 + 0.62 * n, 0.22 + 0.55 * fract(13.2 * n));
          float phase = fract(seconds * 0.26 + n * 5.71);
          p.y += 0.19 * smoothstep(0.34, 0.82, phase);
          p.x *= 1.56;
          float radius = 0.04 + 0.089 * n;
          float edge = 1.0 - smoothstep(0.006, 0.041, abs(length(p) - radius));
          return edge * smoothstep(0.02, 0.22, phase) * (1.0 - smoothstep(0.80, 1.0, phase));
        }
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        float fresnel = pow(1.0 - min(1.0, abs(dot(normal, normalize(vViewPosition)))), 3.0);
        float nearGlass = 1.0 - smoothstep(4.0, 12.0, length(vViewPosition));
        float water = 0.0;
        if (nearGlass > 0.0) {
          water = nearGlass * (bead(vPane * 7.2, rainSeconds) + 0.46 * bead(vPane * 15.0, rainSeconds * 0.7));
        }
        outgoingLight = min(outgoingLight, vec3(0.48, 0.54, 0.63)) + vec3(0.26, 0.36, 0.44) * water;
        diffuseColor.a = diffuseColor.a * (0.58 + fresnel) + 0.24 * water;
        #include <opaque_fragment>
      `);
    };
  }
  return time;
}

function nightWindows(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const paint = canvas.getContext('2d');
  paint.fillStyle = '#182d3c';
  paint.fillRect(0, 0, 512, 1024);
  for (let y = 0; y < 1024; y += 32) {
    const office = random() < 0.10;
    for (let x = 0; x < 512; x += 32) {
      const warm = random() > 0.37;
      const on = office || random() < 0.18;
      paint.fillStyle = on ? (warm ? '#ffcf92' : '#c3e8ff') : '#44728a';
      paint.globalAlpha = on ? 0.38 + 0.58 * random() : random() * 0.36;
      paint.fillRect(x + 4, y + 6, 23, 15);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function createCity() {
  let seed = 1507;
  function random() {
    seed = Math.imul(seed, 16807) >>> 0;
    return seed / 4294967296;
  }
  const city = new THREE.Group();
  const windows = nightWindows(random);
  const block = new THREE.BoxGeometry();
  // Rings of towers at different depths give the background parallax when orbiting.
  for (const radius of [39, 52, 71]) {
    const pieces = [];
    const count = Math.round(radius * 1.58);
    for (let i = 0; i < count; i++) {
      const angle = (i + random() * 0.57) * 2 * Math.PI / count;
      const distance = radius + random() * 4.7;
      const width = 2 + random() * 3.1;
      const height = (0.05 + 0.145 * random() ** 2) * radius;
      const tower = block.clone();
      const uv = tower.attributes.uv;
      const shade = new THREE.Color().setScalar(0.44 + random() * 0.55);
      const tints = new Float32Array(uv.count * 3);
      const start = Math.floor(random() * 32) / 32;
      for (let j = 0; j < uv.count; j++) {
        uv.setXY(j, uv.getX(j) * width / 6, start + uv.getY(j) * height / 13);
        shade.toArray(tints, j * 3);
      }
      tower.setAttribute('color', new THREE.BufferAttribute(tints, 3));
      tower.scale(width, height, 2.7);
      tower.rotateY(angle);
      tower.translate(Math.sin(angle) * distance, height / 2 - 0.2, Math.cos(angle) * distance);
      pieces.push(tower);
    }
    const surface = new THREE.MeshBasicMaterial({ map: windows, vertexColors: true, color: '#bfced9' });
    const row = new THREE.Mesh(mergeGeometries(pieces), surface);
    city.add(row);
    for (const part of pieces) part.dispose();
  }
  block.dispose();
  return city;
}

export function addGardenLights(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const paint = canvas.getContext('2d');
  const glow = paint.createRadialGradient(48, 48, 0, 48, 48, 48);
  glow.addColorStop(0, '#fff1c9');
  glow.addColorStop(0.12, '#ffc17592');
  glow.addColorStop(0.43, '#ff9d4c35');
  glow.addColorStop(1, '#f5903d00');
  paint.fillStyle = glow;
  paint.fillRect(0, 0, 96, 96);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bulb = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pool = new THREE.MeshBasicMaterial({
    map, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const poolPlane = new THREE.PlaneGeometry(2.2, 2.2);
  for (const side of [-1, 1]) {
    for (const z of [5.28, 7.29, 9.3, 11.31]) {
      const light = new THREE.Sprite(bulb);
      light.position.set(1.82 * side, 0.697, z);
      light.scale.setScalar(1.07);
      const halo = new THREE.Mesh(poolPlane, pool);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(1.82 * side, 0.018, z);
      scene.add(light, halo);
    }
  }
}
