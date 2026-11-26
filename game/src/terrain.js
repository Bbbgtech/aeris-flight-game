// AERIS terrain: a seeded heightfield valley with a winding river, edge mountains, a western
// ridge, the town of Marlow, a runway, trees and drifting clouds — all built from Three.js
// primitives and vertex colours, no external assets.
import * as THREE from 'three';
import { WORLD, RUNWAY, TOWN, RINGS, RING_RADIUS, riverX } from './config.js';
import { makeFbm, mulberry32 } from './random.js';

const fbm = makeFbm(WORLD.seed, 4);
const fbmFine = makeFbm(WORLD.seed + 31, 3);

function sstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Ground height in metres at world (x, z). Pure and deterministic: physics uses it too. */
export function terrainHeight(x, z) {
  const rx = riverX(z);
  const dRiver = Math.abs(x - rx);
  const riverBlend = sstep(60, 260, dRiver);
  let h = (fbm(x * 0.0016 + 13, z * 0.0016 + 7) - 0.5) * 90 + 14;
  h *= 0.3 + 0.7 * riverBlend;
  const edge = Math.max(Math.abs(x), Math.abs(z)) / WORLD.half;
  h += sstep(0.55, 1.0, edge) * 340 * (0.55 + 0.45 * fbm(x * 0.004, z * 0.004));
  const zWindow = sstep(1100, 700, Math.abs(z));
  h += Math.exp(-(((x + 850) / 170) ** 2)) * 170 * (0.6 + 0.4 * fbm(x * 0.002 + 3, z * 0.002)) * zWindow;
  const bed = sstep(90, 20, dRiver);
  h = h * (1 - bed) + 1.5 * bed;
  const dx = Math.abs(x - RUNWAY.x);
  const dz = Math.abs(z - RUNWAY.z);
  const flat = Math.min(
    sstep(RUNWAY.width / 2 + 90, RUNWAY.width / 2 + 10, dx),
    sstep(RUNWAY.length / 2 + 90, RUNWAY.length / 2 + 10, dz),
  );
  h = h * (1 - flat);
  // Approach corridor south of the strip, so the landing approach flies over flat ground.
  const approach =
    sstep(150, 70, Math.abs(x - RUNWAY.x)) *
    sstep(-1750, -1450, z) *
    sstep(-200, -350, z);
  h = h * (1 - approach);
  const dTown = Math.hypot(x - TOWN.x, z - TOWN.z);
  const tFlat = sstep(300, 140, dTown);
  h = h * (1 - tFlat) + 7 * tFlat;
  return h;
}

/** True when (x, z) is on the runway strip (with a small margin). */
export function onRunway(x, z, margin = 0) {
  return (
    Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + margin &&
    Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + margin
  );
}

function groundColor(height, x, z, out) {
  const n = fbmFine(x * 0.01, z * 0.01);
  const nearRiver = Math.abs(x - riverX(z)) < 55;
  if (height < 4.5 && nearRiver) return out.setRGB(0.76, 0.70, 0.48); // river sand
  if (height > 285) return out.setRGB(0.92, 0.93, 0.95); // snow caps
  if (height > 150) {
    // rock, grey-brown, streaked by noise
    const t = sstep(150, 260, height);
    return out.setRGB(0.42 + 0.1 * n - 0.08 * t, 0.36 + 0.08 * n, 0.30 + 0.06 * n);
  }
  // valley grass, two greens mixed by noise
  const g = 0.32 + 0.22 * n;
  return out.setRGB(0.24 + 0.14 * n, g, 0.16 + 0.08 * n);
}

function buildTerrainMesh(scene) {
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, 150, 150);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    groundColor(h, x, z, c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  scene.add(mesh);
}

function buildRiver(scene) {
  const points = [];
  const width = 58;
  for (let z = -WORLD.half; z <= WORLD.half; z += 40) {
    points.push({ z, x: riverX(z) });
  }
  const verts = [];
  const idx = [];
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    verts.push(p.x - width, 3.2, p.z, p.x + width, 3.2, p.z);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const water = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: 0x2f7fc4, transparent: true, opacity: 0.88 }),
  );
  scene.add(water);
}

