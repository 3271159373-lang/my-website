import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const building = { halfWidth: 5.4, halfDepth: 3.55, floor: 0.33, roof: 3.62 };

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
  const { halfWidth, halfDepth, floor, roof } = building;
  const midWall = (roof + floor) / 2;
  const wallHeight = roof - floor;
  const width = 2 * halfWidth;
  const depth = 2 * halfDepth;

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
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#c6e7fa',
    metalness: 0.08,
    roughness: 0.14,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  glass.name = 'Clear architectural glass';

  const platform = assembly('Pavilion foundation and oak floor');
  platform.box(concrete, [0, 0.128, 0], [11.64, 0.25, 7.85]);
  platform.box(joints, [0, 0.248, 0], [11.63, 0.036, 7.84]);
  const boards = ['#ac7043', '#b37a4c', '#bf8552', '#b78049', '#a86942']
    .map((color, index) => material('Oak floorboard ' + (index + 1), color));
  for (let row = 0; row < 22; row += 1) {
    const z = -3.82 + row * 0.355;
    platform.box(boards[row % boards.length], [0, floor - 0.04, z], [11.50, 0.08, 0.349]);
  }
  platform.box(concrete, [0, 0.07, 4.34], [2.85, 0.14, 0.88]);
  platform.box(concrete, [0, 0.143, 4.10], [2.85, 0.15, 0.62]);
  platform.box(joints, [0, 0.225, 4.21], [2.79, 0.018, 0.035]);
  model.add(platform.finish());

  const envelope = assembly('All-glass walls, doors, and roof');
  const roofFrame = assembly('Structural mullions and roof frame');
  for (const z of [-halfDepth, halfDepth]) {
    roofFrame.box(frame, [0, roof, z], [width + 0.16, 0.14, 0.12]);
    roofFrame.box(frame, [0, floor + 0.03, z], [width + 0.15, 0.09, 0.10]);
    for (const x of [-halfWidth, -3.6, -1.8, 0, 1.8, 3.6, halfWidth]) {
      if (z === halfDepth && x === 0) continue;
      roofFrame.box(frame, [x, midWall, z], [0.078, wallHeight, 0.12]);
    }

    if (z === halfDepth) {
      for (const x of [-3.6, 3.6]) envelope.plane(glass, [x, midWall, z], [3.6, wallHeight, 1]);
      for (const x of [-1.8, 0, 1.8]) {
        const columnHeight = x === 0 ? 2.49 : wallHeight;
        roofFrame.box(joints, [x, floor + columnHeight / 2, z], [0.045, columnHeight, 0.055]);
      }
      for (const x of [-0.9, 0.9]) {
        envelope.plane(glass, [x, floor + 1.245, z + 0.007], [1.78, 2.49, 1]);
        roofFrame.box(joints, [x, floor + 2.49, z], [1.80, 0.045, 0.07]);
      }
      envelope.plane(glass, [0, roof - (wallHeight - 2.49) / 2, z], [3.6, wallHeight - 2.49, 1]);
      for (const x of [-0.16, 0.16]) {
        roofFrame.box(brass, [x, 1.45, z + 0.065], [0.042, 0.38, 0.048]);
      }
    } else {
      envelope.plane(glass, [0, midWall, z], [width, wallHeight, 1]);
    }
  }
  for (const x of [-halfWidth, halfWidth]) {
    envelope.plane(glass, [x, midWall, 0], [depth, wallHeight, 1], [0, Math.PI / 2, 0]);
    roofFrame.box(frame, [x, roof, 0], [0.14, 0.14, depth]);
    roofFrame.box(frame, [x, floor + 0.03, 0], [0.10, 0.09, depth]);
    for (const z of [-1.78, 0, 1.78]) roofFrame.box(frame, [x, midWall, z], [0.12, wallHeight, 0.07]);
  }
  envelope.plane(glass, [0, roof + 0.027, 0], [width, depth, 1], [-Math.PI / 2, 0, 0]);
  for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) roofFrame.box(joints, [x, roof, 0], [0.058, 0.079, depth]);
  for (const z of [-1.78, 0, 1.78]) roofFrame.box(frame, [0, roof, z], [width, 0.064, 0.063]);
  roofFrame.box(frame, [0, 3.25, halfDepth + 0.062], [1.9, 0.32, 0.10]);
  roofFrame.plane(librarySign(), [0, 3.25, halfDepth + 0.116], [1.68, 0.37, 1]);
  model.add(envelope.finish(), roofFrame.finish());

  const bookMaterials = ['#ca825a', '#be6859', '#c49563', '#587f80', '#396b79', '#638c6e', '#98595f', '#cfb083', '#788da5']
    .map((color, index) => material('Book cloth ' + (index + 1), color));
  const shelves = assembly('Oak bookshelves and books');
  function bookcase(centerX, centerZ, caseWidth, rows) {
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
  for (const x of [-3.6, 0, 3.6]) bookcase(x, -2.49, 2.89, 4);
  bookcase(-3.0, -0.66, 2.48, 2);
  model.add(shelves.finish());

  const furniture = assembly('Reading tables, chairs, and open books');
  const lights = new THREE.Group();
  lights.name = 'Library lighting';

  function table(x, z, length) {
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

  table(2.6, 1.31, 2.83);
  table(-2.85, 1.84, 2.20);
  for (const [x, z, w] of [[2.6, 1.31, 2.69], [-2.85, 1.84, 2.2], [-3.4, -2.0, 2.65], [0, -2.0, 2.65], [3.4, -2.0, 2.65]]) {
    furniture.box(frame, [x, 2.91, z], [w, 0.12, 0.24]);
    furniture.box(lamp, [x, 2.841, z], [w - 0.08, 0.035, 0.198]);
    for (const offset of [-0.36, 0.36]) {
      furniture.cylinder(brass, [x + w * offset, 3.26, z], [0.023, 0.68, 0.023]);
    }
    const pool = new THREE.PointLight('#ffba76', 16, 8, 2);
    pool.name = 'Amber pendant';
    pool.position.set(x, 2.67, z);
    lights.add(pool);
  }
  const roomFill = new THREE.PointLight('#ffc890', 12, 9, 2);
  roomFill.name = 'Central warm fill';
  roomFill.position.set(0, 2.38, 0.17);
  lights.add(roomFill);
  model.add(furniture.finish(), lights);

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
