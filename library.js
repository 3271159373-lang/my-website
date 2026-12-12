import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { building, createLibraryModel } from './library-model.js';

function wetCourtyard() {
  const shader = {
    uniforms: THREE.UniformsUtils.merge([Reflector.ReflectorShader.uniforms, THREE.UniformsLib.fog]),
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 reflectionUV;
      varying vec2 courtyardPosition;
      #include <fog_pars_vertex>
      void main() {
        reflectionUV = textureMatrix * vec4(position, 1.0);
        courtyardPosition = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      varying vec4 reflectionUV;
      varying vec2 courtyardPosition;
      #include <fog_pars_fragment>
      void main() {
        vec2 uv = reflectionUV.xy / reflectionUV.w;
        vec2 p = courtyardPosition;
        float patches = sin(p.x * 1.2 + cos(p.y * 0.65)) * cos(p.y * 1.5 + p.x * 0.13);
        float grain = fract(sin(dot(floor(p * 65.0), vec2(14.21, 77.71))) * 43758.5453);
        vec2 blur = vec2(0.002, 0.004);
        uv += vec2(sin(p.y * 21.0), cos(p.x * 23.0)) * 0.00065;
        vec3 reflected = texture2D(tDiffuse, uv).rgb * 0.48;
        reflected += texture2D(tDiffuse, uv + blur).rgb * 0.26;
        reflected += texture2D(tDiffuse, uv - blur).rgb * 0.26;
        vec3 slate = color * (0.89 + grain * 0.13);
        float sheen = mix(0.24, 0.52, smoothstep(-0.45, 0.82, patches));
        gl_FragColor = vec4(mix(slate, reflected, sheen), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  };
  const ground = new Reflector(new THREE.PlaneGeometry(55, 55), {
    color: '#24394b',
    textureWidth: 1024,
    textureHeight: 768,
    multisample: 0,
    clipBias: 0.003,
    shader,
  });
  ground.material.fog = true;
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.014;
  return ground;
}

function createRain() {
  const count = 1250;
  const drops = [];
  const vertices = new Float32Array(count * 6);
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(vertices, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const material = new THREE.LineBasicMaterial({
    color: '#b2d4ef', transparent: true, opacity: 0.42, depthWrite: false,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.layers.set(1);
  lines.renderOrder = 5;
  lines.frustumCulled = false;

  function landingHeight(x, z) {
    return Math.abs(x) < building.halfWidth + 0.05 && Math.abs(z) < building.halfDepth + 0.05
      ? building.roof + 0.055
      : 0.03;
  }

  for (let index = 0; index < count; index += 1) {
    const x = (Math.random() - 0.5) * 35;
    const z = (Math.random() - 0.5) * 29;
    const bottom = landingHeight(x, z);
    drops.push({
      x, z, y: bottom + Math.random() * (15 - bottom),
      speed: 8.8 + Math.random() * 6.5,
      length: 0.18 + Math.random() * 0.36,
    });
  }

  function update(delta) {
    for (let index = 0; index < drops.length; index += 1) {
      const drop = drops[index];
      drop.x += drop.speed * delta * 0.23;
      drop.y -= drop.speed * delta;
      if (drop.y < landingHeight(drop.x, drop.z) || drop.x > 19) {
        drop.x = (Math.random() - 0.5) * 35;
        drop.z = (Math.random() - 0.5) * 29;
        drop.y = 14 + Math.random() * 2;
      }
      const offset = index * 6;
      vertices[offset] = drop.x;
      vertices[offset + 1] = drop.y;
      vertices[offset + 2] = drop.z;
      vertices[offset + 3] = drop.x - drop.length * 0.23;
      vertices[offset + 4] = drop.y + drop.length;
      vertices[offset + 5] = drop.z;
    }
    positions.needsUpdate = true;
  }

  update(0);
  return { lines, update };
}

function showLibrary() {
  const stage = document.querySelector('#stage');
  const sceneMessage = document.querySelector('#scene-message');
  const rainButton = document.querySelector('#toggle-rain');
  const resetButton = document.querySelector('#reset-view');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new THREE.Scene();
  const sky = new THREE.Color('#16283a');
  scene.background = sky;
  scene.fog = new THREE.FogExp2(sky, 0.025);
  scene.add(createLibraryModel());

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.setAttribute('aria-label', '雨中玻璃图书馆的可旋转三维视图');
  stage.append(renderer.domElement);

  const ambient = new THREE.HemisphereLight('#c0ddff', '#53464d', 1.5);
  const skylight = new THREE.DirectionalLight('#bbd6ff', 2.05);
  skylight.position.set(-7, 11, 4);
  skylight.castShadow = true;
  skylight.shadow.mapSize.set(1024, 1024);
  Object.assign(skylight.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, far: 34 });
  skylight.shadow.camera.updateProjectionMatrix();
  skylight.shadow.normalBias = 0.027;
  scene.add(ambient, skylight);

  const ground = wetCourtyard();
  const renderReflection = ground.onBeforeRender;
  let reflectionIsDirty = true;
  ground.onBeforeRender = function (...args) {
    if (!reflectionIsDirty) return;
    reflectionIsDirty = false;
    renderReflection.apply(this, args);
  };
  scene.add(ground);

  const rain = createRain();
  scene.add(rain.lines);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.08, 110);
  camera.layers.enable(1);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.minPolarAngle = 0.23;
  controls.maxPolarAngle = 1.46;
  controls.minDistance = 6;
  controls.maxDistance = 53;
  controls.enablePan = false;
  const render = () => renderer.render(scene, camera);
  controls.addEventListener('change', () => {
    reflectionIsDirty = true;
    render();
  });

  let userMovedCamera = false;
  controls.addEventListener('start', () => { userMovedCamera = true; });
  function resetView() {
    const halfHorizontal = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const distance = Math.max(23.5, 7.55 / Math.max(0.14, halfHorizontal));
    controls.target.set(0, 1.33, 0);
    camera.position.set(0.52, 0.37, 0.77).normalize().multiplyScalar(distance).add(controls.target);
    controls.update();
    reflectionIsDirty = true;
    render();
  }

  function resize() {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    reflectionIsDirty = true;
    if (userMovedCamera) render();
    else resetView();
  }

  let playing = !motionPreference.matches;
  let frameId = null;
  let previousFrame = null;
  function animate(now) {
    frameId = null;
    if (!playing || document.hidden) return;
    if (previousFrame === null) previousFrame = now;
    if (now - previousFrame >= 26) {
      rain.update(Math.min((now - previousFrame) / 1000, 0.06));
      previousFrame = now;
      render();
    }
    frameId = requestAnimationFrame(animate);
  }

  function syncRain() {
    rainButton.textContent = playing ? '暂停雨景' : '继续下雨';
    if (playing && !document.hidden && frameId === null) {
      previousFrame = null;
      frameId = requestAnimationFrame(animate);
    } else if ((!playing || document.hidden) && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  rainButton.addEventListener('click', () => {
    playing = !playing;
    syncRain();
  });
  resetButton.addEventListener('click', () => {
    userMovedCamera = false;
    resetView();
  });
  motionPreference.addEventListener('change', (event) => {
    playing = !event.matches;
    syncRain();
  });
  document.addEventListener('visibilitychange', syncRain);
  resize();
  new ResizeObserver(resize).observe(stage);
  resetButton.disabled = false;
  rainButton.disabled = false;
  sceneMessage.hidden = true;
  syncRain();
}

try {
  showLibrary();
} catch (error) {
  console.error(error);
  document.querySelector('#scene-message').textContent =
    '无法打开 3D 预览。可以换一个支持 WebGL 2 的浏览器，或直接下载模型。';
}
