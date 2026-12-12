import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const storageKey = 'my-website-3d-model-v1';
const shapeNames = { box: '方块', sphere: '球体', cylinder: '圆柱', cone: '圆锥' };
const colors = { box: '#67c8ad', sphere: '#ffc070', cylinder: '#7b9fe7', cone: '#cb9ce7' };

function exampleParts() {
  const aqua = '#63ccb5';
  const dark = '#304c67';
  return [
    ['底座', 'cylinder', [0, 0.10, 0], [2.75, 0.20, 2.25], dark],
    ['左脚', 'box', [-0.36, 0.39, 0.09], [0.47, 0.38, 0.67], dark],
    ['右脚', 'box', [0.36, 0.39, 0.09], [0.47, 0.38, 0.67], dark],
    ['机身', 'box', [0, 0.99, 0], [1.34, 0.82, 0.88], aqua],
    ['胸灯', 'box', [0, 1.00, 0.46], [0.45, 0.28, 0.09], '#ffc476'],
    ['左臂', 'cylinder', [-0.83, 1.02, 0], [0.34, 0.73, 0.34], aqua],
    ['右臂', 'cylinder', [0.83, 1.02, 0], [0.34, 0.73, 0.34], aqua],
    ['颈部', 'cylinder', [0, 1.44, 0], [0.44, 0.16, 0.44], dark],
    ['头部', 'box', [0, 1.84, 0.04], [1.49, 0.70, 1.00], aqua],
    ['面罩', 'box', [0, 1.83, 0.55], [1.16, 0.43, 0.12], '#1c344a'],
    ['左眼', 'sphere', [-0.29, 1.86, 0.63], [0.17, 0.18, 0.13], '#dcffb9'],
    ['右眼', 'sphere', [0.29, 1.86, 0.63], [0.17, 0.18, 0.13], '#dcffb9'],
    ['天线', 'cylinder', [0.29, 2.29, 0.05], [0.09, 0.23, 0.09], dark],
    ['天线球', 'sphere', [0.29, 2.44, 0.05], [0.22, 0.22, 0.22], '#ffc476'],
  ].map(([name, shape, position, size, color]) => ({ name, shape, position, size, color, rotation: 0 }));
}

function loadParts() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const isVector = (value) => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
    if (Array.isArray(saved) && saved.every((part) => part
      && Object.hasOwn(shapeNames, part.shape)
      && typeof part.name === 'string'
      && /^#[0-9a-f]{6}$/i.test(part.color)
      && isVector(part.position) && isVector(part.size)
      && part.size.every((value) => value > 0)
      && Number.isFinite(part.rotation))) {
      return saved;
    }
  } catch {
    // A blocked or unreadable local store still allows modeling and export.
  }
  return exampleParts();
}

