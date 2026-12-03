/* Pecan Virtual Office - graphics upgrade: HDR lighting, PBR textures (ambientCG, CC0), Poly Haven models (CC0), post-processing */
(function (VO) {
  const T = VO.T, renderer = VO.renderer, scene = VO.scene, camera = VO.camera, M = VO.M;
  const Q = new URLSearchParams(location.search);
  let quality = Q.get('q') || (function () { try { return localStorage.getItem('vo-q'); } catch (e) { return null; } })() || 'high';
  const texLoader = new T.TextureLoader();
  const ld = (uri, srgb) => { const t = texLoader.load(uri); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const TX = window.VO_TEX || {};
  function pbr(m, name, rx, ry, tint) {
    const d = TX[name]; if (!d) return;
    m.map = ld(d.c, true); m.normalMap = ld(d.n, false); m.roughnessMap = ld(d.r, false);
    [m.map, m.normalMap, m.roughnessMap].forEach(t => t.repeat.set(rx, ry));
    m.normalScale = new T.Vector2(0.8, 0.8); m.roughness = 1; m.metalness = 0;
    if (tint) m.color.set(tint); else m.color.set('#ffffff');
    m.needsUpdate = true;
  }
  const rep = m => m.map ? [m.map.repeat.x, m.map.repeat.y] : [1, 1];
  const F = VO.floorMats;
  let r;
  r = rep(F.oak); pbr(F.oak, 'WoodFloor040', r[0] * 0.55, r[1] * 0.55);
  r = rep(F.rest); pbr(F.rest, 'WoodFloor051', r[0] * 0.7, r[1] * 0.7);
  r = rep(F.carpet); pbr(F.carpet, 'Carpet016', r[0] * 1.6, r[1] * 1.6, '#c9ced8');
  r = rep(F.stone); pbr(F.stone, 'Marble012', r[0] * 0.6, r[1] * 0.6, '#f2eee6'); F.stone.roughness = 0.35; F.stone.roughnessMap = null; F.stone.normalMap = null;
  r = rep(F.tile); pbr(F.tile, 'Tiles141', r[0] * 1.2, r[1] * 1.2);
  r = rep(F.kitchen); pbr(F.kitchen, 'Tiles141', r[0] * 1.2, r[1] * 1.2, '#d8d2c6');
  // box-textured materials: UVs are rescaled to world size below
  pbr(M.oak, 'WoodFloor040', 1, 1, '#f1e4d2'); pbr(M.walnut, 'Wood049', 1, 1, '#a07c5c');
  pbr(M.wall, 'PaintedPlaster017', 1, 1, '#f6f3ee'); pbr(M.wallWarm, 'PaintedPlaster017', 1, 1, '#ece3d5');
  pbr(M.plinth, 'Concrete034', 1, 1, '#c9cbd0');
  const tileSize = new Map([[M.oak, 1.2], [M.walnut, 1.0], [M.wall, 2.4], [M.wallWarm, 2.4], [M.plinth, 2.0]]);
  M.oak.roughness = 0.85; M.walnut.roughness = 0.9;
  function fixUV(mesh) {
    const g = mesh.geometry; if (!g.parameters || g.type !== 'BoxGeometry' || g.userData.uvFixed) return;
    const ts = tileSize.get(mesh.material); if (!ts) return;
    const { width: w, height: h, depth: d } = g.parameters, uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / ts, uv.getY(i) * dims[f][1] / ts); }
    uv.needsUpdate = true; g.userData.uvFixed = true;
  }
  scene.traverse(o => { if (o.isMesh) fixUV(o); });
  // glass: stronger reflections
  M.glass.roughness = 0.02; M.glass.metalness = 0.0; M.glass.opacity = 0.16; M.glass.envMapIntensity = 2.5; M.glass.color.set('#cfe8f2');
  M.steel.metalness = 0.9; M.metal.metalness = 0.8; M.charcoal.roughness = 0.45;

  /* ---------- HDR environment ---------- */
  const envState = { day: 1 }; let mats = [];
  function collectMats() { const s = new Set(); scene.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m && m.isMeshStandardMaterial && s.add(m)); }); mats = [...s]; mats.forEach(m => { if (m._eb == null) m._eb = (m === M.glass ? 2.5 : (m.envMapIntensity == null ? 1 : m.envMapIntensity)); }); }
  VO.setEnv = function (day) { envState.day = day; const k = 0.18 + 0.82 * day; mats.forEach(m => { if (m.envMapIntensity === 0 && m._eb === 0) return; m.envMapIntensity = (m._eb || 1) * 0.32 * k; }); };
  try {
    const bin = atob(window.VO_HDR), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u], { type: 'application/octet-stream' }));
    new T.RGBELoader().load(url, tex => {
      tex.mapping = T.EquirectangularReflectionMapping;
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
      collectMats(); VO.setEnv(envState.day);
    });
  } catch (e) { console.error('hdr', e); }

  /* ---------- Poly Haven models ---------- */
  const gl = new T.GLTFLoader(); const models = {}; const MD = window.VO_MODELS || {};
  const pend = Object.keys(MD).map(k => new Promise(res => gl.parse(JSON.stringify(MD[k]), '', g => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (m.map) m.map.anisotropy = 8; if (m.alphaMap || (m.map && m.transparent)) { m.alphaTest = 0.45; m.transparent = false; m.depthWrite = true; m.side = T.DoubleSide; } }); } });
    models[k] = g.scene; res();
  }, e => { console.error('model', k, e); res(); })));
  function place(src, g, o) {
    const m = src.clone(true); const b = new T.Box3().setFromObject(m), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
    const s = o.w ? o.w / sz.x : o.h / sz.y; const w = new T.Group(); m.position.set(-c.x, -b.min.y, -c.z); w.add(m); w.scale.setScalar(s); if (o.y) w.position.y = o.y; g.add(w); return w;
  }
  Promise.all(pend).then(() => {
    let n = 0;
    scene.traverse(o => { if (o.userData && o.userData.kind) { n++; swap(o); } });
    collectMats(); VO.setEnv(envState.day); VO.modelsReady = true;
  });
  function swap(g) {
    const u = g.userData;
    if (u.kind === 'plant' && u.s >= 0.8) {
      const key = (Math.round(g.position.x * 7 + g.position.z * 3) & 1) ? 'potted_plant_02' : 'potted_plant_04'; if (!models[key]) return;
      g.children.slice().forEach(c => c.visible = false); place(models[key], g, { h: 0.85 + 0.45 * u.s });
    } else if (u.kind === 'sofa') {
      const big = u.w > 1.5, key = big ? 'sofa_03' : ((Math.round(g.position.x) & 1) ? 'mid_century_lounge_chair' : 'modern_arm_chair_01'); if (!models[key]) return;
      g.children.slice().forEach(c => c.visible = false); const w = place(models[key], g, { w: big ? u.w : 0.88 });
      if (big && models.modern_coffee_table_01) { const t = place(models.modern_coffee_table_01, g, { w: Math.min(1.2, u.w * 0.5) }); t.position.z = 0.95; }
    }
  }

  /* ---------- post-processing ---------- */
  let composer = null, ao = null, bloom = null;
  function buildComposer() {
    try {
      const w = innerWidth, h = innerHeight;
      const rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 });
      composer = new T.EffectComposer(renderer, rt);
      composer.addPass(new T.RenderPass(scene, camera));
      ao = new T.GTAOPass(scene, camera, w, h);
      try { ao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12 }); ao.blendIntensity = 0.9; } catch (e) { }
      const aoRender = ao.render.bind(ao); let hid = [];
      ao.render = function (...a) { hid = []; scene.traverse(o => { if (o.visible && (o.isSprite || o.isPoints || (o.isMesh && o.material && !Array.isArray(o.material) && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); hid.forEach(o => o.visible = true); };
      composer.addPass(ao);
      bloom = new T.UnrealBloomPass(new T.Vector2(w / 2, h / 2), 0.09, 0.5, 1.05); composer.addPass(bloom);
      composer.addPass(new T.OutputPass());
      composer.setSize(w, h);
    } catch (e) { console.error('composer failed', e); composer = null; }
  }
  if (quality !== 'low') buildComposer();
  VO.render = function (sc, cam) { if (composer && quality !== 'low') composer.render(); else renderer.render(sc, cam); };
  VO.resizeFx = function (w, h) { if (composer) composer.setSize(w, h); };
  const bar = document.querySelector('.viewbar');
  if (bar) { const b = document.createElement('button'); b.className = 'ghost'; b.id = 'btnQ'; b.title = 'Switch between high quality (post-processing) and fast rendering';
    const lab = () => b.textContent = 'Quality: ' + (quality === 'low' ? 'Fast' : 'High'); lab();
    b.onclick = () => { quality = quality === 'low' ? 'high' : 'low'; if (quality !== 'low' && !composer) buildComposer(); try { localStorage.setItem('vo-q', quality); } catch (e) { } lab(); };
    bar.appendChild(b); }
  VO.gfxPromise = Promise.all(pend);
})(window.VO);
