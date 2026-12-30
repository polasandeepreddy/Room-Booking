/**
 * Night view of a South Indian temple gateway for the page banner.
 * Everything is generated here (no downloaded models or photos). 1 unit = 1 metre.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

export interface TempleSceneHandle {
  dispose: () => void;
}

const WARM = 0xffb45e;

/* ---------------------------- small helpers ---------------------------- */

/** Repeatable random numbers, so the temple looks the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D) => void, color = false) {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Weathered stone: speckle, stains and (optionally) block joints. */
function stoneTexture(joints: boolean, light: number, contrast: number, color: boolean) {
  const rnd = seeded(joints ? 7 : 21);
  return canvasTexture(
    512,
    (c) => {
      c.fillStyle = `rgb(${light},${light},${light})`;
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) {
        const [x, y, r] = [rnd() * 512, rnd() * 512, 20 + rnd() * 80];
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        const v = rnd() > 0.5 ? 255 : 0;
        g.addColorStop(0, `rgba(${v},${v},${v},${0.1 * contrast})`);
        g.addColorStop(1, `rgba(${v},${v},${v},0)`);
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 9000; i++) {
        const v = rnd() > 0.5 ? 255 : 0;
        c.fillStyle = `rgba(${v},${v},${v},${0.14 * contrast * rnd()})`;
        c.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      if (!joints) return;
      c.strokeStyle = 'rgba(0,0,0,.65)';
      c.lineWidth = 3;
      for (let row = 0; row < 4; row++) {
        c.strokeRect(-4, row * 128, 520, 128);
        for (let k = 0; k < 2; k++) {
          const x = k * 256 + (row % 2) * 128;
          c.beginPath();
          c.moveTo(x, row * 128);
          c.lineTo(x, row * 128 + 128);
          c.stroke();
        }
      }
    },
    color
  );
}

function glowTexture() {
  return canvasTexture(64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,240,210,.75)');
    g.addColorStop(0.5, 'rgba(255,200,120,.16)');
    g.addColorStop(1, 'rgba(255,180,90,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
}

/** Texture coordinates in metres, so stone keeps its true size on every block. */
function worldUV(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    uv[i * 2] = (ax > ay && ax > az ? p.getZ(i) : p.getX(i)) / 4;
    uv[i * 2 + 1] = (ay > ax && ay > az ? p.getZ(i) : p.getY(i)) / 4;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

type MatName = 'granite' | 'stucco' | 'gold' | 'dark' | 'glow' | 'wood';

/** Collects shapes and joins them into one mesh per material (few draw calls). */
class Builder {
  private parts = new Map<MatName, THREE.BufferGeometry[]>();

  add(mat: MatName, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, rot?: [number, number, number], scale?: [number, number, number]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))),
      new THREE.Vector3(...(scale ?? [1, 1, 1]))
    );
    g.applyMatrix4(m);
    const list = this.parts.get(mat) ?? [];
    list.push(g);
    this.parts.set(mat, list);
  }

  /** Box standing on height y. */
  box(mat: MatName, w: number, h: number, d: number, x: number, y: number, z: number) {
    this.add(mat, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z);
  }

  build(mats: Record<MatName, THREE.Material>) {
    const group = new THREE.Group();
    this.parts.forEach((list, name) => {
      const mesh = new THREE.Mesh(worldUV(mergeGeometries(list)), mats[name]);
      mesh.castShadow = mesh.receiveShadow = name !== 'glow';
      group.add(mesh);
    });
    return group;
  }
}

const lathe = (pts: [number, number][], seg = 10) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** Gold finial, 1 m tall. */
const kalasamGeo = () => lathe([[0.001, 0], [0.2, 0], [0.22, 0.06], [0.1, 0.13], [0.24, 0.24], [0.29, 0.36], [0.22, 0.5], [0.09, 0.57], [0.14, 0.63], [0.06, 0.7], [0.045, 0.85], [0.001, 1]], 12);

/** Standing carved figure with crown, arms and halo, 1.75 m tall. */
function statueGeo() {
  const body = lathe([[0.001, 0], [0.26, 0], [0.26, 0.1], [0.17, 0.14], [0.14, 0.45], [0.2, 0.78], [0.15, 0.92], [0.22, 1.16], [0.07, 1.24], [0.11, 1.32], [0.11, 1.42], [0.12, 1.46], [0.07, 1.62], [0.001, 1.75]], 8);
  const parts = [body.toNonIndexed()];
  for (const s of [-1, 1]) {
    const up = new THREE.CylinderGeometry(0.035, 0.045, 0.46, 5).toNonIndexed();
    up.applyMatrix4(new THREE.Matrix4().makeRotationZ(s * -0.75).setPosition(s * 0.32, 1.22, 0.04));
    const low = new THREE.CylinderGeometry(0.035, 0.045, 0.4, 5).toNonIndexed();
    low.applyMatrix4(new THREE.Matrix4().makeRotationZ(s * 0.6).setPosition(s * 0.28, 0.98, 0.1));
    parts.push(up, low);
  }
  const halo = new THREE.TorusGeometry(0.21, 0.025, 4, 12).toNonIndexed();
  halo.translate(0, 1.42, -0.06);
  parts.push(halo);
  return mergeGeometries(parts);
}

