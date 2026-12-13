import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { building, createLibraryModel, entranceCanopy } from './library-model.js?v=5';
import { addReaderShadows } from './library-readers.js?v=5';
import { createStormSky } from './library-textures.js?v=5';
import { createCity, addGardenLights, wetWindows } from './library-night.js?v=5';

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
        vec2 blur = vec2(0.0012, 0.0042);
        float wave = sin(p.y * 31.0 + sin(3.0 * p.x)) + sin(p.y * 17.0 + p.x * 1.8);
        uv += vec2(wave, grain * 1.6 + cos(p.x * 13.0)) * 0.00092;
        vec3 reflected = texture2D(tDiffuse, uv).rgb * 0.48;
        reflected += texture2D(tDiffuse, uv + blur).rgb * 0.26;
        reflected += texture2D(tDiffuse, uv - blur).rgb * 0.26;
        vec3 slate = color * (0.89 + grain * 0.13);
        float sheen = mix(0.37, 0.68, smoothstep(-0.32, 0.87, patches));
        float groundFade = 1.0 - smoothstep(23.0, 51.0, length(p));
        gl_FragColor = vec4(mix(slate, reflected, sheen), groundFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  };
  const ground = new Reflector(new THREE.PlaneGeometry(106, 106), {
    color: '#203645',
    textureWidth: 1024,
    textureHeight: 768,
    multisample: 0,
    clipBias: 0.003,
    shader,
  });
  ground.material.fog = true;
  ground.material.transparent = true;
  ground.material.depthWrite = false;
  ground.renderOrder = -2;
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.014;
  return ground;
}

