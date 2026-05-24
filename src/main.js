import * as THREE from 'three';
import './styles.css';

const canvas = document.querySelector('#game');
const startButton = document.querySelector('#startButton');
const restartButton = document.querySelector('#restartButton');
const statusText = document.querySelector('#statusText');
const lapText = document.querySelector('#lapText');
const positionText = document.querySelector('#positionText');
const speedText = document.querySelector('#speedText');
const timeText = document.querySelector('#timeText');
const message = document.querySelector('#message');
const messageTitle = document.querySelector('#messageTitle');
const messageBody = document.querySelector('#messageBody');

const lapsToWin = 3;
const roadWidth = 16;
const sampleCount = 520;
const keys = new Set();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x89c8ff);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x89c8ff, 120, 360);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 650);
const clock = new THREE.Clock();

const sun = new THREE.DirectionalLight(0xffffff, 2.1);
sun.position.set(-70, 120, 45);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -180;
sun.shadow.camera.right = 180;
sun.shadow.camera.top = 180;
sun.shadow.camera.bottom = -180;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xb9e7ff, 0x234723, 1.25));

const points = [
  new THREE.Vector3(0, 0, -86),
  new THREE.Vector3(70, 0, -74),
  new THREE.Vector3(106, 0, -16),
  new THREE.Vector3(78, 0, 52),
  new THREE.Vector3(18, 0, 82),
  new THREE.Vector3(-68, 0, 72),
  new THREE.Vector3(-106, 0, 14),
  new THREE.Vector3(-74, 0, -54)
];
const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal', 0.55);
const samples = Array.from({ length: sampleCount }, (_, index) => {
  const t = index / sampleCount;
  const point = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t).normalize();
  const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
  return { point, tangent, normal, t };
});

const world = createWorld();
scene.add(world);

const player = createCar(0x00d084, 'player');
const rivalA = createCar(0xff445f, 'rival-a');
const rivalB = createCar(0xffc43b, 'rival-b');
scene.add(player.group, rivalA.group, rivalB.group);

const state = {
  mode: 'ready',
  elapsed: 0,
  countdown: 0,
  player: {
    speed: 0,
    heading: 0,
    progress: 0,
    lap: 1,
    previousIndex: 0,
    totalSamples: 0,
    offTrack: false
  },
  rivals: [
    { car: rivalA, speed: 0.071, offset: -18, lane: -3.8, totalSamples: -18 },
    { car: rivalB, speed: 0.068, offset: -35, lane: 4.1, totalSamples: -35 }
  ]
};

resetRace();

window.addEventListener('resize', resize);
window.addEventListener('keydown', (event) => {
  keys.add(event.key.toLowerCase());
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(event.key.toLowerCase())) {
    event.preventDefault();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
startButton.addEventListener('click', startRace);
restartButton.addEventListener('click', startRace);

resize();
renderer.setAnimationLoop(tick);

function createWorld() {
  const group = new THREE.Group();

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(280, 96),
    new THREE.MeshStandardMaterial({ color: 0x4f9d55, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const roadGeometry = buildRoadGeometry(roadWidth);
  const road = new THREE.Mesh(
    roadGeometry,
    new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.78, metalness: 0.05 })
  );
  road.receiveShadow = true;
  group.add(road);

  const shoulder = new THREE.Mesh(
    buildRoadGeometry(roadWidth + 4.8),
    new THREE.MeshStandardMaterial({ color: 0xd94832, roughness: 0.9 })
  );
  shoulder.position.y = -0.035;
  shoulder.receiveShadow = true;
  group.add(shoulder);
  shoulder.renderOrder = -1;

  const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xfff4c4 });
  for (let i = 0; i < sampleCount; i += 18) {
    const current = samples[i];
    const next = samples[(i + 8) % sampleCount];
    const center = current.point.clone().lerp(next.point, 0.5);
    const length = current.point.distanceTo(next.point);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, length), lineMaterial);
    dash.position.copy(center);
    dash.position.y = 0.07;
    dash.rotation.y = Math.atan2(current.tangent.x, current.tangent.z);
    group.add(dash);
  }

  const finish = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth, 0.08, 1.6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
  );
  const start = samples[0];
  finish.position.copy(start.point);
  finish.position.y = 0.12;
  finish.rotation.y = Math.atan2(start.normal.x, start.normal.z);
  group.add(finish);

  const railMaterial = new THREE.MeshStandardMaterial({ color: 0xe8e9ec, roughness: 0.4, metalness: 0.4 });
  for (let i = 0; i < sampleCount; i += 16) {
    for (const side of [-1, 1]) {
      const s = samples[i];
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), railMaterial);
      post.position.copy(s.point).addScaledVector(s.normal, side * (roadWidth / 2 + 1.8));
      post.position.y = 0.65;
      post.castShadow = true;
      group.add(post);
    }
  }

  const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0x6d7c91, roughness: 0.82 });
  const accentMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x3f7cac, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xf18f01, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0x586f6b, roughness: 0.7 })
  ];
  for (let i = 0; i < 34; i += 1) {
    const angle = (i / 34) * Math.PI * 2;
    const radius = 164 + (i % 5) * 11;
    const height = 10 + ((i * 13) % 32);
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(10 + (i % 4) * 4, height, 12 + (i % 3) * 4),
      i % 5 === 0 ? accentMaterials[i % accentMaterials.length] : buildingMaterial
    );
    building.position.set(Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius);
    building.rotation.y = -angle + Math.PI / 2;
    building.castShadow = true;
    building.receiveShadow = true;
    group.add(building);
  }

  for (let i = 0; i < 46; i += 1) {
    const angle = (i / 46) * Math.PI * 2 + 0.05;
    const radius = 120 + (i % 6) * 7;
    group.add(createTree(Math.cos(angle) * radius, Math.sin(angle) * radius, i));
  }

  return group;
}

