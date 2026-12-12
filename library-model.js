import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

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

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitPlane = new THREE.PlaneGeometry(1, 1);
const unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const unitCone = new THREE.ConeGeometry(0.5, 1, 8);
const unitLeaves = mergeVertices(new THREE.IcosahedronGeometry(0.5, 1));

function material(name, color, options = {}) {
  const surface = new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...options });
  surface.name = name;
  return surface;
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
    if (!batches.has(surface)) batches.set(surface, []);
    batches.get(surface).push(piece);
  }

  return {
    box: (surface, center, size, angles) => add(unitBox, surface, center, size, angles),
    plane: (surface, center, size, angles) => add(unitPlane, surface, center, size, angles),
    cylinder: (surface, center, size) => add(unitCylinder, surface, center, size),
    cone: (surface, center, size, angles) => add(unitCone, surface, center, size, angles),
    leaves: (surface, center, size) => add(unitLeaves, surface, center, size),
    finish() {
      for (const [surface, pieces] of batches) {
        const merged = mergeGeometries(pieces);
        for (const piece of pieces) piece.dispose();
        const mesh = new THREE.Mesh(merged, surface);
        mesh.name = surface.name;
        mesh.castShadow = !surface.transparent;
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

function librarySign() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.font = '600 70px "Microsoft YaHei", system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff2db';
  context.fillText('图 书 馆', 256, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return material('Illuminated library sign', '#fff6dc', {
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

  const frame = material('Graphite aluminium', '#3b5264', { roughness: 0.32, metalness: 0.45 });
  const joints = material('Light steel trim', '#7f9bab', { roughness: 0.26, metalness: 0.42 });
  const concrete = material('Slate foundation', '#4b5960');
  const paving = material('Wet slate pavers', '#4b5b66', { roughness: 0.4 });
  const stone = material('Planter stone', '#414f56');
  const wood = material('Honey oak', '#b87b47');
  const walnut = material('Walnut shelving', '#795034');
  const brass = material('Brass hardware', '#c99854', { metalness: 0.55, roughness: 0.33 });
  const paper = material('Paper and spine labels', '#e8cba3');
  const linen = material('Muted green upholstery', '#6d9482');
  const foliage = material('Shade garden foliage', '#283f42');
  const lighterLeaves = material('Coastal sage foliage', '#3d5e54');
  const lamp = material('Warm opal light', '#ffd296', {
    emissive: '#ffae52', emissiveIntensity: 1.05, roughness: 0.35,
  });
  const seamLight = material('Recessed amber light strip', '#ffc88a', {
    emissive: '#ff9d4d', emissiveIntensity: 1.38, roughness: 0.31,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#c6e7fa',
    metalness: 0.08,
    roughness: 0.14,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  glass.name = 'Clear architectural glass';

  const platform = assembly('Pavilion foundation and oak floor');
  platform.box(concrete, [0, 0.128, 0], [width + 0.78, 0.25, depth + 0.74]);
  platform.box(joints, [0, 0.248, 0], [width + 0.77, 0.036, depth + 0.73]);
  const boards = ['#ac7043', '#b37a4c', '#bf8552', '#b78049', '#a86942']
    .map((color, index) => material('Oak floorboard ' + (index + 1), color));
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
      deck.box(frame, [x, y - 0.115, z], [sizeX, 0.16, sizeZ]);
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
  envelope.plane(glass, [0, roof + 0.038, 0], [width, depth, 1], [-Math.PI / 2, 0, 0]);
  for (const x of [-3.76, -1.8, 0, 1.8, 3.76]) roofFrame.box(joints, [x, roof + 0.01, 0], [0.064, 0.08, depth]);
  for (const z of [-1.83, 0, 1.83]) roofFrame.box(frame, [0, roof + 0.01, z], [width, 0.066, 0.067]);
  roofFrame.box(frame, [0, 2.72, halfDepth + 0.077], [1.78, 0.29, 0.106]);
  roofFrame.plane(librarySign(), [0, 2.72, halfDepth + 0.132], [1.65, 0.32, 1]);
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

  const bookMaterials = ['#ca825a', '#be6859', '#c49563', '#587f80', '#396b79', '#638c6e', '#98595f', '#cfb083', '#788da5']
    .map((color, index) => material('Book cloth ' + (index + 1), color));
  function bookcase(shelves, floor, centerX, centerZ, caseWidth, rows) {
    const caseDepth = 0.62;
    const shelfHeight = 0.47;
    const toe = floor + 0.08;
    const caseHeight = rows * shelfHeight + 0.12;
    for (const side of [-1, 1]) {
      shelves.box(walnut, [centerX + side * (caseWidth - 0.075) / 2, toe + caseHeight / 2, centerZ], [0.075, caseHeight, caseDepth]);
    }
    shelves.box(wood, [centerX, toe + caseHeight / 2, centerZ - 0.305], [caseWidth, caseHeight, 0.042]);
    shelves.box(wood, [centerX, toe + caseHeight, centerZ], [caseWidth, 0.075, caseDepth + 0.045]);
    for (let row = 0; row < rows; row += 1) {
      const y = toe + shelfHeight * row;
      shelves.box(walnut, [centerX, y, centerZ], [caseWidth, 0.070, caseDepth]);
      let x = centerX - caseWidth / 2 + 0.13;
      while (x < centerX + caseWidth / 2 - 0.23) {
        const bookWidth = 0.07 + random() * 0.11;
        const bookHeight = 0.225 + random() * 0.155;
        const bookDepth = 0.22 + random() * 0.14;
        const bookX = x + bookWidth / 2;
        const bookY = y + 0.038 + bookHeight / 2;
        const bookZ = centerZ + 0.231 - bookDepth / 2;
        const cover = bookMaterials[Math.floor(random() * bookMaterials.length)];
        shelves.box(cover, [bookX, bookY, bookZ], [bookWidth, bookHeight, bookDepth]);
        if (random() > 0.52) {
          shelves.box(paper, [bookX, bookY - bookHeight * 0.28, centerZ + 0.232], [bookWidth * 0.74, 0.015, 0.006]);
        }
        x += bookWidth + (random() > 0.86 ? 0.16 : 0.021);
      }
    }
  }
  function table(furniture, floor, x, z, length) {
    const tabletop = floor + 0.82;
    furniture.box(wood, [x, tabletop, z], [length, 0.08, 1.1]);
    for (const dx of [-1, 1]) {
      for (const dz of [-0.43, 0.43]) {
        furniture.box(walnut, [x + dx * (length / 2 - 0.15), floor + 0.39, z + dz], [0.075, 0.78, 0.075]);
      }
    }
    for (const side of [-1, 1]) {
      const chairZ = z + side * 0.82;
      for (const dx of [-0.43, 0.43]) {
        const chairX = x + dx;
        furniture.box(linen, [chairX, floor + 0.43, chairZ], [0.44, 0.076, 0.43]);
        furniture.box(wood, [chairX, floor + 0.70, chairZ + side * 0.17], [0.43, 0.35, 0.061]);
        for (const legX of [-0.167, 0.167]) {
          for (const legZ of [-0.16, 0.16]) {
            furniture.box(walnut, [chairX + legX, floor + 0.195, chairZ + legZ], [0.042, 0.39, 0.042]);
          }
        }
      }
    }
    furniture.box(bookMaterials[6], [x - 0.68, tabletop + 0.057, z - 0.20], [0.32, 0.034, 0.23], [0, -0.13, 0]);
    furniture.box(paper, [x + 0.25, tabletop + 0.061, z + 0.22], [0.39, 0.037, 0.26], [0, 0.31, 0]);
    furniture.box(brass, [x + 0.55, tabletop + 0.071, z - 0.21], [0.26, 0.055, 0.18]);
    furniture.cylinder(brass, [x + 0.55, tabletop + 0.26, z - 0.21], [0.048, 0.37, 0.048]);
    furniture.cylinder(lamp, [x + 0.55, tabletop + 0.45, z - 0.21], [0.29, 0.16, 0.29]);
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
  const clay = material('Glazed clay planters', '#ab785a', { roughness: 0.47 });
  const soil = material('Planter soil', '#392e27');
  const rust = material('Cinnamon lounge upholstery', '#b77b60');
  const rug = material('Petrol blue reading rug', '#3e6668');
  const slateScreen = material('Reception display', '#263e51', { roughness: 0.39 });

  function plant(furniture, y, x, z, size) {
    furniture.cylinder(clay, [x, y + size * 0.27, z], [size * 0.47, size * 0.54, size * 0.47]);
    furniture.cylinder(soil, [x, y + size * 0.54, z], [size * 0.43, 0.015, size * 0.43]);
    for (let stem = 0; stem < 8; stem += 1) {
      const angle = stem * 2.39996;
      const reach = size * (0.10 + random() * 0.20);
      const center = [x + Math.cos(angle) * reach, y + size * (0.66 + 0.39 * random()), z + Math.sin(angle) * reach];
      furniture.leaves(stem % 2 ? foliage : lighterLeaves, center, [size * 0.35, size * 0.46, size * 0.35]);
    }
  }

  for (const [index, plan] of furnishings.entries()) {
    const y = levels[index];
    const shelves = assembly('Oak bookshelves and books');
    const furniture = assembly('Reading tables, chairs, and open books');
    for (const shelf of plan.cases) bookcase(shelves, y, ...shelf);
    for (const site of plan.tables) table(furniture, y, ...site);
    for (const site of plan.plants) plant(furniture, y, ...site);

    if (index === 0) {
      const deskY = y + 1.02;
      furniture.box(walnut, [0.50, y + 0.464, -0.85], [2.61, 0.93, 0.64]);
      furniture.box(wood, [0.50, deskY - 0.029, -0.85], [2.76, 0.09, 0.73]);
      for (let slat = 0; slat < 23; slat += 1) {
        furniture.box(wood, [-0.78 + slat * 0.116, y + 0.47, -0.515], [0.069, 0.86, 0.025]);
      }
      furniture.box(brass, [0.50, y + 0.066, -0.481], [2.66, 0.033, 0.032]);
      furniture.box(frame, [0.82, deskY + 0.085, -0.91], [0.080, 0.18, 0.075]);
      furniture.box(slateScreen, [0.82, deskY + 0.24, -0.89], [0.54, 0.32, 0.052], [-0.10, -0.16, 0]);
      furniture.box(paper, [-0.09, deskY + 0.025, -0.66], [0.34, 0.024, 0.25], [0, 0.22, 0]);
    }
    if (index === 2) {
      furniture.box(rug, [0.74, y + 0.01, 1.40], [2.62, 0.018, 2.21]);
      for (const x of [-0.28, 1.76]) {
        furniture.box(walnut, [x, y + 0.215, 1.62], [0.77, 0.38, 0.72]);
        furniture.box(rust, [x, y + 0.445, 1.60], [0.77, 0.12, 0.70]);
        furniture.box(linen, [x, y + 0.58, 1.91], [0.75, 0.58, 0.13], [-0.10, 0, 0]);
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
      const pool = new THREE.PointLight(index === 2 ? '#ffd5a6' : '#ffba76', 15.4, 5.4, 2);
      pool.name = 'Amber pendant';
      pool.position.set(x, fixtureY - 0.26, z);
      lights.add(pool);
    }
    storeys[index].add(shelves.finish(), furniture.finish(), lights);
  }

  const exterior = assembly('Rain-soaked plaza, garden, and paths');
  exterior.plane(material('Wet courtyard base', '#172b3b', { roughness: 0.31 }), [0, -0.035, 0], [55, 55, 1], [-Math.PI / 2, 0, 0]);
  for (let row = 0; row < 6; row += 1) {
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
    exterior.box(walnut, [side * 4.18, 0.43, 4.74], [1.55, 0.092, 0.22]);
    for (let shrub = 0; shrub < 8; shrub += 1) {
      const xPlant = side * 4.18 + (random() - 0.5) * 1.9;
      exterior.leaves(shrub % 2 ? lighterLeaves : foliage, [xPlant, 0.31, 4.43 + random() * 0.15], [0.33, 0.31 + random() * 0.25, 0.36]);
    }
  }
  const treePlants = [
    [-7.2, -4.7, 3.82], [-4.8, -6.7, 4.9], [-0.3, -7.9, 4.2],
    [3.1, -7.7, 4.85], [6.18, -5.2, 4.0], [8.0, -3.6, 4.6], [-8.6, 0.7, 3.45],
  ];
  for (const [x, z, height] of treePlants) {
    exterior.cylinder(walnut, [x, height * 0.24, z], [0.18, height * 0.48, 0.18]);
    for (let tier = 0; tier < 3; tier += 1) {
      const spread = height * (0.49 - tier * 0.095);
      exterior.cone(tier === 2 ? lighterLeaves : foliage,
        [x, height * (0.48 + tier * 0.156), z],
        [spread, height * 0.54, spread], [0, tier * 0.51, 0]);
    }
  }
  model.add(exterior.finish());
  return model;
}
