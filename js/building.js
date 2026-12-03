/* Pecan Virtual Office - building, rooms, exterior */
(function (VO) {
  const T = VO.T, { I, M, box, cyl, plane, textPlane, wall, glassWall, windowWall, plant, frameArt, chair, deskUnit, mat, world, roof, scene, floorMats } = VO;
  const R = VO.roof;
  const lamps = { mats: [], points: [] };
  VO.lamps = lamps;
  const lightMat = new T.MeshStandardMaterial({ color: '#fff7e8', emissive: '#fff1d6', emissiveIntensity: 1.2, roughness: .5 });
  const warmMat = new T.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb860', emissiveIntensity: 1.2, roughness: .5 });
  lamps.mats.push(lightMat, warmMat);
  function addPoint(x, z, intensity, dist, color) {
    const p = new T.PointLight(color || '#fff1dc', intensity, dist || 11, 1.6); p.position.set(x, VO.FLOOR + 3.0, z); world.add(p); lamps.points.push({ light: p, base: intensity }); return p;
  }

  /* ----- slab + floors ----- */
  box(25.2, 0.15, 19.2, M.plinth, 0, 0.075, 0, world);
  const fl = (w, d, m, x, z) => plane(w, d, m, x, 0.01, z);
  fl(9.5, 8, floorMats.stone, -7.25, 5);         // reception
  fl(6.5, 8, floorMats.rest, 0.75, 5);           // rest / lobby
  fl(16, 10, floorMats.oak, -4, -4);             // work area
  fl(8, 8, floorMats.carpet, 8, 5);              // meeting
  fl(8, 6, floorMats.kitchen, 8, -6);            // kitchen
  fl(8, 4, floorMats.tile, 8, -1);               // restrooms

  /* ----- exterior walls ----- */
  const ENT = [-5.4, -2.6];
  windowWall(-12, 9, 12, 9, { gaps: [ENT], dh: 2.6, sill: 0.05, top: 3.05, m: M.wall });
  windowWall(-12, -9, 12, -9, { sill: 0.9, top: 3.0 });
  windowWall(-12, -9, -12, 9, { sill: 0.9, top: 3.0 });
  windowWall(12, -9, 12, -3, { sill: 0.9, top: 3.0 });
  windowWall(12, -3, 12, 1, { solid: true, m: M.wallWarm });
  windowWall(12, 1, 12, 9, { sill: 0.9, top: 3.0 });

  /* ----- interior partitions ----- */
  wall(-12, 1, 4, 1, { gaps: [[-3.2, 0.2]], dh: 2.5 });
  wall(4, -9, 4, 1, { gaps: [[-8, -4.5]], dh: 2.5 });
  glassWall(4, 1, 4, 9, { gaps: [[5, 6.4]], dh: 2.2 });
  wall(4, 1, 12, 1);
  wall(4, -3, 12, -3, { gaps: [[5.3, 6.5], [9.5, 10.7]], dh: 2.2 });
  wall(8, -3, 8, 1);
  // warm timber accent on the lobby side of the arch
  box(0.05, 3.4, 3.8, M.walnut, 0.28, 1.7, -0, I).visible = false;

  /* ----- signs on lintels ----- */
  const sign = (t, x, y, z, ry, w) => textPlane(t, w || 1.1, 0.26, { bg: '#2b2e34', color: '#f6efe4', size: 62 }, x, y, z, ry);
  sign('Meeting Room', 3.9, 2.78, 5.7, -Math.PI / 2);
  sign('Buffet & Kitchen', 3.9, 2.78, -6.25, -Math.PI / 2, 1.3);
  sign('Men', 5.9, 2.78, -3.1, Math.PI, 0.7); sign('Women', 10.1, 2.78, -3.1, Math.PI, 0.7);

  /* ----- sofa builder ----- */
  function sofa(x, z, ry, w, fabric, parent) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; (parent || I).add(g); g.userData = { kind: 'sofa', w, fabric };
    const f = mat(fabric, 0.9), dk = mat(new T.Color(fabric).multiplyScalar(0.88).getStyle(), .9);
    [-1, 1].forEach(s => [-1, 1].forEach(t => box(0.05, 0.12, 0.05, M.walnut, s * (w / 2 - 0.08), 0.06, t * 0.35, g)));
    box(w, 0.14, 0.86, dk, 0, 0.19, 0, g);
    const n = Math.max(1, Math.round(w / 0.8)); const cw = (w - 0.3) / n;
    for (let i = 0; i < n; i++) { box(cw - 0.02, 0.16, 0.66, f, -(w - 0.3) / 2 + cw * (i + 0.5), 0.34, 0.08, g); const b = box(cw - 0.02, 0.4, 0.2, f, -(w - 0.3) / 2 + cw * (i + 0.5), 0.6, -0.3, g); b.rotation.x = -0.12; }
    box(0.15, 0.3, 0.86, f, -w / 2 + 0.075, 0.42, 0, g); box(0.15, 0.3, 0.86, f, w / 2 - 0.075, 0.42, 0, g);
    if (w > 1.5) { const p1 = box(0.4, 0.38, 0.1, mat('#c0732f', .9), -w / 4, 0.62, -0.08, g); p1.rotation.set(-.3, .2, .1); const p2 = box(0.38, 0.38, 0.1, mat('#2e8b6e', .9), w / 4, 0.62, -0.08, g); p2.rotation.set(-.3, -.25, -.1); }
    VO.collider(x, z, (Math.abs(Math.sin(ry)) > .5 ? 0.9 : w), (Math.abs(Math.sin(ry)) > .5 ? w : 0.9));
    return g;
  }
  VO.sofa = sofa;
  function rug(w, d, color, x, z, ry) { const m = new T.MeshStandardMaterial({ map: VO.noiseTex(color, .18, 3, 3), roughness: 1 }); const p = plane(w, d, m, x, 0.02, z); p.rotation.z = ry || 0; p.receiveShadow = true; return p; }

  /* ----- RECEPTION ----- */
  // feature wall with timber slats + glowing logo
  box(7.9, 3.3, 0.05, mat('#262a30', .7), -7.9, 1.7, 1.14);
  for (let i = 0; i < 52; i++) box(0.055, 3.3, 0.06, i % 3 ? M.walnut : M.oak, -11.65 + i * 0.145, 1.7, 1.19);
  box(4.4, 1.0, 0.06, mat('#1c1f24', .5), -7.9, 2.4, 1.27);
  textPlane('PECAN', 4.0, 0.7, { color: '#f6e1c0', size: 220, glow: true, weight: '800' }, -7.9, 2.62, 1.31);
  textPlane('BEYOND DATA  ·  PECAN  ·  BALADO', 4.0, 0.2, { color: '#cfc3b1', size: 52, glow: true, weight: '600' }, -7.9, 2.2, 1.31);
  rug(5.4, 3.4, '#d9d0c0', -8, 6.3);
  // desk counter
  box(3.9, 0.88, 0.42, M.oak, -8, 0.44, 4.4); for (let i = 0; i < 20; i++) box(0.04, 0.84, 0.04, M.walnut, -9.9 + i * 0.2, 0.44, 4.62);
  box(4.0, 0.05, 0.56, M.quartz, -8, 0.905, 4.4);
  box(0.42, 0.88, 1.4, M.oak, -9.95, 0.44, 3.55); box(0.5, 0.05, 1.5, M.quartz, -9.95, 0.905, 3.55);
  VO.collider(-8, 4.4, 3.9, 0.5); VO.collider(-9.95, 3.55, 0.5, 1.5);
  VO.recDesk = deskUnit(-7.6, 3.4, Math.PI, { w: 1.9, d: 0.78, screen: 'doc', accent: '#c0732f', top: M.white, chair: '#c0732f', chairRot: 0, monX: 0.62 });
  textPlane('Reception', 0.9, 0.16, { color: '#fff', size: 52, glow: true }, -8, 0.78, 4.63 + 0.02).material.opacity = 0.0;
  box(0.34, 0.07, 0.2, M.charcoal, -6.9, 0.97, 4.38); // bell
  plant(-3.8, 2.0, 1.2); plant(-11.4, 8.3, 1.0);
  sofa(-11.4, 6.6, Math.PI / 2, 2.0, '#cdbfae');
  cyl(0.3, 0.3, 0.45, M.oak, -10.2, 0.23, 6.6, I, 28); cyl(0.04, 0.04, 0.3, M.steel, -10.2, 0.2, 6.6, I, 8);
  frameArt(-11.9, 1.7, 6.6, Math.PI / 2, 1.2, 0.8, 1); frameArt(-11.9, 1.7, 3.2, Math.PI / 2, 0.8, 1.1, 2);
  // entrance mat + doors
  box(2.4, 0.02, 1.3, mat('#2b2e34', 1), -4, 0.015, 8.1);
  [[-5.35, 1], [-2.65, -1]].forEach(([hx, s]) => { const pivot = new T.Group(); pivot.position.set(hx, 0, 9.0); pivot.rotation.y = s * 1.2; I.add(pivot); box(1.3, 2.4, 0.04, M.glass, s * -0.65, 1.2, 0, pivot); box(0.05, 2.4, 0.06, M.metal, s * -1.3, 1.2, 0, pivot); box(0.04, 0.5, 0.05, M.steel, s * -1.15, 1.1, 0.07, pivot); });
  // exterior step + canopy (world coords)
  box(3.4, 0.08, 0.7, mat('#a8a39a', .8), -4, 0.04, 9.6, world);
  box(7.0, 0.2, 3.6, M.oak, -4, 3.15, 10.8, world);
  box(7.1, 0.06, 3.7, M.charcoal, -4, 3.02, 10.8, world);
  [-7.2, -0.8].forEach(x => cyl(0.05, 0.05, 3.0, M.charcoal, x, 1.5, 12.4, world, 12));
  for (let i = 0; i < 5; i++) { const d = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.02, 14), lightMat); d.position.set(-6.2 + i * 0.55 + 0.3, 2.99, 10.9); world.add(d); }

  /* ----- REST AREA / LOBBY ----- */
  rug(4.6, 3.2, '#b9c4b3', 2.1, 3.1);
  sofa(2.0, 1.72, 0, 2.6, '#bfae98');
  sofa(0.5, 3.5, Math.PI / 2, 0.95, '#6f8f85'); sofa(3.6, 3.5, -Math.PI / 2, 0.95, '#6f8f85');
  cyl(0.5, 0.5, 0.04, M.oak, 2.05, 0.38, 3.5, I, 32); cyl(0.05, 0.3, 0.36, M.charcoal, 2.05, 0.18, 3.5, I, 16);
  cyl(0.09, 0.07, 0.1, M.white, 1.85, 0.45, 3.45, I, 14); box(0.28, 0.03, 0.2, mat('#c0732f', .8), 2.3, 0.415, 3.6);
  frameArt(2.0, 2.0, 1.1, 0, 1.5, 0.95, 3); frameArt(0.7, 1.9, 1.1, 0, 0.5, 0.7, 4);
  plant(3.5, 1.5, 1.5); plant(-0.9, 8.4, 1.3);
  cyl(0.02, 0.02, 1.6, M.metal, -0.4, 0.8, 1.6, I, 8); cyl(0.22, 0.14, 0.3, warmMat, -0.4, 1.7, 1.6, I, 20);
  // lobby bench along front glass
  box(2.2, 0.06, 0.45, M.oak, 1.5, 0.42, 8.55); box(2.0, 0.4, 0.05, M.charcoal, 1.5, 0.2, 8.55);

  /* ----- MEETING ROOM ----- */
  rug(6.6, 3.8, '#cfc8ba', 8.3, 5.2);
  box(4.6, 0.06, 1.5, M.walnut, 8.3, 0.74, 5.2); box(0.12, 0.72, 1.1, M.charcoal, 6.4, 0.36, 5.2); box(0.12, 0.72, 1.1, M.charcoal, 10.2, 0.36, 5.2); box(3.6, 0.04, 0.05, M.charcoal, 8.3, 0.7, 5.2);
  VO.collider(8.3, 5.2, 4.7, 1.6);
  for (let i = 0; i < 4; i++) { const x = 6.95 + i * 1.1; chair(I, x, 4.05, Math.PI, '#68758a'); chair(I, x, 6.35, 0, '#68758a'); }
  chair(I, 5.65, 5.2, Math.PI / 2, '#c0732f'); chair(I, 10.95, 5.2, -Math.PI / 2, '#c0732f');
  // screen wall
  box(2.9, 1.7, 0.06, M.black, 8.3, 1.85, 1.13);
  textPlane(['Weekly sync', 'Beyond Data · Pecan · Balado'], 2.7, 1.5, { bg: '#1e2a3d', color: '#f4f1ea', size: 62, glow: true }, 8.3, 1.85, 1.165);
  box(3.4, 0.8, 0.4, M.oak, 8.3, 0.4, 1.35); box(3.5, 0.04, 0.45, M.quartz, 8.3, 0.82, 1.35); VO.collider(8.3, 1.35, 3.5, 0.5);
  plant(11.3, 1.7, 1.4); plant(4.7, 8.3, 1.2);
  box(0.5, 0.8, 3.4, M.oak, 11.7, 0.4, 6.7); box(0.55, 0.04, 3.5, M.quartz, 11.7, 0.82, 6.7); VO.collider(11.7, 6.7, 0.6, 3.5);
  for (let i = 0; i < 4; i++) { box(0.2, 0.012, 0.28, M.white, 6.9 + i * 1.1, 0.775, 4.7 + (i % 2) * 0.1); }
  cyl(0.05, 0.05, 0.22, M.glass, 8.3, 0.86, 5.2, I, 12); box(0.5, 0.03, 0.3, M.charcoal, 8.3, 0.775, 5.2);
  frameArt(11.9, 1.7, 3.2, -Math.PI / 2, 1.1, 0.8, 5);

  /* ----- KITCHEN / BUFFET ----- */
  const cab = (w, x, z, h = 0.9, d = 0.62) => { box(w, h, d, M.white, x, h / 2, z); box(w + 0.02, 0.04, d + 0.04, M.quartz, x, h + 0.02, z); for (let i = 0; i < Math.round(w / 0.6); i++) box(0.012, 0.8, 0.01, M.steel, x - w / 2 + 0.3 + i * 0.6, 0.45, z + d / 2 + 0.005); };
  cab(5.6, 8.2, -8.65); cab(0.62, 11.2, -8.0); VO.collider(8.2, -8.65, 5.6, 0.65); VO.collider(11.2, -8.4, 0.7, 1.6);
  box(0.7, 0.04, 0.45, M.steel, 6.4, 0.935, -8.65); const fau = cyl(0.015, 0.015, 0.28, M.steel, 6.4, 1.1, -8.88, I, 8);
  box(0.8, 1.95, 0.75, M.steel, 11.4, 0.98, -8.55); VO.collider(11.4, -8.55, 0.85, 0.8);
  box(0.4, 0.34, 0.34, M.black, 9.4, 1.12, -8.65); box(0.1, 0.03, 0.1, mat('#e0533d', .4, 0, { emissive: '#e0533d', emissiveIntensity: 1 }), 9.4, 1.24, -8.47);
  box(0.42, 0.26, 0.34, M.steel, 8.2, 1.05, -8.65);
  box(4.0, 0.04, 0.3, M.oak, 7.0, 2.1, -8.8); [6.3, 7.0, 7.7].forEach((x, i) => cyl(0.04, 0.035, 0.09, [M.white, mat('#2f6fb5'), mat('#c0732f')][i], x, 2.16, -8.8, I, 12));
  // island
  box(4.4, 0.9, 0.95, M.oak, 8, 0.45, -5.8); box(4.6, 0.05, 1.1, M.quartz, 8, 0.925, -5.8); box(4.3, 0.06, 0.05, M.charcoal, 8, 0.1, -5.28); VO.collider(8, -5.8, 4.6, 1.1);
  const fruit = [[7.0, '#e0793b'], [7.12, '#d34a3a'], [7.04, '#e9c14a']];
  cyl(0.22, 0.14, 0.1, M.white, 7.0, 0.99, -5.8, I, 20); fruit.forEach(([x, c], i) => { const s = new T.Mesh(new T.SphereGeometry(0.07, 12, 10), mat(c, .6)); s.position.set(7.0 + (i - 1) * 0.1, 1.08 + (i % 2) * 0.03, -5.8 + (i - 1) * 0.04); s.castShadow = true; I.add(s); });
  box(0.55, 0.05, 0.35, M.white, 8.2, 0.975, -5.8); [-0.15, 0, 0.15].forEach(o => { const c = box(0.14, 0.06, 0.08, mat('#c98b45', .8), 8.2 + o, 1.03, -5.8); c.rotation.y = o * 4; });
  cyl(0.045, 0.04, 0.22, M.steel, 8.9, 1.05, -5.9, I, 14); box(0.46, 0.5, 0.3, M.white, 10.0, 1.2, -5.75); cyl(0.12, 0.12, 0.3, mat('#9ec8e6', .1, 0, { transparent: true, opacity: .6 }), 10.0, 1.58, -5.75, I, 16);
  for (let i = 0; i < 4; i++) cyl(0.035, 0.03, 0.09, M.white, 7.6 + i * 0.12, 0.99, -6.1, I, 12);
  [8.6, 9.5, 10.4].forEach(x => { cyl(0.19, 0.19, 0.06, mat('#3b4250', .8), x, 0.66, -4.85, I, 20); cyl(0.025, 0.025, 0.63, M.steel, x, 0.33, -4.85, I, 8); cyl(0.17, 0.17, 0.02, M.steel, x, 0.01, -4.85, I, 16); });
  [6.8, 8.0, 9.2].forEach(x => { cyl(0.012, 0.012, 1.0, M.black, x, 2.9, -5.8, I, 6); const sh = new T.Mesh(new T.CylinderGeometry(0.1, 0.24, 0.2, 24, 1, true), mat('#2b2e34', .5, .3, { side: T.DoubleSide })); sh.position.set(x, 2.38, -5.8); I.add(sh); const b = new T.Mesh(new T.SphereGeometry(0.075, 12, 8), warmMat); b.position.set(x, 2.32, -5.8); I.add(b); });
  plant(11.4, -3.6, 1.3); plant(4.7, -8.5, 1.1);
  frameArt(11.9, 1.9, -6.4, -Math.PI / 2, 1.0, 0.7, 6);
  textPlane('Coffee · Tea · Snacks', 1.5, 0.2, { color: '#6b4a33', size: 56 }, 8, 1.65, -8.95 + 0.0, 0).visible = false;

  /* ----- RESTROOMS ----- */
  [6, 10].forEach((cx, k) => {
    for (let i = 0; i < 3; i++) box(0.04, 1.9, 1.25, mat('#e9e6df', .5), cx - 1.5 + i * 1.1, 1.0, 0.35);
    [cx - 0.95, cx + 0.15].forEach(x => { box(0.38, 0.4, 0.5, M.white, x, 0.2, 0.7); cyl(0.2, 0.2, 0.06, M.white, x, 0.42, 0.55, I, 18); box(0.4, 0.4, 0.14, M.white, x, 0.62, 0.9); });
    const vx = k === 0 ? cx - 1.65 : cx + 1.65;
    box(0.55, 0.85, 1.6, M.walnut, vx, 0.425, -1.0); box(0.6, 0.04, 1.65, M.quartz, vx, 0.87, -1.0);
    [-1.4, -0.7].forEach(z => cyl(0.2, 0.15, 0.08, M.white, vx, 0.9, z, I, 18));
    box(0.02, 1.0, 1.4, mat('#cfe2ea', .05, .9), k === 0 ? 4.1 : 11.9, 1.55, -1.0);
    VO.collider(vx, -1.0, 0.6, 1.7); VO.collider(cx, 0.35, 3.3, 1.25);
  });

  /* ----- WORK AREA ----- */
  const zones = [
    { id: 'bd', name: 'Beyond Data Egypt', color: '#2f6fb5', cx: -9.33, rug: '#b5c3d8' },
    { id: 'pe', name: 'Pecan', color: '#c0732f', cx: -4.0, rug: '#dcc3a9' },
    { id: 'ba', name: 'Balado', color: '#2e8b6e', cx: 1.33, rug: '#b9d0c1' },
  ];
  VO.zones = zones;
  zones.forEach(z => {
    rug(4.7, 8.2, z.rug, z.cx, -4.9);
    // hanging sign
    const sg = new T.Group(); sg.position.set(z.cx, 2.75, -4.6); R.add(sg);
    box(2.6, 0.5, 0.06, M.white, 0, 0, 0, sg, { recv: false });
    box(2.6, 0.06, 0.07, mat(z.color, .6), 0, -0.22, 0, sg);
    [1, -1].forEach(s => { const t = textPlane(z.name, 2.5, 0.38, { color: '#23272f', size: 78 }, 0, 0.02, s * 0.034, s > 0 ? 0 : Math.PI, sg); });
    [-1, 1].forEach(s => cyl(0.008, 0.008, 0.8, M.metal, s * 1.1, 0.65, 0, sg, 4));
  });
  // low frosted dividers
  [-6.67, -1.33].forEach(x => { box(0.04, 1.2, 6.8, M.glass, x, 0.7, -5.6); box(0.05, 0.05, 6.8, M.metal, x, 1.3, -5.6); box(0.05, 0.1, 6.8, M.metal, x, 0.1, -5.6); box(0.045, 0.5, 6.8, M.frost, x, 0.75, -5.6); VO.collider(x, -5.6, 0.1, 6.8); });
  const desk = (zone, x, z, yaw, screen, mgr) => deskUnit(x, z, yaw, { w: mgr ? 1.9 : 1.5, screen, accent: zone.color, top: mgr ? M.walnut : M.oak, chair: mgr ? zone.color : '#5b6a80' });
  const seat = (x, z, yaw) => ({ x: x + Math.sin(yaw) * 0.72, z: z + Math.cos(yaw) * 0.72, yaw });
  VO.seats = {};
  zones.forEach(zn => {
    const scr = { bd: ['sheet', 'doc', 'off', 'off', 'off'], pe: ['doc', 'chart', 'off', 'off', 'off'], ba: ['sheet', 'off', 'off', 'off', 'off'] }[zn.id];
    const cx = zn.cx;
    desk(zn, cx, -7.4, Math.PI, scr[0], true);
    VO.seats[zn.id + 'M'] = seat(cx, -7.4, Math.PI);
    [['R1L', cx - 1.2, -5.0], ['R1R', cx + 1.2, -5.0], ['R2L', cx - 1.2, -2.6], ['R2R', cx + 1.2, -2.6]].forEach(([k, x, z], i) => { desk(zn, x, z, 0, scr[i + 1], false); VO.seats[zn.id + k] = seat(x, z, 0); });
  });
  // fix: desks for working team members get live screens
  VO.setScreen = (zone, key, kind) => { };
  plant(-11.5, 0.2, 1.3); plant(3.6, 0.2, 1.1); plant(-1.3 + 0.0, 0.3, 0.9).visible = false;
  // printer corner
  box(1.2, 0.8, 0.5, M.oak, -6.6, 0.4, 0.55); box(0.5, 0.3, 0.4, M.white, -6.6, 0.95, 0.55); VO.collider(-6.6, 0.55, 1.2, 0.5);

  /* ----- ceiling (roof group) ----- */
  const ceil = new T.Mesh(new T.PlaneGeometry(24, 18), mat('#f2f0ec', .95)); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, VO.FLOOR + 3.4, 0); ceil.receiveShadow = false; R.add(ceil);
  const strip = (x, z, w, d) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.04, d), lightMat); m.position.set(x, VO.FLOOR + 3.38, z); R.add(m); };
  [-9.3, -4, 1.3].forEach(cx => [-6.6, -3.6, -0.6].forEach(z => strip(cx, z, 2.6, 0.18)));
  [-8, -5].forEach(x => strip(x, 6, 0.18, 3)); strip(0.7, 5, 0.18, 3.4); [7, 9.6].forEach(x => strip(x, 5.2, 0.18, 3.4)); strip(8, -4.6, 3.2, 0.18); strip(6, -1, 1.2, 0.18); strip(10, -1, 1.2, 0.18);
  [[-9.3, -4.5], [-4, -4.5], [1.3, -4.5], [-8, 5.5], [0.7, 5.5], [8.3, 5.2], [8, -6], [6, -1], [10, -1], [-4, 6], [-10, 3]].forEach(([x, z]) => addPoint(x, z, 7, 9));
  // roof + parapet
  box(25.6, 0.3, 19.6, M.white, 0, 3.7, 0, R);
  box(25.9, 0.95, 0.3, M.charcoal, 0, 4.05, 9.2, R); box(25.9, 0.95, 0.3, M.charcoal, 0, 4.05, -9.2, R);
  box(0.3, 0.95, 19.6, M.charcoal, -12.95, 4.05, 0, R); box(0.3, 0.95, 19.6, M.charcoal, 12.95, 4.05, 0, R);
  box(26.4, 0.1, 0.5, M.white, 0, 4.58, 9.2, R); box(26.4, 0.1, 0.5, M.white, 0, 4.58, -9.2, R); box(0.5, 0.1, 19.8, M.white, -12.95, 4.58, 0, R); box(0.5, 0.1, 19.8, M.white, 12.95, 4.58, 0, R);
  plane(25, 19, mat('#9a9a96', 1), 0, 4.0, 0, R).position.y = 3.91 + 0.0;
  [[-6, -3], [6, -2], [8, 3]].forEach(([x, z]) => { box(1.6, 0.7, 1.1, M.steel, x, 4.3, z, R); cyl(0.4, 0.4, 0.05, M.black, x, 4.67, z, R, 16); });
  textPlane('PECAN BUSINESS HUB', 7.4, 0.62, { color: '#f6efe4', size: 150, glow: true, weight: '800' }, 5.4, 4.0, 9.37, 0, R);
  textPlane('BEYOND DATA  ·  PECAN  ·  BALADO', 7.4, 0.26, { color: '#d8b98e', size: 70, glow: true, weight: '600' }, 5.4, 3.64, 9.37, 0, R);
  box(0.9, 0.9, 0.05, mat('#b5723a', .5), -9.8, 4.0, 9.37, R); textPlane('P', 0.9, 0.9, { color: '#fff', size: 520, glow: true, weight: '800' }, -9.8, 4.0, 9.4, 0, R);

  /* ----- EXTERIOR ----- */
  const ground = new T.Mesh(new T.PlaneGeometry(600, 600), mat('#a9bd96', 1)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
  const paveMat = new T.MeshStandardMaterial({ map: VO.tileTex('#d8d3c9', '#bdb7ab', 4, 12, 3), roughness: .7 });
  plane(40, 5, paveMat, 0, 0.02, 11.7, world);                    // plaza
  plane(70, 3.2, mat('#c8c4bb', .9), 0, 0.02, 15.7, world);       // sidewalk
  plane(160, 12, mat('#3a3d42', .95), 0, 0.02, 23.3, world);      // road
  for (let i = -16; i < 16; i++) plane(2.2, 0.16, mat('#e8e6df', .8), i * 4.5, 0.03, 23.3, world);
  plane(160, 2, mat('#c8c4bb', .9), 0, 0.02, 30.3, world);
  plane(26, 16, mat('#4a4d52', .95), 26, 0.02, 3, world);         // parking lot east
  for (let i = 0; i < 6; i++) box(0.12, 0.02, 4.2, mat('#e8e6df', .8), 15 + i * 4, 0.03, 3, world, { cast: false });
  // planters / hedges along facade
  [[-9, 9.9], [1.5, 9.9], [4.5, 9.9], [9, 9.9]].forEach(([x, z]) => { box(2.2, 0.5, 0.7, M.charcoal, x, 0.4, z + 0.2, world); for (let i = 0; i < 5; i++) { const b = new T.Mesh(new T.IcosahedronGeometry(0.32, 0), i % 2 ? M.leaf : M.leaf2); b.position.set(x - 0.8 + i * 0.4, 0.85, z + 0.2); b.castShadow = true; world.add(b); } });
  function tree(x, z, s = 1) { const g = new T.Group(); g.position.set(x, 0, z); world.add(g); cyl(0.12 * s, 0.17 * s, 1.8 * s, mat('#6b4a33'), 0, 0.9 * s, 0, g, 8); [[0, 2.4, 0, 1.2], [0.5, 2.0, 0.2, 0.9], [-0.5, 2.1, -0.2, 0.9], [0.1, 3.1, 0, 0.8]].forEach(([a, b, c, r], i) => { const m = new T.Mesh(new T.IcosahedronGeometry(r * s, 1), i % 2 ? M.leaf : M.leaf2); m.position.set(a * s, b * s, c * s); m.castShadow = true; m.receiveShadow = true; g.add(m); }); }
  function palm(x, z, s = 1) { const g = new T.Group(); g.position.set(x, 0, z); world.add(g); for (let i = 0; i < 9; i++) { const sg = cyl(0.13 * s * (1 - i * 0.03), 0.16 * s * (1 - i * 0.03), 0.8 * s, mat('#8a6b4b', .9), i * 0.025 * s, (0.4 + i * 0.8) * s, 0, g, 8); } for (let i = 0; i < 10; i++) { const a = i * 0.628; const l = box(0.18 * s, 0.03, 1.9 * s, i % 2 ? M.leaf : M.leaf2, Math.cos(a) * 0.9 * s, 7.4 * s - 0.35 * s, Math.sin(a) * 0.9 * s, g); l.rotation.set(0, -a + Math.PI / 2, 0); l.rotateX(0.35); l.position.y = 7.4 * s; } g.scale.setScalar(0.62); }
  tree(-19, 13, 1.3); tree(-24, 6, 1.5); tree(-20, -4, 1.4); tree(22, -12, 1.5); tree(-14, 16.2, 1.1); tree(15, 16.2, 1.1); tree(0, 16.2, 1.0); tree(-8, -16, 1.5); tree(10, -17, 1.6);
  palm(-9.4, 12.0, 1.0); palm(1.5, 12.0, 1.1); palm(10.5, 12.0, 0.95);
  // lawn patches
  plane(18, 30, mat('#8fb07e', 1), -24, 0.015, 2, world); plane(70, 14, mat('#8fb07e', 1), 0, 0.015, -17, world);
  function bench(x, z) { box(1.6, 0.06, 0.45, M.oak, x, 0.45, z, world); box(1.6, 0.4, 0.05, M.oak, x, 0.7, z + 0.2, world); [-0.7, 0.7].forEach(o => box(0.05, 0.43, 0.4, M.charcoal, x + o, 0.22, z, world)); }
  bench(-12.5, 13.1); bench(12.5, 13.1);
  function lamp(x, z) { cyl(0.05, 0.07, 4.5, M.charcoal, x, 2.25, z, world, 8); box(0.8, 0.06, 0.12, M.charcoal, x + 0.35, 4.5, z, world); const b = new T.Mesh(new T.BoxGeometry(0.4, 0.05, 0.12), lightMat); b.position.set(x + 0.55, 4.46, z); world.add(b); }
  [-14, 0, 14].forEach(x => lamp(x, 15.3));
  function car(x, z, ry, c) { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; world.add(g); box(4.2, 0.55, 1.8, mat(c, .35, .5), 0, 0.55, 0, g); box(2.2, 0.5, 1.6, mat(c, .35, .5), -0.2, 1.05, 0, g); box(2.0, 0.42, 1.62, M.glass, -0.2, 1.06, 0, g); [[-1.3, .85], [1.3, .85], [-1.3, -.85], [1.3, -.85]].forEach(([a, b]) => { const w = cyl(0.33, 0.33, 0.25, M.black, a, 0.33, b, g, 16); w.rotation.x = Math.PI / 2; }); }
  car(20, -1.5, Math.PI / 2 * 0 + Math.PI / 2, '#c9ccd1'); car(24, 5.2, Math.PI / 2, '#2a3a52'); car(16, 5.4, Math.PI / 2, '#8a2d2d');
  car(-6, 21, 0, '#e8e6df'); car(14, 25.6, Math.PI, '#33363d');
  // city backdrop
  const winTex = VO.ctex(128, 256, (g, w, h) => { g.fillStyle = '#c9cdd3'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 18) for (let x = 6; x < w; x += 20) { g.fillStyle = Math.random() > .3 ? '#7f95aa' : '#e8dcb8'; g.fillRect(x, y, 12, 10); } }, 1, 1);
  const r2 = VO.rngMaker(5);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, rad = 130 + r2() * 70; const x = Math.cos(a) * rad * 1.4, z = Math.sin(a) * rad; if (z > 30 && Math.abs(x) < 40) continue; const h = 20 + r2() * 45, w = 14 + r2() * 16; const m = new T.MeshStandardMaterial({ map: winTex.clone(), roughness: .8 }); m.map.needsUpdate = true; m.map.repeat.set(Math.round(w / 6), Math.round(h / 10)); const b = new T.Mesh(new T.BoxGeometry(w, h, w), m); b.position.set(x, h / 2, z); b.castShadow = false; world.add(b); }

  /* ----- building extents for collision ----- */
  VO.bounds = { x0: -45, x1: 45, z0: -30, z1: 36 };
})(window.VO);