function buildRoadGeometry(width) {
  const vertices = [];
  const indices = [];
  for (let i = 0; i < sampleCount; i += 1) {
    const { point, normal } = samples[i];
    const left = point.clone().addScaledVector(normal, -width / 2);
    const right = point.clone().addScaledVector(normal, width / 2);
    vertices.push(left.x, 0.02, left.z, right.x, 0.02, right.z);
  }
  for (let i = 0; i < sampleCount; i += 1) {
    const next = (i + 1) % sampleCount;
    indices.push(i * 2, next * 2, i * 2 + 1);
    indices.push(i * 2 + 1, next * 2, next * 2 + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createCar(color, name) {
  const group = new THREE.Group();
  group.name = name;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.05, 7.2),
    new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.28 })
  );
  body.position.y = 0.9;
  body.castShadow = true;
  group.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(3.15, 0.95, 2.7),
    new THREE.MeshStandardMaterial({ color: 0x182a3a, roughness: 0.22, metalness: 0.15 })
  );
  cabin.position.set(0, 1.65, -0.7);
  cabin.castShadow = true;
  group.add(cabin);

  const spoiler = new THREE.Mesh(
    new THREE.BoxGeometry(4.7, 0.22, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.5 })
  );
  spoiler.position.set(0, 1.45, 3.6);
  spoiler.castShadow = true;
  group.add(spoiler);

  const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x0d1117, roughness: 0.55 });
  for (const x of [-2.35, 2.35]) {
    for (const z of [-2.35, 2.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.45, 18), wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.55, z);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }

  const glow = new THREE.PointLight(color, 0.8, 14);
  glow.position.set(0, 1.6, 2.8);
  group.add(glow);

  return { group };
}

function createTree(x, z, index) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.6, 4.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x7b4f32, roughness: 0.9 })
  );
  trunk.position.y = 2.1;
  trunk.castShadow = true;
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(3.2 + (index % 3) * 0.45, 7.2, 10),
    new THREE.MeshStandardMaterial({ color: index % 2 ? 0x20613f : 0x2b7a4b, roughness: 0.86 })
  );
  crown.position.y = 7;
  crown.castShadow = true;
  tree.add(trunk, crown);
  tree.position.set(x, 0, z);
  return tree;
}

function resetRace() {
  state.mode = 'ready';
  state.elapsed = 0;
  state.countdown = 0;
  state.player.speed = 0;
  state.player.previousIndex = 0;
  state.player.totalSamples = 0;
  state.player.lap = 1;
  state.rivals[0].totalSamples = -18;
  state.rivals[1].totalSamples = -35;
  placeCarAtSample(player.group, 0, -3.5);
  placeCarAtSample(rivalA.group, -18, 3.5);
  placeCarAtSample(rivalB.group, -35, 0);
  state.player.heading = player.group.rotation.y;
  message.classList.add('hidden');
  startButton.disabled = false;
  statusText.textContent = 'Bereit';
  updateHud();
}

function startRace() {
  resetRace();
  state.mode = 'countdown';
  state.countdown = 3.2;
  startButton.disabled = true;
  message.classList.add('hidden');
  statusText.textContent = '3';
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.033);

  if (state.mode === 'countdown') {
    state.countdown -= dt;
    statusText.textContent = state.countdown > 1 ? Math.ceil(state.countdown).toString() : 'Los!';
    if (state.countdown <= 0) {
      state.mode = 'racing';
      statusText.textContent = 'Rennen';
    }
  } else if (state.mode === 'racing') {
    state.elapsed += dt;
    updatePlayer(dt);
    updateRivals(dt);
    checkRaceEnd();
  }

  updateCamera(dt);
  updateHud();
  renderer.render(scene, camera);
}

