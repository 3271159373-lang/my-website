import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Routes are measured along the clear aisles in the XZ plane.
const readers = [
  {
    floor: 0, scale: 1.02, coat: '#c8683d', trousers: '#303c4c', hair: '#34232a', skin: '#cf8964',
    style: 'bun', bag: '#374d52', offset: 1.9, duration: 7.6,
    route: [[-3.68, 2.86], [-1.75, 2.85], [0.24, 2.67], [1.21, 1.75], [1.18, 0.13]],
  },
  {
    floor: 0, scale: 0.98, coat: '#6f9997', trousers: '#4b3633', hair: '#292125', skin: '#edb38f',
    style: 'short', offset: 8.4, duration: 4.7,
    route: [[-4.52, -1.49], [-3.1, -1.29], [-1.55, -1.50]],
  },
  {
    floor: 1, scale: 1.05, coat: '#4c8594', trousers: '#2b3041', hair: '#44291c', skin: '#e4ae82',
    style: 'short', bag: '#773e2e', offset: 14.6, duration: 8.1,
    route: [[-3.65, 3.06], [-1.76, 3.02], [0.47, 2.79], [1.66, 1.57], [1.60, 0.36], [1.52, -1.58]],
  },
  {
    floor: 2, scale: 0.97, coat: '#e9b054', trousers: '#44425e', hair: '#482823', skin: '#b97958',
    style: 'bob', offset: 4.35, duration: 6.85,
    route: [[-3.8, 2.18], [-2.69, 2.59], [-1.38, 2.91], [0.57, 2.95], [2.21, 2.89]],
  },
  {
    floor: 2, scale: 1, coat: '#b55d62', trousers: '#374448', hair: '#261f23', skin: '#f4bc91',
    style: 'bun', offset: 16.3, duration: 5.3,
    route: [[-3.88, -1.55], [-1.8, -1.32], [0.02, -1.22], [1.09, -1.67]],
  },
];

const cycle = 20;
const studyGroup = [
  { coat: '#5a7978', trousers: '#383941', hair: '#241e1f', skin: '#e8aa81', style: 'bob' },
  { coat: '#a4513b', trousers: '#333349', hair: '#283038', skin: '#bd7958', style: 'bun' },
  { coat: '#d3ae7d', trousers: '#26383c', hair: '#54392a', skin: '#dfa17d', style: 'short' },
];
const sphere = new THREE.SphereGeometry(0.5, 14, 10);
const box = new THREE.BoxGeometry();
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
cloth.name = 'Reader clothing and accessories';

