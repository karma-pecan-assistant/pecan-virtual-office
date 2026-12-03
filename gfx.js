/* Graphics upgrade: HDRI IBL, ambientCG PBR (CC0), Poly Haven models (CC0), GTAO + bloom */
import * as THREE from 'three';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

export function upgrade({renderer, scene, camera, quality}) {
  /* per-office HDRI image-based lighting; PMREM results are cached by url */
  const envCache = new Map(); const rgbe = new RGBELoader(); let envToken = 0;
  function setEnv(url, intensity) {
    const tok = ++envToken;
    const apply = t => { if (tok !== envToken) return; scene.environment = t; scene.environmentIntensity = intensity };
    if (envCache.has(url)) { apply(envCache.get(url)); return Promise.resolve() }
    return new Promise(res => rgbe.load(url, tex => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
      envCache.set(url, t); apply(t); res();
    }, undefined, () => res()));
  }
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
    setEnv,
    setQuality(q) { quality = q; if (q !== 'low' && !composer) build() },
    toggle() { quality = quality === 'low' ? 'high' : 'low'; if (quality !== 'low' && !composer) build(); try { localStorage.setItem('vo-q', quality) } catch (e) {} return quality; },
    get quality() { return quality; }
  };
}
