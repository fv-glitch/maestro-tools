/**
 * Letterbox 3D viewer: builds the parametric model in the browser and draws each part from its
 * depth map (what the cutters leave), placed where it goes in the assembly.
 * Bundled to one HTML file by scripts/letterbox/build.mjs. window.LB_VIEW = 'front' | 'quarter' | 'rear' | 'top' sets the camera.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEFAULTS, buildParts, depthMap, opsSummary, TOOLS, type LetterboxParams, type Part, type Pt, type Feature } from '../../src/ops/letterbox';

type V3 = [number, number, number];
interface Place { O: V3; U: V3; V: V3; N: V3 }

const COL = { wall: 0xecebe6, skirt: 0x55595e, glass: 0x2a333d, curtain: 0xcfd3d6, door: 0x9da5a9, roof: 0x8e959b, trim: 0xf7f7f4, post: 0x3b3f45, flash: 0xb8bdc2, brick: 0x6e5a50 };

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('view')!.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe7ee);
const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7a5a, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-900, 1600, -1400); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -700, right: 700, top: 700, bottom: -700, near: 100, far: 5000 }); sun.shadow.bias = -0.0004;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: 0x7fa060 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
let group = new THREE.Group(); scene.add(group);

function placeFor(id: string, p: LetterboxParams, d: ReturnType<typeof buildParts>['d'], q: Part, k = 0): Place[] {
  const { W, T, D, Hw } = p; const t = (p.pitch * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const apex: V3 = [W / 2, d.apexY, 0];
  const rT = p.roofT; const roofO = (u: V3, n: V3, z: number): V3 => [apex[0] - d.roofSlope * u[0] + rT * n[0], apex[1] - d.roofSlope * u[1] + rT * n[1], z];
  const cx = W / 2;
  switch (id) {
    case 'front': return [{ O: [W, 0, 0], U: [-1, 0, 0], V: [0, 1, 0], N: [0, 0, -1] }];
    case 'side-left': return [{ O: [0, 0, T], U: [0, 0, 1], V: [0, 1, 0], N: [-1, 0, 0] }];
    case 'side-right': return [{ O: [W, 0, D - T], U: [0, 0, -1], V: [0, 1, 0], N: [1, 0, 0] }];
    case 'back-door': return [{ O: [0, 0, D], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] }];
    case 'back-gable': return [{ O: [0, Hw, D - T], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] }];
    case 'floor': return [{ O: [T, T, D - T], U: [1, 0, 0], V: [0, 0, -1], N: [0, 1, 0] }];
    case 'roof': { const uL: V3 = [c, s, 0], nL: V3 = [-s, c, 0], uR: V3 = [-c, s, 0], nR: V3 = [s, c, 0];
      return [{ O: roofO(uL, nL, -p.gableOH), U: [0, 0, 1], V: uL, N: nL }, { O: roofO(uR, nR, D + p.gableOH), U: [0, 0, -1], V: uR, N: nR }]; }
    case 'porch': return [{ O: [cx + q.size[0] / 2, p.base, -T], U: [-1, 0, 0], V: [0, 1, 0], N: [0, 0, -1] }];
    case 'chimney': { // on the slope that is on the RIGHT seen from the street (world -X side)
      const X = cx - p.chimneyX - p.chimneyW; const y = d.apexY + p.roofT / c - (cx - X) * Math.tan(t) - 3; const z = D * 0.55;
      return [0, 1].map((i) => ({ O: [X, y, z + i * T] as V3, U: [1, 0, 0] as V3, V: [0, 1, 0] as V3, N: [0, 0, 1] as V3 })); }
  }
  return [];
}

function paint(q: Part, p: LetterboxParams, x: number, y: number, z: number): number {
  if (q.id === 'roof') return COL.roof;
  if (q.id === 'chimney') return COL.brick;
  if (q.id === 'porch') return COL.trim;
  if (q.id === 'front' || q.id.startsWith('side') || q.id === 'back-door') {
    if (y < p.base) return COL.skirt;
    if (q.id === 'front') {
      for (const f of q.features) if (f.kind === 'pocket' && f.note.startsWith('window') && inBox(f.poly, x, y)) {
        const b = bounds(f.poly); const u = (x - b[0]) / (b[2] - b[0]);
        return u < 0.22 || u > 0.78 ? COL.curtain : COL.glass;   // lace curtains each side
      }
      for (const f of q.features) if (f.kind === 'pocket' && f.note === 'door glass' && inBox(f.poly, x, y)) return COL.glass;
      for (const f of q.features) if (f.kind === 'pocket' && f.note.startsWith('door recess') && inBox(f.poly, x, y)) return COL.door;
    }
  }
  return COL.wall;
}
const bounds = (p: Pt[]) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
const inBox = (p: Pt[], x: number, y: number) => { const b = bounds(p); return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]; };

function partMesh(q: Part, p: LetterboxParams, pl: Place, step: number): THREE.Object3D {
  const g = new THREE.Group();
  const m = new THREE.Matrix4().set(pl.U[0], pl.V[0], pl.N[0], pl.O[0], pl.U[1], pl.V[1], pl.N[1], pl.O[1], pl.U[2], pl.V[2], pl.N[2], pl.O[2], 0, 0, 0, 1);
  const dm = depthMap(q, step);
  // top face from the depth map
  const pos: number[] = [], col: number[] = [], idx: number[] = []; const vi = new Int32Array(dm.nx * dm.ny).fill(-1);
  const cc = new THREE.Color();
  for (let j = 0; j < dm.ny; j++) for (let i = 0; i < dm.nx; i++) {
    const k = j * dm.nx + i, z = dm.z[k]; if (Number.isNaN(z)) continue;
    const x = dm.x0 + i * step, y = dm.y0 + j * step; vi[k] = pos.length / 3; pos.push(x, y, -z);
    cc.setHex(paint(q, p, x, y, z)); const shade = 1 - Math.min(0.25, z * 0.03); col.push(cc.r * shade, cc.g * shade, cc.b * shade);
  }
  for (let j = 0; j < dm.ny - 1; j++) for (let i = 0; i < dm.nx - 1; i++) {
    const a = vi[j * dm.nx + i], b = vi[j * dm.nx + i + 1], c = vi[(j + 1) * dm.nx + i + 1], d = vi[(j + 1) * dm.nx + i];
    if (a >= 0 && b >= 0 && c >= 0) idx.push(a, b, c); if (a >= 0 && c >= 0 && d >= 0) idx.push(a, c, d);
    else if (a >= 0 && b >= 0 && d >= 0 && c < 0) idx.push(a, b, d);
  }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); top.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  top.setIndex(idx); top.computeVertexNormals();
  const topMesh = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
  topMesh.castShadow = topMesh.receiveShadow = true; g.add(topMesh);
  // edges and bottom: the outline (with through cuts as holes) extruded
  const shape = new THREE.Shape(q.outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const f of q.features) {
    if ((f.kind === 'through' || f.kind === 'pocket') && f.depth >= q.thick - 0.6) shape.holes.push(new THREE.Path(f.poly.map(([x, y]) => new THREE.Vector2(x, y))));
    if (f.kind === 'hole' && f.depth >= q.thick - 0.6) { const h = new THREE.Path(); h.absarc(f.c[0], f.c[1], f.r, 0, Math.PI * 2, true); shape.holes.push(h); }
  }
  const ex = new THREE.ExtrudeGeometry(shape, { depth: q.thick, bevelEnabled: false, curveSegments: 24 }); ex.translate(0, 0, -q.thick);
  const edgeCol = q.id === 'roof' ? COL.roof : q.id === 'chimney' ? COL.brick : q.id === 'porch' ? COL.trim : COL.wall;
  const exMesh = new THREE.Mesh(ex, [new THREE.MeshStandardMaterial({ visible: false }), new THREE.MeshStandardMaterial({ color: edgeCol, roughness: 0.9 })]);
  exMesh.castShadow = exMesh.receiveShadow = true; g.add(exMesh);
  const bot = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: ['roof', 'porch', 'chimney'].includes(q.id) ? edgeCol : 0x2e3134, side: THREE.DoubleSide }));
  bot.position.z = -q.thick + 0.02; g.add(bot);
  g.applyMatrix4(m);
  return g;
}

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; return m;
}

function build(p: LetterboxParams) {
  scene.remove(group); group = new THREE.Group();
  const { parts, d } = buildParts(p);
  const step = (window as any).LB_STEP ?? 1;
  for (const q of parts) for (const pl of placeFor(q.id, p, d, q)) group.add(partMesh(q, p, pl, q.id === 'roof' ? Math.min(step, 0.5) : step));
  const { W, T, D, Hw } = p, cx = W / 2;
  // applied trim (saw parts): hoods, sills, porch canopy, top rail, ridge flashing
  for (const sx of [-1, 1]) {
    const wx = cx + sx * p.winX, hw = p.winW + 2 * p.winFrame + 10, top = p.winSill + p.winH + p.winFrame;
    group.add(box(W - (wx + hw / 2), top, -T, W - (wx - hw / 2), top + 8, 0, COL.trim));
    const sw = p.winW + 2 * p.winFrame + 8, sy = p.winSill - p.winFrame;
    group.add(box(W - (wx + sw / 2), sy - 5, -9, W - (wx - sw / 2), sy, 0, COL.trim));
  }
  const pw = p.doorW + 2 * (p.porchGap + p.porchPost) + 16;
  group.add(box(cx - pw / 2, p.porchH, -2 * T, cx + pw / 2, p.porchH + 10, 0, COL.roof));
  group.add(box(T, Hw - 40, D - 2 * T, W - T, Hw, D - T, COL.wall));
  const fw = p.facing, ft = p.facingT;
  for (const [x0, x1] of [[-ft, fw - ft], [W - fw + ft, W + ft]]) group.add(box(x0, p.base, -ft, x1, Hw, 0, COL.trim));
  for (const [x0, x1] of [[-ft, 0], [W, W + ft]]) group.add(box(x0, p.base, 0, x1, Hw, fw - ft, COL.trim));
  // ridge flashing
  const t = (p.pitch * Math.PI) / 180; const fl = new THREE.Mesh(new THREE.BoxGeometry(30, 3, D + 2 * p.gableOH + 4), new THREE.MeshStandardMaterial({ color: COL.flash, metalness: 0.4, roughness: 0.5 }));
  for (const sx of [-1, 1]) { const m2 = fl.clone(); m2.rotation.z = -sx * t; m2.position.set(cx + sx * 13 * Math.cos(t), d.apexY + p.roofT / Math.cos(t) - 13 * Math.sin(t) + 1.5, D / 2); group.add(m2); }
  // chimney pots
  if (p.chimney) { const X = cx - p.chimneyX - p.chimneyW / 2, y = d.apexY + p.roofT / Math.cos(t) - (p.chimneyX + p.chimneyW) * Math.tan(t) + p.chimneyW * Math.tan(t) + p.chimneyUp - 3;
    for (const dz of [0, 18]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 14, 16), new THREE.MeshStandardMaterial({ color: 0x777777 })); pot.position.set(X, y + 7, D * 0.55 + dz); pot.castShadow = true; group.add(pot); } }
  // post + plate
  const post = d.postTop;
  group.add(box(cx - 50, -post, D / 2 - 50, cx + 50, -T, D / 2 + 50, COL.post));
  group.add(box(cx - 80, -T, D / 2 - 80, cx + 80, 0, D / 2 + 80, COL.post));
  group.position.y = post; scene.add(group);
  ground.position.y = 0;
  const info = document.getElementById('info'); if (info) info.textContent = `Body ${W} x ${D} x ${Hw} (+${d.rise.toFixed(0)} gable), inside ${d.inner.map(Math.round).join(' x ')}, slot ${p.slotW} x ${p.slotH} at ${p.slotHeightTarget} off the ground. ${d.warnings.join('; ')}`;
  setView((window as any).LB_VIEW ?? 'quarter', p, d.postTop);
}

function setView(v: string, p: LetterboxParams, post: number) {
  const c = new THREE.Vector3(p.W / 2, post + p.Hw * 0.6, p.D / 2);
  const r = Math.max(p.W, p.D) * 3.1;
  const dir: Record<string, V3> = { quarter: [-0.55, 0.32, -0.8], front: [0, 0.08, -1], rear: [0.6, 0.35, 0.75], top: [-0.3, 1.1, -0.6], side: [-1, 0.12, -0.05], post: [-0.5, 0.05, -0.85] };
  const dv = new THREE.Vector3(...(dir[v] ?? dir.quarter)).normalize();
  if (v === 'roof') { // close-up of the corrugated iron at the front eave corner
    const e = new THREE.Vector3(-p.eaveOH * 0.3, post + p.Hw + 20, -p.gableOH + 40); controls.target.copy(e);
    camera.position.set(e.x - 260, e.y + 170, e.z - 230); controls.update(); return; }
  if (v === 'post') { c.y = post * 0.55; camera.position.copy(c.clone().addScaledVector(dv, r * 2.4)); }
  else camera.position.copy(c.clone().addScaledVector(dv, r));
  controls.target.copy(c); controls.update();
}

function resize() { const el = document.getElementById('view')!; const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize);

// ---------- controls panel
const params: LetterboxParams = { ...DEFAULTS, ...((window as any).LB_PARAMS ?? {}) };
const SLIDERS: [keyof LetterboxParams, string, number, number, number][] = [
  ['W', 'Width', 300, 600, 5], ['Hw', 'Wall height', 220, 450, 5], ['D', 'Depth', 250, 450, 5], ['pitch', 'Roof pitch', 12, 45, 1],
  ['exposure', 'Board exposure', 10, 30, 1], ['lap', 'Board lap depth', 1, 4, 0.5], ['winX', 'Window offset', 80, 220, 1], ['winW', 'Window width', 36, 90, 1],
  ['winH', 'Window height', 60, 180, 1], ['winSill', 'Sill height', 40, 120, 1], ['slotW', 'Slot width', 240, 340, 5], ['slotH', 'Slot height', 30, 60, 1],
  ['doorW', 'Door width', 40, 80, 1], ['doorH', 'Door height', 100, 180, 1], ['eaveOH', 'Eave overhang', 0, 80, 1], ['T', 'Sheet thickness', 12, 25, 1], ['roofT', 'Roof thickness', 9, 25, 1],
  ['corrPitch', 'Corrugation pitch', 6, 24, 0.5], ['corrDepth', 'Corrugation depth', 0.5, 3, 0.1],
];
const panel = document.getElementById('panel');
let timer = 0;
if (panel) for (const [k, label, min, max, st] of SLIDERS) {
  const row = document.createElement('label'); const val = document.createElement('span');
  const inp = document.createElement('input'); Object.assign(inp, { type: 'range', min, max, step: st, value: String(params[k]) });
  val.textContent = String(params[k]);
  inp.oninput = () => { (params as any)[k] = +inp.value; val.textContent = inp.value; clearTimeout(timer); timer = window.setTimeout(() => build(params), 120); };
  row.append(label + ' ', val, inp); panel.appendChild(row);
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-view]')) b.onclick = () => { (window as any).LB_VIEW = b.dataset.view; setView(b.dataset.view!, params, buildParts(params).d.postTop); };

resize(); build(params);
(function loop() { requestAnimationFrame(loop); renderer.render(scene, camera); })();
(window as any).LB_READY = true;
(window as any).LB = { build, params, setView, opsSummary, TOOLS };
export type { Feature };
