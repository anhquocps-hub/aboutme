import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PIECES, TEXT } from './data.js';

const $ = (s) => document.querySelector(s);
const sceneEl = $('#scene'), canvas = $('#gl'), labelsEl = $('#labels'), panel = $('#panel'), shadowEl = $('#shadow');
const params = new URLSearchParams(location.search);
const fast = params.has('fast') || matchMedia('(prefers-reduced-motion: reduce)').matches;
let lang = 'vi';
let selected = null, hovered = null;

/* ---------- renderer / lights ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7799, 1.0));
const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(-5, 9, 11); scene.add(key);
const rimR = new THREE.DirectionalLight(0x8fb4ff, 1.2); rimR.position.set(8, 5, -7); scene.add(rimR);
const rimL = new THREE.DirectionalLight(0xffd9b8, 0.9); rimL.position.set(-8, 3, -6); scene.add(rimL);

const group = new THREE.Group();
const BASE_Y = -1.6;
group.position.y = BASE_Y;
scene.add(group);

/* ---------- nhân vật chibi (toon + viền), 6 mảnh ---------- */
const gradTex = new THREE.DataTexture(new Uint8Array([120, 175, 225, 255]), 4, 1, THREE.RedFormat);
gradTex.needsUpdate = true; gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter;
function parseGLB(b64) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const dv = new DataView(u8.buffer);
  const jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl)));
  const bo = 20 + jl + 8;
  const COMP = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array };
  const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3 };
  const read = (ai) => {
    const a = json.accessors[ai], v = json.bufferViews[a.bufferView];
    const n = a.count * NUM[a.type], T = COMP[a.componentType];
    return new T(u8.buffer.slice(bo + (v.byteOffset || 0), bo + (v.byteOffset || 0) + n * T.BYTES_PER_ELEMENT));
  };
  const out = {};
  for (const m of json.meshes) {
    const p = m.primitives[0], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(read(p.attributes.POSITION), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(read(p.attributes.NORMAL), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(read(p.attributes.TEXCOORD_0), 2));
    g.setIndex(new THREE.BufferAttribute(read(p.indices), 1));
    out[m.name] = g;
  }
  return out;
}
const GEO = parseGLB(window.GLB);
const GLB_PART = { head: 'Head', torso: 'Torso', armL: 'Arm_R', armR: 'Arm_L', legL: 'Leg_R', legR: 'Leg_L' };
const C = (h) => new THREE.Color(h);
const SKIN = 0xffd9bd, HAIR = 0x1b1f2e, HOOD = 0x2f6df0, HOOD2 = 0x2559cf, ORANGE = 0xff8a3d, PANTS = 0x394156, WHITE = 0xffffff, INK = 0x232738;
function paint(id, g0) {
  const geo = g0.index ? g0.toNonIndexed() : g0;
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let t = 0; t < pos.count; t += 3) {
    const y = (pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3; let c;
    if (id === 'head') c = SKIN;
    else if (id === 'torso') { const mx = Math.max(pos.getY(t), pos.getY(t + 1), pos.getY(t + 2)); c = y > 1.44 ? HOOD2 : mx < 0.975 ? PANTS : HOOD; }
    else if (id === 'armL' || id === 'armR') c = y < 0.80 ? SKIN : y < 0.835 ? HOOD2 : HOOD;
    else c = y < 0.014 ? ORANGE : y < 0.09 ? WHITE : PANTS;
    const k = C(c);
    for (let j = 0; j < 3; j++) { col[(t + j) * 3] = k.r; col[(t + j) * 3 + 1] = k.g; col[(t + j) * 3 + 2] = k.b; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
const PAINTED = {};
function geoFor(id) {
  if (PAINTED[id]) return PAINTED[id];
  const g = GEO[GLB_PART[id]].clone();
  return (PAINTED[id] = paint(id, g));
}
const SPH = new THREE.SphereGeometry(1, 36, 24);
function outlineMat(t, mode) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, uniforms: { t: { value: t }, a: { value: 1 } },
    vertexShader: 'uniform float t; void main(){ float k = 1.0;' + (mode === 1 ? 'k = smoothstep(1.50, 1.54, position.y);' : mode === 2 ? 'k = 1.0 - smoothstep(1.47, 1.485, position.y);' : '') + ' gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * t * k, 1.0); }',
    fragmentShader: 'uniform float a; void main(){ gl_FragColor = vec4(0.09,0.10,0.16,a); }',
  });
}
const OUT_T = 0.0055; // m
function buildPiece(id, mats) {
  const root = new THREE.Group();
  const base = new THREE.Mesh(geoFor(id), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex }));
  root.add(base); mats.push({ mat: base.material });
  const om = outlineMat(OUT_T, id === 'head' ? 1 : id === 'torso' ? 2 : 0); root.add(new THREE.Mesh(geoFor(id), om)); mats.push({ out: om });
  const add = (geo, color, pos, scale = [1, 1, 1], rot = [0, 0, 0], outline = false, t = 0.003) => {
    const mat = new THREE.MeshToonMaterial({ color, gradientMap: gradTex });
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot); root.add(m); mats.push({ mat });
    if (outline) { const o = outlineMat(t / Math.max(...scale)); m.add(new THREE.Mesh(geo, o)); mats.push({ out: o }); }
    return m;
  };
  if (id === 'head') {
    const fx = 0.0562, fy = 0.089, fz = 0.0803, hy = 1.645, ey = 1.607;
    add(new THREE.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.47), HAIR, [0, hy + 0.012, 0.012], [0.086, 0.122, 0.112], [-0.1, 0, 0], true, 0.004);
    for (const [x, y, z, rz, sc] of [[-0.75, 0.62, 1.0, 0.7, 0.5], [-0.28, 0.82, 1.1, 0.25, 0.55], [0.3, 0.84, 1.1, -0.2, 0.55], [0.8, 0.6, 0.98, -0.75, 0.48], [0.02, 0.9, 1.05, 0, 0.45]])
      add(new THREE.ConeGeometry(0.3, 0.8, 4), HAIR, [x * fx, hy + 0.012 + (y - 0.45) * fy * 0.55 + 0.03, 0.016 + z * fz], [sc * 1.6 * fx, sc * fx, sc * fx], [Math.PI * 0.62, 0, rz]);
    add(new THREE.ConeGeometry(0.22, 0.7, 4), HAIR, [0.1 * fx, hy + 1.42 * fy * 0.82, 0.016 + 0.3 * fz], [fx, fx, fx], [-0.4, 0, -0.5]);
    add(new THREE.TorusGeometry(0.125, 0.0065, 12, 56, Math.PI), ORANGE, [0, hy + 0.01, 0.004], [0.77, 1.0, 0.9], [0, 0, 0], true, 0.003);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 24), ORANGE, [s * 0.094, hy + 0.01, 0.004], [1, 1, 1], [0, 0, Math.PI / 2], true, 0.003);
      add(SPH, 0x161a28, [s * 0.034, ey, 0.101], [0.0112, 0.0158, 0.009]);
      add(SPH, WHITE, [s * 0.034 + 0.004, ey + 0.006, 0.108], [0.0042, 0.0048, 0.004]);
      add(SPH, WHITE, [s * 0.034 - 0.003, ey - 0.006, 0.108], [0.0022, 0.0026, 0.0025]);
      add(SPH, 0xffa7b6, [s * 0.058, ey - 0.026, 0.082], [0.014, 0.0085, 0.004]);
      add(new THREE.TorusGeometry(0.03, 0.0034, 12, 36), INK, [s * 0.036, ey + 0.001, 0.114]);
    }
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.075, 8), INK, [s * 0.0745, ey + 0.004, 0.077], [1, 1, 1], [Math.PI / 2, 0, 0.0]);
    add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.016, 8), INK, [0, ey + 0.006, 0.115], [1, 1, 1], [0, 0, Math.PI / 2]);
    add(new THREE.TorusGeometry(0.0125, 0.0026, 8, 20, Math.PI), 0x6b2c3a, [0, ey - 0.032, 0.111], [1, 0.8, 1], [0, 0, Math.PI]);
  } else if (id === 'torso') {
    add(new THREE.TorusGeometry(0.066, 0.017, 12, 40), HOOD2, [0, 1.452, 0.004], [1, 0.9, 1], [Math.PI / 2, 0, 0], true, 0.003);
    for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.0035, 0.045, 4, 8), WHITE, [s * 0.026, 1.36, 0.108], [1, 1, 1], [0, 0, -s * 0.08]);
    add(SPH, HOOD2, [0, 1.07, 0.098], [0.062, 0.02, 0.012]); // túi hoodie
  }
  return root;
}
const MODEL_SCALE = 6.63, FEET_Y = -4.2;
function build(id, mats) {
  const g = new THREE.Group();
  const inner = buildPiece(id, mats);
  inner.scale.setScalar(MODEL_SCALE);
  inner.position.y = FEET_Y - (id === 'head' ? 0.03 * MODEL_SCALE : 0);
  inner.traverse((o) => { if (o.isMesh) o.userData.pid = id; });
  g.add(inner);
  return g;
}

