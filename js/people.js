/* Pecan Virtual Office - people, states, animation, conversations */
(function (VO) {
  const T = VO.T, M = VO.M, mat = VO.mat, I = VO.I;
  const COLORS = { bd: '#2f6fb5', pe: '#c0732f', ba: '#2e8b6e', fd: '#7a5bb0' };
  const CNAME = { bd: 'Beyond Data Egypt', pe: 'Pecan', ba: 'Balado', fd: 'Front desk · all companies' };
  const STATE = {
    working: { label: 'Working', color: '#2e9e5b', text: 'At the desk, focused on a task.' },
    break: { label: 'On break', color: '#e0a030', text: 'Taking a short break.' },
    waiting: { label: 'Waiting', color: '#3b82d6', text: 'Waiting for someone or something.' },
    done: { label: 'Done', color: '#8a63d2', text: 'Finished the assigned tasks for now.' },
  };
  VO.STATE = STATE; VO.COLORS = COLORS;

  /* ---------- rig ---------- */
  function limb(parent, x, y, color, skin, len, r) {
    const up = new T.Group(); up.position.set(x, y, 0); parent.add(up);
    const u = new T.Mesh(new T.CapsuleGeometry(r, len - r * 2, 4, 8), color); u.position.y = -len / 2; u.castShadow = true; up.add(u);
    const fo = new T.Group(); fo.position.y = -len; up.add(fo);
    const f = new T.Mesh(new T.CapsuleGeometry(r * 0.88, len - r * 2, 4, 8), skin); f.position.y = -len / 2; f.castShadow = true; fo.add(f);
    const hand = new T.Mesh(new T.SphereGeometry(r * 1.0, 8, 8), skin); hand.position.y = -len - 0.01; fo.add(hand);
    return { up, fo, hand };
  }
  function buildPerson(c) {
    const g = new T.Group();
    const sit = !!c.sit, hipY = sit ? (c.sofa ? 0.52 : 0.55) : 0.9;
    const skin = M.skin[c.skin || 0];
    const shirt = mat(c.shirt, 0.8), pants = mat(c.pants || '#2a2f3a', 0.8), hair = mat(c.hair || '#1c1612', 0.9);
    const body = new T.Group(); g.add(body);
    const torso = new T.Group(); torso.position.y = hipY; body.add(torso);
    const t = new T.Mesh(new T.CapsuleGeometry(0.15, 0.36, 6, 12), shirt); t.scale.set(1.2, 1, 0.78); t.position.y = 0.3; t.castShadow = true; torso.add(t);
    if (c.jacket) { const j = new T.Mesh(new T.CapsuleGeometry(0.162, 0.3, 6, 12), mat(c.jacket, .75)); j.scale.set(1.24, 1, 0.82); j.position.y = 0.3; j.castShadow = true; torso.add(j); const tie = new T.Mesh(new T.BoxGeometry(0.04, 0.22, 0.01), mat(c.tie || '#8a2d2d', .7)); tie.position.set(0, 0.38, 0.125); torso.add(tie); }
    const pel = new T.Mesh(new T.CapsuleGeometry(0.14, 0.04, 4, 10), pants); pel.scale.set(1.25, 0.8, 0.8); pel.position.y = 0.0; torso.add(pel);
    const neck = new T.Mesh(new T.CylinderGeometry(0.05, 0.055, 0.1, 10), skin); neck.position.y = 0.62; torso.add(neck);
    const head = new T.Group(); head.position.y = 0.64; torso.add(head);
    const hd = new T.Mesh(new T.SphereGeometry(0.115, 20, 16), skin); hd.scale.set(0.92, 1.08, 1); hd.position.y = 0.11; hd.castShadow = true; head.add(hd);
    const cap = new T.Mesh(new T.SphereGeometry(0.125, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); cap.position.y = 0.125; cap.rotation.x = -0.25; cap.scale.set(1.0, 1.0, 1.05); head.add(cap);
    if (c.longHair) { const lh = new T.Mesh(new T.CapsuleGeometry(0.115, 0.2, 4, 10), hair); lh.scale.set(1.0, 1, 0.7); lh.position.set(0, 0.06, -0.075); head.add(lh); }
    if (c.bun) { const b = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), hair); b.position.set(0, 0.25, -0.08); head.add(b); }
    [-0.04, 0.04].forEach(x => { const e = new T.Mesh(new T.SphereGeometry(0.012, 8, 6), M.black); e.position.set(x, 0.12, 0.108); head.add(e); });
    const nose = new T.Mesh(new T.SphereGeometry(0.014, 8, 6), skin); nose.position.set(0, 0.095, 0.118); head.add(nose);
    if (c.glasses) { [-0.045, 0.045].forEach(x => { const r = new T.Mesh(new T.TorusGeometry(0.026, 0.004, 6, 14), M.black); r.position.set(x, 0.12, 0.112); head.add(r); }); }
    if (c.headset) { const hs = new T.Mesh(new T.TorusGeometry(0.125, 0.012, 6, 20, Math.PI), mat('#2b2e34', .4)); hs.position.y = 0.115; hs.rotation.z = 0; head.add(hs); const mic = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 0.1, 6), M.black); mic.position.set(0.12, 0.06, 0.05); mic.rotation.z = 1.2; head.add(mic); const mc = new T.Mesh(new T.SphereGeometry(0.014, 8, 6), M.black); mc.position.set(0.07, 0.03, 0.08); head.add(mc); const ear = new T.Mesh(new T.SphereGeometry(0.03, 8, 8), mat('#2b2e34', .4)); ear.position.set(0.12, 0.1, 0); head.add(ear); }
    const armL = limb(torso, 0.2, 0.56, shirt, skin, 0.28, 0.045);   // +x
    const armR = limb(torso, -0.2, 0.56, shirt, skin, 0.28, 0.045);  // -x
    // legs
    const legs = [];
    [0.085, -0.085].forEach(x => {
      if (!sit) { const lg = new T.Mesh(new T.CapsuleGeometry(0.063, hipY - 0.2, 4, 8), pants); lg.position.set(x, hipY / 2 + 0.03, 0); lg.castShadow = true; body.add(lg); const shoe = new T.Mesh(new T.BoxGeometry(0.11, 0.06, 0.24), mat(c.shoe || '#222', .6)); shoe.position.set(x, 0.035, 0.05); shoe.castShadow = true; body.add(shoe); legs.push(lg, shoe); }
      else { const th = new T.Mesh(new T.CapsuleGeometry(0.068, 0.3, 4, 8), pants); th.rotation.x = Math.PI / 2; th.position.set(x, hipY, 0.22); th.castShadow = true; body.add(th); const sh = new T.Mesh(new T.CapsuleGeometry(0.058, hipY - 0.22, 4, 8), pants); sh.position.set(x, hipY / 2 - 0.0, 0.43); sh.castShadow = true; body.add(sh); const shoe = new T.Mesh(new T.BoxGeometry(0.11, 0.06, 0.24), mat(c.shoe || '#222', .6)); shoe.position.set(x, 0.035, 0.5); body.add(shoe); legs.push(th, sh, shoe); }
    });
    // props
    const holder = new T.Group(); armR.fo.add(holder); holder.position.y = -0.3;
    let cup = null, phone = null, phoneTex = null;
    if (c.cup) { cup = new T.Group(); const cb = new T.Mesh(new T.CylinderGeometry(0.036, 0.03, 0.085, 14), M.white); cup.add(cb); const co = new T.Mesh(new T.CylinderGeometry(0.031, 0.031, 0.004, 14), mat('#3b2418', .4)); co.position.y = 0.04; cup.add(co); const hl = new T.Mesh(new T.TorusGeometry(0.02, 0.005, 6, 10), M.white); hl.position.set(0.04, 0, 0); cup.add(hl); cup.position.set(0, -0.01, 0.0); holder.add(cup); }
    if (c.phone) {
      phoneTex = VO.ctex(64, 256, (gc, w, h) => { gc.fillStyle = '#f3f6fb'; gc.fillRect(0, 0, w, h); const r = VO.rngMaker(3); for (let i = 0; i < 14; i++) { gc.fillStyle = i % 3 === 0 ? '#9fc2e8' : '#d2d8e2'; gc.fillRect(4, 4 + i * 18, 56, 14); if (i % 3 === 0) { gc.fillStyle = '#e08a3c'; gc.fillRect(8, 8 + i * 18, 14, 6); } } }, 1, 0.5);
      phone = new T.Group(); const pb = new T.Mesh(new T.BoxGeometry(0.075, 0.15, 0.01), M.black); phone.add(pb);
      const sc = new T.Mesh(new T.PlaneGeometry(0.066, 0.138), new T.MeshBasicMaterial({ map: phoneTex, toneMapped: false })); sc.position.z = 0.0056; phone.add(sc);
      phone.rotation.set(-0.5, Math.PI, 0, 'YXZ'); phone.position.set(0, -0.03, -0.04); holder.add(phone);
    }
    const pick = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, sit ? 1.5 : 1.95, 10), new T.MeshBasicMaterial({ visible: false })); pick.position.y = sit ? 0.75 : 0.97; g.add(pick);
    const ring = new T.Mesh(new T.RingGeometry(0.42, 0.52, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, toneMapped: false, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.visible = false; g.add(ring);
    return { group: g, body, torso, head, armL, armR, holder, cup, phone, phoneTex, pick, ring, sit, hipY, legs, shirt };
  }

  /* ---------- label sprite ---------- */
  function labelSprite(p) {
    const cv = document.createElement('canvas'); cv.width = 720; cv.height = 220; const g = cv.getContext('2d');
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 16; g.shadowOffsetY = 4;
    g.fillStyle = 'rgba(255,255,255,.96)'; rr(14, 10, 692, 186, 36); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = COLORS[p.company]; rr(14, 10, 22, 186, 11); g.fill();
    g.fillStyle = '#1d2230'; g.font = '700 62px Inter, "Segoe UI", Arial, sans-serif'; g.textBaseline = 'alphabetic'; g.fillText(p.name, 62, 78);
    g.fillStyle = '#5b6378'; g.font = '500 40px Inter, "Segoe UI", Arial, sans-serif'; g.fillText(p.role, 62, 126);
    g.fillStyle = COLORS[p.company]; g.font = '700 34px Inter, "Segoe UI", Arial, sans-serif'; g.fillText(CNAME[p.company].replace(' · all companies', ''), 62, 172);
    g.fillStyle = STATE[p.state].color; g.beginPath(); g.arc(660, 52, 17, 0, 7); g.fill();
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.scale.set(1.5, 0.46, 1); s.renderOrder = 10; return s;
  }

  /* ---------- roster ---------- */
  const S = VO.seats, PI = Math.PI;
  const P = [
    { id: 'karma', name: 'Karma', role: 'Receptionist & Office Manager', company: 'fd', state: 'working', task: 'Greeting visitors and routing requests to the right team.', cfg: { sit: 1, shirt: '#b0884f', jacket: '#2b2e34', tie: '#c0732f', skin: 1, longHair: 1, hair: '#2a1b14', headset: 1 }, pos: { x: -7.6, z: 3.4 - 0.72, yaw: PI }, always: true, anim: 'type', ai: true },
    { id: 'mona', name: 'Mona Adel', role: 'Finance Manager', company: 'bd', state: 'working', task: 'Reviewing the month-end close checklist.', cfg: { sit: 1, shirt: '#e9edf5', jacket: '#25324a', tie: '#2f6fb5', skin: 1, longHair: 1, hair: '#2a1b14', glasses: 1 }, seat: 'bdM', anim: 'type' },
    { id: 'karim', name: 'Karim Samy', role: 'Tax Specialist', company: 'bd', state: 'done', task: 'Finished the VAT return draft. Waiting for the next assignment.', cfg: { sit: 1, shirt: '#7fa3c9', skin: 0, hair: '#1b1b1b', phone: 1 }, seat: 'bdR1L', anim: 'phone' },
    { id: 'nour', name: 'Nour Hassan', role: 'HR Officer', company: 'bd', state: 'done', task: 'Attendance report sent. Chatting with a colleague.', cfg: { sit: 0, shirt: '#d9a7a0', pants: '#3b3f4a', skin: 0, longHair: 1, hair: '#4a2d1c' }, pos: { x: -1.0, z: 6.6, yaw: PI / 2 }, anim: 'talk', talk: 'A' },
    { id: 'youssef', name: 'Youssef Ibrahim', role: 'Accountant', company: 'bd', state: 'break', task: 'Coffee break at the buffet.', cfg: { sit: 0, shirt: '#8aa0b8', pants: '#3a3f4a', skin: 2, hair: '#1b1410', cup: 1 }, pos: { x: 6.9, z: -4.85, yaw: PI }, anim: 'sip' },
    { id: 'omar', name: 'Omar Fathy', role: 'Operations Manager', company: 'pe', state: 'working', task: 'Planning this week\'s client deliveries.', cfg: { sit: 1, shirt: '#f1e8dc', jacket: '#4a3526', tie: '#c0732f', skin: 2, hair: '#17120e', glasses: 1 }, seat: 'peM', anim: 'type' },
    { id: 'salma', name: 'Salma Reda', role: 'Marketing Specialist', company: 'pe', state: 'working', task: 'Writing the campaign brief for next month.', cfg: { sit: 1, shirt: '#c98b5e', skin: 1, longHair: 1, hair: '#241812' }, seat: 'peR1L', anim: 'type' },
    { id: 'tamer', name: 'Tamer Wael', role: 'Project Coordinator', company: 'pe', state: 'waiting', task: 'Waiting outside the meeting room for the 12:00 client call.', cfg: { sit: 0, shirt: '#6a7f98', pants: '#2a2f3a', skin: 0, hair: '#201812' }, pos: { x: 3.25, z: 5.7, yaw: PI / 2 }, anim: 'wait' },
    { id: 'heba', name: 'Heba Nabil', role: 'Support Agent', company: 'pe', state: 'break', task: 'Tea break in the rest area.', cfg: { sit: 1, sofa: 1, shirt: '#8aa88e', skin: 1, bun: 1, hair: '#2b1a12', cup: 1 }, pos: { x: 1.4, z: 1.75, yaw: 0 }, anim: 'sip' },
    { id: 'layla', name: 'Layla Mostafa', role: 'Product Manager', company: 'ba', state: 'working', task: 'Prioritising features for the next Balado release.', cfg: { sit: 1, shirt: '#e6efe9', jacket: '#245e4b', tie: '#2e8b6e', skin: 0, longHair: 1, hair: '#5a3a22' }, seat: 'baM', anim: 'type' },
    { id: 'rana', name: 'Rana Gamal', role: 'Content Writer', company: 'ba', state: 'done', task: 'Submitted this week\'s content for review. Chatting with a colleague.', cfg: { sit: 0, shirt: '#9fc4b2', pants: '#3b3f4a', skin: 1, bun: 1, hair: '#26180f' }, pos: { x: 0.1, z: 6.6, yaw: -PI / 2 }, anim: 'talk', talk: 'B' },
    { id: 'adam', name: 'Adam Saeed', role: 'Content Editor', company: 'ba', state: 'waiting', task: 'Waiting at reception to be seen by Karma.', cfg: { sit: 0, shirt: '#4e6c80', pants: '#2a2f3a', skin: 2, hair: '#17120e' }, pos: { x: -4.9, z: 5.5, yaw: -2.37 }, anim: 'wait' },
  ];
  P.forEach((p, i) => {
    if (p.seat) p.pos = { x: S[p.seat].x, z: S[p.seat].z, yaw: S[p.seat].yaw + PI };
    else if (p.id === 'karma') p.pos = { x: -7.6, z: 3.4 - 0.72, yaw: 0 };
    else p.pos = { x: p.pos.x, z: p.pos.z, yaw: p.pos.yaw };
    p.rig = buildPerson(p.cfg);
    p.group = p.rig.group; p.group.position.set(p.pos.x, 0, p.pos.z); p.group.rotation.y = p.pos.yaw;
    if (p.cfg.sofa) p.group.position.y = 0;
    I.add(p.group);
    p.label = labelSprite(p); p.label.center.set(0.5, 0); p.label.position.y = (p.cfg.sit ? 1.52 : 1.95); p.group.add(p.label);
    p.phase = i * 1.7; p.rig.pick.userData.person = p;
    if (!p.cfg.sit) VO.collider(p.pos.x, p.pos.z, 0.5, 0.5);
    p.visible = true;
  });
  // a desk pair of lit screens for occupied desks is baked into desks. done.
  VO.people = P;

  /* ---------- conversations (Egyptian Arabic) ---------- */
  VO.convos = [
    { topic: 'الكورة', lines: [
      ['A', 'شفتي ماتش إمبارح؟'],
      ['B', 'طبعًا شفته! آخر عشر دقايق كانت أعصاب.'],
      ['A', 'والحكم ده عايز يتعمله حاجة والله.'],
      ['B', 'هههه كل مرة نفس الكلام. إنتي هتتفرجي على الماتش الجاي فين؟'],
      ['A', 'عند أخويا، هو اللي معاه الاشتراك.'] ] },
    { topic: 'المواصلات', lines: [
      ['B', 'جيتي منين النهاردة؟ أنا علقت ساعة ونص على الدائري.'],
      ['A', 'يا ساتر! أنا نزلت من البيت ٦:٤٠ وسبقت الزحمة بالعافية.'],
      ['B', 'مفيش حاجة اسمها طريق فاضي في القاهرة.'],
      ['A', 'أنا بقيت أسمع بودكاست في الطريق بدل ما أتعصب.'],
      ['B', 'فكرة حلوة، ابعتيلي اسم حاجة كويسة.'] ] },
    { topic: 'الغدا', lines: [
      ['A', 'هنتغدى إيه النهاردة؟ أنا جعانة من الساعة عشرة.'],
      ['B', 'فيه محل كشري جديد جنب البنك، بيقولوا حلو.'],
      ['A', 'لا يا ستي، أنا بحاول أقلل النشويات.'],
      ['B', 'طب سلطة وفراخ مشوية وخلاص؟'],
      ['A', 'تمام، وبعدين نشرب شاي بالنعناع.'] ] },
    { topic: 'الشغل', lines: [
      ['B', 'خلصتي تقرير الحضور؟'],
      ['A', 'خلصته وبعتّه لأستاذة منى من ساعة.'],
      ['B', 'الحمد لله. أنا خلصت نصوص الأسبوع ومستنية موافقة أستاذة ليلى.'],
      ['A', 'إن شاء الله تعدي من أول مرة.'],
      ['B', 'يارب، مش ناقصة تعديلات النهاردة هههه.'] ] },
    { topic: 'الويكند', lines: [
      ['A', 'إجازة الجمعة هتعملي إيه؟'],
      ['B', 'غدا عند حماتي، وبعدها ناخد العيال الحديقة.'],
      ['A', 'ربنا يخليهم. أنا هنام للضهر وبعدين يمكن نسافر الساحل لو الجو حلو.'],
      ['B', 'الساحل في ديسمبر؟ شجاعة!'],
      ['A', 'هههه الجاكيت جاهز.'] ] },
    { topic: 'الجو', lines: [
      ['B', 'البرد جه فجأة النهاردة!'],
      ['A', 'أنا لابسة جاكيت من الصبح ولسه سقعانة.'],
      ['B', 'تعالي نعمل شاي بالنعناع قبل ما نرجع.'],
      ['A', 'يلا، وهاتي معاكي بسكوت لو فيه.'] ] },
  ];
  VO.talkState = { idx: 0, line: 0, t: 0, lineDur: 3.6 };

  /* ---------- animation ---------- */
  const sm = x => x * x * (3 - 2 * x), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const bump = (u, a, b, c, d) => u < a || u > d ? 0 : u < b ? sm((u - a) / (b - a)) : u < c ? 1 : sm(1 - (u - c) / (d - c));
  function setArm(a, u, f, abd) { a.up.rotation.x = u; a.fo.rotation.x = f; a.up.rotation.z = abd || 0; }
  function animate(p, t, camPos, dt) {
    const r = p.rig, tt = t + p.phase, a = p.anim;
    r.torso.rotation.set(0, 0, 0); r.head.rotation.set(0, 0, 0);
    const breath = Math.sin(tt * 1.6) * 0.004; r.torso.scale.set(1, 1 + breath, 1);
    let headYaw = 0, headPitch = 0;
    if (a === 'type') {
      const f1 = Math.sin(tt * 11) * 0.05, f2 = Math.sin(tt * 9 + 1) * 0.05;
      setArm(r.armL, -0.45 + f1 * 0.6, -0.8 - f1 * 1.5, 0.07); setArm(r.armR, -0.45 + f2 * 0.6, -0.8 - f2 * 1.5, -0.07);
      const glance = bump((tt % 9) / 9, 0.55, 0.6, 0.7, 0.75); headYaw = glance * 0.5; headPitch = 0.12 + Math.sin(tt * 0.8) * 0.03;
      if (p.id === 'karma') { const wave = bump((tt % 14) / 14, 0.5, 0.54, 0.62, 0.66); if (wave > 0.01) { setArm(r.armR, -2.5 + Math.sin(tt * 9) * 0.25 * wave, -0.5, -0.5); headYaw = 0.0; headPitch = 0; } }
      r.torso.rotation.x = 0.05;
    } else if (a === 'phone') {
      setArm(r.armR, -0.7, -1.2 + Math.sin(tt * 2) * 0.03, -0.1); setArm(r.armL, -0.15, -0.7, 0.12);
      headPitch = 0.42 + Math.sin(tt * 0.7) * 0.03; headYaw = Math.sin(tt * 0.4) * 0.1;
      if (r.phoneTex) { r.phoneTex.offset.y = (tt * 0.12) % 1; }
      r.torso.rotation.x = 0.16; r.body.position.x = Math.sin(tt * 0.5) * 0.004;
      r.legs.forEach((l, i) => { if (i === 2 || i === 5) l.position.z = 0.5 + Math.sin(tt * 3) * 0.0; });
    } else if (a === 'sip') {
      const cyc = 8, u = ((tt % cyc) / cyc), s = bump(u, 0.35, 0.5, 0.62, 0.78);
      const rest = [-0.4, -1.25], sipP = [-0.95, -2.0];
      setArm(r.armR, rest[0] + (sipP[0] - rest[0]) * s, rest[1] + (sipP[1] - rest[1]) * s, -0.1);
      setArm(r.armL, p.cfg.sit ? -0.3 : 0.05, p.cfg.sit ? -1.0 : -0.5, 0.1);
      headPitch = -0.28 * s + 0.1 * (1 - s); const look = Math.sin(tt * 0.45); headYaw = look * 0.5 * (1 - s);
      r.torso.rotation.x = p.cfg.sit ? -0.12 : 0.02; r.body.position.y = 0;
    } else if (a === 'wait') {
      const watch = bump(((tt + 3) % 11) / 11, 0.5, 0.55, 0.68, 0.74), look = Math.sin(tt * 0.5);
      setArm(r.armR, 0.05 + Math.sin(tt * 1.2) * 0.04, -0.15, -0.08);
      setArm(r.armL, 0.05 + (-0.8 - 0.05) * watch, -0.2 + (-1.7 + 0.2) * watch, 0.08);
      headYaw = look * 0.55 * (1 - watch); headPitch = watch * 0.35;
      r.body.rotation.z = Math.sin(tt * 0.7) * 0.025; r.body.position.x = Math.sin(tt * 0.7) * 0.012;
      const tap = Math.max(0, Math.sin(tt * 4)) * (Math.sin(tt * 0.3) > 0.4 ? 1 : 0);
      if (r.legs[1]) r.legs[1].rotation.x = -tap * 0.2;
    } else if (a === 'talk') {
      const ts = VO.talkState, cur = VO.convos[ts.idx].lines[ts.line], speaking = cur && cur[0] === p.talk;
      const g1 = Math.sin(tt * 3.3) * 0.5 + Math.sin(tt * 5.1) * 0.3;
      if (speaking) { setArm(r.armR, -0.7 + g1 * 0.25, -1.1 + g1 * 0.3, -0.25); setArm(r.armL, -0.35 + g1 * 0.1, -0.9, 0.15); headPitch = Math.sin(tt * 6) * 0.04; headYaw = Math.sin(tt * 1.3) * 0.1; }
      else { setArm(r.armR, 0.05, -0.25, -0.1); setArm(r.armL, 0.05, -0.25, 0.1); const nod = bump(((tt * 0.7) % 3) / 3, 0.1, 0.18, 0.25, 0.33); headPitch = nod * 0.18; headYaw = Math.sin(tt * 0.4) * 0.1; }
      r.body.rotation.z = Math.sin(tt * 0.8) * 0.02;
    }
    // head attends to the camera when it is close
    const wp = p.group.getWorldPosition(new T.Vector3()); const dx = camPos.x - wp.x, dz = camPos.z - wp.z, d = Math.hypot(dx, dz);
    if (d < 4.2 && a !== 'phone' && a !== 'talk') { let ang = Math.atan2(dx, dz) - p.group.rotation.y; ang = Math.atan2(Math.sin(ang), Math.cos(ang)); const w = clamp((4.2 - d) / 2, 0, 1) * (a === 'type' ? 0.5 : 1); headYaw += (clamp(ang, -1.0, 1.0) - headYaw) * w; }
    r.head.rotation.y += (headYaw - r.head.rotation.y) * 1; r.head.rotation.x = headPitch;
    if (r.cup) r.cup.rotation.x = -(r.armR.up.rotation.x + r.armR.fo.rotation.x);
    if (r.phone) r.holder.rotation.x = -(r.armR.up.rotation.x + r.armR.fo.rotation.x);
  }
  VO.animatePeople = function (t, camPos, dt) {
    const ts = VO.talkState; ts.t += dt;
    if (ts.t > ts.lineDur) { ts.t = 0; ts.line++; if (ts.line >= VO.convos[ts.idx].lines.length) { ts.line = 0; ts.idx = (ts.idx + 1) % VO.convos.length; ts.t = -2.2; } }
    P.forEach(p => { if (p.visible) animate(p, t, camPos, dt); });
  };
  VO.setHours = function (hour) {
    const open = hour >= 9 && hour < 17;
    P.forEach(p => { p.visible = p.always || open; p.group.visible = p.visible; });
    return open;
  };
})(window.VO);
