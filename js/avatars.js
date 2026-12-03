/* Pecan Virtual Office - realistic avatars (Ready Player Me sample + Mixamo "Michelle"), posed procedurally */
(function (VO) {
  const T = VO.T;
  const dec = b64 => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  const src = {};
  const SPEC = {
    karma: { k: 'mich', s: 1.0, tint: '#ffffff' },
    mona: { k: 'mich', s: 1.03, tint: '#e3dcff' },
    nour: { k: 'mich', s: 0.97, tint: '#ffe2d2' },
    rana: { k: 'mich', s: 0.95, tint: '#d8f2e4' },
    karim: { k: 'rpm', s: 0.98, skin: '#ffffff', top: '#7fa3c9', bottom: '#3b4252', hair: '#2a2a2a', beard: 0 },
    youssef: { k: 'rpm', s: 0.96, skin: '#d9a982', top: '#9fb0c3', bottom: '#2f3440', hair: '#1c1c1c', beard: 1 },
    omar: { k: 'rpm', s: 1.0, skin: '#c58f6a', top: '#e8e0d2', bottom: '#33302c', hair: '#201a16', beard: 1 },
    sherif: { k: 'rpm', s: 0.93, skin: '#f0cdb0', top: '#c98b5e', bottom: '#3b4252', hair: '#4a3626', beard: 0 },
    tamer: { k: 'rpm', s: 1.02, skin: '#f3d6bc', top: '#5f7e9f', bottom: '#2a2f3a', hair: '#3a2c20', beard: 0 },
    hassan: { k: 'rpm', s: 0.97, skin: '#c99a76', top: '#8ea88f', bottom: '#3d4150', hair: '#1a1410', beard: 1 },
    tarek: { k: 'rpm', s: 1.0, skin: '#e4b996', top: '#dfe8e2', bottom: '#2e3b34', hair: '#2b2018', beard: 0 },
    adam: { k: 'rpm', s: 0.99, skin: '#b98660', top: '#4e6c80', bottom: '#2a2f3a', hair: '#151110', beard: 1 },
  };
  const FORCE_BEARD = {};
  const v = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), e1 = new T.Euler();

  function loadSources() {
    const loader = new T.GLTFLoader();
    return Promise.all(Object.keys(window.VO_GLB || {}).map(k => new Promise((res, rej) => loader.parse(dec(window.VO_GLB[k]), '', g => { src[k === 'michelle' ? 'mich' : k] = g; res(); }, rej))));
  }

  function build(p) {
    const sp = SPEC[p.id]; if (!sp || !src[sp.k]) return null;
    const root = T.SkeletonUtils.clone(src[sp.k].scene);
    const wrap = new T.Group(); wrap.add(root);
    const bones = {}; root.traverse(o => { if (o.isBone) bones[o.name.replace('mixamorig', '')] = o; });
    const rest = {}; Object.keys(bones).forEach(n => rest[n] = bones[n].quaternion.clone());
    const restHipY = bones.Hips.position.y * (sp.k === 'mich' ? 0.01 : 1); // placeholder, measured below
    root.updateMatrixWorld(true);
    const hipWorld = new T.Vector3(); bones.Hips.getWorldPosition(hipWorld);
    // materials: clone so tints are per person
    const heads = [];
    root.traverse(o => {
      if (!(o.isMesh || o.isSkinnedMesh)) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const nm = mats.map(m => { const c = m.clone(); c.envMapIntensity = 0; if (c.metalness != null) c.metalness = Math.min(c.metalness, 0.1); if (c.roughness != null) c.roughness = Math.max(c.roughness, 0.6); const n = c.name || '';
        if (sp.k === 'mich') c.color.set(sp.tint);
        else { if (n === 'Wolf3D_Skin') c.color.set(sp.skin); if (n === 'Wolf3D_Outfit_Top') c.color.set(sp.top); if (n === 'Wolf3D_Outfit_Bottom') c.color.set(sp.bottom); if (n === 'Wolf3D_Headwear') c.color.set(sp.hair); if (n === 'Wolf3D_Beard') c.color.set(sp.hair); }
        return c; });
      o.material = Array.isArray(o.material) ? nm : nm[0];
      if (sp.k === 'rpm' && o.name === 'Wolf3D_Beard') o.visible = !!sp.beard;
      if (o.morphTargetDictionary) heads.push(o);
    });
    root.scale.setScalar(sp.s);
    const seatHip = p.cfg.sit ? (p.cfg.sofa ? 0.5 : 0.56) : 0;
    const hipRest = hipWorld.y; // in model units (scale 1)
    root.position.set(0, p.cfg.sit ? seatHip - sp.s * hipRest : 0, p.cfg.sit ? -0.04 : 0);
    if (!p.cfg.sit) root.position.y = -0.0;
    p.group.add(wrap);
    // props
    const cup = p.cfg.cup ? p.rig.cup && cupMesh() : null; const phone = p.cfg.phone ? phoneMesh(p.rig.phoneTex) : null;
    if (cup) p.group.add(cup); if (phone) p.group.add(phone);
    p.rig.body.visible = false; p.rig.cup && (p.rig.cup.visible = false); p.rig.phone && (p.rig.phone.visible = false);
    return { sp, root, wrap, bones, rest, heads, cup, phone, blink: Math.random() * 4 };
  }
  function cupMesh() { const g = new T.Group(); const cb = new T.Mesh(new T.CylinderGeometry(0.036, 0.03, 0.085, 14), VO.M.white); cb.castShadow = true; g.add(cb); const co = new T.Mesh(new T.CylinderGeometry(0.031, 0.031, 0.004, 14), VO.mat('#3b2418', .4)); co.position.y = 0.04; g.add(co); const hl = new T.Mesh(new T.TorusGeometry(0.02, 0.005, 6, 10), VO.M.white); hl.position.set(0.04, 0, 0); g.add(hl); return g; }
  function phoneMesh(tex) { const g = new T.Group(); const pb = new T.Mesh(new T.BoxGeometry(0.075, 0.15, 0.01), VO.M.black); g.add(pb); const sc = new T.Mesh(new T.PlaneGeometry(0.066, 0.138), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); sc.position.z = 0.0056; g.add(sc); return g; }

  // turn bone so that the vector to its child points along dirModel (model space of the person)
  function aim(av, bn, cn, dir) {
    const b = av.bones[bn], c = av.bones[cn]; if (!b || !c) return;
    b.quaternion.copy(av.rest[bn]); b.updateMatrixWorld(true);
    const bp = v.setFromMatrixPosition(b.matrixWorld).clone(), cp = new T.Vector3().setFromMatrixPosition(c.matrixWorld);
    const cur = cp.sub(bp).normalize();
    const wq = av.wrap.getWorldQuaternion(new T.Quaternion());
    const D = dir.clone().normalize().applyQuaternion(wq);
    const d = new T.Quaternion().setFromUnitVectors(cur, D);
    const bw = b.getWorldQuaternion(new T.Quaternion());
    const pw = b.parent.getWorldQuaternion(new T.Quaternion());
    b.quaternion.copy(pw.invert().multiply(d.multiply(bw)));
    b.updateMatrixWorld(true);
  }
  // rotate a bone by a delta expressed in the person's frame
  function twist(av, bn, euler) {
    const b = av.bones[bn]; if (!b) return; b.quaternion.copy(av.rest[bn]); b.updateMatrixWorld(true);
    const wq = av.wrap.getWorldQuaternion(new T.Quaternion()); const dq = new T.Quaternion().setFromEuler(euler);
    const bw = b.getWorldQuaternion(new T.Quaternion()); const pw = b.parent.getWorldQuaternion(new T.Quaternion());
    const nw = wq.clone().multiply(dq).multiply(wq.clone().invert()).multiply(bw);
    b.quaternion.copy(pw.invert().multiply(nw)); b.updateMatrixWorld(true);
  }
  const armDir = (a, side) => new T.Vector3(0, -1, 0).applyEuler(e1.set(a.up.rotation.x, 0, a.up.rotation.z, 'XYZ')).clone();
  const foreDir = a => new T.Vector3(0, -1, 0).applyEuler(e1.set(a.up.rotation.x + a.fo.rotation.x, 0, a.up.rotation.z, 'XYZ')).clone();

  VO.poseAvatar = function (p, t, dt) {
    const av = p.av; if (!av) return; const r = p.rig;
    av.wrap.updateWorldMatrix(true, true);
    // torso & head
    const lean = r.torso.rotation.x + (p.cfg.sit ? 0.02 : 0);
    twist(av, 'Spine', new T.Euler(lean * 0.5, 0, r.body.rotation.z * 1.5));
    twist(av, 'Spine1', new T.Euler(lean * 0.3, 0, 0));
    if (av.bones.Neck) twist(av, 'Neck', new T.Euler(r.head.rotation.x * 0.35, r.head.rotation.y * 0.4, 0));
    twist(av, 'Head', new T.Euler(r.head.rotation.x * 0.65, r.head.rotation.y * 0.6, 0));
    // arms
    aim(av, 'LeftArm', 'LeftForeArm', armDir(r.armL)); aim(av, 'LeftForeArm', 'LeftHand', foreDir(r.armL));
    aim(av, 'RightArm', 'RightForeArm', armDir(r.armR)); aim(av, 'RightForeArm', 'RightHand', foreDir(r.armR));
    // legs
    if (p.cfg.sit) {
      [['Left', 1], ['Right', -1]].forEach(([s, k]) => { aim(av, s + 'UpLeg', s + 'Leg', new T.Vector3(k * 0.07, -0.04, 1)); aim(av, s + 'Leg', s + 'Foot', new T.Vector3(0, -1, 0.04)); aim(av, s + 'Foot', s + 'ToeBase', new T.Vector3(0, -0.2, 1)); });
    } else {
      const sway = r.body.position.x * 6; if (av.bones.Hips) { twist(av, 'Hips', new T.Euler(0, 0, -sway * 0.5)); }
    }
    // props at the right hand
    const hand = av.bones.RightHand;
    if (hand && (av.cup || av.phone)) {
      const wp = new T.Vector3().setFromMatrixPosition(hand.matrixWorld); const lp = p.group.worldToLocal(wp);
      if (av.cup) { av.cup.position.copy(lp).add(new T.Vector3(0, 0.015, 0.03)); av.cup.rotation.set(0, 0, 0); }
      if (av.phone) { av.phone.position.copy(lp).add(new T.Vector3(0, 0.05, 0.03)); av.phone.rotation.set(-0.55, Math.PI, 0, 'YXZ'); }
    }
    // face: blink, smile, speak
    av.blink -= dt; const speaking = p.anim === 'talk' && VO.convos[VO.talkState.idx].lines[VO.talkState.line] && VO.convos[VO.talkState.idx].lines[VO.talkState.line][0] === p.talk && VO.talkState.t >= 0;
    av.heads.forEach(h => { const d = h.morphTargetDictionary, inf = h.morphTargetInfluences; Object.keys(d).forEach(k => { const i = d[k]; if (/mouthOpen/i.test(k)) inf[i] = speaking ? 0.15 + Math.abs(Math.sin(t * 11 + p.phase)) * 0.35 : 0.02; else if (/mouthSmile/i.test(k)) inf[i] = speaking ? 0.35 : 0.22; else if (/blink|eyesClosed/i.test(k)) inf[i] = av.blink < 0.12 && av.blink > 0 ? 1 : 0; }); });
    if (av.blink < 0) av.blink = 2.5 + Math.random() * 3;
  };

  VO.avatarsPromise = loadSources().then(() => {
    VO.people.forEach(p => { try { p.av = build(p); } catch (e) { console.error('avatar', p.id, e); } if (p.av) { const hs = p.av.sp.s; p.label.position.y = (p.cfg.sit ? 1.6 : 2.02) * (p.av.sp.k === 'mich' ? 0.93 : 1.0); } });
    VO.avatarsReady = true;
  }).catch(e => console.error('avatars failed', e));
})(window.VO);