function updatePlayer(dt) {
  const forward = keys.has('w') || keys.has('arrowup');
  const reverse = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');

  const acceleration = forward ? 48 : reverse ? -34 : 0;
  state.player.speed += acceleration * dt;
  state.player.speed *= state.player.offTrack ? 0.965 : 0.988;
  state.player.speed = THREE.MathUtils.clamp(state.player.speed, -22, state.player.offTrack ? 48 : 72);

  const steerStrength = THREE.MathUtils.clamp(Math.abs(state.player.speed) / 38, 0.2, 1);
  if (left) state.player.heading += 2.25 * steerStrength * dt;
  if (right) state.player.heading -= 2.25 * steerStrength * dt;

  const direction = new THREE.Vector3(Math.sin(state.player.heading), 0, Math.cos(state.player.heading));
  player.group.position.addScaledVector(direction, state.player.speed * dt);
  player.group.rotation.y = state.player.heading;

  const nearest = getNearestSample(player.group.position, state.player.previousIndex);
  const delta = unwrapDelta(nearest.index - state.player.previousIndex);
  if (Math.abs(delta) < sampleCount * 0.32) {
    state.player.totalSamples += delta;
    state.player.previousIndex = nearest.index;
  }
  state.player.offTrack = nearest.distance > roadWidth / 2 + 1.4;
  if (nearest.distance > roadWidth / 2 + 7) {
    state.player.speed *= 0.92;
  }

  const currentLap = Math.floor(Math.max(0, state.player.totalSamples) / sampleCount) + 1;
  state.player.lap = THREE.MathUtils.clamp(currentLap, 1, lapsToWin);

  for (const rival of state.rivals) {
    if (player.group.position.distanceTo(rival.car.group.position) < 5.4) {
      state.player.speed *= -0.18;
      player.group.position.addScaledVector(direction, -1.4);
    }
  }
}

function updateRivals(dt) {
  for (const rival of state.rivals) {
    const drift = Math.sin(state.elapsed * 1.9 + rival.offset) * 0.006;
    rival.totalSamples += (rival.speed + drift) * sampleCount * dt;
    placeCarAtSample(rival.car.group, rival.totalSamples, rival.lane);
  }
}

function placeCarAtSample(group, samplePosition, lane) {
  const wrapped = ((Math.round(samplePosition) % sampleCount) + sampleCount) % sampleCount;
  const s = samples[wrapped];
  group.position.copy(s.point).addScaledVector(s.normal, lane);
  group.position.y = 0.15;
  group.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
}

function getNearestSample(position, startIndex) {
  let bestIndex = 0;
  let bestDistance = Infinity;
  const window = 80;
  for (let offset = -window; offset <= window; offset += 1) {
    const index = (startIndex + offset + sampleCount) % sampleCount;
    const distance = position.distanceTo(samples[index].point);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }
  return { index: bestIndex, distance: bestDistance };
}

function unwrapDelta(delta) {
  if (delta > sampleCount / 2) return delta - sampleCount;
  if (delta < -sampleCount / 2) return delta + sampleCount;
  return delta;
}

function checkRaceEnd() {
  const finishSamples = lapsToWin * sampleCount;
  if (state.player.totalSamples >= finishSamples) {
    endRace(true);
    return;
  }
  if (state.rivals.some((rival) => rival.totalSamples >= finishSamples)) {
    endRace(false);
  }
}

function endRace(won) {
  state.mode = won ? 'won' : 'lost';
  state.player.speed = 0;
  messageTitle.textContent = won ? 'Sieg!' : 'Knapp verloren';
  messageBody.textContent = won
    ? `Du hast den Turbo Ring in ${formatTime(state.elapsed)} gewonnen.`
    : 'Ein Rivale war zuerst im Ziel. Starte neu und nimm die Kurven enger.';
  message.classList.remove('hidden');
  startButton.disabled = false;
  statusText.textContent = won ? 'Gewonnen' : 'Verloren';
}

function updateCamera(dt) {
  const back = new THREE.Vector3(-Math.sin(state.player.heading), 0, -Math.cos(state.player.heading));
  const target = player.group.position.clone();
  const desired = target.clone().addScaledVector(back, 18).add(new THREE.Vector3(0, 10, 0));
  camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
  camera.lookAt(target.x, target.y + 2.5, target.z);
}

function updateHud() {
  const rank = 1 + state.rivals.filter((rival) => rival.totalSamples > state.player.totalSamples).length;
  lapText.textContent = `${state.player.lap}/${lapsToWin}`;
  positionText.textContent = `${rank}.`;
  speedText.textContent = Math.round(Math.abs(state.player.speed) * 3.2).toString();
  timeText.textContent = formatTime(state.elapsed);
  if (state.mode === 'racing' && state.player.offTrack) {
    statusText.textContent = 'Neben der Strecke';
  } else if (state.mode === 'racing') {
    statusText.textContent = 'Rennen';
  }
}

function formatTime(seconds) {
  return seconds.toFixed(1).padStart(4, '0');
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