/** Pilgrim in a long garment, 1.65 m tall: shows how big the temple is. */
function personGeo() {
  const parts = [
    lathe([[0.001, 0], [0.2, 0], [0.17, 0.5], [0.16, 0.9], [0.21, 1.2], [0.19, 1.34], [0.06, 1.4], [0.001, 1.41]], 8).toNonIndexed(),
    new THREE.SphereGeometry(0.115, 8, 6).translate(0, 1.53, 0).toNonIndexed(),
  ];
  return mergeGeometries(parts);
}

/** Places many copies of one shape in a single draw call. */
class Copies {
  private items: { m: THREE.Matrix4; c?: THREE.Color }[] = [];
  put(x: number, y: number, z: number, s: number | [number, number, number] = 1, ry = 0, c?: THREE.Color) {
    const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    this.items.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), sc), c });
  }
  build(geo: THREE.BufferGeometry, mat: THREE.Material) {
    const mesh = new THREE.InstancedMesh(geo, mat, this.items.length);
    this.items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m);
      if (it.c) mesh.setColorAt(i, it.c);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/* ------------------------------ the temple ------------------------------ */

const BASE = { w: 20, d: 12, h: 8.6, door: 4.4, doorH: 6.4 };

function buildGopuram(mats: Record<MatName, THREE.Material>, bulbs: number[], rnd: () => number) {
  const b = new Builder();
  const statues = new Copies();
  const posts = new Copies();
  const domes = new Copies();
  const finials = new Copies();
  const { w, d, h, door, doorH } = BASE;

  /* Granite gateway with a real passage through it */
  const side = (w - door) / 2;
  for (const s of [-1, 1]) {
    const cx = s * (door / 2 + side / 2);
    b.box('granite', side, h, d, cx, 0, 0);
    // Plinth mouldings
    [[0.9, 0, 0.55], [0.6, 0.55, 0.28], [0.8, 0.83, 0.22], [0.35, 1.05, 0.35]].forEach(([out, y, hh]) => b.box('granite', side + out / 2, hh, d + out, cx + (s * out) / 4, y, 0));
    for (const f of [-1, 1]) {
      const z = f * (d / 2);
      for (let i = 0; i < 6; i++) {
        const x = s * (door / 2 + 0.55 + i * ((side - 1.1) / 5));
        b.box('granite', 0.5, h - 2.6, 0.36, x, 1.4, z + f * 0.14);
        b.box('granite', 0.78, 0.3, 0.6, x, h - 1.35, z + f * 0.2);
        b.box('granite', 0.95, 0.16, 0.72, x, h - 1.05, z + f * 0.22);
      }
      // Niche with a large figure under a small canopy
      const nx = s * (door / 2 + 0.55 + 2.5 * ((side - 1.1) / 5));
      b.box('dark', 1.05, 3, 0.1, nx, 2.4, z + f * 0.02);
      b.box('granite', 1.4, 0.22, 0.7, nx, 2.2, z + f * 0.25);
      b.box('granite', 1.5, 0.2, 0.7, nx, 5.35, z + f * 0.25);
      statues.put(nx, 2.42, z + f * 0.3, 1.5, f < 0 ? Math.PI : 0);
    }
    // Open teak doors with brass bosses
    b.box('wood', 0.16, doorH - 0.5, 1.95, s * (door / 2 - 0.12), 0.1, d / 2 - 1.6);
    for (let r = 0; r < 7; r++) for (let k = 0; k < 3; k++) b.add('gold', new THREE.SphereGeometry(0.07, 6, 4), s * (door / 2 - 0.22), 0.7 + r * 0.8, d / 2 - 2.3 + k * 0.7);
  }
  b.box('granite', door + 0.1, h - doorH, d, 0, doorH, 0);
  b.box('glow', door, doorH, 0.05, 0, 0, -d / 2 + 0.5);
  // Door frame, threshold and the lamp-lit arch above it
  for (const f of [1]) {
    const z = f * (d / 2);
    for (const s of [-1, 1]) b.box('gold', 0.24, doorH, 0.2, s * (door / 2 + 0.05), 0, z + 0.12);
    b.box('gold', door + 0.6, 0.28, 0.24, 0, doorH, z + 0.14);
    b.add('gold', new THREE.TorusGeometry(1.25, 0.09, 6, 24, Math.PI), 0, doorH + 0.32, z + 0.2);
    b.add('dark', new THREE.CircleGeometry(1.2, 24, 0, Math.PI), 0, doorH + 0.32, z + 0.06);
    statues.put(0, doorH + 0.34, z + 0.22, 0.62);
  }
  [1.7, 1.25, 0.8].forEach((out, i) => b.box('granite', door + 2.4 + out, 0.15, 0.5, 0, i * 0.15, d / 2 + 1.9 - i * 0.4));
  // Main cornice
  [[0.6, 0, 0.2], [1.5, 0.2, 0.26], [1.15, 0.46, 0.18], [0.5, 0.64, 0.26]].forEach(([out, y, hh], i) => b.box(i === 1 ? 'stucco' : 'granite', w + out, hh, d + out, 0, h + y, 0));
  for (let x = -w / 2; x <= w / 2; x += 0.5) bulbs.push(x, h + 0.15, d / 2 + 0.78);
  for (let y = 0.4; y < doorH; y += 0.45) for (const s of [-1, 1]) bulbs.push(s * (door / 2 + 0.05), y, d / 2 + 0.28);

  /* Seven storeys of painted stucco */
  let y = h + 0.9;
  let tw = 17.6;
  let td = 9.8;
  const N = 7;
  for (let i = 0; i < N; i++) {
    const th = 3.05 * Math.pow(0.935, i);
    const wall = th * 0.7;
    b.box('stucco', tw, wall, td, 0, y, 0);
    b.box('stucco', tw + 0.35, 0.16, td + 0.35, 0, y, 0);
    // Cornice: thin, wide, thin
    b.box('stucco', tw + 0.45, 0.12, td + 0.45, 0, y + wall, 0);
    b.box('gold', tw + 0.98, 0.07, td + 0.98, 0, y + wall + 0.12, 0);
    b.box('stucco', tw + 0.9, 0.2, td + 0.9, 0, y + wall + 0.19, 0);
    b.box('stucco', tw + 0.3, th - wall - 0.39, td + 0.3, 0, y + wall + 0.39, 0);

    const nw = 1.7 - i * 0.12; // centre opening
    const nh = wall * 0.82;
    const sc = (wall * 0.8) / 1.75;
    for (const f of [-1, 1]) {
      const z = (f * td) / 2;
      b.box('glow', nw, nh, 0.04, 0, y + 0.16, z + f * 0.02);
      for (const s of [-1, 1]) b.box('stucco', 0.24, nh + 0.1, 0.42, s * (nw / 2 + 0.12), y + 0.1, z + f * 0.16);
      b.box('stucco', nw + 0.8, 0.16, 0.5, 0, y + nh + 0.16, z + f * 0.18);
      for (const s of [-1, 1]) statues.put(s * (nw / 2 + 0.55), y + 0.16, z + f * 0.36, sc * 1.02, f < 0 ? Math.PI : 0);
      // Pilasters with a figure in every bay
      const from = nw / 2 + 1.05;
      const bays = Math.max(2, Math.round((tw / 2 - from) / 0.98));
      const step = (tw / 2 - 0.16 - from) / bays;
      for (const s of [-1, 1]) {
        for (let k = 0; k <= bays; k++) posts.put(s * (from + k * step), y + wall / 2, z + f * 0.12, [0.17, wall, 0.3]);
        for (let k = 0; k < bays; k++) {
          const x = s * (from + (k + 0.5) * step);
          b.box('dark', step * 0.62, wall * 0.84, 0.03, x, y + 0.16, z + f * 0.02);
          statues.put(x, y + 0.16, z + f * 0.24, sc * (0.86 + rnd() * 0.12), (f < 0 ? Math.PI : 0) + (rnd() - 0.5) * 0.5);
        }
      }
      // Miniature shrines standing on the cornice
      const minis = Math.max(5, Math.round(tw / 1.7));
      for (let k = 0; k < minis; k++) {
        const x = -tw / 2 + 0.35 + (k * (tw - 0.7)) / (minis - 1);
        domes.put(x, y + wall + 0.39, z + f * 0.28, [0.38, 0.62, 0.34]);
        finials.put(x, y + wall + 0.98, z + f * 0.28, 0.4);
      }
    }
    for (const s of [-1, 1]) {
      const bays = Math.max(2, Math.round(td / 1.15));
      for (let k = 0; k <= bays; k++) posts.put(s * (tw / 2 + 0.12), y + wall / 2, -td / 2 + 0.1 + (k * (td - 0.2)) / bays, [0.3, wall, 0.17]);
      for (let k = 0; k < bays; k++) {
        const z = -td / 2 + ((k + 0.5) * td) / bays;
        statues.put(s * (tw / 2 + 0.24), y + 0.16, z, sc * 0.9, (s * Math.PI) / 2);
        domes.put(s * (tw / 2 + 0.28), y + wall + 0.39, z, [0.34, 0.6, 0.36]);
      }
    }
    // Festival lights along every cornice
    const gap = 0.42;
    for (let x = -tw / 2 - 0.45; x <= tw / 2 + 0.45; x += gap) bulbs.push(x, y + wall + 0.08, td / 2 + 0.52);
    for (let z = -td / 2; z <= td / 2; z += gap) for (const s of [-1, 1]) bulbs.push(s * (tw / 2 + 0.52), y + wall + 0.08, z);
    y += th;
    tw *= 0.885;
    td *= 0.9;
  }

  /* Barrel roof (sala) */
  const L = tw + 0.5;
  const R = td / 2 + 0.15;
  b.box('stucco', L + 0.5, 0.5, R * 2 + 0.5, 0, y, 0);
  b.box('gold', L + 0.8, 0.1, R * 2 + 0.8, 0, y + 0.5, 0);
  y += 0.6;
  const ry = 1.25; // slightly taller than a half circle
  b.add('stucco', new THREE.CylinderGeometry(R, R, L, 28, 1, false, 0, Math.PI), 0, y, 0, [0, 0, Math.PI / 2], [ry, 1, 1]);
  for (let k = 0; k <= 12; k++) b.add('gold', new THREE.TorusGeometry(R + 0.03, 0.055, 5, 24, Math.PI), -L / 2 + (k * L) / 12, y, 0, [0, Math.PI / 2, 0], [1, ry, 1]);
  for (const s of [-1, 1]) {
    b.add('gold', new THREE.TorusGeometry(R + 0.12, 0.2, 7, 26, Math.PI), s * (L / 2 + 0.12), y, 0, [0, Math.PI / 2, 0], [1, ry * 1.06, 1]);
    b.add('dark', new THREE.CircleGeometry(R * 0.72, 22, 0, Math.PI), s * (L / 2 + 0.05), y + 0.1, 0, [0, (s * Math.PI) / 2, 0], [1, ry, 1]);
  }
  for (const f of [-1, 1]) {
    // Horseshoe window (kudu) in the middle of each long side
    b.add('stucco', new THREE.CylinderGeometry(1.15, 1.15, R * 0.75, 22), 0, y + 1.05, f * R * 0.72, [Math.PI / 2, 0, 0]);
    b.add('gold', new THREE.TorusGeometry(1.12, 0.13, 7, 26), 0, y + 1.05, f * (R * 1.1 + 0.02));
    b.add('glow', new THREE.CircleGeometry(0.72, 22), 0, y + 1.05, f * (R * 1.1 + 0.03), [0, f < 0 ? Math.PI : 0, 0]);
    statues.put(0, y + 0.5, f * (R * 1.1 + 0.12), 0.62, f < 0 ? Math.PI : 0);
    for (const s of [-1, 1]) b.add('gold', new THREE.TorusGeometry(0.42, 0.07, 6, 18), s * L * 0.33, y + 0.85, f * R * 0.93);
  }
  const top = y + R * ry;
  b.box('stucco', L, 0.24, 0.6, 0, top - 0.12, 0);
  for (let k = 0; k < 7; k++) finials.put(-L / 2 + 0.45 + (k * (L - 0.9)) / 6, top + 0.08, 0, 2.05);
  for (let a = 0; a <= 20; a++) {
    const t = (a / 20) * Math.PI;
    for (const s of [-1, 1]) bulbs.push(s * (L / 2 + 0.2), y + Math.sin(t) * R * ry * 1.1, Math.cos(t) * R * 1.1);
  }

  const g = b.build(mats);
  const dome = new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  g.add(statues.build(statueGeo(), mats.stucco), posts.build(new THREE.BoxGeometry(1, 1, 1), mats.stucco), domes.build(dome, mats.stucco), finials.build(kalasamGeo(), mats.gold));
  return g;
}