function startStudio() {
  const stage = document.querySelector('#stage');
  const viewportMessage = document.querySelector('#viewport-message');
  const model = new THREE.Group();
  const scene = new THREE.Scene();
  const background = new THREE.Color('#152637');
  scene.background = background;
  scene.fog = new THREE.FogExp2(background, 0.025);
  scene.add(model);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute('aria-label', '当前模型的三维视图');
  viewportMessage.hidden = true;
  stage.append(renderer.domElement);

  scene.add(new THREE.HemisphereLight('#e6f5ff', '#626c93', 2.2));
  const keyLight = new THREE.DirectionalLight('#fff3d9', 3);
  keyLight.position.set(4, 7, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  keyLight.shadow.camera.updateProjectionMatrix();
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ color: '#152637' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.012;
  ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(36, 36, '#507888', '#3b5668');
  grid.position.y = 0.007;
  grid.material.transparent = true;
  grid.material.opacity = 0.65;
  grid.material.depthWrite = false;
  scene.add(grid);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.03, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI / 2 - 0.035;
  controls.minDistance = 1;
  controls.maxDistance = 180;
  const render = () => renderer.render(scene, camera);
  controls.addEventListener('change', render);

  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(0.5, 32, 20),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 32),
    cone: new THREE.ConeGeometry(0.5, 1, 32),
  };
  let parts = loadParts();
  let selected = null;
  let outline = null;
  let exporting = false;
  const meshes = new Map();

  const list = document.querySelector('#part-list');
  const count = document.querySelector('#part-count');
  const emptyParts = document.querySelector('#empty-parts');
  const form = document.querySelector('#part-form');
  const emptyInspector = document.querySelector('#inspector-empty');
  const selectedName = document.querySelector('#selected-name');
  const vectorFields = form.querySelectorAll('[data-vector]');
  const rotationField = document.querySelector('#rotation');
  const colorField = document.querySelector('#part-color');
  const downloadButton = document.querySelector('#download');
  const status = document.querySelector('#status');

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(parts));
      status.textContent = '改动已保存在当前浏览器。';
    } catch {
      status.textContent = '浏览器无法保存改动。可以下载 GLB 留存模型。';
    }
  }

  function applyPart(part) {
    const mesh = meshes.get(part);
    mesh.position.fromArray(part.position);
    mesh.scale.fromArray(part.size);
    mesh.rotation.y = THREE.MathUtils.degToRad(part.rotation);
    mesh.material.color.set(part.color);
    mesh.updateMatrixWorld();
  }

  function addMesh(part) {
    const mesh = new THREE.Mesh(geometries[part.shape], new THREE.MeshStandardMaterial({ roughness: 0.54 }));
    mesh.name = part.name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.part = part;
    model.add(mesh);
    meshes.set(part, mesh);
    applyPart(part);
  }

  function removeMesh(part) {
    const mesh = meshes.get(part);
    model.remove(mesh);
    mesh.material.dispose();
    meshes.delete(part);
  }

  function updateList() {
    const rows = parts.map((part) => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(part === selected));
      const swatch = document.createElement('span');
      swatch.className = 'part-swatch';
      swatch.setAttribute('aria-hidden', 'true');
      swatch.style.setProperty('--part-color', part.color);
      button.append(swatch, document.createTextNode(part.name));
      button.addEventListener('click', () => {
        select(part);
        list.querySelector('button[aria-pressed="true"]').focus();
      });
      row.append(button);
      return row;
    });
    list.replaceChildren(...rows);
    emptyParts.hidden = parts.length > 0;
    count.textContent = String(parts.length);
    downloadButton.disabled = exporting || parts.length === 0;
  }

  function select(part) {
    if (outline) {
      scene.remove(outline);
      outline.dispose();
      outline = null;
    }
    selected = part;
    form.hidden = !part;
    emptyInspector.hidden = Boolean(part);
    if (part) {
      selectedName.textContent = part.name;
      for (const field of vectorFields) field.value = part[field.dataset.vector][field.dataset.axis];
      rotationField.value = part.rotation;
      colorField.value = part.color;
      outline = new THREE.BoxHelper(meshes.get(part), '#b2f2c7');
      outline.material.depthTest = false;
      outline.renderOrder = 10;
      scene.add(outline);
    }
    updateList();
    render();
  }

  function fitView() {
    const bounds = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3(0, 1, 0);
    let distance = 6.3;
    if (!bounds.isEmpty()) {
      const sphere = bounds.getBoundingSphere(new THREE.Sphere());
      center.copy(sphere.center);
      const verticalAngle = THREE.MathUtils.degToRad(camera.fov / 2);
      const horizontalAngle = Math.atan(Math.tan(verticalAngle) * camera.aspect);
      distance = Math.max(3.8, sphere.radius * 1.18 / Math.sin(Math.min(verticalAngle, horizontalAngle)));
    }
    camera.position.set(0.52, 0.39, 0.76).normalize().multiplyScalar(distance).add(center);
    controls.target.copy(center);
    controls.update();
    render();
  }

  function resize() {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }

  function replaceScene(nextParts) {
    select(null);
    for (const part of parts) removeMesh(part);
    parts = nextParts;
    for (const part of parts) addMesh(part);
    updateList();
    fitView();
    save();
  }

  function addPart(shape) {
    const label = shapeNames[shape];
    let number = 1;
    while (parts.some((part) => part.name === label + ' ' + number)) number += 1;
    let slot = 0;
    let position = [0, 0.5, 0];
    while (parts.some((part) => Math.hypot(part.position[0] - position[0], part.position[2] - position[2]) < 1.2)) {
      position = [1.9 + (slot % 3) * 1.2, 0.5, Math.floor(slot / 3) * 1.2];
      slot += 1;
    }
    const part = {
      name: label + ' ' + number,
      shape,
      position,
      size: [1, 1, 1],
      color: colors[shape],
      rotation: 0,
    };
    parts.push(part);
    addMesh(part);
    select(part);
    fitView();
    save();
  }

  function updateSelected() {
    applyPart(selected);
    outline.update();
    render();
    save();
  }

  form.addEventListener('submit', (event) => event.preventDefault());
  for (const field of [...vectorFields, rotationField]) {
    field.addEventListener('change', () => {
      if (!selected) return;
      const vector = field.dataset.vector;
      const axis = field.dataset.axis;
      const previous = vector ? selected[vector][axis] : selected.rotation;
      const value = Number.isFinite(field.valueAsNumber)
        ? THREE.MathUtils.clamp(field.valueAsNumber, Number(field.min), Number(field.max))
        : previous;
      if (vector) selected[vector][axis] = value;
      else selected.rotation = value;
      field.value = value;
      updateSelected();
    });
  }
  colorField.addEventListener('input', () => {
    if (!selected) return;
    selected.color = colorField.value;
    list.querySelector('[aria-pressed="true"] .part-swatch').style.setProperty('--part-color', selected.color);
    updateSelected();
  });
  document.querySelector('#remove-part').addEventListener('click', () => {
    if (!selected) return;
    removeMesh(selected);
    parts = parts.filter((part) => part !== selected);
    select(null);
    save();
    document.querySelector('[data-shape]').focus();
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let press = null;
  renderer.domElement.addEventListener('pointerdown', (event) => {
    press = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null;
  });
  renderer.domElement.addEventListener('pointercancel', () => { press = null; });
  renderer.domElement.addEventListener('pointerup', (event) => {
    const start = press;
    press = null;
    if (!start || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(model.children, false)[0];
    select(hit?.object.userData.part ?? null);
  });

  for (const button of document.querySelectorAll('[data-shape]')) {
    button.disabled = false;
    button.addEventListener('click', () => addPart(button.dataset.shape));
  }
  const fitButton = document.querySelector('#fit-view');
  fitButton.disabled = false;
  fitButton.addEventListener('click', fitView);
  const exampleButton = document.querySelector('#load-example');
  exampleButton.disabled = false;
  exampleButton.addEventListener('click', () => {
    if (parts.length === 0 || window.confirm('用机器人示例替换当前模型？')) replaceScene(exampleParts());
  });
  const newButton = document.querySelector('#new-scene');
  newButton.disabled = false;
  newButton.addEventListener('click', () => {
    if (parts.length === 0 || window.confirm('清空工作台，开始新模型？')) replaceScene([]);
  });
  downloadButton.addEventListener('click', async () => {
    if (exporting || parts.length === 0) return;
    exporting = true;
    downloadButton.disabled = true;
    try {
      const glb = await new GLTFExporter().parseAsync(model, { binary: true, onlyVisible: true });
      const url = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'my-model.glb';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = '已导出 my-model.glb。';
    } catch (error) {
      console.error(error);
      status.textContent = '模型导出失败，请重试。';
    } finally {
      exporting = false;
      downloadButton.disabled = parts.length === 0;
    }
  });

  for (const part of parts) addMesh(part);
  resize();
  fitView();
  updateList();
  new ResizeObserver(resize).observe(stage);
  status.textContent = '改动会保存在当前浏览器。';
}

try {
  startStudio();
} catch (error) {
  console.error(error);
  const message = document.querySelector('#viewport-message');
  message.hidden = false;
  message.textContent = '3D 预览启动失败。请用支持 WebGL 2 的浏览器重新打开。';
}