// All the pieces attached to one joint render together.
function joint(parent, name, position, pieces) {
  const geometry = pieces.map(([shape, shade, center, size, tilt = 0]) => {
    const part = shape.clone();
    part.scale(...size);
    part.rotateX(tilt);
    part.translate(...center);
    const color = new THREE.Color(shade);
    const rgb = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    part.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    return part;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geometry), cloth);
  for (const piece of geometry) piece.dispose();
  mesh.name = name;
  mesh.position.set(...position);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeReader(parent, name, outfit) {
  const { coat, trousers, hair, skin, style, bag } = outfit;
  const root = new THREE.Group();
  root.name = name;
  root.scale.setScalar(outfit.scale);
  parent.add(root);
  const trunk = [
    [sphere, trousers, [0, 0.02, 0], [0.34, 0.22, 0.245]],
    [sphere, coat, [0, 0.281, 0], [0.417, 0.625, 0.293]],
    [sphere, coat, [0, 0.118, 0], [0.382, 0.32, 0.273]],
    [sphere, skin, [0, 0.586, 0], [0.129, 0.20, 0.14]],
    [sphere, '#e9dbbb', [0, 0.535, 0.011], [0.248, 0.088, 0.215]],
  ];
  if (bag) {
    trunk.push(
      [sphere, bag, [0, 0.30, -0.155], [0.337, 0.445, 0.23]],
      [box, bag, [0, 0.245, -0.24], [0.24, 0.15, 0.068]],
      [box, '#dfb381', [0, 0.312, -0.277], [0.224, 0.017, 0.009]],
    );
    for (const side of [-1, 1]) trunk.push([box, bag, [side * 0.132, 0.412, 0.089], [0.037, 0.25, 0.025], -0.38]);
  }
  const torso = joint(root, name + '_Torso', [0, 0, 0], trunk);
  const face = [
    [sphere, skin, [0, 0.115, 0.019], [0.263, 0.335, 0.274]],
    [sphere, hair, [0, 0.206, -0.005], [0.289, 0.226, 0.30]],
    [sphere, hair, [0, 0.104, -0.078], [0.269, 0.257, 0.162]],
    [sphere, skin, [0, 0.093, 0.149], [0.046, 0.058, 0.042]],
  ];
  for (const side of [-1, 1]) {
    face.push(
      [sphere, '#382b2b', [side * 0.056, 0.129, 0.141], [0.019, 0.026, 0.016]],
      [sphere, skin, [side * 0.129, 0.094, 0], [0.039, 0.079, 0.046]],
    );
    if (style === 'bob') face.push([sphere, hair, [side * 0.113, 0.075, -0.021], [0.091, 0.296, 0.21]]);
  }
  if (style === 'bun') face.push([sphere, hair, [0, 0.264, -0.113], [0.19, 0.17, 0.19]]);
  const head = joint(torso, name + '_Head', [0, 0.608, 0.012], face);
  const limbs = [-1, 1].map((side) => {
    const prefix = name + (side < 0 ? '_Left' : '_Right');
    const elbow = outfit.seated ? -1.15 : -0.33;
    const arm = joint(torso, prefix + 'Arm', [side * 0.203, 0.473, 0], [
      [sphere, coat, [0, -0.116, 0], [0.135, 0.373, 0.153]],
      [sphere, coat, [0, -0.235 - 0.14 * Math.cos(elbow), -0.14 * Math.sin(elbow)], [0.112, 0.311, 0.119], elbow],
      [sphere, skin, [0, -0.235 - 0.29 * Math.cos(elbow), -0.29 * Math.sin(elbow)], [0.092, 0.146, 0.105], elbow],
    ]);
    const thigh = joint(root, prefix + 'Thigh', [side * 0.087, 0, 0], [
      [sphere, trousers, [0, -0.195, 0], [0.165, 0.52, 0.202]],
    ]);
    const shin = joint(thigh, prefix + 'Shin', [0, -0.405, 0], [
      [sphere, trousers, [0, -0.175, 0], [0.129, 0.49, 0.15]],
      [sphere, trousers, [0, -0.014, 0], [0.122, 0.145, 0.14]],
    ]);
    const foot = joint(shin, prefix + 'Foot', [0, -0.405, 0], [
      [sphere, '#382d2b', [0, -0.022, 0.053], [0.144, 0.117, 0.263]],
      [sphere, '#ede2ce', [0, -0.063, 0.055], [0.141, 0.044, 0.272]],
    ]);
    return { side, arm, thigh, shin, foot };
  });
  return { root, torso, head, limbs };
}

function poseReader(actor, path, reader, time) {
  const local = (time + reader.offset) % cycle;
  const returning = local >= cycle / 2;
  const elapsed = local % (cycle / 2);
  // Ease the first and last step while keeping an even pace through the aisle.
  const ramp = 0.38;
  const remaining = Math.max(0, reader.duration - elapsed);
  const travelTime = reader.duration - ramp;
  let progress = (elapsed - ramp / 2) / travelTime;
  if (elapsed < ramp) progress = elapsed ** 2 / (2 * ramp * travelTime);
  if (remaining < ramp) progress = 1 - remaining ** 2 / (2 * ramp * travelTime);
  const along = returning ? 1 - progress : progress;
  const location = path.getPointAt(along);
  const facing = path.getTangentAt(along);
  const turn = THREE.MathUtils.smoothstep(elapsed, cycle / 2 - 1.18, cycle / 2 - 0.1);
  const heading = Math.atan2(facing.x, facing.z) + (returning ? Math.PI : 0);
  const browse = THREE.MathUtils.smoothstep(elapsed, reader.duration - 0.32, reader.duration + 0.54);
  const lookAtBooks = Math.atan2(Math.sin(Math.PI - heading), Math.cos(Math.PI - heading));
  const yaw = heading + turn * Math.PI + lookAtBooks * browse * (1 - turn);
  actor.root.position.copy(location);
  actor.root.rotation.y = yaw;

  const distance = path.getLength() / reader.scale;
  const strides = Math.max(2, Math.round(distance / 1.03));
  const phase = progress * strides;
  const swing = Math.sin(phase * 2 * Math.PI);
  const weight = THREE.MathUtils.smoothstep(Math.min(progress, 1 - progress) * distance, 0, 0.28);
  const height = 0.88 - weight * (0.042 - 0.029 * swing * swing);
  actor.torso.position.y = height;
  actor.torso.rotation.set(0.045 * weight, 0.092 * weight * Math.cos(phase * 2 * Math.PI), 0.025 * weight * swing);
  const look = Math.sin(time * Math.PI * 0.6 + reader.offset);
  actor.head.rotation.set(0.035 + (1 - weight) * 0.16, 0.17 * look + 0.52 * Math.sin(turn * Math.PI), 0);

  for (const { arm, thigh, shin, foot, side } of actor.limbs) {
    const step = (phase + (side > 0 ? 0.5 : 0)) % 1;
    const airborne = Math.max(0, step * 2 - 1);
    // Hold the planted foot in place while the other foot passes it.
    const offset = step < 0.5 ? 0.25 - step : -0.25 + 0.5 * THREE.MathUtils.smoothstep(airborne, 0, 1);
    const reach = offset * weight * distance / strides;
    const lift = Math.sin(airborne * Math.PI) * weight * 0.108;
    const drop = height - 0.085 - lift;
    const bend = Math.acos(Math.min(1, Math.hypot(drop, reach) / 0.81));
    thigh.position.y = height;
    thigh.rotation.x = -Math.atan2(reach, drop) - bend;
    shin.rotation.x = 2 * bend;
    foot.rotation.x = -thigh.rotation.x - shin.rotation.x + lift * 1.35;
    arm.rotation.x = reach * 1.42 - 0.05;
    arm.rotation.z = side * 0.056;
  }
}

function seatReaders(visitors, levels, tables, tracks) {
  for (const [index, outfit] of studyGroup.entries()) {
    const actor = makeReader(visitors, 'Student_' + (index + 1), { ...outfit, scale: 1, seated: true });
    const [x, z] = tables[index];
    actor.root.position.set(x + 0.43, levels[index], z + 0.82);
    actor.root.rotation.y = Math.PI;
    actor.torso.position.y = 0.535;
    actor.torso.rotation.x = 0.16;
    for (const { thigh, shin, arm, side } of actor.limbs) {
      thigh.position.y = 0.535;
      thigh.rotation.x = -1.47;
      shin.rotation.x = 1.47;
      arm.rotation.x = -0.82;
      arm.rotation.z = -side * 0.06;
    }
    const times = [];
    const rotations = [];
    for (let i = 0; i <= 80; i++) {
      const phase = i * Math.PI / 40;
      times.push(cycle * i / 80);
      actor.head.rotation.set(0.39 + 0.105 * Math.sin(phase * 3 + index), 0.135 * Math.sin(phase * 7 + index), 0);
      actor.head.quaternion.toArray(rotations, rotations.length);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(actor.head.name + '.quaternion', times, rotations));
  }
}

export function addReaders(model, levels, tables) {
  const visitors = new THREE.Group();
  visitors.name = 'Library visitors';
  model.add(visitors);
  const tracks = [];
  const frameCount = cycle * 15;
  const times = Array.from({ length: frameCount + 1 }, (_, index) => index * cycle / frameCount);
  for (const [index, reader] of readers.entries()) {
    const actor = makeReader(visitors, 'Reader_' + (index + 1), reader);
    const path = new THREE.CatmullRomCurve3(reader.route.map(([x, z]) => new THREE.Vector3(x, levels[reader.floor], z)));
    const channels = [];
    actor.root.traverse((node) => {
      channels.push({ node, property: 'quaternion', values: [] });
      if (node === actor.root || node === actor.torso || node.name.endsWith('Thigh')) {
        channels.push({ node, property: 'position', values: [] });
      }
    });
    for (const time of times) {
      poseReader(actor, path, reader, time);
      for (const { node, property, values } of channels) node[property].toArray(values, values.length);
    }
    for (const { node, property, values } of channels) {
      const Track = property === 'position' ? THREE.VectorKeyframeTrack : THREE.QuaternionKeyframeTrack;
      tracks.push(new Track(node.name + '.' + property, times, values).optimize());
    }
  }
  const students = new THREE.Group();
  students.name = 'Quiet reading';
  model.add(students);
  seatReaders(students, levels, tables, tracks);
  model.animations.push(new THREE.AnimationClip('A walk through the library', cycle, tracks));
}

export function addReaderShadows(model) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const shadow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  shadow.addColorStop(0, 'rgba(30, 16, 9, 0.48)');
  shadow.addColorStop(0.46, 'rgba(30, 16, 9, 0.25)');
  shadow.addColorStop(1, 'rgba(30, 16, 9, 0)');
  context.fillStyle = shadow;
  context.fillRect(0, 0, 64, 64);
  const surface = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  });
  const plane = new THREE.PlaneGeometry(0.76, 1.04);
  for (const actor of model.getObjectByName('Library visitors').children) {
    const patch = new THREE.Mesh(plane, surface);
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.007;
    patch.renderOrder = -1;
    actor.add(patch);
  }
}