/** Boundary wall, golden inner shrine and lamp pillars. */
function buildSurroundings(mats: Record<MatName, THREE.Material>, bulbs: number[], flames: number[]) {
  const b = new Builder();
  const domes = new Copies();
  const finials = new Copies();
  for (const s of [-1, 1]) {
    const len = 130;
    const x = s * (BASE.w / 2 + len / 2);
    b.box('granite', len, 5.4, 1.4, x, 0, -1);
    b.box('granite', len, 0.6, 2, x, 0, -1);
    b.box('stucco', len, 0.35, 2, x, 5.4, -1);
    for (let i = 0; i < 50; i++) {
      const px = s * (BASE.w / 2 + 1.6 + i * 2.55);
      b.box('granite', 0.4, 4.8, 0.3, px, 0.6, -0.2);
      domes.put(px, 5.75, -1, [0.55, 0.85, 0.55]);
      finials.put(px, 6.55, -1, 0.55);
    }
    for (let i = 0; i < 255; i++) bulbs.push(s * (BASE.w / 2 + 0.6 + i * 0.5), 5.35, 0.05);
  }

  // Golden vimana over the inner shrine
  const [vx, vz] = [-15, -26];
  let y = 0;
  [[11, 7], [9.4, 3], [7.6, 2.6]].forEach(([w, hh]) => {
    b.box('gold', w, hh, w, vx, y, vz);
    b.box('gold', w + 0.9, 0.35, w + 0.9, vx, y + hh - 0.3, vz);
    for (let k = 0; k < 6; k++) {
      const o = -w / 2 + 0.6 + (k * (w - 1.2)) / 5;
      b.add('gold', new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), vx + o, y + hh, vz + w / 2);
      b.box('gold', 0.3, hh, 0.3, vx + o, y, vz + w / 2 + 0.1);
    }
    y += hh;
  });
  b.add('gold', lathe([[2.4, 0], [2.4, 0.9], [3.1, 1.2], [3.3, 2.2], [2.7, 3.5], [1.4, 4.5], [0.001, 4.8]], 24), vx, y, vz);
  finials.put(vx, y + 4.6, vz, 2.6);

  // Stone lamp pillars either side of the approach
  for (const s of [-1, 1]) {
    const [px, pz] = [s * 7.6, 12];
    b.box('granite', 1.7, 0.35, 1.7, px, 0, pz);
    b.box('granite', 1.25, 0.5, 1.25, px, 0.35, pz);
    b.add('granite', new THREE.CylinderGeometry(0.22, 0.32, 6, 10), px, 3.8, pz);
    for (let t = 0; t < 6; t++) {
      const r = 0.95 - t * 0.1;
      const ly = 1.5 + t * 0.92;
      b.add('granite', new THREE.CylinderGeometry(r, r * 0.7, 0.14, 14), px, ly, pz);
      for (let k = 0; k < 8; k++) flames.push(px + Math.cos((k * Math.PI) / 4) * r * 0.88, ly + 0.2, pz + Math.sin((k * Math.PI) / 4) * r * 0.88);
    }
    finials.put(px, 6.75, pz, 0.8);
    // Small oil lamps lining the path
    for (let k = 0; k < 9; k++) {
      const z = 9 + k * 3.4;
      b.add('gold', lathe([[0.001, 0], [0.13, 0], [0.05, 0.06], [0.05, 0.22], [0.17, 0.3], [0.15, 0.33], [0.001, 0.31]], 9), s * 3.1, 0, z);
      flames.push(s * 3.1, 0.42, z);
    }
  }
  const g = b.build(mats);
  g.add(domes.build(new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), mats.stucco), finials.build(kalasamGeo(), mats.gold));
  return g;
}

