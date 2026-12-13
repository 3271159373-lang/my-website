import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFloorShade, createLibrarySurfaces } from './library-textures.js?v=5';
import { addReaders } from './library-readers.js?v=5';

const groundLevel = 0.33;
const storeyHeight = 2.75;
export const building = {
  halfWidth: 5.65,
  halfDepth: 3.65,
  floor: groundLevel,
  levels: [groundLevel, groundLevel + storeyHeight, groundLevel + 2 * storeyHeight],
  roof: groundLevel + 3 * storeyHeight,
  storeyHeight,
};
export const entranceCanopy = { halfWidth: 2.025, depth: 1.47, height: 2.555 };

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitRoundedBox = mergeVertices(new RoundedBoxGeometry(1, 1, 1, 2, 0.105));
const unitPlane = new THREE.PlaneGeometry(1, 1);
const unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const unitLeaves = mergeVertices(new THREE.IcosahedronGeometry(0.5, 1));

function material(name, color, options = {}, texture) {
  const surface = new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...options });
  surface.name = name;
  if (texture) {
    surface.map = texture.color;
    surface.normalMap = texture.normal;
    surface.normalScale.setScalar(texture.relief);
    surface.userData.tiling = texture.tiling;
  }
  return surface;
}

function projectTextureCoordinates(geometry, tiling) {
  const { position, normal, uv } = geometry.attributes;
  for (let index = 0; index < position.count; index += 1) {
    const side = Math.abs(normal.getX(index));
    const top = Math.abs(normal.getY(index));
    const front = Math.abs(normal.getZ(index));
    const floor = top >= side && top >= front;
    const u = side > top && side > front ? position.getZ(index) : position.getX(index);
    const v = floor ? position.getZ(index) : position.getY(index);
    uv.setXY(index, u * tiling[0], v * tiling[1]);
  }
}