function buildRunway(scene) {
  const group = new THREE.Group();
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.width, RUNWAY.length),
    new THREE.MeshLambertMaterial({ color: 0x2b2e33 }),
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(RUNWAY.x, 0.4, RUNWAY.z);
  group.add(asphalt);
  const dashGeo = new THREE.PlaneGeometry(2.2, 26);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f2e8 });
  for (let z = RUNWAY.z - RUNWAY.length / 2 + 40; z < RUNWAY.z + RUNWAY.length / 2 - 20; z += 60) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, 0.55, z);
    group.add(dash);
  }
  // Edge lights: small amber posts along both edges.
  const lightGeo = new THREE.SphereGeometry(0.9, 8, 6);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffc861 });
  for (let z = RUNWAY.z - RUNWAY.length / 2; z <= RUNWAY.z + RUNWAY.length / 2; z += 58) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(lightGeo, lightMat);
      lamp.position.set(RUNWAY.x + side * (RUNWAY.width / 2 + 2), 1.2, z);
      group.add(lamp);
    }
  }
  // A small windsock and a hangar beside the strip.
  const sockPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 9, 6),
    new THREE.MeshLambertMaterial({ color: 0xdddddd }),
  );
  sockPole.position.set(RUNWAY.x + 42, 4.5, RUNWAY.z + 180);
  group.add(sockPole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 4.5, 8),
    new THREE.MeshLambertMaterial({ color: 0xff7a1a }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(RUNWAY.x + 44.5, 8.4, RUNWAY.z + 180);
  group.add(sock);
  const hangar = new THREE.Mesh(
    new THREE.BoxGeometry(34, 12, 26),
    new THREE.MeshLambertMaterial({ color: 0x8a94a6 }),
  );
  hangar.position.set(RUNWAY.x + 62, 6, RUNWAY.z - 120);
  group.add(hangar);
  const hangarRoof = new THREE.Mesh(
    new THREE.BoxGeometry(36, 2, 28),
    new THREE.MeshLambertMaterial({ color: 0x5a6578 }),
  );
  hangarRoof.position.set(RUNWAY.x + 62, 13, RUNWAY.z - 120);
  group.add(hangarRoof);
  scene.add(group);
}

function buildTown(scene, rng) {
  const group = new THREE.Group();
  const wallColors = [0xe8dcc0, 0xd9b48a, 0xc98f5f, 0xe4cfa8, 0xb98a6e, 0xd8c9a3];
  const roofColors = [0xa34a2a, 0x7a4a2e, 0x8a5a3a, 0x9c3d2e];
  // Two crossing streets.
  const roadMat = new THREE.MeshLambertMaterial({ color: 0x3a3d42 });
  const road1 = new THREE.Mesh(new THREE.PlaneGeometry(340, 14), roadMat);
  road1.rotation.x = -Math.PI / 2;
  road1.position.set(TOWN.x, 7.3, TOWN.z);
  group.add(road1);
  const road2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 340), roadMat);
  road2.rotation.x = -Math.PI / 2;
  road2.position.set(TOWN.x, 7.3, TOWN.z);
  group.add(road2);
  for (let i = 0; i < 46; i += 1) {
    const gx = (i % 8) - 3.5;
    const gz = Math.floor(i / 8) - 2.5;
    const bx = TOWN.x + gx * 42 + (rng() - 0.5) * 14;
    const bz = TOWN.z + gz * 42 + (rng() - 0.5) * 14;
    if (Math.abs(bx - TOWN.x) < 16 || Math.abs(bz - TOWN.z) < 16) continue;
    const w = 12 + rng() * 10;
    const d = 12 + rng() * 10;
    const h = 7 + rng() * 11;
    const y = terrainHeight(bx, bz);
    const house = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: wallColors[Math.floor(rng() * wallColors.length)] }),
    );
    house.position.set(bx, y + h / 2, bz);
    group.add(house);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, 4 + rng() * 3, 4),
      new THREE.MeshLambertMaterial({ color: roofColors[Math.floor(rng() * roofColors.length)] }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(bx, y + h + 2, bz);
    group.add(roof);
  }
  // Church with a spire, the town's landmark.
  const church = new THREE.Mesh(
    new THREE.BoxGeometry(18, 14, 26),
    new THREE.MeshLambertMaterial({ color: 0xe8e0cc }),
  );
  const cy = terrainHeight(TOWN.x - 60, TOWN.z + 60);
  church.position.set(TOWN.x - 60, cy + 7, TOWN.z + 60);
  group.add(church);
  const tower = new THREE.Mesh(
    new THREE.BoxGeometry(8, 26, 8),
    new THREE.MeshLambertMaterial({ color: 0xd8cdb2 }),
  );
  tower.position.set(TOWN.x - 60, cy + 13, TOWN.z + 76);
  group.add(tower);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(5.5, 12, 4),
    new THREE.MeshLambertMaterial({ color: 0x4a6a8a }),
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.set(TOWN.x - 60, cy + 32, TOWN.z + 76);
  group.add(spire);
  scene.add(group);
}

