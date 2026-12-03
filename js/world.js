/* Pecan Virtual Office - world: renderer, materials, building, furniture */
window.VO = (function () {
  const T = THREE;
  const FLOOR = 0.15;
  const canvas = document.getElementById('c');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.78;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 400);

  function rngMaker(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rnd = rngMaker(7);

  /* ---------- textures ---------- */
  function ctex(w, h, draw, rx, ry, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 8;
    return t;
  }
  function woodTex(base, vari, planks, rx, ry) {
    const r = rngMaker(Math.floor(base.length * 13 + planks));
    return ctex(512, 512, (g, w, h) => {
      const pw = w / planks;
      for (let i = 0; i < planks; i++) {
        const k = (r() - 0.5) * vari;
        g.fillStyle = `rgb(${base[0] + k},${base[1] + k * 0.85},${base[2] + k * 0.7})`;
        g.fillRect(i * pw, 0, pw, h);
        for (let j = 0; j < 14; j++) {
          g.strokeStyle = `rgba(60,35,15,${0.05 + r() * 0.08})`; g.lineWidth = 1 + r() * 1.5;
          g.beginPath(); const x = i * pw + r() * pw; g.moveTo(x, 0);
          g.bezierCurveTo(x + (r() - .5) * 8, h * .3, x + (r() - .5) * 8, h * .6, x + (r() - .5) * 6, h); g.stroke();
        }
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(i * pw, 0, 1.5, h);
      }
    }, rx, ry);
  }
  function tileTex(c1, c2, n, rx, ry) {
    return ctex(256, 256, (g, w, h) => {
      g.fillStyle = c2; g.fillRect(0, 0, w, h);
      const s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = c1; g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
    }, rx, ry);
  }
  function noiseTex(base, amt, rx, ry) {
    const r = rngMaker(99);
    return ctex(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${r() * amt})`; g.fillRect(r() * w, r() * h, 2, 2); }
    }, rx, ry);
  }

  /* ---------- materials ---------- */
  const mcache = {};
  function mat(color, rough = 0.7, metal = 0, extra) {
    const key = color + '|' + rough + '|' + metal + (extra ? JSON.stringify(extra) : '');
    if (!mcache[key]) mcache[key] = new T.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra));
    return mcache[key];
  }
  const M = {
    wall: mat('#f4f1eb', 0.92),
    wallWarm: mat('#e9e1d4', 0.92),
    plinth: mat('#8b8d92', 0.85),
    charcoal: mat('#33363d', 0.55, 0.4),
    metal: mat('#2b2e34', 0.4, 0.7),
    steel: mat('#b9bdc4', 0.35, 0.8),
    white: mat('#f8f8f6', 0.55),
    black: mat('#16181c', 0.5),
    glass: new T.MeshStandardMaterial({ color: '#a9d6ec', roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.2, depthWrite: false }),
    frost: new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, transparent: true, opacity: 0.82, depthWrite: false }),
    oak: new T.MeshStandardMaterial({ map: woodTex([201, 160, 112], 22, 6, 1, 1), roughness: 0.55 }),
    walnut: new T.MeshStandardMaterial({ map: woodTex([112, 76, 52], 18, 5, 1, 1), roughness: 0.5 }),
    stone: mat('#dad5cb', 0.28),
    quartz: mat('#efeeea', 0.25),
    leaf: mat('#4f8a4c', 0.8), leaf2: mat('#6aa35e', 0.8), pot: mat('#e6e0d6', 0.6),
    skin: [mat('#e2b48e'), mat('#c68f68'), mat('#a8714c'), mat('#8d5b3a')],
  };
  const floorMats = {
    oak: new T.MeshStandardMaterial({ map: woodTex([214, 176, 130], 16, 8, 6, 4.5), roughness: 0.5 }),
    stone: new T.MeshStandardMaterial({ map: tileTex('#dcd7cd', '#c4beb2', 3, 4, 3), roughness: 0.22 }),
    carpet: new T.MeshStandardMaterial({ map: noiseTex('#8a909b', .12, 8, 6), roughness: 0.95 }),
    tile: new T.MeshStandardMaterial({ map: tileTex('#e8ebec', '#b9c0c4', 4, 4, 3), roughness: 0.3 }),
    kitchen: new T.MeshStandardMaterial({ map: tileTex('#c8c3b9', '#a9a399', 2, 4, 3), roughness: 0.35 }),
    rest: new T.MeshStandardMaterial({ map: woodTex([178, 140, 102], 14, 8, 3, 3), roughness: 0.5 }),
  };

  /* ---------- scene graph ---------- */
  const world = new T.Group(); scene.add(world);
  const I = new T.Group(); I.position.y = FLOOR; world.add(I);     // interior
  const roof = new T.Group(); world.add(roof);                       // toggled by cutaway
  const colliders = [];
  function collider(cx, cz, w, d) { colliders.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 }); }

  function box(w, h, d, m, x, y, z, parent, o = {}) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = o.cast !== false && m !== M.glass && m !== M.frost;
    mesh.receiveShadow = o.recv !== false;
    (parent || I).add(mesh); return mesh;
  }
  function cyl(rt, rb, h, m, x, y, z, parent, seg = 16) {
    const mesh = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; (parent || I).add(mesh); return mesh;
  }
  function plane(w, d, m, x, y, z, parent) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d), m);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.receiveShadow = true; (parent || I).add(mesh); return mesh;
  }
  function textPlane(text, w, h, o, x, y, z, ry, parent) {
    o = Object.assign({ bg: null, color: '#222', size: 64, weight: '700', glow: false }, o);
    const cv = ctex(Math.round(w * 400), Math.round(h * 400), (g, cw, ch) => {
      if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, cw, ch); }
      g.fillStyle = o.color; g.font = `${o.weight} ${o.size}px Inter, "Segoe UI", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const lines = Array.isArray(text) ? text : [text];
      lines.forEach((ln, i) => g.fillText(ln, cw / 2, ch / 2 + (i - (lines.length - 1) / 2) * o.size * 1.15));
    });
    const m = o.glow ? new T.MeshBasicMaterial({ map: cv, transparent: !o.bg, toneMapped: false }) : new T.MeshStandardMaterial({ map: cv, transparent: !o.bg, roughness: .6 });
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), m);
    mesh.position.set(x, y, z); mesh.rotation.y = ry || 0; (parent || I).add(mesh); return mesh;
  }

  /* ---------- walls ---------- */
  function segs(a1, a2, gaps) {
    gaps = (gaps || []).slice().sort((a, b) => a[0] - b[0]); const out = []; let cur = a1;
    gaps.forEach(g => { if (g[0] > cur) out.push([cur, g[0]]); cur = g[1]; });
    if (cur < a2) out.push([cur, a2]); return out;
  }
  // axis aligned solid wall. gaps => doorways (with lintel + frame)
  function wall(x1, z1, x2, z2, o = {}) {
    const h = o.h || 3.4, t = o.t || 0.16, m = o.m || M.wall, dh = o.dh || 2.2;
    const horiz = z1 === z2, a1 = horiz ? Math.min(x1, x2) : Math.min(z1, z2), a2 = horiz ? Math.max(x1, x2) : Math.max(z1, z2), c = horiz ? z1 : x1;
    segs(a1, a2, o.gaps).forEach(([s, e]) => {
      const L = e - s, mid = (s + e) / 2;
      if (horiz) { box(L, h, t, m, mid, h / 2, c); collider(mid, c, L, t); } else { box(t, h, L, m, c, h / 2, mid); collider(c, mid, t, L); }
    });
    (o.gaps || []).forEach(([s, e]) => {
      const L = e - s, mid = (s + e) / 2;
      if (horiz) { box(L, h - dh, t, m, mid, dh + (h - dh) / 2, c); [s, e].forEach(p => box(0.05, dh, t + 0.04, M.metal, p, dh / 2, c)); box(L, 0.05, t + 0.04, M.metal, mid, dh, c); }
      else { box(t, h - dh, L, m, c, dh + (h - dh) / 2, mid); [s, e].forEach(p => box(t + 0.04, dh, 0.05, M.metal, c, dh / 2, p)); box(t + 0.04, 0.05, L, M.metal, c, dh, mid); }
    });
  }
  // glass partition wall (interior)
  function glassWall(x1, z1, x2, z2, o = {}) {
    const h = o.h || 3.4, dh = o.dh || 2.2;
    const horiz = z1 === z2, a1 = horiz ? Math.min(x1, x2) : Math.min(z1, z2), a2 = horiz ? Math.max(x1, x2) : Math.max(z1, z2), c = horiz ? z1 : x1;
    const put = (s, e, y0, y1, m, th) => { const L = e - s, mid = (s + e) / 2, hh = y1 - y0; if (horiz) box(L, hh, th, m, mid, y0 + hh / 2, c); else box(th, hh, L, m, c, y0 + hh / 2, mid); };
    segs(a1, a2, o.gaps).forEach(([s, e]) => {
      put(s, e, 0.05, h - 0.1, M.glass, 0.04); put(s, e, 0, 0.08, M.metal, 0.08); put(s, e, h - 0.1, h, M.metal, 0.08);
      put(s, e, 1.0, 1.55, M.frost, 0.045);
      const n = Math.max(1, Math.round((e - s) / 1.4)); for (let i = 0; i <= n; i++) { const p = s + (e - s) * i / n; put(p - 0.02, p + 0.02, 0, h, M.metal, 0.07); }
      const mid = (s + e) / 2; if (horiz) collider(mid, c, e - s, 0.12); else collider(c, mid, 0.12, e - s);
    });
    (o.gaps || []).forEach(([s, e]) => { put(s, e, dh, dh + 0.06, M.metal, 0.08); put(s, e, dh + 0.06, h - 0.1, M.glass, 0.04); [s, e].forEach(p => put(p - 0.03, p + 0.03, 0, h, M.metal, 0.08)); });
  }
  // exterior wall with glazing: sill, glass band, header
  function windowWall(x1, z1, x2, z2, o = {}) {
    const h = o.h || 3.4, t = 0.26;
    const horiz = z1 === z2, a1 = horiz ? Math.min(x1, x2) : Math.min(z1, z2), a2 = horiz ? Math.max(x1, x2) : Math.max(z1, z2), c = horiz ? z1 : x1;
    const sill = o.sill == null ? 0.9 : o.sill, top = o.top || 3.0;
    const put = (s, e, y0, y1, m, th, oo) => { const L = e - s, mid = (s + e) / 2, hh = y1 - y0; if (horiz) return box(L, hh, th, m, mid, y0 + hh / 2, c, I, oo); return box(th, hh, L, m, c, y0 + hh / 2, mid, I, oo); };
    segs(a1, a2, o.gaps).forEach(([s, e]) => {
      const mid = (s + e) / 2; if (horiz) collider(mid, c, e - s, t); else collider(c, mid, t, e - s);
      if (o.solid) { put(s, e, 0, h, o.m || M.wall, t); return; }
      put(s, e, 0, sill, o.m || M.wall, t); put(s, e, top, h, o.m || M.wall, t);
      put(s, e, sill, top, M.glass, 0.04);
      put(s, e, sill - 0.04, sill + 0.03, M.metal, t * 0.8); put(s, e, top - 0.03, top + 0.04, M.metal, t * 0.8);
      const n = Math.max(1, Math.round((e - s) / 2.0)); for (let i = 0; i <= n; i++) { const p = s + (e - s) * i / n; put(p - 0.03, p + 0.03, sill, top, M.metal, 0.12); }
    });
    (o.gaps || []).forEach(([s, e]) => { const dh = o.dh || 2.5; put(s, e, dh, h, o.m || M.wall, t); [s, e].forEach(p => put(p - 0.04, p + 0.04, 0, dh, M.metal, t * 0.8)); put(s, e, dh - 0.04, dh + 0.02, M.metal, t * .8); });
  }

  /* ---------- plants / props ---------- */
  function plant(x, z, s = 1, parent) {
    const g = new T.Group(); g.position.set(x, 0, z); (parent || I).add(g); g.userData = { kind: 'plant', s };
    cyl(0.22 * s, 0.17 * s, 0.4 * s, M.pot, 0, 0.2 * s, 0, g);
    cyl(0.2 * s, 0.2 * s, 0.02, mat('#3a2a1e', 1), 0, 0.4 * s, 0, g);
    const r = rngMaker(Math.floor(x * 31 + z * 17 + 5));
    for (let i = 0; i < 9; i++) { const ang = r() * 6.28, rad = r() * 0.18 * s; const b = new T.Mesh(new T.IcosahedronGeometry((0.2 + r() * 0.14) * s, 0), r() < .5 ? M.leaf : M.leaf2); b.position.set(Math.cos(ang) * rad, (0.65 + r() * 0.65) * s, Math.sin(ang) * rad); b.castShadow = true; b.scale.y = 1.3; g.add(b); }
    cyl(0.025 * s, 0.03 * s, 0.8 * s, mat('#6b4a33'), 0, 0.7 * s, 0, g, 6);
    collider(x, z, 0.5 * s, 0.5 * s); return g;
  }
  function frameArt(x, y, z, ry, w, h, seed, parent) {
    const r = rngMaker(seed);
    const pal = [['#e7d9c3', '#c0732f', '#2f6fb5', '#2e8b6e'], ['#efe9e0', '#33363d', '#b5723a', '#c9b79c'], ['#dfe8ea', '#2e8b6e', '#e0b050', '#33363d']][seed % 3];
    const tex = ctex(256, Math.round(256 * h / w), (g, cw, ch) => { g.fillStyle = pal[0]; g.fillRect(0, 0, cw, ch); for (let i = 0; i < 5; i++) { g.fillStyle = pal[1 + Math.floor(r() * 3)]; g.globalAlpha = .85; const bw = 30 + r() * 110, bh = 30 + r() * 110; g.fillRect(r() * (cw - bw), r() * (ch - bh), bw, bh); } g.globalAlpha = 1; });
    const grp = new T.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; (parent || I).add(grp);
    box(w + 0.08, h + 0.08, 0.04, M.walnut, 0, 0, 0, grp);
    const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, roughness: .8 })); p.position.z = 0.022; grp.add(p);
  }
  function chair(parent, x, z, ry, fabric, y0 = 0) {
    const g = new T.Group(); g.position.set(x, y0, z); g.rotation.y = ry; parent.add(g);
    const f = mat(fabric, 0.85);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; const leg = box(0.28, 0.025, 0.04, M.metal, Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14, g); leg.rotation.y = -a; }
    cyl(0.025, 0.025, 0.36, M.steel, 0, 0.26, 0, g, 8);
    box(0.48, 0.07, 0.46, f, 0, 0.47, 0, g);
    const back = box(0.46, 0.5, 0.06, f, 0, 0.78, 0.22, g); back.rotation.x = -0.12;
    box(0.035, 0.18, 0.035, M.metal, -0.25, 0.58, 0.02, g); box(0.035, 0.18, 0.035, M.metal, 0.25, 0.58, 0.02, g);
    box(0.05, 0.025, 0.28, M.black, -0.25, 0.68, 0.0, g); box(0.05, 0.025, 0.28, M.black, 0.25, 0.68, 0.0, g);
    return g;
  }
  function screenTex(kind, accent) {
    const r = rngMaker(kind.length * 7 + accent.length);
    return ctex(256, 150, (g, w, h) => {
      if (kind === 'off') { g.fillStyle = '#1b2230'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '700 22px sans-serif'; g.textAlign = 'center'; g.fillText('PECAN', w / 2, h / 2 + 8); return; }
      g.fillStyle = '#f4f6fa'; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.fillRect(0, 0, w, 14);
      if (kind === 'sheet') { for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { g.fillStyle = (i + j) % 2 ? '#e6eaf1' : '#fff'; g.fillRect(8 + j * 34, 24 + i * 13, 32, 11); if (j > 0 && r() > .3) { g.fillStyle = '#566'; g.fillRect(12 + j * 34, 27 + i * 13, 10 + r() * 14, 4); } } }
      else if (kind === 'chart') { for (let i = 0; i < 8; i++) { const bh = 20 + r() * 80; g.fillStyle = accent; g.globalAlpha = .4 + .08 * i; g.fillRect(18 + i * 28, h - 10 - bh, 18, bh); } g.globalAlpha = 1; }
      else { for (let i = 0; i < 11; i++) { g.fillStyle = '#aab'; g.fillRect(14, 26 + i * 11, 40 + r() * 190, 5); } g.fillStyle = accent; g.fillRect(14, 22, 70, 5); }
    });
  }
  const screens = {};
  function getScreen(kind, accent) { const k = kind + accent; return screens[k] || (screens[k] = new T.MeshBasicMaterial({ map: screenTex(kind, accent), toneMapped: false })); }

  // desk unit: person sits at local +z. returns {group, seat(world), yaw}
  function deskUnit(x, z, yaw, o = {}) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; I.add(g);
    const w = o.w || 1.5, d = o.d || 0.78;
    box(w, 0.04, d, o.top || M.oak, 0, 0.74, 0, g);
    box(0.04, 0.72, d - 0.08, M.white, -w / 2 + 0.05, 0.36, 0, g); box(0.04, 0.72, d - 0.08, M.white, w / 2 - 0.05, 0.36, 0, g);
    box(w - 0.14, 0.3, 0.02, M.white, 0, 0.55, -d / 2 + 0.06, g);
    const mx = o.monX || 0;
    box(0.2, 0.012, 0.16, M.black, mx, 0.765, -0.16, g); box(0.04, 0.17, 0.03, M.metal, mx, 0.85, -0.2, g);
    box(0.62, 0.36, 0.025, M.black, mx, 1.07, -0.2, g);
    const sc = new T.Mesh(new T.PlaneGeometry(0.58, 0.32), getScreen(o.screen || 'off', o.accent || '#2f6fb5')); sc.position.set(mx, 1.07, -0.186); g.add(sc);
    box(0.4, 0.015, 0.13, M.white, mx, 0.768, 0.14, g); box(0.06, 0.02, 0.1, M.white, mx + 0.34, 0.768, 0.14, g);
    const r = rngMaker(Math.floor(x * 13 + z * 7));
    if (r() > .35) { cyl(0.04, 0.035, 0.09, M.white, w / 2 - 0.2, 0.81, 0.15, g); }
    if (r() > .5) box(0.2, 0.012, 0.28, mat('#c0732f', .7), -w / 2 + 0.25, 0.766, 0.1, g);
    if (r() > .5) { const pl = plant(0, 0, 0.28, g); pl.position.set(-w / 2 + 0.18, 0.77, -0.2); }
    colliders.pop && 0;
    const c = chair(g, o.chairX || 0, 0.78, o.chairRot == null ? 0.3 : o.chairRot, o.chair || '#5b6a80');
    collider(x, z, yaw % Math.PI ? d : w, yaw % Math.PI ? w : d);
    return g;
  }

  const api = { T, FLOOR, canvas, renderer, scene, camera, world, I, roof, colliders, collider, M, floorMats, mat, box, cyl, plane, textPlane, wall, glassWall, windowWall, plant, frameArt, chair, deskUnit, ctex, rngMaker, rnd, woodTex, noiseTex, tileTex, getScreen };
  return api;
})();