function assembly(name) {
  const group = new THREE.Group();
  group.name = name;
  const batches = new Map();
  const transform = new THREE.Object3D();

  function add(geometry, surface, center, size, angles = [0, 0, 0]) {
    transform.position.fromArray(center);
    transform.scale.fromArray(size);
    transform.rotation.set(...angles);
    transform.updateMatrix();
    const piece = geometry.clone().applyMatrix4(transform.matrix);
    if (surface.userData.tiling) projectTextureCoordinates(piece, surface.userData.tiling);
    if (!batches.has(surface)) batches.set(surface, []);
    batches.get(surface).push(piece);
  }

  return {
    box: (surface, center, size, angles) => add(unitBox, surface, center, size, angles),
    roundedBox: (surface, center, size, angles) => add(unitRoundedBox, surface, center, size, angles),
    plane: (surface, center, size, angles) => add(unitPlane, surface, center, size, angles),
    cylinder: (surface, center, size, angles) => add(unitCylinder, surface, center, size, angles),
    leaves: (surface, center, size, angles) => add(unitLeaves, surface, center, size, angles),
    finish() {
      for (const [surface, pieces] of batches) {
        const merged = mergeGeometries(pieces);
        for (const piece of pieces) piece.dispose();
        const mesh = new THREE.Mesh(merged, surface);
        mesh.name = surface.name;
        mesh.castShadow = !surface.transparent && surface.userData.castsShadow !== false;
        mesh.receiveShadow = !surface.transparent;
        group.add(mesh);
      }
      return group;
    },
  };
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function librarySign(text = '图 书 馆') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.font = '600 70px "Microsoft YaHei", system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff2db';
  context.fillText(text, 256, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return material('Sign ' + text, '#fff6dc', {
    map: texture,
    emissiveMap: texture,
    emissive: '#ffdaa6',
    emissiveIntensity: 0.65,
    transparent: true,
    depthWrite: false,
  });
}

export function createLibraryModel() {
  const model = new THREE.Group();
  model.name = 'Glass Library';
  const random = randomSequence(45);
  const textures = createLibrarySurfaces();
  const { halfWidth, halfDepth, floor, levels, roof } = building;
  const width = 2 * halfWidth;
  const depth = 2 * halfDepth;
  const opening = { left: 2.93, right: halfWidth - 0.08, halfDepth: 2.24 };
  const storeys = ['01 Entrance and reading hall', '02 Book stacks and study', '03 Glass-roof reading lounge']
    .map((name) => {
      const group = new THREE.Group();
      group.name = name;
      model.add(group);
      return group;
    });

  const frame = material('Graphite aluminium', '#374752', { roughness: 0.29, metalness: 0.63 });
  const ceiling = material('Matt oak ceiling', '#72513c', { roughness: 0.93 }, textures.oak);
  const joints = material('Light steel trim', '#8096a1', { roughness: 0.26, metalness: 0.5 });
  const concrete = material('Slate foundation', '#58636b', { roughness: 0.64 }, textures.stone);
  const paving = material('Wet slate pavers', '#62717b', { roughness: 0.24, metalness: 0.1 }, textures.stone);
  const stone = material('Planter stone', '#4c5c59', { roughness: 0.55 }, textures.stone);
  const wood = material('Honey oak', '#bc905e', { roughness: 0.52 }, textures.oak);
  const walnut = material('Walnut shelving', '#8b6350', { roughness: 0.57 }, textures.oak);
  const brass = material('Brass hardware', '#d9ab64', { metalness: 0.61, roughness: 0.25 });
  const paper = material('Paper and spine labels', '#e8cba3');
  const linen = material('Muted green upholstery', '#77968a', { roughness: 0.92 }, textures.fabric);
  const foliage = material('Shade garden foliage', '#283f42');
  const lighterLeaves = material('Coastal sage foliage', '#3d5e54');
  const lamp = material('Warm opal light', '#ffd296', {
    emissive: '#ffcf8b', emissiveIntensity: 2.06, roughness: 0.62,
  });
  const seamLight = material('Recessed amber light strip', '#ffc88a', {
    emissive: '#ffac4f', emissiveIntensity: 1.72, roughness: 0.46,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#c6e7fa',
    metalness: 0.08,
    roughness: 0.27,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  glass.name = 'Clear architectural glass';
  const overheadGlass = glass.clone();
  overheadGlass.name = 'Clear roof and canopy glazing';
  overheadGlass.opacity = 0.075;
  overheadGlass.roughness = 0.19;

  const platform = assembly('Pavilion foundation and oak floor');
  platform.box(concrete, [0, 0.128, 0], [width + 0.78, 0.25, depth + 0.74]);
  platform.box(joints, [0, 0.248, 0], [width + 0.77, 0.036, depth + 0.73]);
  const boards = ['#af8052', '#b78959', '#c39765', '#b98a56', '#ab7b50']
    .map((color, index) => {
      const board = material('Oak floorboard ' + (index + 1), color, { roughness: 0.48 }, textures.oak);
      board.userData.castsShadow = false;
      return board;
    });
  for (let row = 0; row < 22; row += 1) {
    const z = -3.82 + row * 0.355;
    platform.box(boards[row % boards.length], [0, floor - 0.04, z], [width + 0.62, 0.08, 0.349]);
  }
  platform.box(concrete, [0, 0.07, 4.39], [2.85, 0.14, 0.88]);
  platform.box(concrete, [0, 0.143, 4.16], [2.85, 0.15, 0.62]);
  platform.box(joints, [0, 0.225, 4.27], [2.79, 0.018, 0.035]);
  storeys[0].add(platform.finish());

  for (let index = 1; index < levels.length; index += 1) {
    const y = levels[index];
    const deck = assembly('Oak mezzanine and stair opening');
    function addDeck(left, right, front, back) {
      const sizeX = right - left;
      const sizeZ = back - front;
      const x = (left + right) / 2;
      const z = (front + back) / 2;
      deck.box(ceiling, [x, y - 0.115, z], [sizeX, 0.16, sizeZ]);
      const rows = Math.ceil(sizeZ / 0.30);
      const stride = sizeZ / rows;
      for (let row = 0; row < rows; row += 1) {
        deck.box(boards[row % boards.length], [x, y - 0.017, front + (row + 0.5) * stride],
          [sizeX - 0.009, 0.034, stride - 0.006]);
      }
    }
    addDeck(-halfWidth + 0.02, opening.left, -halfDepth + 0.02, halfDepth - 0.02);
    addDeck(opening.left, opening.right, -halfDepth + 0.02, -opening.halfDepth);
    addDeck(opening.left, opening.right, opening.halfDepth, halfDepth - 0.02);
    deck.plane(glass, [opening.left, y + 0.49, 0], [opening.halfDepth * 2, 0.88, 1], [0, Math.PI / 2, 0]);
    deck.box(brass, [opening.left, y + 0.95, 0], [0.05, 0.05, opening.halfDepth * 2]);
    for (const z of [-opening.halfDepth, 0, opening.halfDepth]) {
      deck.box(joints, [opening.left, y + 0.47, z], [0.042, 0.94, 0.042]);
    }
    storeys[index].add(deck.finish());
  }

  const envelope = assembly('All-glass walls, doors, and roof');
  const roofFrame = assembly('Structural mullions and roof frame');
  const floorLines = [...levels, roof];
  for (const z of [-halfDepth, halfDepth]) {
    for (const line of floorLines) {
      roofFrame.box(frame, [0, line - 0.029, z], [width + 0.17, 0.13, 0.13]);
      if (line !== floor) {
        roofFrame.box(seamLight, [0, line - 0.098, z + Math.sign(z) * 0.054], [width - 0.18, 0.018, 0.022]);
      }
    }
    for (const x of [-halfWidth, -3.76, -1.8, 0, 1.8, 3.76, halfWidth]) {
      const bottom = z === halfDepth && x === 0 ? levels[1] : floor;
      roofFrame.box(frame, [x, (roof + bottom) / 2, z], [0.086, roof - bottom, 0.13]);
    }
    for (const [index, y] of levels.entries()) {
      const height = floorLines[index + 1] - y;
      if (index !== 0 || z !== halfDepth) {
        envelope.plane(glass, [0, y + height / 2, z], [width, height, 1]);
        continue;
      }
      const sidePane = halfWidth - 1.8;
      for (const side of [-1, 1]) {
        envelope.plane(glass, [side * (1.8 + sidePane / 2), y + height / 2, z], [sidePane, height, 1]);
      }
      const doorHeight = 2.13;
      for (const x of [-0.9, 0.9]) {
        envelope.plane(glass, [x, y + doorHeight / 2, z + 0.012], [1.77, doorHeight, 1]);
      }
      envelope.plane(glass, [0, y + (doorHeight + height) / 2, z], [3.6, height - doorHeight, 1]);
      roofFrame.box(joints, [0, y + doorHeight, z], [3.6, 0.055, 0.07]);
      roofFrame.box(joints, [0, y + doorHeight / 2, z + 0.015], [0.045, doorHeight, 0.06]);
      for (const x of [-0.16, 0.16]) {
        roofFrame.box(brass, [x, 1.45, z + 0.065], [0.042, 0.38, 0.048]);
      }
    }
  }
  for (const x of [-halfWidth, halfWidth]) {
    envelope.plane(glass, [x, (roof + floor) / 2, 0], [depth, roof - floor, 1], [0, Math.PI / 2, 0]);
    for (const line of floorLines) {
      roofFrame.box(frame, [x, line - 0.029, 0], [0.13, 0.13, depth]);
      if (line !== floor) {
        roofFrame.box(seamLight, [x + Math.sign(x) * 0.054, line - 0.098, 0], [0.022, 0.018, depth - 0.16]);
      }
    }
    for (const z of [-1.83, 0, 1.83]) {
      roofFrame.box(frame, [x, (roof + floor) / 2, z], [0.12, roof - floor, 0.075]);
    }
  }
  envelope.plane(overheadGlass, [0, roof + 0.038, 0], [width, depth, 1], [-Math.PI / 2, 0, 0]);
  for (const x of [-3.76, -1.8, 0, 1.8, 3.76]) roofFrame.box(joints, [x, roof + 0.01, 0], [0.064, 0.08, depth]);
  for (const z of [-1.83, 0, 1.83]) roofFrame.box(frame, [0, roof + 0.01, z], [width, 0.066, 0.067]);
  roofFrame.roundedBox(frame, [0, 2.72, halfDepth + 0.077], [2.10, 0.31, 0.106]);
  roofFrame.plane(librarySign(), [0, 2.72, halfDepth + 0.132], [1.99, 0.35, 1]);

  const canopy = assembly('Cantilevered glass entrance canopy');
  const canopyDepth = entranceCanopy.depth;
  const canopyY = entranceCanopy.height - 0.035;
  const canopyZ = halfDepth + canopyDepth / 2 + 0.01;
  canopy.plane(overheadGlass, [0, entranceCanopy.height, canopyZ], [entranceCanopy.halfWidth * 2, canopyDepth, 1], [-Math.PI / 2, 0, 0]);
  canopy.box(frame, [0, canopyY, canopyZ + canopyDepth / 2], [4.12, 0.087, 0.089]);
  for (const x of [-2.01, -0.68, 0.68, 2.01]) {
    canopy.box(joints, [x, canopyY, canopyZ], [0.056, 0.074, canopyDepth]);
  }
  for (const x of [-1.13, 1.13]) {
    canopy.box(seamLight, [x, canopyY - 0.05, canopyZ + canopyDepth / 2 - 0.02], [1.28, 0.026, 0.047]);
    canopy.cylinder(brass, [x * 1.65, canopyY + 0.23, canopyZ - 0.17], [0.022, 1.09, 0.022], [-1.08, 0, 0]);
  }
  model.add(canopy.finish());
  model.add(envelope.finish(), roofFrame.finish());

  const staircase = assembly('Two connecting oak and brass stair flights');
  for (let flight = 0; flight < levels.length - 1; flight += 1) {
    const firstY = levels[flight];
    const lastY = levels[flight + 1];
    const firstZ = opening.halfDepth * (flight === 0 ? 1 : -1);
    const lastZ = -firstZ;
    const x = flight === 0 ? 3.61 : 4.91;
    const stepCount = 16;
    const rise = (lastY - firstY) / stepCount;
    const tread = (lastZ - firstZ) / stepCount;
    for (let step = 0; step < stepCount; step += 1) {
      const z = firstZ + (step + 0.5) * tread;
      const y = firstY + (step + 1) * rise;
      staircase.box(wood, [x, y - 0.042, z], [1.17, 0.084, Math.abs(tread) + 0.027]);
      staircase.box(brass, [x, y - 0.021, z - tread / 2], [1.09, 0.018, 0.027]);
      if ((step + 1) % 4 === 0 || step === 0) {
        for (const side of [-1, 1]) {
          staircase.box(joints, [x + side * 0.552, y + 0.45, z], [0.036, 0.90, 0.036]);
        }
      }
    }
    const angle = Math.atan2(firstY - lastY, lastZ - firstZ);
    const length = Math.hypot(lastY - firstY, lastZ - firstZ);
    for (const side of [-1, 1]) {
      const edgeX = x + side * 0.552;
      staircase.box(frame, [edgeX, (firstY + lastY) / 2 - 0.06, 0], [0.073, 0.16, length], [angle, 0, 0]);
      staircase.box(brass, [edgeX, (firstY + lastY) / 2 + 0.99, 0], [0.055, 0.046, length], [angle, 0, 0]);
    }
  }
  model.add(staircase.finish());

  const bookMaterials = ['#a84e2d', '#7c3542', '#d4a76c', '#335657', '#183f56', '#577770', '#82474b', '#d0b397', '#507186']
    .map((color, index) => material('Book cloth ' + (index + 1), color));
  function bookcase(shelves, floor, centerX, centerZ, caseWidth, rows) {
    const caseDepth = 0.62;
    const shelfHeight = 0.47;
    const toe = floor + 0.08;
    const caseHeight = rows * shelfHeight + 0.025;
    shelves.box(walnut, [centerX, floor + 0.04, centerZ], [caseWidth - 0.12, 0.08, 0.54]);
    for (const side of [-1, 1]) {
      shelves.box(walnut, [centerX + side * (caseWidth - 0.075) / 2, toe + caseHeight / 2, centerZ], [0.075, caseHeight, caseDepth]);
    }
    shelves.box(wood, [centerX, toe + caseHeight / 2, centerZ - 0.305], [caseWidth, caseHeight, 0.042]);
    shelves.box(wood, [centerX, toe + caseHeight, centerZ], [caseWidth + 0.026, 0.075, caseDepth + 0.045]);
    shelves.box(seamLight, [centerX, toe + caseHeight - 0.045, centerZ + 0.263], [caseWidth - 0.17, 0.012, 0.035]);
    for (let row = 0; row < rows; row += 1) {
      const y = toe + shelfHeight * row;
      shelves.box(walnut, [centerX, y, centerZ], [caseWidth, 0.070, caseDepth]);
      let x = centerX - caseWidth / 2 + 0.13;
      while (x < centerX + caseWidth / 2 - 0.23) {
        const bookWidth = 0.042 + random() * 0.07;
        const bookHeight = 0.235 + random() * 0.136;
        const bookDepth = 0.22 + random() * 0.14;
        const bookX = x + bookWidth / 2;
        const bookY = y + 0.038 + bookHeight / 2;
        const bookZ = centerZ + 0.231 - bookDepth / 2;
        const cover = bookMaterials[Math.floor(random() * bookMaterials.length)];
        shelves.box(cover, [bookX, bookY, bookZ], [bookWidth, bookHeight, bookDepth]);
        if (random() > 0.29) {
          shelves.box(paper, [bookX, bookY - bookHeight * 0.32, centerZ + 0.232], [bookWidth * 0.74, 0.014, 0.006]);
          shelves.box(brass, [bookX, bookY + bookHeight * 0.24, centerZ + 0.232], [bookWidth * 0.74, 0.008, 0.006]);
        }
        x += bookWidth + (random() > 0.92 ? 0.084 : 0.008);
      }
    }
  }
  function table(furniture, floor, x, z, length) {
    const tabletop = floor + 0.82;
    furniture.roundedBox(wood, [x, tabletop, z], [length, 0.087, 1.12]);
    for (const dx of [-1, 1]) {
      for (const dz of [-0.43, 0.43]) {
        furniture.box(walnut, [x + dx * (length / 2 - 0.15), floor + 0.39, z + dz], [0.075, 0.78, 0.075]);
      }
    }
    for (const side of [-1, 1]) {
      const chairZ = z + side * 0.82;
      for (const dx of [-0.43, 0.43]) {
        const chairX = x + dx;
        furniture.roundedBox(linen, [chairX, floor + 0.43, chairZ], [0.44, 0.091, 0.43]);
        furniture.roundedBox(wood, [chairX, floor + 0.67, chairZ + side * 0.17], [0.43, 0.43, 0.067], [side * 0.11, 0, 0]);
        for (const legX of [-0.167, 0.167]) {
          for (const legZ of [-0.16, 0.16]) {
            furniture.box(walnut, [chairX + legX, floor + 0.195, chairZ + legZ], [0.042, 0.39, 0.042]);
          }
        }
      }
    }
    furniture.box(bookMaterials[6], [x - 0.68, tabletop + 0.057, z - 0.20], [0.32, 0.034, 0.23], [0, -0.13, 0]);
    for (const side of [-1, 1]) {
      const pageX = x + 0.43 + 0.085 * side;
      furniture.box(bookMaterials[4], [pageX, tabletop + 0.056, z + 0.28], [0.177, 0.018, 0.246]);
      furniture.box(paper, [pageX, tabletop + 0.081, z + 0.28], [0.168, 0.032, 0.233], [0, 0, -side * 0.096]);
      for (let line = 0; line < 8; line++) {
        furniture.box(walnut, [pageX, tabletop + 0.098, z + 0.203 + line * 0.021], [0.118, 0.001, 0.002], [0, 0, -side * 0.096]);
      }
    }
    furniture.box(brass, [x + 0.55, tabletop + 0.071, z - 0.21], [0.26, 0.055, 0.18]);
    furniture.cylinder(brass, [x + 0.55, tabletop + 0.26, z - 0.21], [0.048, 0.37, 0.048]);
    furniture.cylinder(lamp, [x + 0.55, tabletop + 0.42, z - 0.21], [0.25, 0.09, 0.25]);
    furniture.leaves(linen, [x + 0.55, tabletop + 0.494, z - 0.21], [0.35, 0.144, 0.35]);
    furniture.cylinder(brass, [x + 0.55, tabletop + 0.568, z - 0.21], [0.046, 0.032, 0.046]);
  }

  const furnishings = [
    {
      cases: [[-3.75, -2.56, 2.6, 3], [-0.62, -2.56, 2.78, 3]],
      tables: [[-2.9, 1.13, 2.65]],
      fixtures: [[-2.9, 1.13, 2.48], [0.60, -1.45, 2.24], [-3.6, -2.10, 2.37]],
      plants: [[-4.82, 2.52, 0.8], [1.91, -2.80, 0.7]],
    },
    {
      cases: [[-3.82, -2.57, 2.43, 4], [-0.94, -2.57, 2.67, 4], [1.83, -2.57, 1.93, 4],
        [-3.46, -0.23, 2.62, 2], [-0.34, -0.43, 2.50, 2]],
      tables: [[-2.82, 1.54, 2.54]],
      fixtures: [[-2.9, 1.48, 2.36], [-3.26, -1.88, 2.65], [0.55, -1.86, 2.28]],
      plants: [[-4.94, 2.65, 0.67]],
    },
    {
      cases: [[-3.66, -2.66, 2.53, 2], [-0.55, -2.66, 2.70, 2]],
      tables: [[-2.72, 0.37, 2.78]],
      fixtures: [[-2.72, 0.37, 2.25], [0.82, 1.09, 1.81], [-0.65, -2.08, 2.14]],
      plants: [[-4.82, 2.64, 1.02], [2.22, -2.70, 0.92], [-4.84, -1.48, 0.72]],
    },
  ];
  const clay = material('Glazed clay planters', '#ab785a', { roughness: 0.37 });
  const soil = material('Planter soil', '#392e27');
  const rust = material('Cinnamon lounge upholstery', '#a36c56', { roughness: 0.93 }, textures.fabric);
  const rug = material('Petrol blue reading rug', '#3e6668', { roughness: 0.98 }, textures.fabric);
  const slateScreen = material('Reception display', '#263e51', { roughness: 0.39 });

  function plant(furniture, y, x, z, size) {
    furniture.cylinder(clay, [x, y + size * 0.27, z], [size * 0.47, size * 0.54, size * 0.47]);
    furniture.cylinder(soil, [x, y + size * 0.54, z], [size * 0.43, 0.015, size * 0.43]);
    for (let stem = 0; stem < 14; stem += 1) {
      const angle = stem * 2.39996;
      const lean = 0.13 + random() * 1.04;
      const length = size * (0.44 + random() * 0.56);
      const reach = Math.sin(lean) * length * 0.43;
      const center = [x + Math.sin(angle) * reach, y + size * 0.55 + length * 0.42 * Math.cos(lean), z + Math.cos(angle) * reach];
      furniture.leaves(stem % 2 ? foliage : lighterLeaves, center, [size * 0.15, length, size * 0.043], [lean, angle, 0, 'YXZ']);
    }
  }

  for (const [index, plan] of furnishings.entries()) {
    const y = levels[index];
    const shelves = assembly('Oak bookshelves and books');
    const furniture = assembly('Reading tables, chairs, and open books');
    const shadow = new THREE.MeshBasicMaterial({
      map: createFloorShade(plan, index, width, depth), transparent: true, depthWrite: false,
    });
    shadow.name = 'Contact shade ' + (index + 1);
    furniture.plane(shadow, [0, y + 0.003, 0], [width, depth, 1], [-Math.PI / 2, 0, 0]);
    for (const shelf of plan.cases) bookcase(shelves, y, ...shelf);
    for (const site of plan.tables) table(furniture, y, ...site);
    for (const site of plan.plants) plant(furniture, y, ...site);

    // Recessed timber battens and a light wash above the tall bookcases.
    if (index < 2) {
      for (let batten = 0; batten < 35; batten++) {
        furniture.box(walnut, [-5.46 + batten * 0.24, y + 2.525, 0], [0.075, 0.056, 7.13]);
      }
      furniture.box(seamLight, [-1.33, y + 2.49, -2.86], [8.18, 0.022, 0.05]);
    }
    for (const z of [-2.46, -1.95, -1.44]) {
      const height = 1.92 + (z + 2.46) * 0.37;
      const x = 3.95 + Math.sin(z * 5) * 0.33;
      furniture.cylinder(brass, [x, y + (height + 2.66) / 2, z], [0.017, 2.66 - height, 0.017]);
      furniture.leaves(lamp, [x, y + height, z], [0.245, 0.245, 0.245]);
    }

    if (index === 0) {
      const deskY = y + 1.02;
      furniture.box(walnut, [0.50, y + 0.464, -0.85], [2.61, 0.93, 0.64]);
      furniture.roundedBox(wood, [0.50, deskY - 0.029, -0.85], [2.77, 0.11, 0.74]);
      for (let slat = 0; slat < 23; slat += 1) {
        furniture.box(wood, [-0.78 + slat * 0.116, y + 0.47, -0.515], [0.069, 0.86, 0.025]);
      }
      furniture.box(brass, [0.50, y + 0.066, -0.481], [2.66, 0.033, 0.032]);
      furniture.box(frame, [0.82, deskY + 0.085, -0.91], [0.080, 0.18, 0.075]);
      furniture.box(slateScreen, [0.82, deskY + 0.24, -0.89], [0.54, 0.32, 0.052], [-0.10, -0.16, 0]);
      furniture.box(paper, [-0.09, deskY + 0.025, -0.66], [0.34, 0.024, 0.25], [0, 0.22, 0]);
      furniture.box(frame, [0.5, y + 0.55, -0.48], [0.98, 0.22, 0.036]);
      furniture.plane(librarySign('借 阅 处'), [0.50, y + 0.55, -0.459], [0.88, 0.217, 1]);
    }
    if (index === 2) {
      furniture.roundedBox(rug, [0.74, y + 0.012, 1.40], [2.62, 0.022, 2.21]);
      for (const x of [-0.28, 1.76]) {
        furniture.roundedBox(walnut, [x, y + 0.215, 1.62], [0.79, 0.38, 0.72]);
        furniture.roundedBox(rust, [x, y + 0.445, 1.60], [0.77, 0.16, 0.70]);
        furniture.roundedBox(linen, [x, y + 0.63, 1.91], [0.75, 0.61, 0.18], [-0.14, 0, 0]);
        for (const offset of [-0.36, 0.36]) {
          furniture.roundedBox(linen, [x + offset, y + 0.55, 1.62], [0.18, 0.23, 0.64]);
        }
      }
      furniture.cylinder(brass, [0.74, y + 0.24, 1.29], [0.076, 0.47, 0.076]);
      furniture.cylinder(wood, [0.74, y + 0.49, 1.29], [0.72, 0.069, 0.72]);
      furniture.box(paper, [0.71, y + 0.54, 1.33], [0.26, 0.02, 0.20], [0, -0.37, 0]);
    }

    const lights = new THREE.Group();
    lights.name = 'Reading and shelf lighting';
    for (const [x, z, length] of plan.fixtures) {
      const fixtureY = y + 2.34;
      if (index === 2) {
        for (const offset of [-0.32, 0, 0.32]) {
          const lampX = x + length * offset;
          const lampY = fixtureY - (offset === 0 ? 0.10 : 0);
          furniture.cylinder(brass, [lampX, lampY + 0.22, z], [0.024, 0.40, 0.024]);
          furniture.cylinder(brass, [lampX, lampY + 0.046, z], [0.37, 0.085, 0.37]);
          furniture.cylinder(lamp, [lampX, lampY - 0.021, z], [0.33, 0.066, 0.33]);
        }
      } else {
        furniture.box(frame, [x, fixtureY, z], [length, 0.085, 0.18]);
        furniture.box(lamp, [x, fixtureY - 0.049, z], [length - 0.06, 0.025, 0.143]);
        for (const offset of [-0.36, 0.36]) {
          furniture.cylinder(brass, [x + length * offset, fixtureY + 0.15, z], [0.022, 0.28, 0.022]);
        }
      }
      const pool = new THREE.PointLight(index === 2 ? '#ffd7a2' : '#ffc88d', 11.5, 5.6, 2);
      pool.name = 'Amber pendant';
      pool.position.set(x, fixtureY - 0.34, z + (z < -1.70 ? 0.49 : 0));
      lights.add(pool);
    }
    storeys[index].add(shelves.finish(), furniture.finish(), lights);
  }

  const exterior = assembly('Rain-soaked plaza, garden, and paths');
  const charcoal = material('Rain-dark basalt edging', '#34444b', { roughness: 0.50 }, textures.stone);
  const bark = material('Weathered bark', '#3b3b34', { roughness: 0.93 }, textures.oak);
  const canopyShades = [
    material('Deep fern leaves', '#263c3a', { roughness: 0.86 }),
    material('Cool moss leaves', '#39574a', { roughness: 0.83 }),
    material('Rain-washed jade leaves', '#496253', { roughness: 0.79 }),
  ];
  exterior.plane(material('Wet courtyard base', '#172b3b', { roughness: 0.30 }, textures.stone),
    [0, -0.035, 0], [64, 64, 1], [-Math.PI / 2, 0, 0]);
  for (let row = 0; row < 17; row += 1) {
    for (const x of [-0.9, 0, 0.9]) {
      exterior.box(paving, [x, -0.007, 4.9 + row * 0.76], [0.87, 0.036, 0.73]);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 6.35;
    for (const z of [-2.88, -1.65, -0.43, 0.8, 2.03, 3.25]) {
      exterior.box(paving, [x, -0.007, z], [1.05, 0.034, 1.18]);
    }
    exterior.box(stone, [side * 4.18, 0.11, 4.55], [2.18, 0.27, 0.63]);
    exterior.roundedBox(walnut, [side * 4.18, 0.43, 4.74], [1.55, 0.092, 0.22]);
    exterior.roundedBox(charcoal, [side * 6.73, 0.04, 0.23], [0.16, 0.12, 7.5]);
    for (let shrub = 0; shrub < 8; shrub += 1) {
      const xPlant = side * 4.18 + (random() - 0.5) * 1.9;
      exterior.leaves(canopyShades[shrub % canopyShades.length],
        [xPlant, 0.31, 4.43 + random() * 0.15], [0.39, 0.31 + random() * 0.25, 0.40]);
    }
    for (const z of [5.28, 7.29, 9.3, 11.31]) {
      const postX = side * 1.82;
      exterior.roundedBox(charcoal, [postX, 0.061, z], [0.25, 0.12, 0.25]);
      exterior.roundedBox(frame, [postX, 0.37, z], [0.14, 0.65, 0.15]);
      exterior.roundedBox(lamp, [postX, 0.693, z], [0.152, 0.094, 0.152]);
      exterior.roundedBox(frame, [postX, 0.754, z], [0.169, 0.055, 0.174]);
    }
    exterior.roundedBox(charcoal, [side * 9.24, 0.055, -1.68], [4.55, 0.155, 11.82]);
    exterior.box(seamLight, [side * 6.97, 0.092, -0.42], [0.046, 0.026, 8.95]);
    for (let patch = 0; patch < 46; patch += 1) {
      const patchX = side * (6.94 + random() * 3.84);
      const patchZ = -4.9 + random() * 8.1;
      exterior.leaves(canopyShades[patch % canopyShades.length],
        [patchX, 0.24, patchZ], [0.75 + random() * 0.51, 0.30 + random() * 0.54, 0.71 + random() * 0.45]);
    }
  }
  const treePlants = [
    [-7.5, -4.65, 5.8], [-4.8, -7.3, 6.3], [-0.3, -8.65, 5.8],
    [3.55, -8.2, 6.45], [7.25, -6.24, 6.25], [9.3, -2.94, 5.15], [-9.1, -0.68, 4.6],
    [-12.1, -6.3, 6.35], [10.8, -8.8, 6.26], [-8.4, -10.6, 7.0],
  ];
  for (const [x, z, height] of treePlants) {
    exterior.cylinder(bark, [x, height * 0.33, z], [0.19, height * 0.66, 0.18], [0, 0, 0.024]);
    for (let branch = 0; branch < 7; branch += 1) {
      const angle = branch * 2.39996 + 0.4;
      const spread = height * (0.08 + random() * 0.12);
      const dx = Math.cos(angle) * spread;
      const dz = Math.sin(angle) * spread;
      const y = height * (0.59 + random() * 0.22);
      exterior.cylinder(bark, [x + dx / 2, y - height * 0.075, z + dz / 2],
        [0.085, Math.hypot(dx, height * 0.15, dz), 0.075],
        [Math.atan2(dz, height * 0.15), 0, -Math.atan2(dx, height * 0.15)]);
      for (let tuft = 0; tuft < 3; tuft += 1) {
        const reach = height * (0.17 + random() * 0.09);
        exterior.leaves(canopyShades[(branch + tuft) % canopyShades.length],
          [x + dx + (random() - 0.5) * reach, y + (random() - 0.24) * reach, z + dz + (random() - 0.5) * reach],
          [reach * (1 + random() * 0.45), reach * (1.1 + random() * 0.3), reach * (0.95 + random() * 0.43)],
          [random() * 0.45, angle, random() * 0.43]);
      }
    }
  }
  model.add(exterior.finish());
  addReaders(model, levels, furnishings.map((plan) => plan.tables[0]));
  return model;
}