function buildTrees(scene, rng) {
  const count = 520;
  const trunkGeo = new THREE.CylinderGeometry(0.7, 1.0, 5, 5);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6a4a2e });
  const crownGeo = new THREE.ConeGeometry(4.2, 13, 7);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x2e6b2e });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < 6000) {
    guard += 1;
    const x = (rng() * 2 - 1) * (WORLD.half - 120);
    const z = (rng() * 2 - 1) * (WORLD.half - 120);
    const h = terrainHeight(x, z);
    if (h > 95 || h < 5) continue;
    if (onRunway(x, z, 60)) continue;
    if (Math.abs(x - riverX(z)) < 60) continue;
    if (Math.hypot(x - TOWN.x, z - TOWN.z) < 260) continue;
    const scale = 0.8 + rng() * 0.9;
    p.set(x, h + 2.5 * scale, z);
    s.setScalar(scale);
    m.compose(p, q, s);
    trunks.setMatrixAt(placed, m);
    p.set(x, h + (5 + 6.5) * scale, z);
    m.compose(p, q, s);
    crowns.setMatrixAt(placed, m);
    placed += 1;
  }
  trunks.count = placed;
  crowns.count = placed;
  scene.add(trunks);
  scene.add(crowns);
}

function buildSky(scene) {
  const skyGeo = new THREE.SphereGeometry(5800, 24, 16);
  const top = new THREE.Color(0x2f6fc4);
  const horizon = new THREE.Color(0xcfe8f5);
  const colors = new Float32Array(skyGeo.attributes.position.count * 3);
  const pos = skyGeo.attributes.position;
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) / 5800 + 0.12) / 1.1));
    c.copy(horizon).lerp(top, t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }),
  );
  scene.add(sky);
  // Sun disc.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(180, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }),
  );
  sun.position.set(2600, 2400, -4200);
  sun.lookAt(0, 0, 0);
  scene.add(sun);
  scene.fog = new THREE.Fog(0xcfe0ee, 900, 5200);
}

function buildClouds(scene, rng) {
  const clouds = [];
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 22; i += 1) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < puffs; j += 1) {
      const r = 26 + rng() * 30;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
      puff.scale.y = 0.45;
      puff.position.set((j - puffs / 2) * 34 + (rng() - 0.5) * 20, (rng() - 0.5) * 8, (rng() - 0.5) * 30);
      cloud.add(puff);
    }
    cloud.position.set(
      (rng() * 2 - 1) * 1800,
      320 + rng() * 130,
      (rng() * 2 - 1) * 1800,
    );
    cloud.userData.speed = 2 + rng() * 3;
    scene.add(cloud);
    clouds.push(cloud);
  }
  return clouds;
}

/** Build the ring meshes; missions.js owns their state and recolors them. */
export function buildRings(scene) {
  const meshes = [];
  RINGS.forEach((ring, index) => {
    const group = new THREE.Group();
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(RING_RADIUS, 1.7, 12, 42),
      new THREE.MeshBasicMaterial({ color: 0xff7a1a }),
    );
    group.add(torus);
    // Number plate above the ring, drawn on a canvas (no external texture).
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff7a1a';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), 64, 68);
    const tex = new THREE.CanvasTexture(canvas);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
    );
    plate.position.set(0, RING_RADIUS + 13, 0);
    group.add(plate);
    group.position.set(ring.x, ring.y, ring.z);
    group.userData.index = index;
    group.userData.torus = torus;
    group.userData.plate = plate;
    scene.add(group);
    meshes.push(group);
  });
  return meshes;
}

/** Build the whole static world. Returns an update(dt) for the drifting clouds. */
export function buildWorld(scene) {
  const rng = mulberry32(WORLD.seed);
  scene.add(new THREE.HemisphereLight(0xbcd8ff, 0x6f7f5a, 0.95));
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.7);
  sun.position.set(1500, 2200, 800);
  scene.add(sun);
  buildSky(scene);
  buildTerrainMesh(scene);
  buildRiver(scene);
  buildRunway(scene);
  buildTown(scene, rng);
  buildTrees(scene, rng);
  const clouds = buildClouds(scene, rng);
  return {
    update(dt) {
      for (const cloud of clouds) {
        cloud.position.x += cloud.userData.speed * dt;
        if (cloud.position.x > WORLD.half) cloud.position.x = -WORLD.half;
      }
    },
  };
}
