/* Graphics upgrade: HDRI IBL, ambientCG PBR (CC0), Poly Haven models (CC0), GTAO + bloom */
import * as THREE from 'three';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

export function upgrade({renderer, scene, camera, M, office}) {
  const Q = new URLSearchParams(location.search);
  let quality = Q.get('q') || (()=>{try{return localStorage.getItem('vo-q')}catch(e){return null}})() || 'high';
  const tl = new THREE.TextureLoader();
  const T = (n, k, srgb) => { const t = tl.load(`assets/tex/${n}_${k}.jpg`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const tileOf = new Map();
  function pbr(m, name, tile, tint, rough) {
    m.map = T(name, 'c', true); m.normalMap = T(name, 'n'); m.roughnessMap = T(name, 'r');
    m.normalScale = new THREE.Vector2(.8, .8); m.roughness = rough ?? 1; m.metalness = 0; m.color.set(tint || '#ffffff'); m.needsUpdate = true; tileOf.set(m, tile);
  }
  pbr(M.floor, 'Concrete034', 2.6, '#e4e1db', .55); M.floor.normalScale.set(.12,.12);
  pbr(M.wood, 'WoodFloor040', 1.3, '#f0e2cf', .9);
  pbr(M.wall, 'PaintedPlaster017', 2.4, '#f2eee8', .95);
  pbr(M.white, 'PaintedPlaster017', 1.6, '#f6f4f0', .8);
  pbr(M.rug, 'Carpet016', 1.2, '#aeb9c2', 1);
  M.glass.metalness = 0; M.glass.roughness = .02; M.glass.opacity = .14; M.glass.envMapIntensity = 2.5;
  function fixUV(mesh) {
    const g = mesh.geometry; if (g.type !== 'BoxGeometry' || g.userData.uv) return; const ts = tileOf.get(mesh.material); if (!ts) return;
    const {width: w, height: h, depth: d} = g.parameters, uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / ts, uv.getY(i) * dims[f][1] / ts); }
    uv.needsUpdate = true; g.userData.uv = 1;
  }
  office.traverse(o => { if (o.isMesh) fixUV(o); });

  /* HDRI */
  new RGBELoader().load('assets/photo_studio_loft_hall_1k.hdr', tex => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose(); scene.environmentIntensity = .8;
  });

  /* models */
  const gl = new GLTFLoader(); const names = ['sofa_02', 'modern_arm_chair_01', 'mid_century_lounge_chair', 'modern_coffee_table_01', 'potted_plant_02', 'potted_plant_04'];
  const models = {};
  Promise.all(names.map(n => new Promise(res => gl.load(`assets/models/${n}.gltf`, g => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(m => { if (m.alphaMap || (m.map && m.transparent)) { m.alphaTest = .45; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide; } }); } });
    models[n] = g.scene; res();
  }, undefined, () => res())))).then(() => {
    const place = (n, x, z, ry, o) => { const src = models[n]; if (!src) return null; const m = src.clone(true); const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const s = o.w ? o.w / sz.x : o.h / sz.y; const w = new THREE.Group(); m.position.set(-c.x, -b.min.y, -c.z); w.add(m); w.scale.setScalar(s); w.position.set(x, 0, z); w.rotation.y = ry; office.add(w); return w; };
    // hide box sofas
    office.traverse(o => { if (o.isMesh && o.material === M.sofa) o.visible = false; });
    place('sofa_02', -12.25, 4.6, Math.PI / 2, {w: 2.2});
    place('mid_century_lounge_chair', -8.95, 3.7, -Math.PI / 2, {w: .9}); place('modern_arm_chair_01', -8.95, 5.5, -Math.PI / 2, {w: .9});
    place('modern_coffee_table_01', -10.4, 4.6, Math.PI / 2, {w: 0.95});
    // plants: hide procedural, drop models
    office.children.slice().forEach(g => { if (g.userData && g.userData.plant) { g.visible = false; const k = (Math.round(g.position.x + g.position.z) & 1) ? 'potted_plant_02' : 'potted_plant_04'; place(k, g.position.x, g.position.z, g.position.x, {h: 1.0 + .5 * g.userData.s}); } });
  });

  /* post */
  let composer = null;
  function build() {
    const w = renderer.domElement.clientWidth || innerWidth, h = renderer.domElement.clientHeight || innerHeight;
    const rt = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, samples: 4});
    composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, w, h);
    try { ao.updateGtaoMaterial({radius: .5, distanceExponent: 1.5, thickness: 1.2, scale: 1, samples: 12}); ao.blendIntensity = .9; } catch (e) {}
    const r0 = ao.render.bind(ao); let hid = [];
    ao.render = (...a) => { hid = []; scene.traverse(o => { if (o.visible && (o.isSprite || o.isPoints || (o.isMesh && o.material && !Array.isArray(o.material) && (o.material.transparent || o.material.isShaderMaterial)))) { o.visible = false; hid.push(o); } }); r0(...a); hid.forEach(o => o.visible = true); };
    composer.addPass(ao); composer.addPass(new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), .1, .5, 1.05)); composer.addPass(new OutputPass());
    composer.setSize(w, h);
  }
  if (quality !== 'low') { try { build(); } catch (e) { console.error('composer', e); composer = null; } }
  return {
    render() { if (composer && quality !== 'low') composer.render(); else renderer.render(scene, camera); },
    resize(w, h) { if (composer) composer.setSize(w, h); },
    toggle() { quality = quality === 'low' ? 'high' : 'low'; if (quality !== 'low' && !composer) build(); try { localStorage.setItem('vo-q', quality) } catch (e) {} return quality; },
    get quality() { return quality; }
  };
}