const pieces = PIECES.map((def, i) => {
  const mats = [];
  const obj = build(def.id, mats);
  group.add(obj);
  const [cx, cy] = def.anchor;
  const ang = i * 1.9 + 0.7;
  const from = new THREE.Vector3(Math.cos(ang) * 9 + cx * 0.8, Math.sin(ang * 1.3) * 5 + cy * 0.5, -7 - (i % 3) * 2);
  const rot = new THREE.Vector3(Math.sin(ang * 2) * 1.6, Math.cos(ang) * 1.6, Math.sin(ang * 3) * 1.2);
  return { def, mesh: obj, mats, from, rot, ioff: new THREE.Vector3(...def.rest), opacity: 1, glow: 0, delay: i * 0.13, e: fast ? 1 : 0 };
});

// display plinth
{
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.3, 0.3, 72),
    new THREE.MeshStandardMaterial({ color: 0x1a1f2c, roughness: 0.35, metalness: 0.35 }));
  base.position.y = -4.36; group.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.025, 8, 96), new THREE.MeshBasicMaterial({ color: 0x5b6b92 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -4.21; group.add(ring);
}

/* ---------- labels ---------- */
const labelEls = {};
pieces.forEach((p) => {
  const b = document.createElement('button');
  b.className = 'lbl'; b.dataset.id = p.def.id; b.type = 'button';
  b.style.setProperty('--c', '#' + p.def.color.toString(16).padStart(6, '0'));
  b.addEventListener('click', (ev) => { ev.stopPropagation(); toggle(p.def.id); });
  b.addEventListener('pointerenter', () => { hovered = p.def.id; });
  b.addEventListener('pointerleave', () => { if (hovered === p.def.id) hovered = null; });
  labelsEl.appendChild(b);
  labelEls[p.def.id] = b;
});

/* ---------- layout ---------- */
const FOV = THREE.MathUtils.degToRad(camera.fov);
let W = 1, H = 1, pxPerUnit = 50, wide = true;
const PANEL_W = 400;
function resize() {
  W = sceneEl.clientWidth; H = sceneEl.clientHeight;
  wide = W > 860;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  const needH = 12.7 / 2 / Math.tan(FOV / 2);
  const needW = 9.2 / 2 / (Math.tan(FOV / 2) * camera.aspect);
  const d = Math.max(needH, needW);
  camera.position.set(0, 0, d); camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  pxPerUnit = H / (2 * d * Math.tan(FOV / 2));
  labelsEl.classList.toggle('small', pxPerUnit < 36);
}
new ResizeObserver(resize).observe(sceneEl);
resize();

/* ---------- interaction ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let userYaw = 0, mx = 0, down = null, moved = 0;
function pick(ev) {
  const r = canvas.getBoundingClientRect();
  mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(pieces.map((p) => p.mesh), true)[0];
  return hit ? hit.object.userData.pid : null;
}
canvas.addEventListener('pointerdown', (ev) => { down = { x: ev.clientX, yaw: userYaw }; moved = 0; canvas.setPointerCapture(ev.pointerId); });
canvas.addEventListener('pointermove', (ev) => {
  const r = canvas.getBoundingClientRect();
  mx = ((ev.clientX - r.left) / r.width) * 2 - 1;
  if (down) {
    moved = Math.abs(ev.clientX - down.x);
    if (moved > 5) userYaw = THREE.MathUtils.clamp(down.yaw + (ev.clientX - down.x) * 0.008, -0.9, 0.9);
  } else hovered = pick(ev);
});
canvas.addEventListener('pointerup', (ev) => {
  const wasClick = down && moved <= 5;
  down = null;
  if (wasClick) { const id = pick(ev); id ? toggle(id) : close(); }
});
canvas.addEventListener('pointerleave', () => { if (!down) hovered = null; });
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
$('#close').addEventListener('click', close);

const ORDER = ['head', 'torso', 'armL', 'legL', 'armR', 'legR'];
const STEP_VH = 0.62, LEAD = 0.2;
const colorOf = (id) => '#' + PIECES.find((p) => p.id === id).color.toString(16).padStart(6, '0');
const railEl = $('#rail'), cueEl = $('#cue');
const railBtn = {};
ORDER.forEach((id, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.style.setProperty('--c', colorOf(id));
  b.innerHTML = '<span></span>';
  b.addEventListener('click', () => goTo(id));
  railEl.appendChild(b); railBtn[id] = b;
});
function stepY(i) { return Math.ceil((i * STEP_VH - LEAD) * innerHeight) + 2; } // i = 1..6
function stepFromScroll() { return Math.min(ORDER.length, Math.max(0, Math.floor((scrollY + LEAD * innerHeight) / (STEP_VH * innerHeight)))); }
let lastStep = 0;
function goTo(id) { // bấm vào mảnh / chấm điều hướng: cuộn tới đúng mốc rồi mở
  const i = ORDER.indexOf(id) + 1;
  lastStep = i;
  scrollTo(0, stepY(i));
  open(id);
}
function toggle(id) { selected === id ? close() : goTo(id); }
function open(id) {
  const changed = selected !== id;
  selected = id; renderPanel();
  panel.classList.add('open');
  if (changed) { panel.classList.remove('flip'); void panel.offsetWidth; panel.classList.add('flip'); }
  syncRail();
}
function close() { selected = null; panel.classList.remove('open'); syncRail(); }
function syncRail() {
  ORDER.forEach((id) => railBtn[id].classList.toggle('on', selected === id));
  cueEl.classList.toggle('hide', scrollY > 30 || !!selected);
}
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const s = stepFromScroll();
    if (s !== lastStep) { lastStep = s; s === 0 ? close() : open(ORDER[s - 1]); }
    cueEl.classList.toggle('hide', scrollY > 30 || !!selected);
  });
}, { passive: true });
function renderPanel() {
  if (!selected) return;
  const t = TEXT[lang], part = t.parts[selected], def = PIECES.find((p) => p.id === selected);
  panel.style.setProperty('--c', '#' + def.color.toString(16).padStart(6, '0'));
  $('#p-tag').textContent = part.no + ' · ' + part.label;
  $('#p-title').textContent = part.title;
  $('#p-sub').textContent = part.sub || '';
  $('#p-sub').style.display = part.sub ? '' : 'none';
  $('#p-body').innerHTML = part.html;
  $('#close').setAttribute('aria-label', t.close);
}

/* ---------- language ---------- */
function setLang(l) {
  lang = l; const t = TEXT[l];
  document.documentElement.lang = l;
  pieces.forEach((p) => { labelEls[p.def.id].textContent = t.parts[p.def.id].label; });
  ORDER.forEach((id) => { railBtn[id].firstChild.textContent = t.parts[id].label; });
  document.querySelectorAll('[data-i]').forEach((el) => { el.textContent = t[el.dataset.i]; });
  document.querySelectorAll('.lang button').forEach((b) => b.classList.toggle('on', b.dataset.l === l));
  renderPanel();
}
document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.l)));
setLang(params.get('lang') === 'en' ? 'en' : 'vi');

