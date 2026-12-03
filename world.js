/* world.js: turns one layout file (layouts/*.js) into a three.js Group.
   No coordinates live here. Walls, doors, rooms, desks, props and palette all come from the layout.
   buildWorld() returns {group, M, nav, desks, wallScr, ready, dispose}. dispose() frees everything the office owns. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ExtrudeGeometry} from 'three';

export const FONT = '"IBM Plex Sans Arabic", Tahoma, sans-serif';
const PI = Math.PI;

/* ───────── materials ───────── */
/* c colour, r roughness, m metalness, tex ambientCG set, tile metres per texture repeat, n normal strength,
   o opacity (glass), e emissive colour, ei emissive intensity. A palette overrides any key of any material. */
export const BASE = {
  floor: {c: '#d8d2c8', r: .5, tex: 'Concrete034', tile: 2.6, n: .1},
  wood: {c: '#9a6a43', r: .6, tex: 'WoodFloor040', tile: 1.3, n: .3},
  oak: {c: '#b08a5e', r: .55},
  white: {c: '#f1efea', r: .6},
  dark: {c: '#202328', r: .45},
  chair: {c: '#2a2c30', r: .55},
  chrome: {c: '#d0d4da', m: 1, r: .22},
  brass: {c: '#b8944f', m: 1, r: .3},
  glass: {c: '#cfeee9', r: .03, m: 0, o: .14, glass: 1},
  frame: {c: '#34383e', m: .7, r: .35},
  wall: {c: '#ece7df', r: .92, tex: 'PaintedPlaster017', tile: 2.4, n: .12},
  trim: {c: '#f4f1ea', r: .6},
  accent: {c: '#a6d7c1', r: .85},
  sofa: {c: '#56677a', r: 1},
  rug: {c: '#9a948c', r: 1, tex: 'Carpet016', tile: 1.4, n: .4},
  leaf: {c: '#3f7d4f', r: .75},
  leaf2: {c: '#5c9a5f', r: .75},
  pot: {c: '#e9e5dd', r: .7},
  strip: {c: '#ffffff', e: '#ffe1b8', ei: 1.2},
  tile: {c: '#eeeeea', r: .3, tex: 'Tiles141', tile: 1.4, n: .2},
  mirror: {c: '#dfe8ee', r: .04, m: 1},
  steel: {c: '#b9bfc6', r: .32, m: .85},
  screenOff: {c: '#0b0d11', r: .2}
};
const texCache = new Map();
const tl = new THREE.TextureLoader();
function T(name, k, srgb) {
  const key = name + k; if (texCache.has(key)) return texCache.get(key);
  const t = tl.load(`assets/tex/${name}_${k}.jpg`); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; texCache.set(key, t); return t;
}
function makeMat(s) {
  const m = new THREE.MeshStandardMaterial({color: s.c, roughness: s.r ?? .7, metalness: s.m ?? 0});
  if (s.tex) { m.map = T(s.tex, 'c', true); m.normalMap = T(s.tex, 'n'); m.roughnessMap = T(s.tex, 'r'); m.normalScale = new THREE.Vector2(s.n ?? .15, s.n ?? .15); m.roughness = s.r ?? 1 }
  if (s.glass) { m.transparent = true; m.opacity = s.o ?? .14; m.depthWrite = false; m.envMapIntensity = 2.2 }
  if (s.e) { m.emissive = new THREE.Color(s.e); m.emissiveIntensity = s.ei ?? 1 }
  if (s.env != null) m.envMapIntensity = s.env;
  m.userData.tile = s.tile || 0; return m;
}
export function makeMaterials(palette) {
  const M = {}; const spec = {...BASE};
  for (const k of Object.keys(palette.mats || {})) spec[k] = {...(BASE[k] || {}), ...palette.mats[k]};
  for (const k of Object.keys(spec)) M[k] = makeMat(spec[k]);
  return M;
}

/* ───────── model cache (CC0 Poly Haven glTF) ───────── */
const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
export const modelEvents = {onStart: null, onDone: null};
const modelCache = new Map();
export function loadModel(name) {
  if (modelCache.has(name)) return modelCache.get(name);
  const urls = [`assets/models/${name}.glb`];
  const p = (async () => {
    for (const u of urls) {
      try {
        const g = await gl.loadAsync(u);
        g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true;
          [].concat(o.material).forEach(m => { if (m.alphaMap || (m.map && m.transparent)) { m.alphaTest = .45; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide } }) } });
        return g.scene;
      } catch (e) { /* try next */ }
    }
    console.warn('model missing', name); return null;
  })();
  modelCache.set(name, p); return p;
}

export function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return {c, g: c.getContext('2d'), t} }