function createRain() {
  const count = 2650;
  const rainCeiling = building.roof + 9;
  const drops = [];
  const vertices = new Float32Array(count * 6);
  const shades = new Float32Array(count * 6);
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(vertices, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const material = new THREE.LineBasicMaterial({
    color: '#b4d3e7', vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.layers.set(1);
  lines.renderOrder = 5;
  lines.frustumCulled = false;

  function landingHeight(x, z) {
    if (Math.abs(x) < building.halfWidth + 0.05 && Math.abs(z) < building.halfDepth + 0.05) {
      return building.roof + 0.055;
    }
    if (Math.abs(x) < entranceCanopy.halfWidth && z >= building.halfDepth && z <= building.halfDepth + entranceCanopy.depth) {
      return entranceCanopy.height + 0.016;
    }
    return 0.03;
  }

  for (let index = 0; index < count; index += 1) {
    const x = (Math.random() - 0.5) * 35;
    const z = (Math.random() - 0.5) * 29;
    const bottom = landingHeight(x, z);
    drops.push({
      x, z, y: bottom + Math.random() * (rainCeiling - bottom),
      speed: 8.8 + Math.random() * 6.5,
      length: 0.13 + Math.random() * 0.28,
    });
    const shine = 0.32 + Math.random() * 0.57;
    shades.set([shine, shine, shine, shine * 0.11, shine * 0.11, shine * 0.11], index * 6);
  }

  function update(delta) {
    for (let index = 0; index < drops.length; index += 1) {
      const drop = drops[index];
      drop.x += drop.speed * delta * 0.23;
      drop.y -= drop.speed * delta;
      if (drop.y < landingHeight(drop.x, drop.z) ||
          drop.y + drop.length < landingHeight(drop.x - drop.length * 0.23, drop.z) || drop.x > 19) {
        drop.x = (Math.random() - 0.5) * 35;
        drop.z = (Math.random() - 0.5) * 29;
        drop.y = rainCeiling - 1 + Math.random() * 2;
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

function createRipples() {
  const count = 33;
  const sides = 14;
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(count * sides * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(count * sides * 6), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  const material = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.49, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.layers.set(1);
  lines.frustumCulled = false;
  const tint = new THREE.Color('#7fb6d2');
  const unitCircle = Array.from({ length: sides + 1 }, (_, edge) => {
    const angle = edge * 2 * Math.PI / sides;
    return [Math.cos(angle), Math.sin(angle)];
  });

  function reset(ripple, initialAge) {
    const side = Math.random() > 0.5 ? 1 : -1;
    if (Math.random() < 0.72) {
      ripple.x = (Math.random() - 0.5) * 21;
      ripple.z = side * (building.halfDepth + 0.8 + Math.random() * 5.2);
    } else {
      ripple.x = side * (building.halfWidth + 0.7 + Math.random() * 4.7);
      ripple.z = (Math.random() - 0.5) * 12;
    }
    ripple.age = initialAge;
    ripple.speed = 0.5 + Math.random() * 0.65;
    ripple.size = 0.13 + Math.random() * 0.35;
    return ripple;
  }
  const rings = Array.from({ length: count }, () => reset({}, Math.random()));

  function update(delta) {
    for (const [index, ring] of rings.entries()) {
      ring.age += ring.speed * delta;
      if (ring.age > 1) reset(ring, 0);
      const radius = ring.size * ring.age;
      const brightness = Math.sin(Math.PI * ring.age) * (1 - ring.age) * 0.51;
      for (let side = 0; side < sides; side += 1) {
        const vertex = (index * sides + side) * 2;
        for (let endpoint = 0; endpoint < 2; endpoint += 1) {
          const [x, z] = unitCircle[side + endpoint];
          positions.setXYZ(vertex + endpoint, ring.x + radius * x, 0.021, ring.z + radius * z);
          colors.setXYZ(vertex + endpoint, tint.r * brightness, tint.g * brightness, tint.b * brightness);
        }
      }
    }
    positions.needsUpdate = true;
    colors.needsUpdate = true;
  }

  update(0);
  return { lines, update };
}

function showLibrary() {
  const stage = document.querySelector('#stage');
  const sceneMessage = document.querySelector('#scene-message');
  const rainButton = document.querySelector('#toggle-rain');
  const readersButton = document.querySelector('#toggle-readers');
  const resetButton = document.querySelector('#reset-view');
  const floorButtons = document.querySelectorAll('[data-floor]');
  const description = document.querySelector('#scene-description');
  const overviewDescription = description.textContent;
  const title = document.querySelector('#scene-title');
  const overviewTitle = title.textContent;
  const viewpoints = [
    { name: '一楼 · 借阅大厅', eye: [2.54, 1.55, 3.21], focus: [-1.03, 1.13, -0.80] },
    { name: '二楼 · 藏书区', eye: [3.93, 1.55, 3.28], focus: [-1.46, 1.03, -0.55] },
    { name: '三楼 · 临窗阅览室', eye: [2.47, 1.43, -0.78], focus: [-0.63, 1.03, 1.27] },
  ];
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new THREE.Scene();
  const sky = createStormSky();
  scene.background = sky;
  scene.backgroundIntensity = 1.28;
  scene.environment = sky;
  scene.environmentIntensity = 1.12;
  scene.fog = new THREE.FogExp2('#284656', 0.017);
  const libraryModel = createLibraryModel();
  const rainSeconds = wetWindows(libraryModel);
  addReaderShadows(libraryModel);
  const mixer = new THREE.AnimationMixer(libraryModel);
  mixer.clipAction(libraryModel.animations[0]).play();
  mixer.update(0);
  libraryModel.getObjectByName('Wet courtyard base').visible = false;
  scene.add(libraryModel, createCity());
  addGardenLights(scene);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.setAttribute('aria-label', '雨中玻璃图书馆的可旋转三维视图');
  stage.append(renderer.domElement);

  const ambient = new THREE.HemisphereLight('#c4dcf4', '#63534c', 1.15);
  const skylight = new THREE.DirectionalLight('#bbd6ff', 1.48);
  skylight.position.set(-10, 18, 7);
  skylight.target.position.set(0, 3.1, 0);
  skylight.castShadow = true;
  skylight.shadow.mapSize.set(1536, 1536);
  Object.assign(skylight.shadow.camera, { left: -12, right: 12, top: 11, bottom: -11, far: 38 });
  skylight.shadow.camera.updateProjectionMatrix();
  skylight.shadow.bias = -0.00022;
  skylight.shadow.normalBias = 0.027;
  skylight.shadow.radius = 2.4;
  const rimLight = new THREE.DirectionalLight('#7faed6', 0.85);
  rimLight.position.set(5, 10, -10);
  scene.add(ambient, skylight, skylight.target, rimLight);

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
  const ripples = createRipples();
  scene.add(rain.lines, ripples.lines);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.035, 165);
  camera.layers.enable(1);
  // Indoors the orbit rig supplies look direction and zoom around a fixed eye.
  const rig = camera.clone();
  const controls = new OrbitControls(rig, renderer.domElement);
  const indoorEye = new THREE.Vector3();
  let activeFloor = -1;
  controls.enablePan = false;
  let composer = null;
  if (renderer.extensions.has('EXT_color_buffer_float')) {
    composer = new EffectComposer(renderer);
    const gl = renderer.getContext();
    const supportedSamples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
    const samples = supportedSamples.find((count) => count <= 4) ?? 0;
    composer.renderTarget1.samples = composer.renderTarget2.samples = samples;
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.17, 0.44, 1.10));
    composer.addPass(new OutputPass());
  }
  function render() {
    camera.quaternion.copy(rig.quaternion);
    camera.position.copy(activeFloor === -1 ? rig.position : indoorEye);
    const fov = activeFloor === -1 ? 35 : controls.getDistance();
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  controls.addEventListener('change', () => {
    reflectionIsDirty = true;
    render();
  });

  let userMovedCamera = false;
  controls.addEventListener('start', () => { userMovedCamera = true; });
  function resetView() {
    if (activeFloor === -1) {
      controls.minPolarAngle = 0.23;
      controls.maxPolarAngle = 1.54;
      controls.minDistance = 8.7;
      controls.maxDistance = 66;
      controls.rotateSpeed = 0.82;
      const distance = Math.max(25.1, 24.3 / Math.max(0.37, camera.aspect));
      controls.target.set(0, 3.51, 0);
      rig.position.set(0.45, 0.26, 0.88).normalize().multiplyScalar(distance).add(controls.target);
    } else {
      const { eye, focus } = viewpoints[activeFloor];
      indoorEye.fromArray(eye);
      indoorEye.y += building.levels[activeFloor];
      controls.minPolarAngle = 0.59;
      controls.maxPolarAngle = 2.52;
      controls.minDistance = 32;
      controls.maxDistance = 96;
      controls.rotateSpeed = -0.34;
      controls.target.set(0, 0, 0);
      const fov = THREE.MathUtils.clamp(69 / camera.aspect + 12, 55, 91);
      rig.position.fromArray(eye).sub(new THREE.Vector3(...focus)).setLength(fov);
    }
    reflectionIsDirty = true;
    if (!controls.update()) render();
  }

  function resize() {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    camera.aspect = width / height;
    rig.aspect = camera.aspect;
    rig.updateProjectionMatrix();
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (composer) composer.setSize(width, height);
    reflectionIsDirty = true;
    if (userMovedCamera) render();
    else resetView();
  }

  let rainPlaying = !motionPreference.matches;
  let readersPlaying = !motionPreference.matches;
  let frameId = null;
  let previousFrame = null;
  let lastReflection = 0;
  function animate(now) {
    frameId = null;
    if ((!rainPlaying && !readersPlaying) || document.hidden) return;
    if (previousFrame === null) previousFrame = now;
    if (now - previousFrame >= 26) {
      const delta = Math.min((now - previousFrame) / 1000, 0.25);
      if (rainPlaying) {
        rainSeconds.value += delta;
        rain.update(Math.min(delta, 0.06));
        ripples.update(delta);
      }
      if (readersPlaying) {
        mixer.update(delta);
        if (now - lastReflection > 125) {
          reflectionIsDirty = true;
          lastReflection = now;
        }
      }
      previousFrame = now;
      render();
    }
    frameId = requestAnimationFrame(animate);
  }

  function syncPlayback() {
    rainButton.textContent = rainPlaying ? '暂停雨景' : '继续下雨';
    readersButton.textContent = readersPlaying ? '暂停人物' : '继续走动';
    const active = (rainPlaying || readersPlaying) && !document.hidden;
    if (active && frameId === null) {
      previousFrame = null;
      frameId = requestAnimationFrame(animate);
    } else if (!active && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  rainButton.addEventListener('click', () => {
    rainPlaying = !rainPlaying;
    syncPlayback();
  });
  readersButton.addEventListener('click', () => {
    readersPlaying = !readersPlaying;
    syncPlayback();
  });
  resetButton.addEventListener('click', () => {
    userMovedCamera = false;
    resetView();
  });
  for (const button of floorButtons) {
    button.addEventListener('click', () => {
      activeFloor = Number(button.dataset.floor);
      userMovedCamera = false;
      for (const floorButton of floorButtons) {
        floorButton.setAttribute('aria-pressed', String(floorButton === button));
      }
      title.textContent = viewpoints[activeFloor]?.name ?? overviewTitle;
      description.textContent = activeFloor === -1 ? overviewDescription : '拖动环顾四周，滚轮或双指缩放';
      resetView();
    });
  }
  motionPreference.addEventListener('change', (event) => {
    rainPlaying = readersPlaying = !event.matches;
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  resize();
  new ResizeObserver(resize).observe(stage);
  resetButton.disabled = false;
  rainButton.disabled = false;
  readersButton.disabled = false;
  for (const button of floorButtons) button.disabled = false;
  sceneMessage.hidden = true;
  syncPlayback();
}

try {
  showLibrary();
} catch (error) {
  console.error(error);
  document.querySelector('#scene-message').textContent =
    '无法打开 3D 预览。可以换一个支持 WebGL 2 的浏览器，或直接下载模型。';
}