/* ------------------------------ wet paving ------------------------------ */

const wetFloorShader = {
  name: 'WetStone',
  uniforms: {
    color: { value: new THREE.Color(0xffffff) },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uFog: { value: new THREE.Color() },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vRef;
    varying vec3 vWorld;
    void main() {
      vRef = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uFog;
    varying vec4 vRef;
    varying vec3 vWorld;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15; }
    void main() {
      vec2 p = vWorld.xz;
      vec3 toEye = cameraPosition - vWorld;
      float dist = length(toEye);
      float cosT = max(toEye.y / dist, 0.0);

      // Granite slabs, 1.6 x 1.0 m, laid like brickwork
      vec2 g = vec2(p.x / 1.6 + 0.5 * mod(floor(p.y), 2.0), p.y);
      vec2 id = floor(g), e = abs(fract(g) - 0.5);
      vec2 aa = fwidth(g) + 0.001;
      float joint = max(smoothstep(0.485 - aa.x, 0.49 + aa.x, e.x), smoothstep(0.478 - aa.y, 0.488 + aa.y, e.y));
      joint *= 1.0 - smoothstep(0.15, 0.7, max(aa.x, aa.y));
      float slab = hash(id);

      // Water lies in the low areas; the rest is only damp
      float puddle = smoothstep(0.46, 0.6, fbm(p * vec2(0.17, 0.24)));
      float rough = mix(0.5 + slab * 0.25, 0.05, puddle);
      vec2 grain = vec2(noise(p * 5.0) - 0.5, noise(p * 5.0 + 31.0) - 0.5);
      vec2 ripple = vec2(noise(p * 3.0 + uTime * 0.6) - 0.5, noise(p * 3.0 + 19.0 - uTime * 0.5) - 0.5);
      vec2 bend = mix(grain * 0.045 + (slab - 0.5) * 0.012, ripple * 0.012, puddle);

      vec2 uv = vRef.xy / vRef.w + bend * vec2(0.5, 1.0);
      vec3 refl = vec3(0.0); float sum = 0.0;
      for (int i = -4; i <= 4; i++) {
        float t = float(i) / 4.0;
        float k = exp(-2.2 * t * t);
        vec2 o = vec2(t * 0.006 * sin(float(i) * 2.4), t * 0.075) * rough;
        refl += min(texture2D(tDiffuse, clamp(uv + o, 0.002, 0.998)).rgb, vec3(6.0)) * k; sum += k;
      }
      refl /= sum;

      float fres = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
      float shine = fres * mix(0.5, 1.0, puddle) * (1.0 - joint * 0.6);

      vec3 stone = mix(vec3(0.075, 0.062, 0.052), vec3(0.13, 0.105, 0.085), slab) * (0.7 + 0.6 * fbm(p * 2.5));
      stone *= mix(1.0, 0.45, puddle) * (1.0 - joint * 0.75);
      // Light spilling from the doorway, flood lights and lamp pillars
      vec3 light = vec3(0.10, 0.13, 0.24);
      light += vec3(1.0, 0.62, 0.28) * 5.5 * exp(-length((p - vec2(0.0, 8.0)) * vec2(0.24, 0.12)));
      light += vec3(1.0, 0.6, 0.27) * 1.6 * exp(-abs(p.y - 5.0) * 0.16) * exp(-abs(p.x) * 0.035);
      for (int s = 0; s < 2; s++) light += vec3(1.0, 0.55, 0.2) * 2.6 / (1.0 + 0.35 * dot(p - vec2(s == 0 ? -7.6 : 7.6, 12.0), p - vec2(s == 0 ? -7.6 : 7.6, 12.0)));

      vec3 col = stone * light + refl * shine;
      col = mix(col, uFog, 1.0 - exp(-pow(dist * 0.004, 2.0)));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/* ---------------------------------- sky ---------------------------------- */

function buildSky(scene: THREE.Scene, glow: THREE.Texture, rnd: () => number) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d;
        void main(){
          float h = clamp(d.y, 0., 1.);
          vec3 c = mix(vec3(.11,.045,.035), vec3(.022,.014,.032), smoothstep(0., .28, h));
          c = mix(c, vec3(.004,.005,.017), smoothstep(.2, .75, h));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(sky);

  const stars: number[] = [];
  for (let i = 0; i < 700; i++) {
    const a = rnd() * Math.PI * 2;
    const y = 0.12 + rnd() * 0.85;
    const r = Math.sqrt(1 - y * y);
    stars.push(Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380);
  }
  const sg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcdd8ff, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.6, fog: false, depthWrite: false })));

  // The seven hills, with the lights of the hill road
  [[-190, 0x0b0a16, 44, 1], [-150, 0x080710, 27, 5]].forEach(([z, color, height, phase]) => {
    const shape = new THREE.Shape();
    shape.moveTo(-320, -5);
    for (let x = -320; x <= 320; x += 8) shape.lineTo(x, height * (0.55 + 0.28 * Math.sin(x * 0.021 + phase) + 0.12 * Math.sin(x * 0.057 + phase * 2) + 0.05 * Math.sin(x * 0.16)));
    shape.lineTo(320, -5);
    const hill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, fog: false }));
    hill.position.z = z;
    scene.add(hill);
  });
  const road: number[] = [];
  for (let i = 0; i < 70; i++) road.push(-130 + i * 3.1, 9 + i * 0.16 + Math.sin(i * 0.42) * 2.4, -149);
  const rg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(road, 3));
  scene.add(new THREE.Points(rg, new THREE.PointsMaterial({ map: glow, color: 0xffb765, size: 2.6, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
}

/** Soft night surroundings for the metal and wet stone to reflect. */
function nightEnvironment(renderer: THREE.WebGLRenderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x0b0c18);
  const panel = (color: number, k: number, x: number, y: number, z: number, w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(0xffa850, 7, 0, -4, 9, 16, 3);
  panel(0xffc27a, 5, -9, 1, 5, 3, 7);
  panel(0xffc27a, 5, 9, 1, 5, 3, 7);
  panel(0x5a74c8, 1.6, 0, 10, 0, 12, 12);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.05);
  pm.dispose();
  env.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return rt;
}

/* --------------------------------- start --------------------------------- */

export function startTempleScene(canvas: HTMLCanvasElement, opts: { still: boolean; onReady: () => void }): TempleSceneHandle | null {
  // Refuse slow software drawing: the page then keeps its light drawn banner.
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;

  const small = window.innerWidth < 768;
  const rnd = seeded(108);
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);

  const scene = new THREE.Scene();
  const fog = new THREE.Color(0x120a10);
  scene.fog = new THREE.FogExp2(fog, 0.004);
  const env = nightEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;

  /* Physically based materials: colour, roughness, metalness and relief */
  const blocks = stoneTexture(true, 205, 1, true);
  const blocksRelief = stoneTexture(true, 150, 1.3, false);
  const plaster = stoneTexture(false, 232, 0.7, true);
  const plasterRelief = stoneTexture(false, 150, 1.2, false);
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const mats: Record<MatName, THREE.Material> = {
    granite: std({ color: 0x9a8a78, map: blocks, bumpMap: blocksRelief, bumpScale: 3, roughnessMap: blocksRelief, roughness: 0.95 }),
    stucco: std({ color: 0xf0dcb2, map: plaster, bumpMap: plasterRelief, bumpScale: 1.4, roughness: 0.72 }),
    gold: std({ color: 0xffb93f, metalness: 1, roughness: 0.27, bumpMap: plasterRelief, bumpScale: 0.5 }),
    wood: std({ color: 0x4a2413, roughness: 0.55, bumpMap: plasterRelief, bumpScale: 1 }),
    dark: std({ color: 0x5b1d12, roughness: 0.9 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a1c).multiplyScalar(1.15) }),
  };
  const people = std({ color: 0xffffff, roughness: 0.85 });

  const glow = glowTexture();
  buildSky(scene, glow, rnd);

  const bulbs: number[] = [];
  const flames: number[] = [];
  const tower = buildGopuram(mats, bulbs, rnd);
  scene.add(tower, buildSurroundings(mats, bulbs, flames));
  if (!small) {
    const far = tower.clone();
    far.scale.setScalar(0.72);
    far.position.set(31, 0, -58);
    scene.add(far);
  }

  const points = (list: number[], color: number, size: number) => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    const m = new THREE.PointsMaterial({ map: glow, color: new THREE.Color(color).multiplyScalar(1.6), size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    scene.add(new THREE.Points(g, m));
    return m;
  };
  const bulbMat = points(bulbs, 0xffc878, 0.62);
  const flameMat = points(flames, 0xff9d3a, 1.0);

  // Pilgrims walking to the gate
  const crowd = Array.from({ length: small ? 12 : 22 }, () => ({ x: (rnd() - 0.5) * 11, z: 8 + rnd() * 30, v: 0.35 + rnd() * 0.35, s: 0.92 + rnd() * 0.12 }));
  const pc = new Copies();
  const cloth = [0xf4ead6, 0xe8a33a, 0xf4ead6, 0xa8322a, 0xf6d58a, 0x7a3b7c, 0x2f6d5a];
  crowd.forEach((p, i) => pc.put(p.x, 0, p.z, p.s, 0, new THREE.Color(cloth[i % cloth.length])));
  const crowdMesh = pc.build(personGeo(), people);
  crowdMesh.frustumCulled = false;
  crowdMesh.castShadow = false;
  scene.add(crowdMesh);

  /* Night lighting: cool moonlight, warm floodlights from the ground */
  scene.add(new THREE.HemisphereLight(0x33446f, 0x6b3a1c, 0.55));
  const moon = new THREE.DirectionalLight(0x8ea6ff, 0.5);
  moon.position.set(-40, 60, 25);
  scene.add(moon);
  const flood = (x: number, y: number, z: number, tx: number, ty: number, tz: number, power: number, angle: number, color = WARM) => {
    const l = new THREE.SpotLight(color, power, 0, angle, 0.7, 2);
    l.position.set(x, y, z);
    l.target.position.set(tx, ty, tz);
    scene.add(l, l.target);
    return l;
  };
  const key = flood(-17, 1, 25, 0, 17, 0, 5000, 0.62);
  if (!small) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.05;
    key.shadow.camera.near = 8;
    key.shadow.camera.far = 70;
  }
  flood(19, 1, 21, 0, 20, 0, 3000, 0.6, 0xff8f45);
  flood(0, 9.6, 11, 0, 27, 0, 900, 0.7, 0xffd39a);
  flood(-15, 6, -10, -15, 13, -26, 1500, 0.6, 0xffc266);
  const door = new THREE.PointLight(0xff9a45, 260, 40, 2);
  door.position.set(0, 3.6, 3.5);
  scene.add(door);
  const lamps = [-1, 1].map((s) => {
    const l = new THREE.PointLight(0xff8a35, 70, 26, 2);
    l.position.set(s * 7.6, 4.6, 13.6);
    scene.add(l);
    return l;
  });

  const floor = new Reflector(new THREE.PlaneGeometry(420, 300), { textureWidth: 512, textureHeight: 512, clipBias: 0.002, multisample: small ? 0 : 4, shader: wetFloorShader });
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0);
  const floorMat = floor.material as THREE.ShaderMaterial;
  floorMat.uniforms.uFog.value.copy(fog);
  scene.add(floor);

  /*
   * Camera framing, worked out in page pixels so the whole tower always fits
   * between the header and the booking card. The camera looks straight ahead
   * and the picture is shifted instead (like an architect's lens), which keeps
   * the tower upright.
   */
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 900);
  const DIST = 74;
  const EYE = 2.6;
  const TOWER = 37; // height including the finials
  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    const phone = w < 768;
    const ground = phone ? 190 : 205; // door step, measured from the bottom edge
    const tall = phone ? Math.min(255, w * 0.75) : Math.max(260, h - ground - 118);
    const metres = TOWER / tall; // metres per pixel at the tower
    const centre = phone ? 0.5 : w >= 1500 ? 0.8 : w >= 1024 ? 0.76 : 0.72;
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((h * metres) / 2 / DIST));
    const horizon = h - ground - EYE / metres; // from the top edge
    camera.setViewOffset(w, h, w * (0.5 - centre), h / 2 - horizon, w, h);
    camera.updateProjectionMatrix();
    const k = ratio * (small ? 0.6 : 0.75);
    floor.getRenderTarget().setSize(Math.round(w * k), Math.round(h * k));
  };

  /* Camera tracking: follows the pointer and the scroll, with a slow drift */
  const aim = { x: 0, y: 0, s: 0 };
  const now = { x: 0, y: 0, s: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    aim.x = (e.clientX / window.innerWidth) * 2 - 1;
    aim.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onScroll = () => {
    aim.s = Math.min(1, window.scrollY / Math.max(1, canvas.clientHeight));
  };

  const tmp = new THREE.Matrix4();
  const place = (t: number, dt: number) => {
    const ease = 1 - Math.exp(-dt * 2.4);
    now.x += (aim.x - now.x) * ease;
    now.y += (aim.y - now.y) * ease;
    now.s += (aim.s - now.s) * ease;
    const intro = opts.still ? 1 : 1 - Math.pow(1 - Math.min(1, t / 6), 3);
    const yaw = -0.2 + (1 - intro) * -0.22 + Math.sin(t * 0.13) * 0.07 + now.x * 0.13;
    const dist = DIST + (1 - intro) * 22 - now.s * 14;
    const eye = EYE + Math.sin(t * 0.17) * 0.25 - now.y * 0.7 + now.s * 5;
    camera.position.set(Math.sin(yaw) * dist, eye, Math.cos(yaw) * dist);
    camera.lookAt(0, eye, 0);

    floorMat.uniforms.uTime.value = t;
    // Oil lamps flicker, bulbs shimmer slightly
    const f = 0.88 + 0.07 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 14.7 + 1);
    flameMat.opacity = f;
    lamps.forEach((l) => (l.intensity = 70 * f));
    bulbMat.opacity = 0.9 + 0.1 * Math.sin(t * 2.2);
    crowd.forEach((p, i) => {
      if (!opts.still) p.z -= p.v * dt;
      if (p.z < 5) p.z = 40;
      // Narrow towards the doorway so nobody walks through stone
      const squeeze = Math.min(1, Math.max(0.3, (p.z - 4) / 12));
      tmp.makeScale(p.s, p.s, p.s).setPosition(p.x * squeeze, Math.abs(Math.sin(t * p.v * 8 + i)) * 0.03, p.z);
      crowdMesh.setMatrixAt(i, tmp);
    });
    crowdMesh.instanceMatrix.needsUpdate = true;
  };

  let raf = 0;
  let last = 0;
  let t = 0;
  let visible = true;
  let frames = 0;
  let slow = 0;
  let done = false;
  const minGap = small ? 1000 / 32 : 0; // about 30 pictures a second on phones saves battery

  const draw = (dt: number) => {
    place(t, dt);
    renderer.render(scene, camera);
  };
  const loop = (ms: number) => {
    raf = requestAnimationFrame(loop);
    if (ms - last < minGap) return;
    const gap = ms - last;
    last = ms;
    const dt = Math.min(gap / 1000, 0.1);
    t += dt;
    draw(dt);
    if (++frames > 20 && gap < 1000) slow = slow * 0.95 + gap * 0.05;
    if (frames > 80 && slow > 45) {
      // Too heavy for this device: draw fewer pixels first, then stand still.
      frames = 0;
      slow = 0;
      if (ratio > 0.8) {
        ratio = Math.max(0.75, ratio * 0.65);
        resize();
      } else {
        done = true;
        stop();
      }
    }
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const update = () => {
    const run = visible && !document.hidden && !opts.still && !done;
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    } else if (!run) stop();
  };

  resize();
  const ro = new ResizeObserver(() => {
    resize();
    draw(0);
  });
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    update();
  });
  const onLost = (e: Event) => {
    e.preventDefault();
    done = true;
    stop();
    canvas.style.opacity = '0'; // the drawn banner behind shows again
  };

  draw(0);
  renderer.shadowMap.autoUpdate = false; // nothing that casts a shadow moves
  opts.onReady();
  ro.observe(canvas);
  io.observe(canvas);
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', update);
  canvas.addEventListener('webglcontextlost', onLost);
  update();

  return {
    dispose() {
      done = true;
      stop();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', update);
      canvas.removeEventListener('webglcontextlost', onLost);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
      [blocks, blocksRelief, plaster, plasterRelief, glow].forEach((x) => x.dispose());
      floor.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