/* rounded box: bevelled extrusion, centred */
function roundedBox(w, h, d, r) {
  r = Math.min(r, w / 2 - .001, h / 2 - .001);
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const b = Math.min(r * .6, d / 4);
  const g = new ExtrudeGeometry(s, {depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * .9, bevelSegments: 3, curveSegments: 6});
  g.translate(0, 0, -(d - 2 * b) / 2); return g;
}

/* ───────── the builder ───────── */
export function buildWorld(layout, opts = {}) {
  const LOW = !!opts.low;
  const palette = layout.palette || {};
  const M = makeMaterials(palette);
  const group = new THREE.Group(); group.name = 'office:' + layout.id;
  const owned = {geo: new Set(), tex: new Set()};
  const pending = [];

  const own = g => { owned.geo.add(g); return g };
  function fixUV(g, w, h, d, tile) {
    const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile) }
  }
  function B(w, h, d, mat, x, y, z, par = group, cast = true) {
    const g = own(new THREE.BoxGeometry(w, h, d)); if (mat.userData.tile) fixUV(g, w, h, d, mat.userData.tile);
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; par.add(m); return m;
  }
  function C(rt, rb, h, mat, x, y, z, par = group, seg = 24) {
    const m = new THREE.Mesh(own(new THREE.CylinderGeometry(rt, rb, h, seg)), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; par.add(m); return m;
  }
  function RB(w, h, d, r, mat, x, y, z, par = group) {
    const m = new THREE.Mesh(own(roundedBox(w, h, d, r)), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; par.add(m); return m;
  }
  const tex = (w, h) => { const t = canvasTex(w, h); owned.tex.add(t.t); return t };
  const P = (p, d) => p == null ? d : p;
  const mat = k => M[k] || M.white;

  /* floor slab */
  if (layout.slab) {
    const [x0, z0, x1, z1] = layout.slab.rect, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    B(w, .4, d, mat(layout.slab.mat || 'floor'), cx, -.2, cz, group, false);
    B(w + .4, .7, d + .4, mat(layout.slab.plinth || 'dark'), cx, -.75, cz, group, false);
  }
  (layout.floors || []).forEach(f => { const [x0, z0, x1, z1] = f.rect; B(x1 - x0, f.h ?? .03, z1 - z0, mat(f.mat), (x0 + x1) / 2, (f.y ?? 0) + (f.h ?? .03) / 2, (z0 + z1) / 2, group, false) });
  (layout.rugs || []).forEach(f => { const [x0, z0, x1, z1] = f.rect; B(x1 - x0, .012, z1 - z0, mat(f.mat || 'rug'), (x0 + x1) / 2, .008, (z0 + z1) / 2, group, false) });

  /* walls with doors */
  const signs = [];
  function wallGeom(w) {
    const [ax, az] = w.from, [bx, bz] = w.to; const alongX = Math.abs(bz - az) < 1e-6; const a0 = alongX ? ax : az, a1 = alongX ? bx : bz; const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    const fix = alongX ? az : ax; const H = w.h ?? 3.2, t = w.t ?? .12, kind = w.kind || 'solid';
    const put = (len, h, c0, y0, m, thick = t) => { if (len <= .001) return; const c = c0; if (alongX) B(len, h, thick, m, c, y0 + h / 2, fix); else B(thick, h, len, m, fix, y0 + h / 2, c) };
    const doors = (w.doors || []).slice().sort((p, q) => p.at - q.at);
    const spans = []; let cur = lo;
    doors.forEach(d => { const dw = d.w ?? 1.1; spans.push([cur, d.at - dw / 2]); cur = d.at + dw / 2 });
    spans.push([cur, hi]);
    const wm = mat(w.mat || (kind === 'glass' || kind === 'curtain' ? 'glass' : 'wall'));
    const sy = w.y ?? 0;
    if (kind === 'solid') {
      spans.forEach(([s, e]) => put(e - s, H, (s + e) / 2, sy, wm));
      doors.forEach(d => { const dw = d.w ?? 1.1, dh = d.h ?? 2.15; put(dw, H - dh, d.at, sy + dh, wm);
        if (d.frame !== false) { const fm = mat(d.frameMat || 'dark'); const post = (p) => alongX ? B(.06, dh, t + .04, fm, p, sy + dh / 2, fix) : B(t + .04, dh, .06, fm, fix, sy + dh / 2, p);
          post(d.at - dw / 2); post(d.at + dw / 2); if (alongX) B(dw, .06, t + .04, fm, d.at, sy + dh, fix); else B(t + .04, .06, dw, fm, fix, sy + dh, d.at) }
        if (d.leaf) { const lm = mat(d.leaf); if (alongX) B(dw - .04, dh - .05, .05, lm, d.at, sy + dh / 2, fix); else B(.05, dh - .05, dw - .04, lm, fix, sy + dh / 2, d.at) }
        if (d.sign) signs.push({d, w, alongX, fix, H}) });
      if (w.base !== false) { const bm = mat(w.baseMat || 'dark'); [-1, 1].forEach(sd => { const off = (t / 2 + .02) * sd; if (w.base === 'one' && sd > 0) return;
        spans.forEach(([s, e]) => { if (e - s <= .01) return; if (alongX) B(e - s, .1, .04, bm, (s + e) / 2, sy + .05, fix + off, group, false); else B(.04, .1, e - s, bm, fix + off, sy + .05, (s + e) / 2, group, false) }) }) }
    } else if (kind === 'glass') {
      const fm = mat(w.frameMat || 'frame');
      spans.forEach(([s, e]) => put(e - s, H, (s + e) / 2, sy, wm, .04));
      const posts = new Set([lo, hi, ...(w.posts || [])]); doors.forEach(d => { posts.add(d.at - (d.w ?? 1.1) / 2); posts.add(d.at + (d.w ?? 1.1) / 2) });
      posts.forEach(p => { if (alongX) B(.08, H, .08, fm, p, sy + H / 2, fix); else B(.08, H, .08, fm, fix, sy + H / 2, p) });
      put(hi - lo, .08, (lo + hi) / 2, sy + H, fm, .1);
      doors.forEach(d => put(d.w ?? 1.1, .05, d.at, sy + (d.h ?? 2.4), fm, .1));
    } else if (kind === 'curtain') {
      const fm = mat(w.frameMat || 'frame');
      put(hi - lo, H, (lo + hi) / 2, sy, wm, .04);
      const ev = w.mull?.every ?? 3; for (let p = w.mull?.start ?? lo; p <= hi + .01; p += ev) { if (alongX) B(.07, H, .12, fm, p, sy + H / 2, fix); else B(.12, H, .07, fm, fix, sy + H / 2, p) }
      put(hi - lo, .12, (lo + hi) / 2, sy + H, fm, .16); put(hi - lo, .08, (lo + hi) / 2, sy + .04, fm, .14);
    }
  }
  (layout.walls || []).forEach(wallGeom);
  (layout.boxes || []).forEach(b => B(b.s[0], b.s[1], b.s[2], mat(b.m), b.p[0], b.p[1], b.p[2], group, b.cast !== false));

  function signPlate(txt, w, h, bg, fg) {
    const t = tex(512, Math.round(512 * h / w)); t.g.fillStyle = bg; t.g.fillRect(0, 0, 512, t.c.height); t.g.fillStyle = fg; t.g.font = `700 ${Math.round(t.c.height * .5)}px ${FONT}`; t.g.textAlign = 'center'; t.g.textBaseline = 'middle'; t.g.fillText(txt, 256, t.c.height * .52); t.t.needsUpdate = true;
    return t;
  }
  const fontReady = [];
  signs.forEach(({d, w, alongX, fix, H}) => {
    const s = d.sign, side = s.side ?? -1, sw = s.w ?? .95, sh = s.h ?? .24, off = ((w.t ?? .12) / 2 + .015) * side;
    const t = signPlate(s.text, sw, sh, s.bg || '#1b2430', s.fg || '#f4e3c1'); fontReady.push(t);
    const p = new THREE.Mesh(own(new THREE.PlaneGeometry(sw, sh)), new THREE.MeshBasicMaterial({map: t.t, toneMapped: false}));
    const y = s.y ?? 2.55;
    if (alongX) { p.position.set(d.at, y, fix + off); p.rotation.y = side < 0 ? PI : 0 } else { p.position.set(fix + off, y, d.at); p.rotation.y = side < 0 ? -PI / 2 : PI / 2 }
    group.add(p);
  });
  if (document.fonts) document.fonts.ready.then(() => fontReady.forEach(t => { /* redraw not needed: canvas text uses fallback until font ready */ void t }));

  /* ceiling strips and lamps */
  (layout.strips || []).forEach(s => B(s.w, .04, s.d, M.strip, s.x, s.y ?? 3.16, s.z, group, false));
  const lamps = (layout.lamps || []).map(p => { const l = new THREE.PointLight(palette.light?.lamp || 0xffd6a0, 1, 13, 1.6); l.position.set(...p); group.add(l); return l });

  /* ───── prop registry ───── */
  const chartTex = (() => { const {c, g, t} = tex(512, 288); g.fillStyle = '#0d1726'; g.fillRect(0, 0, 512, 288); g.strokeStyle = '#1f3350'; for (let y = 40; y < 288; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke() }
    let s = 7; const R = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 };
    [['#7fe0b0', .5], ['#f5b52e', .35]].forEach(([col, v]) => { g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); let y = 200; for (let x = 0; x <= 512; x += 16) { y += (R() - .5 + (.5 - v) * .3) * 26; y = Math.max(40, Math.min(260, y)); x ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke() }); void c; return t })();

  function model(name, o, par = group, fallback) {
    pending.push(loadModel(name).then(src => {
      if (!src) { fallback && fallback(); return }
      const m = src.clone(true); const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const s = o.w ? o.w / sz.x : o.l ? o.l / sz.z : o.h ? o.h / sz.y : 1;
      const wr = new THREE.Group(); m.position.set(-c.x, -b.min.y, -c.z); wr.add(m); wr.scale.setScalar(s * (o.k ?? 1));
      wr.position.set(o.x, o.y ?? 0, o.z); wr.rotation.y = o.ry ?? 0; wr.userData.shared = 1;
      if (o.tint) m.traverse(q => { if (q.isMesh) { q.material = [].concat(q.material).map(mm => { const c2 = mm.clone(); c2.color.multiply(new THREE.Color(o.tint)); return c2 }); if (q.material.length === 1) q.material = q.material[0]; q.userData.ownMat = 1 } });
      par.add(wr);
    }));
  }
  /* draw-call diet: every procedural mesh that shares a material and shadow flags becomes one mesh */
  function mergeStatics() {
    group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(); const buckets = new Map(); const dead = [];
    group.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material) || o.material.isMeshBasicMaterial || !owned.geo.has(o.geometry)) return;
      const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) { g.dispose(); return }
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!buckets.has(key)) buckets.set(key, {mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: []});
      buckets.get(key).list.push(g); dead.push(o);
    });
    dead.forEach(o => { o.removeFromParent(); owned.geo.delete(o.geometry); o.geometry.dispose() });
    buckets.forEach(b => { const mg = mergeGeometries(b.list, false); b.list.forEach(g => g.dispose()); if (!mg) return; own(mg); const m = new THREE.Mesh(mg, b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv; m.userData.merged = 1; group.add(m) });
  }
  const api = {group, M, palette, layout, nav: layout.nav, lamps, wallScr: null, desks: []};
  const PROPS = {
    box: p => B(p.s[0], p.s[1], p.s[2], mat(p.m), p.x, p.y, p.z),
    cyl: p => C(p.r, p.r2 ?? p.r, p.h, mat(p.m), p.x, p.y, p.z),
    model: p => model(p.m, p),
    plant(p) {
      const s = p.s ?? 1; const kind = p.m || 'potted_plant_02';
      model(kind, {x: p.x, z: p.z, ry: p.ry ?? (p.x * 1.7), h: p.h ?? (1.0 + .5 * s)}, group, () => {
        const g = new THREE.Group(); g.position.set(p.x, 0, p.z); group.add(g); C(.22 * s, .17 * s, .45 * s, mat('pot'), 0, .225 * s, 0, g);
        let r = 3; const R = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 };
        for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(own(new THREE.IcosahedronGeometry(.28 * s, 0)), i % 2 ? M.leaf : M.leaf2); m.position.set((R() - .5) * .4 * s, (.6 + R() * .7) * s, (R() - .5) * .4 * s); m.scale.set(1, 1.4, 1); m.castShadow = true; g.add(m) }
      });
    },
    /* low oak slat screen: marks a zone without walling it in */
    slat(p) { const len = p.len ?? 3, h = p.h ?? 1.15, y0 = p.y ?? .12, step = p.step ?? .085;
      const alongX = p.alongX !== 0, n = Math.max(4, Math.round(len / step));
      for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, sw = (len / n) * .62;
        if (alongX) B(sw, h, .06, mat('oak'), p.x + t * len, y0 + h / 2, p.z);
        else B(.06, h, sw, mat('oak'), p.x, y0 + h / 2, p.z + t * len) }
      /* a rail top and bottom so it reads as one screen, not loose boards */
      if (alongX) { B(len, .05, .1, mat('oak'), p.x, y0 + h + .02, p.z); B(len, .05, .1, mat('dark'), p.x, y0 + .02, p.z) }
      else { B(.1, .05, len, mat('oak'), p.x, y0 + h + .02, p.z); B(.1, .05, len, mat('dark'), p.x, y0 + .02, p.z) } },
    /* accent line on the floor at a zone edge */
    zoneLine(p) { const dx = Math.abs(p.x2 - p.x1) || .04, dz = Math.abs(p.z2 - p.z1) || .04;
      B(dx, .02, dz, mat('accent'), (p.x1 + p.x2) / 2, p.y ?? .034, (p.z1 + p.z2) / 2) },
    /* floor-standing zone name plate at the zone entrance: a post and a lit plate, readable from above */
    nameplate(p) { const w = p.w ?? 1.05, h = p.h ?? .26, y = p.y ?? .92;
      C(.035, .035, y, mat('dark'), p.x, y / 2, p.z, group, 8);
      RB(w + .06, h + .06, .07, .02, mat('white'), p.x, y, p.z);
      const t = signPlate(p.text || '', w, h, p.bg || '#f4f1ea', p.fg || '#1b2430');
      const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), new THREE.MeshBasicMaterial({map: t.t, toneMapped: false, side: THREE.DoubleSide}));
      m.position.set(p.x, y, p.z + .04); m.rotation.y = p.ry ?? 0; group.add(m) },
    /* hanging department sign: a plate on two cords, readable from the corridor */
    sign(p) { const sw = p.w ?? 1.5, sh = p.h ?? .3, y = p.y ?? 2.45;
      const t = signPlate(p.text || '', sw, sh, p.bg || '#1b2430', p.fg || '#f4e3c1');
      const m = new THREE.Mesh(own(new THREE.PlaneGeometry(sw, sh)), new THREE.MeshBasicMaterial({map: t.t, toneMapped: false, side: THREE.DoubleSide}));
      m.position.set(p.x, y, p.z); m.rotation.y = p.ry ?? 0; group.add(m);
      B(.02, 3.2 - y, .02, mat('dark'), p.x - sw * .4, y + (3.2 - y) / 2, p.z);
      B(.02, 3.2 - y, .02, mat('dark'), p.x + sw * .4, y + (3.2 - y) / 2, p.z) },
    chair(p) { chairAt(p.x, p.z, p.ang ?? 0) },
    wallScreen(p) {
      B(.1, p.h + .12, p.w + .18, mat('dark'), p.x, p.y, p.z);
      const t = tex(1024, 576); const s = new THREE.Mesh(own(new THREE.PlaneGeometry(p.w, p.h)), new THREE.MeshBasicMaterial({map: t.t, toneMapped: false}));
      const dx = Math.sin(p.ry ?? 0) * .06, dz = Math.cos(p.ry ?? 0) * .06; s.position.set(p.x + dx, p.y, p.z + dz); s.rotation.y = p.ry ?? 0; group.add(s);
      if (!api.wallScr) api.wallScr = t; else (api.wallScrs = api.wallScrs || []).push(t);
    },
    plate(p) { /* flat sign: text on coloured plate */
      const t = tex(512, Math.round(512 * p.h / p.w)); t.g.fillStyle = p.bg || '#23201c'; t.g.fillRect(0, 0, 512, t.c.height);
      t.g.fillStyle = p.fg || '#d9b46c'; t.g.textAlign = 'center'; t.g.textBaseline = 'middle'; t.g.font = `800 ${Math.round(t.c.height * (p.sub ? .42 : .5))}px ${FONT}`; t.g.fillText(p.title, 256, t.c.height * (p.sub ? .38 : .52));
      if (p.sub) { t.g.font = `500 ${Math.round(t.c.height * .16)}px ${FONT}`; t.g.fillText(p.sub, 256, t.c.height * .78) }
      const m = new THREE.Mesh(own(new THREE.PlaneGeometry(p.w, p.h)), new THREE.MeshBasicMaterial({map: t.t, toneMapped: false})); m.position.set(p.x, p.y, p.z); m.rotation.y = p.ry ?? 0; group.add(m); fontReady.push(t); plates.push({t, p});
    },
    certificate(p) { /* framed certificate: brass frame, cream paper, Arabic/English text */
      const w = p.w ?? .5, h = p.h ?? .38; const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.ry ?? 0; group.add(g);
      B(w + .06, h + .06, .03, mat(p.frame || 'brass'), 0, 0, 0, g); B(w + .02, h + .02, .01, mat('white'), 0, 0, .012, g);
      const t = tex(512, Math.round(512 * h / w)); const x = t.g; x.fillStyle = '#f6efe0'; x.fillRect(0, 0, 512, t.c.height); x.strokeStyle = '#b8944f'; x.lineWidth = 6; x.strokeRect(14, 14, 484, t.c.height - 28);
      x.fillStyle = '#4a3a22'; x.textAlign = 'center'; x.font = `700 ${Math.round(t.c.height * .15)}px ${FONT}`; x.fillText(p.title || 'CERTIFICATE', 256, t.c.height * .34);
      x.font = `500 ${Math.round(t.c.height * .09)}px ${FONT}`; x.fillText(p.sub || 'of registration', 256, t.c.height * .5); x.fillStyle = '#b8944f'; x.beginPath(); x.arc(256, t.c.height * .74, t.c.height * .07, 0, PI * 2); x.fill(); t.t.needsUpdate = true;
      const pp = new THREE.Mesh(own(new THREE.PlaneGeometry(w - .06, h - .06)), new THREE.MeshBasicMaterial({map: t.t, toneMapped: false})); pp.position.z = .019; g.add(pp); fontReady.push(t);
    },
    meetTable(p) { /* boardroom table: top with edge band, two pedestal legs */
      const w = p.w ?? 4.4, d = p.d ?? 1.7;
      RB(w, .07, d, .03, mat(p.top || 'wood'), p.x, .745, p.z); if (p.inlay) B(w - .3, .012, .03, mat(p.inlay), p.x, .785, p.z, group, false);
      [-1, 1].forEach(s => RB(.28, .7, d * .6, .04, mat(p.leg || 'dark'), p.x + s * (w / 2 - .6), .35, p.z));
    },
    counter(p) { RB(p.w, p.h, p.d, .02, mat(p.body || 'white'), p.x, p.h / 2, p.z); RB(p.w + .1, .05, p.d + .08, .015, mat(p.top || 'wood'), p.x, p.h + .025, p.z) },
    credenza(p) { RB(p.w ?? 3.2, .9, .6, .02, mat(p.body || 'white'), p.x, .47, p.z); RB((p.w ?? 3.2) + .04, .05, .64, .02, mat(p.top || 'wood'), p.x, .95, p.z); for (let i = 0; i < Math.round((p.w ?? 3.2) / .8); i++) B(.01, .8, .01, mat('dark'), p.x - (p.w ?? 3.2) / 2 + .8 * (i + 1) - .4, .47, p.z + .31, group, false) },
    kitchenRun(p) {
      /* base cabinets with door seams and handles, worktop, backsplash, uppers, sink + tap */
      const {x0, x1, z} = p, w = x1 - x0, cx = (x0 + x1) / 2, d = .6, zb = z;
      RB(w, .8, d, .015, mat(p.body || 'white'), cx, .45, zb); B(w + .02, .05, .06, mat('dark'), cx, .03, zb + d / 2 - .04, group, false);
      const n = Math.max(2, Math.round(w / .6)); for (let i = 1; i < n; i++) B(.008, .72, .01, mat('dark'), x0 + w / n * i, .46, zb + d / 2 + .004, group, false);
      for (let i = 0; i < n; i++) B(.12, .012, .018, mat('chrome'), x0 + w / n * (i + .5), .78, zb + d / 2 + .012, group, false);
      RB(w + .04, .05, d + .05, .012, mat(p.top || 'oak'), cx, .9, zb);
      B(w, .56, .02, mat(p.splash || 'tile'), cx, 1.2, zb - d / 2 + .02);
      RB(w, .7, .35, .015, mat(p.body || 'white'), cx, 2.15, zb - d / 2 + .2); for (let i = 1; i < n; i++) B(.008, .64, .01, mat('dark'), x0 + w / n * i, 2.15, zb - d / 2 + .38, group, false);
      if (p.sink != null) { const sx = p.sink; B(.7, .012, .42, mat('steel'), sx, .926, zb, group, false); B(.62, .004, .34, mat('dark'), sx, .93, zb, group, false); C(.018, .018, .3, mat('chrome'), sx, 1.08, zb - .2, group, 12); const sp = B(.02, .02, .17, mat('chrome'), sx, 1.22, zb - .12, group, false); void sp }
    },
    fridge(p) {
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry ?? 0; group.add(g); const w = p.w ?? .8, h = p.h ?? 1.85, d = p.d ?? .7;
      RB(w, h, d, .035, mat('steel'), 0, h / 2 + .03, 0, g); B(w * .96, .008, .01, mat('dark'), 0, h * .68, d / 2 + .004, g, false); B(.014, h * .26, .03, mat('chrome'), -w * .36, h * .78, d / 2 + .02, g); B(.014, h * .4, .03, mat('chrome'), -w * .36, h * .36, d / 2 + .02, g);
    },
    coffeeMachine(p) { const g = new THREE.Group(); g.position.set(p.x, p.y ?? .925, p.z); g.rotation.y = p.ry ?? 0; group.add(g); RB(.3, .38, .34, .03, mat('dark'), 0, .19, 0, g); B(.2, .02, .2, mat('steel'), 0, .04, .02, g); B(.06, .03, .02, mat('brass'), 0, .3, .17, g); C(.03, .03, .09, mat('white'), 0, .07, .08, g, 12) },
    toilet(p) {
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry ?? 0; group.add(g);
      const pts = [[0, 0], [.11, 0], [.14, .08], [.19, .24], [.2, .38], [.17, .4], [.15, .38], [.15, .3], [0, .3]].map(q => new THREE.Vector2(q[0], q[1]));
      const bowl = new THREE.Mesh(own(new THREE.LatheGeometry(pts, 28)), mat('white')); bowl.scale.set(1, 1, 1.45); bowl.position.z = .12; bowl.castShadow = bowl.receiveShadow = true; g.add(bowl);
      RB(.38, .38, .17, .03, mat('white'), 0, .56, -.18, g); const seat = new THREE.Mesh(own(new THREE.TorusGeometry(.17, .018, 8, 28)), mat('white')); seat.rotation.x = PI / 2; seat.scale.set(1, 1.4, 1); seat.position.set(0, .405, .12); g.add(seat); C(.03, .03, .02, mat('chrome'), 0, .76, -.18, g, 12);
    },
    basin(p) {
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry ?? 0; group.add(g);
      RB(.62, .16, .46, .05, mat('white'), 0, .84, 0, g); B(.4, .01, .28, mat('steel'), 0, .925, .01, g, false); C(.02, .02, .22, mat('chrome'), 0, .98, -.16, g, 12); B(.02, .02, .13, mat('chrome'), 0, 1.07, -.1, g, false);
      B(.12, .6, .1, mat('white'), 0, .45, -.1, g);
    },
    mirror(p) { RB(p.w ?? 1, p.h ?? .9, .03, .02, mat('mirror'), p.x, p.y, p.z); const f = B((p.w ?? 1) + .06, (p.h ?? .9) + .06, .02, mat('brass'), p.x, p.y, p.z + (p.fz ?? .014)); void f },
    deskLamp(p) { model('desk_lamp_arm_01', {x: p.x, y: p.y ?? .77, z: p.z, ry: p.ry ?? 0, h: .45}) },
    bookshelf(p) { /* open shelving: frame + coloured spines */
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry ?? 0; group.add(g); const w = p.w ?? 1.6, h = p.h ?? 2.1, d = .32, sh = p.shelves ?? 5;
      B(.04, h, d, mat(p.m || 'wood'), -w / 2, h / 2, 0, g); B(.04, h, d, mat(p.m || 'wood'), w / 2, h / 2, 0, g); B(w, h, .02, mat(p.m || 'wood'), 0, h / 2, -d / 2, g);
      let r = 11; const R = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 }; const cols = ['#6b4a3a', '#2f4858', '#8a7a52', '#a0a09a', '#3d3d42', '#8d3b2f'];
      for (let i = 0; i <= sh; i++) { B(w, .03, d, mat(p.m || 'wood'), 0, .03 + i * (h - .05) / sh, 0, g);
        if (i < sh) { let x = -w / 2 + .06; while (x < w / 2 - .12) { const bw = .025 + R() * .03, bh = .2 + R() * .12; if (R() < .12) { x += .12; continue } const mm = new THREE.MeshStandardMaterial({color: cols[Math.floor(R() * cols.length)], roughness: .8}); owned.geo.add(mm); (owned.mats = owned.mats || []).push(mm);
            const b = new THREE.Mesh(own(new THREE.BoxGeometry(bw, bh, d * .72)), mm); b.position.set(x + bw / 2, .045 + i * (h - .05) / sh + bh / 2, .02); g.add(b); x += bw + .004 } } }
    },
    cableTray(p) { B(p.len, .06, .3, mat('steel'), p.x, p.y ?? 3.0, p.z, group, false); for (let i = 0; i < p.len; i += .4) B(.015, .04, .3, mat('dark'), p.x - p.len / 2 + i, (p.y ?? 3.0) + .01, p.z, group, false); if (p.cables) B(p.len, .03, .1, mat('dark'), p.x, (p.y ?? 3.0) + .06, p.z, group, false) },
    screenWall(p) { /* grid of emissive screens */
      const cols = p.cols ?? 4, rows = p.rows ?? 2, w = p.w ?? 4.8, h = p.h ?? 1.9; B(.08, h + .1, w + .1, mat('dark'), p.x, p.y, p.z);
      const t = tex(1024, 512); const g = t.g; g.fillStyle = '#05101c'; g.fillRect(0, 0, 1024, 512); let r = 5; const R = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 };
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = i * 1024 / cols, y = j * 512 / rows; g.fillStyle = '#0a1a2e'; g.fillRect(x + 3, y + 3, 1024 / cols - 6, 512 / rows - 6); g.strokeStyle = ['#4cc3ff', '#7fe0b0', '#f5b52e', '#8b9dff'][(i + j) % 4]; g.lineWidth = 3; g.beginPath(); let yy = y + 512 / rows * .6; for (let q = 0; q <= 1024 / cols - 12; q += 14) { yy += (R() - .5) * 18; yy = Math.max(y + 20, Math.min(y + 512 / rows - 20, yy)); q ? g.lineTo(x + 6 + q, yy) : g.moveTo(x + 6, yy) } g.stroke() }
      t.t.needsUpdate = true; const s = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), new THREE.MeshBasicMaterial({map: t.t, toneMapped: false})); s.position.set(p.x + Math.sin(p.ry ?? 0) * .05, p.y, p.z + Math.cos(p.ry ?? 0) * .05); s.rotation.y = p.ry ?? 0; group.add(s); (api.walls = api.walls || []).push(t);
    },
    pendant(p) { C(.004, .004, 3.1 - (p.y ?? 2.4), mat('dark'), p.x, ((p.y ?? 2.4) + 3.1) / 2, p.z, group, 4); const m = new THREE.Mesh(own(new THREE.SphereGeometry(p.r ?? .16, 20, 12, 0, PI * 2, 0, PI / 2)), mat(p.m || 'brass')); m.position.set(p.x, p.y ?? 2.4, p.z); m.castShadow = true; group.add(m); B(.12, .01, .12, M.strip, p.x, (p.y ?? 2.4) - .005, p.z, group, false) }
  };
  const plates = [];

  function chairAt(x, z, ang) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ang; group.add(g); const cm = mat(palette.chairMat || 'chair');
    RB(.52, .09, .5, .03, cm, 0, .48, 0, g); RB(.5, .62, .07, .035, cm, 0, .86, -.25, g); B(.05, .08, .38, M.chrome, -.27, .62, -.02, g); B(.05, .08, .38, M.chrome, .27, .62, -.02, g);
    C(.03, .03, .38, M.chrome, 0, .26, 0, g, 10); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; const s = B(.34, .03, .04, M.chrome, Math.sin(a) * .17, .06, Math.cos(a) * .17, g); s.rotation.y = a + PI / 2 }
  }
  function workstation(x, z, o = {}) {
    /* face:'room' turns the desk around so the seated person faces into the room, monitors between them and the wall */
    const sd = o.face === 'room' ? -1 : 1;
    const dm = mat(o.top || palette.deskTop || 'wood'), leg = mat(o.leg || 'white');
    RB(1.8, .06, .86, .02, dm, x, .74, z); B(.05, .72, .8, leg, x - .86, .36, z); B(.42, .6, .78, leg, x + .66, .3, z);
    B(.45, .02, .15, M.white, x, .78, z + .18 * sd); B(.08, .02, .11, M.white, x + .38, .78, z + .2 * sd);
    const sc = tex(512, 300);
    const mon = (mx, map) => { B(.62, .38, .03, M.dark, mx, .95, z + .25 * sd); B(.04, .3, .04, M.dark, mx, .78, z + .28 * sd); B(.2, .02, .14, M.dark, mx, .72, z + .28 * sd);
      const s = new THREE.Mesh(own(new THREE.PlaneGeometry(.58, .34)), new THREE.MeshBasicMaterial({map, toneMapped: false})); s.position.set(mx, .95, z + .232 * sd); s.rotation.y = sd < 0 ? PI : 0; group.add(s) };
    const nm = o.mon ?? 2;
    if (nm === 1) mon(x, sc.t); else if (nm === 2) { mon(x - .33, sc.t); mon(x + .33, chartTex) } else { mon(x - .64, chartTex); mon(x, sc.t); mon(x + .64, chartTex) }
    C(.04, .035, .09, M.white, x - .75, .82, z + .1); return sc;
  }

  /* employee desks (slots; employees are assigned by office.js from layout order or desk.emp) */
  const desks = (layout.desks || []).map((d, i) => {
    const screen = workstation(d.x, d.z, d); const fs = d.face === 'room' ? -1 : 1;
    const c = {x: d.x, z: d.z + .72 * fs, ang: fs < 0 ? 0 : PI, top: .52}; chairAt(c.x, c.z, c.ang);
    const hub = d.hub || 'N'; const hz = layout.nav.hubs[hub][1];
    const pts = d.pts || [[c.x, hz], [c.x, c.z + .85], [c.x, c.z]];
    return {i, emp: d.emp, x: d.x, z: d.z, chair: c, hub, pts, screen};
  });
  /* meeting + lounge seats */
  (layout.nav.meet || []).forEach(s => chairAt(s.x, s.z, s.ang));
  (layout.extraChairs || []).forEach(c => chairAt(c[0], c[1], c[2]));

  (layout.props || []).forEach(p => { if (LOW && p.d) return; const f = PROPS[p.t]; if (!f) { console.warn('unknown prop type', p.t); return } f(p) });

  if (opts.merge !== false) mergeStatics();
  Object.assign(api, {desks,
    ready: Promise.race([Promise.all(pending), new Promise(r => setTimeout(r, 12000))]),
    dispose() {
      group.traverse(o => { if (o.userData && o.userData.shared) return; if (o.isMesh) { /* geometry owned */ } });
      owned.geo.forEach(g => g.dispose && g.dispose()); owned.tex.forEach(t => t.dispose());
      Object.values(M).forEach(m => m.dispose()); (owned.mats || []).forEach(m => m.dispose());
      group.traverse(o => { if (o.isMesh && o.userData.ownMat) [].concat(o.material).forEach(m => m.dispose()); });
      group.removeFromParent();
    }
  });
  if (document.fonts) document.fonts.ready.then(() => { plates.forEach(({t, p}) => { /* redraw plate after fonts load */
    const x = t.g; x.fillStyle = p.bg || '#23201c'; x.fillRect(0, 0, 512, t.c.height); x.fillStyle = p.fg || '#d9b46c'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `800 ${Math.round(t.c.height * (p.sub ? .42 : .5))}px ${FONT}`; x.fillText(p.title, 256, t.c.height * (p.sub ? .38 : .52)); if (p.sub) { x.font = `500 ${Math.round(t.c.height * .16)}px ${FONT}`; x.fillText(p.sub, 256, t.c.height * .78) } t.t.needsUpdate = true }) });
  return api;
}