/* ---------- CV download ---------- */
const cvBtn = $('#cv');
function syncCv() {
  const name = 'CV_Huynh_Anh_Quoc_' + lang.toUpperCase() + '.pdf';
  cvBtn.href = './' + name; cvBtn.setAttribute('download', name);
}
syncCv();
document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', syncCv));

/* ---------- loop ---------- */
const clock = new THREE.Clock();
const v = new THREE.Vector3();
let yaw = 0, gx = 0, gy = BASE_Y, gs = 1;
const easeBack = (t) => { const c1 = 1.1, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  const tx = selected && wide ? -(PANEL_W + 24) / 2 / pxPerUnit : 0;
  const ts = selected && !wide ? 0.6 : 1;
  const ty = selected && !wide ? 1.3 : BASE_Y;
  const gl = fast ? 1 : 0.08;
  gx += (tx - gx) * gl; gy += (ty - gy) * gl; gs += (ts - gs) * gl;
  group.position.set(gx, gy + Math.sin(t * 1.1) * 0.05, 0); group.scale.setScalar(gs);
  const targetYaw = userYaw + (selected ? 0 : mx * 0.12 + Math.sin(t * 0.5) * 0.06);
  yaw += (targetYaw - yaw) * (fast ? 1 : 0.07);
  group.rotation.y = yaw;

  for (const p of pieces) {
    if (p.e < 1) p.e = Math.min(1, p.e + dt / 0.95 * (t > p.delay ? 1 : 0));
    const e = p.e <= 0 ? 0 : easeBack(p.e);
    const id = p.def.id;
    const isSel = selected === id, isHov = hovered === id;
    const r = p.def.rest;
    const target = v.set(r[0], r[1], r[2]); // không tách mảnh khi chọn/hover
    p.ioff.lerp(target, fast ? 1 : 0.12);
    const k = 1 - e;
    p.mesh.position.set(p.from.x * k + p.ioff.x, p.from.y * k + p.ioff.y, p.from.z * k + p.ioff.z);
    p.mesh.rotation.set(p.rot.x * k, p.rot.y * k, p.rot.z * k);
    const wantOp = selected && !isSel ? 0.28 : 1;
    p.opacity += (wantOp - p.opacity) * (fast ? 1 : 0.12); for (const q of p.mats) { if (q.mat) { q.mat.opacity = p.opacity; q.mat.transparent = p.opacity < 0.999; } else q.out.uniforms.a.value = p.opacity; }
    const wantGlow = isSel ? 0.55 : isHov ? 0.25 : 0;
    p.glow += (wantGlow - p.glow) * (fast ? 1 : 0.15); for (const q of p.mats) if (q.mat) { q.mat.emissive.setRGB(p.glow * 0.6, p.glow * 0.6, p.glow * 0.6); }
  }
  canvas.style.cursor = hovered ? 'pointer' : down ? 'grabbing' : 'grab';

  group.updateMatrixWorld(true);
  for (const p of pieces) {
    const el = labelEls[p.def.id];
    v.set(...p.def.anchor);
    p.mesh.localToWorld(v).project(camera);
    el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%, -50%)`;
    el.style.opacity = Math.min(1, p.e * 1.2) * (selected && selected !== p.def.id ? 0.35 : 1);
    el.classList.toggle('hot', hovered === p.def.id || selected === p.def.id);
  }
  v.set(0, -4.4, 0.3); group.localToWorld(v).project(camera);
  shadowEl.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%, -50%) scale(${gs})`;
  shadowEl.style.width = 6.4 * pxPerUnit + 'px';

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

const hash = location.hash.slice(1);
if (PIECES.some((p) => p.id === hash)) setTimeout(() => goTo(hash), fast ? 50 : 1800);
syncRail();
