/* Pecan Virtual Office - app: lighting, time, controls, HUD */
(function (VO) {
  const T = VO.T, { renderer, scene, camera, canvas, world, roof, colliders, FLOOR } = VO;
  const $ = id => document.getElementById(id);
  const Q = new URLSearchParams(location.search);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- sky & lights ---------- */
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new T.Color('#5b9ad8') }, bot: { value: new T.Color('#cfe5f5') } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*1.6+0.05,0.,1.); gl_FragColor=vec4(mix(bot,top,pow(h,.7)),1.);}',
  });
  const sky = new T.Mesh(new T.SphereGeometry(380, 24, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
  const hemi = new T.HemisphereLight('#dbe9ff', '#8b8070', 0.8); scene.add(hemi);
  const sun = new T.DirectionalLight('#fff4e0', 3); sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072); const sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 5; sc.far = 220;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun); scene.add(sun.target);
  scene.fog = new T.Fog('#cfe5f5', 110, 380);
  const KEYS = [ // hour, top, bottom
    [0, '#070b18', '#16203a'], [5, '#0c1430', '#2a3558'], [6.2, '#4b6fa8', '#f2b48c'], [8, '#5d9bdc', '#d4e6f4'], [12, '#4f93d8', '#cfe6f6'],
    [16.5, '#5a93d0', '#e6e2d4'], [18, '#6a6fa8', '#f1a27a'], [19.3, '#1a2347', '#4a3f66'], [21, '#0a1020', '#1b2640'], [24, '#070b18', '#16203a'] ];
  function keyColor(h, idx) { for (let i = 0; i < KEYS.length - 1; i++) { const a = KEYS[i], b = KEYS[i + 1]; if (h >= a[0] && h <= b[0]) { const u = (h - a[0]) / (b[0] - a[0]); return new T.Color(a[idx]).lerp(new T.Color(b[idx]), u); } } return new T.Color(KEYS[0][idx]); }
  let hour = parseFloat(Q.get('time') || '11.25'), playing = false;
  function applyTime() {
    const el = Math.sin(clamp((hour - 6) / 12, 0, 1) * Math.PI), az = Math.PI * (hour - 6) / 12;
    const dir = new T.Vector3(Math.cos(az), Math.max(el, 0.02) * 1.0 + 0.08, 0.55).normalize();
    sun.position.copy(dir).multiplyScalar(90); sun.target.position.set(0, 0, 0);
    const day = clamp(el * 2.2, 0, 1);
    sun.intensity = 3.4 * day; sun.color.set('#ffb070').lerp(new T.Color('#fff4e2'), clamp(el * 2.5, 0, 1));
    hemi.intensity = lerp(0.1, 0.3, day); VO.setEnv && VO.setEnv(day); hemi.color.set('#6f80b5').lerp(new T.Color('#dcebff'), day);
    skyMat.uniforms.top.value.copy(keyColor(hour, 1)); skyMat.uniforms.bot.value.copy(keyColor(hour, 2));
    scene.fog.color.copy(keyColor(hour, 2));
    const open = VO.setHours(hour);
    const f = open ? 1 : 0.28;
    VO.lamps.mats.forEach(m => m.emissiveIntensity = (m.color.getHex() === 0xffd9a0 ? 1.1 : 0.85) * (open ? 1 : 0.3));
    const ps = VO.pointScale || 3.2; VO.lamps.points.forEach(p => p.light.intensity = p.base * ps * f * lerp(1.15, 0.8, day));
    const hh = Math.floor(hour), mm = Math.round((hour - hh) * 60 / 5) * 5;
    $('clockTime').textContent = String(hh % 24).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0');
    const b = $('openBadge'); b.textContent = open ? 'Open' : 'Closed'; b.className = 'badge ' + (open ? 'open' : 'closed');
    $('timeSlider').value = hour; renderPresent();
  }

  /* ---------- state ---------- */
  const st = { mode: 'exterior', pos: new T.Vector3(-4, FLOOR + 1.62, 7.6), yaw: 0.3, pitch: 0, locked: false, cut: false, selected: null, tp: null,
    orb: { az: 0.55, pol: 0.2, dist: 37, tx: 0, ty: 2.2, tz: 2 } };
  const keys = {};
  function setSize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); VO.resizeFx && VO.resizeFx(w, h); }
  addEventListener('resize', setSize); setSize();

  function setMode(m, instant) {
    st.mode = m; $('btnExterior').classList.toggle('active', m === 'exterior'); $('btnInterior').classList.toggle('active', m === 'interior');
    $('btnCut').style.display = m === 'exterior' ? '' : 'none'; $('crosshair').style.display = 'none';
    $('hint').style.display = m === 'interior' ? 'block' : 'none'; $('minimapBox').style.opacity = m === 'interior' ? 1 : 0.9;
    if (m === 'interior') { camera.fov = 68; st.cut = false; roof.visible = true; } else { camera.fov = 36; if (document.pointerLockElement) document.exitPointerLock(); roof.visible = !st.cut; }
    camera.updateProjectionMatrix();
    if (!instant) { const f = $('fade'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 260); }
  }
  $('btnExterior').onclick = () => setMode('exterior');
  $('btnInterior').onclick = () => { if (st.mode !== 'interior') { teleport(-4, 7.4, 0.25, 0); } setMode('interior'); };
  $('btnCut').onclick = () => { st.cut = !st.cut; roof.visible = !st.cut; $('btnCut').classList.toggle('active', st.cut); };
  $('playBtn').onclick = () => { playing = !playing; $('playBtn').textContent = playing ? '❚❚' : '▶'; };
  $('timeSlider').oninput = e => { hour = parseFloat(e.target.value); applyTime(); };

  function teleport(x, z, yaw, pitch) { st.pos.set(x, FLOOR + 1.62, z); if (yaw != null) st.yaw = yaw; if (pitch != null) st.pitch = pitch; st.tp = null; }
  const ROOMS = [['Reception', -7.4, 7.9, 0.0], ['Lobby & rest', 1.5, 7.6, 0.55], ['Work area', 3.2, -0.5, 0.95], ['Meeting room', 5.2, 7.8, -0.6], ['Buffet & kitchen', 11.2, -3.9, 1.0], ['Restrooms', 6.0, -2.2, Math.PI]];
  ROOMS.forEach(r => { const b = document.createElement('button'); b.textContent = r[0]; b.onclick = () => { setMode('interior'); teleport(r[1], r[2], r[3], -0.03); }; $('rooms').appendChild(b); });

  /* ---------- collision ---------- */
  const RAD = 0.3;
  function blocked(x, z) { for (const c of colliders) { const nx = clamp(x, c.x0, c.x1), nz = clamp(z, c.z0, c.z1); if ((x - nx) ** 2 + (z - nz) ** 2 < RAD * RAD) return true; } const b = VO.bounds; return x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1; }
  function move(dx, dz) { const p = st.pos; if (!blocked(p.x + dx, p.z)) p.x += dx; if (!blocked(p.x, p.z + dz)) p.z += dz; }

  /* ---------- input ---------- */
  addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Escape') { selectPerson(null); } });
  addEventListener('keyup', e => keys[e.code] = false);
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), az: st.orb.az, pol: st.orb.pol, yaw: st.yaw, pitch: st.pitch }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (st.locked) { st.yaw -= e.movementX * 0.0022; st.pitch = clamp(st.pitch - e.movementY * 0.0022, -1.3, 1.3); return; }
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (st.mode === 'exterior') { st.orb.az = down.az - dx * 0.006; st.orb.pol = clamp(down.pol + dy * 0.004, 0.03, 1.4); }
    else { st.yaw = down.yaw - dx * 0.004; st.pitch = clamp(down.pitch - dy * 0.004, -1.3, 1.3); }
  });
  canvas.addEventListener('pointerup', e => {
    const d = down; down = null; if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5 && performance.now() - d.t < 500) onClick(e);
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (st.mode === 'exterior') st.orb.dist = clamp(st.orb.dist * (1 + e.deltaY * 0.001), 8, 120); else st.pos.y = FLOOR + 1.62; }, { passive: false });
  document.addEventListener('pointerlockchange', () => { st.locked = document.pointerLockElement === canvas; $('crosshair').style.display = st.locked && st.mode === 'interior' ? 'block' : 'none'; $('hint').style.display = !st.locked && st.mode === 'interior' ? 'block' : 'none'; });
  $('hint').onclick = () => { if (canvas.requestPointerLock) canvas.requestPointerLock(); };
  addEventListener('keydown', e => { if (e.code === 'KeyL' && st.mode === 'interior' && canvas.requestPointerLock) canvas.requestPointerLock(); });
  const mouse = { x: 0, y: 0 }, ray = new T.Raycaster(); ray.far = 60;
  function pickPerson(nx, ny) {
    ray.setFromCamera(new T.Vector2(nx, ny), camera);
    const targets = VO.people.filter(p => p.group.visible).map(p => p.rig.pick); const h = ray.intersectObjects(targets, false);
    return h.length ? h[0].object.userData.person : null;
  }
  function onClick(e) {
    const nx = st.locked ? 0 : (e.clientX / innerWidth) * 2 - 1, ny = st.locked ? 0 : -(e.clientY / innerHeight) * 2 + 1;
    const p = pickPerson(nx, ny);
    if (p) { selectPerson(p); if (document.pointerLockElement) document.exitPointerLock(); return; }
    if (st.mode === 'interior' && !st.locked) { // click-to-teleport on the floor
      ray.setFromCamera(new T.Vector2(nx, ny), camera); const o = ray.ray.origin, d = ray.ray.direction;
      if (d.y < -0.02) { const t = (FLOOR - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t; if (t < 14 && !blocked(x, z)) st.tp = { x, z }; }
    }
  }

  /* ---------- people UI ---------- */
  function selectPerson(p) {
    if (st.selected) st.selected.rig.ring.visible = false; st.selected = p;
    const el = $('panel'); document.body.classList.toggle('panel-open', !!p); if (!p) { el.classList.add('closed'); return; }
    p.rig.ring.visible = true; el.classList.remove('closed');
    const S = VO.STATE[p.state];
    $('pAvatar').textContent = p.name[0]; $('pAvatar').style.background = VO.COLORS[p.company];
    $('pName').textContent = p.name; $('pRole').textContent = p.role;
    const c = $('pCompany'); c.textContent = { bd: 'Beyond Data Egypt', pe: 'Pecan', ba: 'Balado', fd: 'Front desk · all companies' }[p.company]; c.style.background = VO.COLORS[p.company];
    const s = $('pStatus'); s.textContent = S.label; s.style.background = S.color; s.style.color = '#fff';
    $('pStateText').textContent = S.text; $('pStateNote').textContent = '';
    $('pTask').textContent = p.task; $('pChatCard').style.display = p.anim === 'talk' ? '' : 'none';
    $('pGo').onclick = () => { setMode('interior'); const g = p.group.position; const dx = Math.sin(p.group.rotation.y), dz = Math.cos(p.group.rotation.y); let x = g.x + dx * 1.6, z = g.z + dz * 1.6; if (blocked(x, z)) { x = g.x - dx * 1.6; z = g.z - dz * 1.6; } if (blocked(x, z)) { x = g.x; z = g.z + 1.5; } teleport(x, z, Math.atan2(-(g.x - x), -(g.z - z))); };
  }
  $('panelClose').onclick = () => selectPerson(null);
  function renderPresent() {
    const list = $('presentList'); list.innerHTML = ''; const vis = VO.people.filter(p => p.group.visible);
    $('presentCount').textContent = vis.length;
    vis.forEach(p => { const r = document.createElement('div'); r.className = 'prow'; r.innerHTML = `<span class="dot" style="background:${VO.COLORS[p.company]}"></span><div><div class="nm">${p.name}</div><div class="sub">${p.role}</div></div><span class="st" style="color:${VO.STATE[p.state].color}">${VO.STATE[p.state].label}</span>`; r.onclick = () => selectPerson(p); list.appendChild(r); });
  }

  /* ---------- conversation UI ---------- */
  const pairA = VO.people.find(p => p.talk === 'A'), pairB = VO.people.find(p => p.talk === 'B');
  const NAMES = { A: pairA.name.split(' ')[0], B: pairB.name.split(' ')[0] };
  const bubbleHost = $('bubbles'); const bub = {}; ['A', 'B'].forEach(k => { const d = document.createElement('div'); d.className = 'bub'; d.style.display = 'none'; bubbleHost.appendChild(d); bub[k] = d; });
  let lastKey = '';
  const v3 = new T.Vector3();
  function updateConvo() {
    const ts = VO.talkState, cv = VO.convos[ts.idx];
    const between = ts.t < 0; const cur = between ? null : cv.lines[ts.line];
    const mid = new T.Vector3((pairA.group.position.x + pairB.group.position.x) / 2, 0, (pairA.group.position.z + pairB.group.position.z) / 2).add(new T.Vector3(0, FLOOR, 0));
    const dist = st.mode === 'interior' ? Math.hypot(camera.position.x - mid.x, camera.position.z - mid.z) : 999;
    const show = pairA.group.visible && st.mode === 'interior' && dist < 14;
    ['A', 'B'].forEach(k => {
      const p = k === 'A' ? pairA : pairB, el = bub[k];
      if (!show) { el.style.display = 'none'; return; }
      const speaking = cur && cur[0] === k;
      if (!speaking && !(cur && dist < 14 && false)) { el.style.display = 'none'; return; }
      v3.set(p.group.position.x, FLOOR + 2.62, p.group.position.z).project(camera);
      if (v3.z > 1 || v3.z < -1) { el.style.display = 'none'; return; }
      el.style.display = 'block'; el.style.left = ((v3.x + 1) / 2 * innerWidth) + 'px'; el.style.top = Math.max(150, (1 - v3.y) / 2 * innerHeight) + 'px';
      if (dist < 7.5) { el.className = 'bub'; if (el.dataset.k !== ts.idx + ':' + ts.line) { el.textContent = cur[1]; el.dataset.k = ts.idx + ':' + ts.line; } }
      else { el.className = 'bub dots'; el.textContent = '···'; el.dataset.k = ''; }
    });
    const ov = $('overheard'); const near = st.mode === 'interior' && pairA.group.visible && dist < 6;
    ov.classList.toggle('hidden', !near);
    const key = ts.idx + ':' + ts.line + ':' + between;
    if (key !== lastKey) {
      lastKey = key; $('ovTopic').textContent = cv.topic;
      const upto = between ? -1 : ts.line; const from = Math.max(0, upto - 3);
      let h = ''; for (let i = from; i <= upto; i++) { const l = cv.lines[i]; h += `<div class="ov-line ${i === upto ? 'cur' : 'old'}"><b>${NAMES[l[0]]}</b>${l[1]}</div>`; }
      if (upto < 0) h = '<div class="ov-line old">…</div>';
      $('ovLines').innerHTML = h;
      if (st.selected && st.selected.anim === 'talk') { $('pChat').innerHTML = h; }
    }
  }

  /* ---------- minimap ---------- */
  const mm = $('minimap'), mg = mm.getContext('2d'), MS = 10, MX = 12, MZ = 9;
  const mmRooms = [[-12, 1, 9.5, 8, '#e4ded2', 'Reception'], [-2.5, 1, 6.5, 8, '#e6d5bc', 'Lobby'], [-12, -9, 16, 10, '#efe7da', ''], [4, 1, 8, 8, '#d3d8de', 'Meeting'], [4, -9, 8, 6, '#e1ddd2', 'Kitchen'], [4, -3, 4, 4, '#cfe0e6', 'Men'], [8, -3, 4, 4, '#cfe0e6', 'Women']];
  const mmZones = [[-12, '#2f6fb5'], [-6.67, '#c0732f'], [-1.33, '#2e8b6e']];
  const toMM = (x, z) => [(x + MX) * MS, (z + MZ) * MS];
  function drawMinimap() {
    mg.clearRect(0, 0, 240, 180); mg.fillStyle = '#fbfaf7'; mg.fillRect(0, 0, 240, 180);
    mmRooms.forEach(r => { const [x, y] = toMM(r[0], r[1]); mg.fillStyle = r[4]; mg.fillRect(x, y, r[2] * MS, r[3] * MS); });
    mmZones.forEach(z => { const [x, y] = toMM(z[0], -9); mg.fillStyle = z[1] + '33'; mg.fillRect(x, y, 5.33 * MS, 10 * MS); });
    mg.strokeStyle = '#6b7385'; mg.lineWidth = 1.5; mg.strokeRect(1, 1, 238, 178);
    mg.lineWidth = 1; mg.strokeStyle = '#9aa1b3'; [[-12, 1, 4, 1], [4, -9, 4, 9], [4, 1, 12, 1], [4, -3, 12, -3], [8, -3, 8, 1]].forEach(l => { const a = toMM(l[0], l[1]), b = toMM(l[2], l[3]); mg.beginPath(); mg.moveTo(a[0], a[1]); mg.lineTo(b[0], b[1]); mg.stroke(); });
    mg.fillStyle = '#2b2e34'; const e = toMM(-5.4, 9); mg.fillRect(e[0], e[1] - 2, 2.8 * MS, 4);
    mg.fillStyle = '#6b7385'; mg.font = '600 9px sans-serif'; mg.textAlign = 'center';
    [['Reception', -7.2, 8.2], ['Lobby', 0.7, 8.3], ['Work area', -4, -8.3], ['Meeting', 8, 8.2], ['Kitchen', 8, -8.3], ['WC', 6, -0.8], ['WC', 10, -0.8]].forEach(r => { const p = toMM(r[1], r[2]); mg.fillText(r[0], p[0], p[1]); });
    VO.people.forEach(p => { if (!p.group.visible) return; const q = toMM(p.group.position.x, p.group.position.z); mg.fillStyle = VO.COLORS[p.company]; mg.beginPath(); mg.arc(q[0], q[1], 3.4, 0, 7); mg.fill(); mg.strokeStyle = '#fff'; mg.lineWidth = 1; mg.stroke(); });
    const c = toMM(st.pos.x, st.pos.z); if (c[0] > 0 && c[0] < 240 && c[1] > 0 && c[1] < 180) { mg.save(); mg.translate(c[0], c[1]); mg.rotate(-st.yaw); mg.fillStyle = '#e0533d'; mg.beginPath(); mg.moveTo(0, -8); mg.lineTo(5, 5); mg.lineTo(-5, 5); mg.closePath(); mg.fill(); mg.restore(); }
  }
  mm.addEventListener('click', e => { const r = mm.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 240 / MS - MX, z = (e.clientY - r.top) / r.height * 180 / MS - MZ; if (!blocked(x, z)) { setMode('interior'); teleport(x, z, st.yaw, 0); } });

  /* ---------- hover tip ---------- */
  function updateTip() {
    const tip = $('tip'); if (st.mode !== 'interior' && st.mode !== 'exterior') return;
    const nx = st.locked ? 0 : (mouse.x / innerWidth) * 2 - 1, ny = st.locked ? 0 : -(mouse.y / innerHeight) * 2 + 1;
    const p = st.mode === 'interior' ? pickPerson(nx, ny) : null;
    VO.people.forEach(q => { if (q !== st.selected) q.rig.ring.visible = q === p; });
    if (p) { tip.style.display = 'block'; tip.textContent = p.name + ' · ' + VO.STATE[p.state].label + ' — click to open'; tip.style.left = (st.locked ? innerWidth / 2 + 14 : mouse.x + 16) + 'px'; tip.style.top = (st.locked ? innerHeight / 2 + 10 : mouse.y + 12) + 'px'; } else tip.style.display = 'none';
  }

  /* ---------- loop ---------- */
  const clock = new T.Clock(); let frame = 0, tAbs = 0;
  function updateCamera(dt) {
    if (st.mode === 'exterior') {
      const o = st.orb; const cp = Math.cos(o.pol);
      camera.position.set(o.tx + Math.sin(o.az) * cp * o.dist, o.ty + Math.sin(o.pol) * o.dist, o.tz + Math.cos(o.az) * cp * o.dist);
      camera.lookAt(o.tx, o.ty, o.tz);
    } else {
      const sp = (keys.ShiftLeft || keys.ShiftRight ? 4.2 : 2.1) * dt;
      let f = 0, s = 0; if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1; if (keys.KeyD || keys.ArrowRight) s += 1; if (keys.KeyA || keys.ArrowLeft) s -= 1;
      if (f || s) { st.tp = null; const l = Math.hypot(f, s); f /= l; s /= l; move((-Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp, (-Math.cos(st.yaw) * f - Math.sin(st.yaw) * s) * sp); }
      else if (st.tp) { const dx = st.tp.x - st.pos.x, dz = st.tp.z - st.pos.z, d = Math.hypot(dx, dz); if (d < 0.1) st.tp = null; else { const m = Math.min(d, 5 * dt); const ox = st.pos.x, oz = st.pos.z; move(dx / d * m, dz / d * m); if (Math.hypot(st.pos.x - ox, st.pos.z - oz) < 1e-4) st.tp = null; } }
      const bob = (f || s) ? Math.sin(tAbs * 9) * 0.012 : 0;
      camera.position.set(st.pos.x, FLOOR + 1.62 + bob, st.pos.z); camera.rotation.set(st.pitch, st.yaw, 0, 'YXZ');
    }
  }
  function loop() {
    requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), 0.05); tAbs += dt; frame++;
    if (playing) { hour = (hour + dt * 0.12) % 24; if (frame % 6 === 0) applyTime(); }
    updateCamera(dt);
    VO.animatePeople(tAbs, camera.position, dt);
    // label scale with distance
    VO.people.forEach(p => { const wp = p.group.position; const d = camera.position.distanceTo(v3.set(wp.x, FLOOR + 1.6, wp.z)); const k = clamp(d * 0.11, 0.62, 1.9); p.label.scale.set(1.5 * k, 0.46 * k, 1); p.label.visible = st.mode === 'interior' ? d < 13 : false; });
    sky.position.copy(camera.position);
    updateConvo(); if (frame % 3 === 0) { updateTip(); } if (frame % 6 === 0) drawMinimap();
    (VO.render || renderer.render.bind(renderer))(scene, camera);
  }

  /* ---------- screenshot / debug hooks ---------- */
  VO.shot = function (o) {
    if (o.time != null) { hour = o.time; applyTime(); }
    if (o.view === 'interior') { setMode('interior', true); teleport(o.x, o.z, o.yaw, o.pitch || 0); if (o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix(); } }
    else { setMode('exterior', true); Object.assign(st.orb, o.orb || {}); st.cut = !!o.cut; roof.visible = !st.cut; }
    if (o.convo != null) { VO.talkState.idx = o.convo; VO.talkState.line = o.line || 0; VO.talkState.t = 0.5; }
    if (o.select) selectPerson(VO.people.find(p => p.id === o.select)); else if (o.select === null) selectPerson(null);
  };
  VO.state = st;
  applyTime(); setMode('exterior', true);
  if (Q.get('view') === 'interior') { setMode('interior', true); teleport(parseFloat(Q.get('x') || -4), parseFloat(Q.get('z') || 7.4), parseFloat(Q.get('yaw') || 0.25), parseFloat(Q.get('pitch') || 0)); }
  Promise.all([VO.avatarsPromise, VO.gfxPromise]).then(() => { document.body.dataset.ready = '1'; });
  loop();
})(window.VO);
