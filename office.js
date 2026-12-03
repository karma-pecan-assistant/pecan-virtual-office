import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {CSS2DRenderer,CSS2DObject} from 'three/addons/renderers/CSS2DRenderer.js';
import {upgrade} from './gfx.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildWorld,modelEvents} from './world.js';
import {LAYOUTS} from './layouts/index.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>Math.round(x).toLocaleString('ar-EG');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FONT='"IBM Plex Sans Arabic", Tahoma, sans-serif';

/* ───────── renderer, camera, labels ───────── */
const host=$('scene');
const QS=new URLSearchParams(location.search);let savedQ=null;try{savedQ=localStorage.getItem('vo-q')}catch{}
const coarse=matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)||Math.min(innerWidth,innerHeight)<700;
const lowSpec=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4;
const renderer=new THREE.WebGLRenderer({antialias:!coarse,powerPreference:'high-performance'});
const soft=(()=>{try{const gl=renderer.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(x?String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)):'')}catch{return false}})();
/* quality preset: low = no post stack, pixel ratio 1, small shadow map (none on software GL), fewer props, half-size textures and HDRI */
/* software GL cannot run the high pipeline (post stack + GTAO allocate and render blank), so it always takes low */
let QUAL=soft?'low':(QS.get('q')||savedQ||((coarse||lowSpec)?'low':'high'));
const LOW=()=>QUAL==='low';
renderer.setPixelRatio(QUAL==='low'?Math.min(devicePixelRatio,soft?.75:1):Math.min(devicePixelRatio,1.75));
renderer.shadowMap.enabled=!(QUAL==='low'&&soft);renderer.shadowMap.type=QUAL==='low'?THREE.BasicShadowMap:THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);
const labels=new CSS2DRenderer();labels.domElement.className='labels';host.appendChild(labels.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(40,1,0.1,1200);
const HOME={pos:new THREE.Vector3(15,13.5,19),tgt:new THREE.Vector3(-0.8,0.4,-0.6)};
camera.position.copy(HOME.pos);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.copy(HOME.tgt);controls.enableDamping=true;controls.maxPolarAngle=1.42;controls.minDistance=2.5;controls.maxDistance=48;
controls.autoRotate=true;controls.autoRotateSpeed=.25;
let idleT=0;controls.addEventListener('start',()=>{controls.autoRotate=false;idleT=0});
function resize(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);labels.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();if(window.__gfx)window.__gfx.resize(w,h)}
new ResizeObserver(resize).observe(host);resize();

const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture;scene.environmentIntensity=.42;

/* ───────── sky, sun, city ───────── */
const skyU={top:{value:new THREE.Color()},mid:{value:new THREE.Color()},bot:{value:new THREE.Color()},sunDir:{value:new THREE.Vector3()},sunCol:{value:new THREE.Color()}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false,
 vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 top,mid,bot,sunDir,sunCol;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.?mix(mid,top,pow(smoothstep(0.,.55,h),.7)):mix(mid,bot,smoothstep(0.,-.12,h));float s=max(dot(vP,normalize(sunDir)),0.);c+=sunCol*(pow(s,900.)*2.+pow(s,24.)*.35);gl_FragColor=vec4(c,1.);}'}));
scene.add(sky);
const hemi=new THREE.HemisphereLight(0xffffff,0x333333,.6);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;
sun.shadow.mapSize.set(...(QUAL==='low'?[1024,1024]:[2048,2048]));Object.assign(sun.shadow.camera,{left:-18,right:18,top:14,bottom:-14,near:1,far:120});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
scene.add(sun,sun.target);
scene.fog=new THREE.FogExp2(0x000000,.0021);

function winTex(seed){const c=document.createElement('canvas');c.width=256;c.height=256;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,256,256);
 let s=seed*9301+49297;const R=()=>{s=(s*9301+49297)%233280;return s/233280};
 for(let y=2;y<256;y+=8){const band=R()<.25?.1:.55;for(let x=2;x<256;x+=8){if(R()<band){const w=R();g.fillStyle=w<.6?'#ffc880':w<.85?'#fff0d4':w<.95?'#9fd0ff':'#ff9a5a';g.globalAlpha=.3+R()*.7;g.fillRect(x,y,5,5)}}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
const cityMats=[0,1,2,3].map(i=>new THREE.MeshStandardMaterial({color:[0x39495a,0x2b3a4a,0x4a5766,0x24313f][i],roughness:.14,metalness:.92,envMapIntensity:1.1,emissive:0xffffff,emissiveMap:winTex(i+3),emissiveIntensity:.05}));
const roofMat=new THREE.MeshStandardMaterial({color:0x3a3d42,roughness:.8,metalness:.2});
const city=new THREE.Group();scene.add(city);const beacons=[];
{const tierGeo=(w,h,d)=>{const g=new THREE.BoxGeometry(w,h,d);const uv=g.attributes.uv;const pos=g.attributes.position,nrm=g.attributes.normal;const ox=Math.random(),oy=Math.random();
  for(let i=0;i<uv.count;i++){const nx=Math.abs(nrm.getX(i)),ny=Math.abs(nrm.getY(i));let u,v;if(ny>.5){u=pos.getX(i)/40;v=pos.getZ(i)/40}else if(nx>.5){u=pos.getZ(i)/32;v=pos.getY(i)/32}else{u=pos.getX(i)/32;v=pos.getY(i)/32}uv.setXY(i,u+ox,v+oy)}return g};
 let made=0,guard=0;
 const CITYN=QUAL==='low'?(soft?40:70):150;while(made<CITYN&&guard++<3000){const hero=made<5;const a=hero?-Math.PI*.78+made*.28:-Math.PI*.95+Math.random()*Math.PI*1.25,r=hero?48+made*7:80+Math.random()*380;const x=Math.cos(a)*r+8,z=Math.sin(a)*r-6;
  if(x<16&&z>-14)continue;let w=hero?18+Math.random()*8:6+Math.random()*16,d=hero?18+Math.random()*8:6+Math.random()*16,h=hero?110+Math.random()*60:15+Math.random()*(r<170?40:r<280?70:120);
  const mat=cityMats[Math.floor(Math.random()*4)];const grp=new THREE.Group();grp.position.set(x,-55,z);grp.rotation.y=Math.random()<.3?Math.random():0;
  const tiers=hero||h>60?3:Math.random()<.4?2:1;let y=0;let top=0;
  for(let t=0;t<tiers;t++){const th=t===tiers-1?h*(.34):h*(.66/(tiers>1?tiers-1:1))*(tiers>1?1:1.5);const m=new THREE.Mesh(tierGeo(w,th,d),mat);m.position.y=y+th/2;grp.add(m);y+=th;top=y;if(t<tiers-1){w*=.74;d*=.74}}
  const rb=new THREE.Mesh(new THREE.BoxGeometry(w*.5,3,d*.5),roofMat);rb.position.y=top+1.5;grp.add(rb);
  if(h>90){const an=new THREE.Mesh(new THREE.CylinderGeometry(.25,.4,14,6),roofMat);an.position.y=top+10;grp.add(an);
   const bl=new THREE.Mesh(new THREE.SphereGeometry(.9,8,6),new THREE.MeshBasicMaterial({color:0xff2a1a}));bl.position.y=top+17.5;bl.userData.ph=Math.random()*6;grp.add(bl);beacons.push(bl)}
  city.add(grp);made++}
 const lc=document.createElement('canvas');lc.width=lc.height=512;const lg=lc.getContext('2d');lg.fillStyle='#07080b';lg.fillRect(0,0,512,512);
 for(let i=0;i<5000;i++){lg.fillStyle=Math.random()<.8?'#ffb866':'#e8f0ff';lg.globalAlpha=Math.random();lg.fillRect(Math.random()*512,Math.random()*512,1.5,1.5)}
 const lt=new THREE.CanvasTexture(lc);lt.colorSpace=THREE.SRGBColorSpace;lt.wrapS=lt.wrapT=THREE.RepeatWrapping;lt.repeat.set(10,10);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshStandardMaterial({color:0x15171b,emissive:0xffffff,emissiveMap:lt,emissiveIntensity:.4,roughness:1}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-55;scene.add(ground);city.userData.ground=ground}

/* office geometry, materials and props now come from layouts/*.js through world.js */

const E=[
 {id:'noor',name:'نور',role:'السكرتارية والإيميلات',char:'Suzie',voice:'airy',hex:'#4f9c7a',pool:[['فرز إيميلات الصبح من الشركات التلاتة',0],['مسودة رد على استفسار مورد',1],['تجهيز أجندة اجتماع بكرة',0],['متابعة توقيع عقد مع عميل',1]]},
 {id:'karim',name:'كريم',role:'المحاسب: قيود Odoo',char:'Josh',voice:'rounded',hex:'#3b5f8f',pool:[['تسجيل ١٢ فاتورة مورد في Odoo',0],['قيد مصروفات من فويس نوت',1],['مطابقة كشف حساب البنك',0],['قيد إهلاك الشهر',1]]},
 {id:'laila',name:'ليلى',role:'الضرايب والالتزامات',char:'Martha',voice:'glassy',hex:'#a5523d',pool:[['مراجعة الفواتير الإلكترونية المرفوضة',0],['تجهيز إقرار القيمة المضافة',1],['مراجعة استمارات التأمينات',0],['تنبيه بموعد إقرار الخصم والإضافة',0]]},
 {id:'youssef',name:'يوسف',role:'التحصيل والمتابعة',char:'Joe',voice:'buttery',hex:'#8a7424',pool:[['تحديث أعمار الديون',0],['إيميل متابعة لعميل متأخر ٤٥ يوم',1],['مطابقة تحصيلات الأسبوع',0]]},
 {id:'hala',name:'هالة',role:'التقارير والتحليل',char:'Louise',voice:'airy',hex:'#6e4a6b',pool:[['ملخص الأداء الأسبوعي لكل شركة',0],['تقرير التدفق النقدي المتوقع',1],['مقارنة الموازنة بالفعلي',0]]}];
const byId=id=>E.find(e=>e.id===id);
/* بيانات الهيكل: مجموعات ← شركات/أقسام ← موظفين. عدّل هنا بس من غير ما تلمس كود المشهد. */
const SECRETARY={name:'كارما',role:'سكرتيرة على كل الشركات'};
const GROUPS=[
 {id:'bd',name:'بيوند داتا',depts:[{id:'bd-eg',name:'مصر',emps:['karim','laila']},{id:'bd-ae',name:'دبي / الإمارات',emps:['youssef']},{id:'bd-au',name:'أستراليا',emps:[]},{id:'bd-tv',name:'ThreatVerse',emps:[]},{id:'bd-pr',name:'Praesidium',emps:[]},{id:'bd-mx',name:'Maxyield Holding',emps:[]}]},
 {id:'itex',name:'آيتكس',depts:[{id:'itex-ii',name:'Information Intelligence',emps:['hala']},{id:'itex-ar',name:'آيتكس العربية',emps:[]},{id:'itex-mi',name:'مياه للزراعات',emps:[]},{id:'itex-ae',name:'آيتكس دبي',emps:[]}]},
 {id:'pecan',name:'بيكان',depts:[{id:'pecan',name:'بيكان',emps:['noor']}]}];
GROUPS.forEach(g=>g.depts.forEach(d=>d.emps.forEach(id=>{const e=byId(id);if(e){e.g=g.id;e.d=d.id}})));
const SEL={g:'bd',d:null};
let world=null,LAY=null,NAV=null,curG=null;
const AE=()=>E.filter(e=>e.g===curG);
const vis=e=>e.g===curG;
const roomDept=d=>{const r=(LAY&&LAY.rooms||[]).find(x=>x.hub===d.hub);return r?r.dept:null};
function applyOrg(){
 for(const e of E){const v=vis(e);if(e.root)e.root.visible=v;if(e.label)e.label.visible=v;if(e.tagEl)e.tagEl.style.display=v?'':'none';if(e.hit)e.hit.userData.off=!v}}
function drawOrg(){
 const g=GROUPS.find(x=>x.id===SEL.g);
 $('orgG').innerHTML=''+GROUPS.map(x=>`<button data-g="${x.id}" class="${SEL.g===x.id?'on':''}">${esc(x.name)}</button>`).join('');
 $('orgD').hidden=!g||g.depts.length<2;if($('dTog'))$('dTog').hidden=!g||g.depts.length<2;$('orgD').innerHTML=g?`<button data-d="" class="${SEL.d?'':'on'}">كل ${esc(g.name)}</button>`+g.depts.map(d=>`<button data-d="${d.id}" class="${SEL.d===d.id?'on':''}">${esc(d.name)}<small>${n(d.emps.length)}</small></button>`).join(''):''}
function setOrg(g,d){if(meeting)return;g=g||SEL.g;const changed=g!==SEL.g;SEL.g=g;SEL.d=d||null;
 const od=$('orgD');if(od)od.classList.remove('open');if($('dTog'))$('dTog').setAttribute('aria-expanded','false');
 drawOrg();
 if(changed){chatE=null;showView('vTeam');loadOffice(g);return}
 applyOrg();focusRoom(SEL.d);if(chatE&&!vis(chatE)){chatE=null;showView('vTeam')}render()}
/* a department is a place: fly to that room and light it, never hide anybody */
let HLm=null;
function ensureHL(){if(HLm)return HLm;
 const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
 HLm=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xffd489,transparent:true,opacity:.16,blending:THREE.AdditiveBlending,depthWrite:false}));
 HLm.visible=false;HLm.renderOrder=2;scene.add(HLm);return HLm}
function safeCam(p){const m=.5;const r=(LAY&&LAY.rooms||[]).find(x=>p.x>x.rect[0]-.6&&p.x<x.rect[2]+.6&&p.z>x.rect[1]-.6&&p.z<x.rect[3]+.6);
 if(r){p.x=Math.min(Math.max(p.x,r.rect[0]+m),r.rect[2]-m);p.z=Math.min(Math.max(p.z,r.rect[1]+m),r.rect[3]-m)}
 p.y=Math.min(Math.max(p.y,1.3),2.9);return p}
let prevCam=null;
function saveCam(){if(!prevCam)prevCam={p:camera.position.clone(),t:controls.target.clone()}}
function backToPrev(){if(prevCam){fly(prevCam.p,prevCam.t,1100);prevCam=null}else goHome()}
function focusEmp(e){if(!e||!e.desk||!e.root)return;saveCam();
 const r=(LAY&&LAY.rooms||[]).find(x=>x.hub===e.desk.hub);const zN=r?r.rect[1]:e.desk.z-2.6;
 const ex=e.root.position.x, cz=(e.chair&&e.chair.z)||e.desk.z+.72;
 const pos=safeCam(new THREE.Vector3(ex+1.35,1.58,zN+.55));
 fly(pos,new THREE.Vector3(ex,1.12,cz-.1),1200)}
function focusRoom(dept){
 const r=(LAY&&LAY.rooms||[]).find(x=>x.dept===dept);
 if(!r){if(HLm)HLm.visible=false;goHome();return}
 const h=ensureHL();const[x0,z0,x1,z1]=r.rect;
 h.position.set((x0+x1)/2,.03,(z0+z1)/2);h.scale.set(x1-x0-.3,z1-z0-.3,1);h.visible=true;
 saveCam();let cp=new THREE.Vector3(...r.cam.pos),ct=new THREE.Vector3(...r.cam.tgt);
 const asp=innerWidth/innerHeight;
 if(asp<1){ /* portrait: fit the zone's width to the narrow axis, and its depth including the floor name plate */
  const tv=Math.tan(camera.fov*Math.PI/360),zw=x1-x0+.8,zd=(z1-z0)+1.6;
  const d=Math.min(46,Math.max((zw/2)/(tv*asp),(zd/2)/tv)*1.06),el=1.0;
  ct=new THREE.Vector3((x0+x1)/2,.3,(z0+z1)/2+.2);cp=ct.clone().add(new THREE.Vector3(0,Math.sin(el)*d,Math.cos(el)*d))}
 fly(cp,ct,1500)}
function karmaList(){return GROUPS.map(g=>`<div class="kg">${esc(g.name)}</div>`+g.depts.map(d=>d.emps.map(id=>byId(id)).filter(Boolean).map(e=>`<button class="card" data-k="${e.id}"><div class="row"><span class="av" style="background:${e.hex}">${esc(e.name[0])}</span><div><div class="nm">${esc(e.name)}</div><div class="rl">${esc(d.name)} · ${esc(e.role)}</div></div></div></button>`).join('')).join('')).join('')}

/* routes: every seat in the layout carries its hub and the points from that hub to the seat */
const deskEntry=e=>({hub:e.desk.hub,pts:e.desk.pts,seat:e.chair});
const loungeEntry=s=>({hub:s.hub,pts:s.pts,seat:s,spot:s,ang:s.ang});
const meetEntry=i=>{const s=NAV.meet[i];return {hub:s.hub,pts:s.pts,seat:{x:s.x,z:s.z,ang:s.ang,top:s.top}}};
function route(e,dest){const H=NAV.hubs,ord=NAV.hubOrder;const p=e.loc.pts.slice(0,-1).reverse();p.push(H[e.loc.hub]);
 if(dest.hub!==e.loc.hub){const a=ord.indexOf(e.loc.hub),b=ord.indexOf(dest.hub),st=a<b?1:-1;for(let i=a+st;;i+=st){p.push(H[ord[i]]);if(i===b)break}}
 return p.concat(dest.pts)}

/* ───────── characters ───────── */
const ANIM={type:'typing',sit:'sitting-idle',talk:'sitting-talking',up:'stand-up',down:'stand-to-sit',walk:'walking',wave:'waving',idle:'idle'};
const base=s=>s.replace(/^mixamorig\d*/,'');
/* ── load progress: real bytes, tied to the assets that are actually streaming ── */
const MAN={};const PR={};   // MAN: url -> bytes (assets/manifest.json), PR: url -> loaded bytes
function prog(url,loaded,total){PR[url]=loaded;if(total&&!MAN[url])MAN[url]=total;showProg()}
function showProg(){let l=0,t=0;for(const u in PR){const sz=MAN[u]||PR[u]||1;l+=Math.min(PR[u],sz);t+=sz}
 const pct=t?Math.min(100,Math.round(l/t*100)):0;const d=$('dl');if(!d)return;d.hidden=pct>=100&&streamDone;d.firstElementChild.style.width=pct+'%';d.lastElementChild.textContent='بيحمّل الفريق والأثاث '+n(pct)+'٪'}
let streamDone=false;
const gltf=new GLTFLoader();gltf.setMeshoptDecoder(MeshoptDecoder);
const loadG=url=>{PR[url]=0;return gltf.loadAsync(url,ev=>prog(url,ev.loaded,ev.lengthComputable?ev.total:0)).then(g=>{prog(url,MAN[url]||PR[url]||1,0);return g.scene})};
modelEvents.onProgress=(u,l)=>{PR[u]=l;showProg()};
/* animations: one compact binary (all clips) instead of eight FBX files */
let CLIPS=null;
async function loadAnims(){if(CLIPS)return CLIPS;
 const jU='assets/anims/anims.json',bU='assets/anims/anims.bin';PR[jU]=0;PR[bU]=0;
 const [meta,buf]=await Promise.all([fetch(jU).then(r=>r.json()),fetch(bU).then(async r=>{const tot=+r.headers.get('content-length')||MAN[bU]||0;if(tot&&!MAN[bU])MAN[bU]=tot;const rd=r.body.getReader(),parts=[];let got=0;
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;prog(bU,got,0)}
  const out=new Uint8Array(got);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out.buffer})]);
 prog(jU,MAN[jU]||1,0);const F=new Float32Array(buf);CLIPS={};
 for(const c of meta)CLIPS[c.name]=new THREE.AnimationClip(c.name,c.duration,c.tracks.map(t=>{const times=F.slice(t.t[0],t.t[0]+t.t[1]),vals=F.slice(t.v[0],t.v[0]+t.v[1]);return t.q?new THREE.QuaternionKeyframeTrack(t.n,times,vals):new THREE.VectorKeyframeTrack(t.n,times,vals)}));
 return CLIPS}
function retarget(model,clip){const map={};model.traverse(o=>{if(o.isBone)map[base(o.name)]=o.name});const c=clip.clone();
 c.tracks=c.tracks.filter(t=>{const i=t.name.lastIndexOf('.'),b=t.name.slice(0,i),prop=t.name.slice(i+1);const nm=map[base(b)];if(!nm||prop==='scale')return false;if(prop==='position'&&!/Hips$/.test(nm))return false;t.name=nm+'.'+prop;
  if(prop==='position'&&/Hips$/.test(nm)){const v=t.values;for(let k=0;k<v.length;k+=3){v[k]=0;v[k+2]=0}}return true});return c}
function pbr(model){model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
 const conv=m=>{const s=new THREE.MeshStandardMaterial({name:m.name,color:m.color||0xffffff,map:m.map||null,normalMap:m.normalMap||null,roughness:.72,metalness:0,transparent:!!m.transparent,opacity:m.opacity??1,side:m.side});
  if(s.map)s.map.colorSpace=THREE.SRGBColorSpace;if(/lash|brow|hair/i.test(m.name)&&s.map){s.alphaTest=.45;s.transparent=false}return s};
 o.material=Array.isArray(o.material)?o.material.map(conv):conv(o.material)})}

/* no stand-in bodies: a seat stays empty with its name tag until the real character is ready */


/* an employee exists at once as a stand-in figure; the real rigged character streams in and replaces it */
function initEmployee(e){
 e.root=new THREE.Group();scene.add(e.root);e.model=null;e.actions=null;e.sitHip=.95;
 const hit=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,1.8,10),new THREE.MeshBasicMaterial({visible:false}));hit.position.y=.9;hit.userData.e=e;e.root.add(hit);e.hit=hit;
 const d=document.createElement('div');d.className='tag';d.innerHTML='<i></i><b></b><span></span>';d.addEventListener('click',()=>openChat(e));e.tagEl=d;
 e.label=new CSS2DObject(d);e.label.position.set(0,0,0);e.tagAnchor=new THREE.Object3D();e.tagAnchor.add(e.label);scene.add(e.tagAnchor);e.real=false;e.loading=false}
async function upgradeEmployee(e){
 if(e.real||e.loading)return;e.loading=true;
 try{const [clips,m]=await Promise.all([loadAnims(),loadG(`assets/chars/${LOW()?'lo/':''}${e.id}.glb`)]);
  m.scale.setScalar(.01);pbr(m);if(e.model){e.root.remove(e.model)}e.model=m;e.root.add(m);e.mixer=new THREE.AnimationMixer(m);e.actions={};
  for(const [k,file] of Object.entries(ANIM))e.actions[k]=e.mixer.clipAction(retarget(m,clips[file]));
  e.mixer.addEventListener('finished',ev=>{if(ev.action===e.cur&&e.onDone){const f=e.onDone;e.onDone=null;f()}});
  /* measure sitting hip height so every seat lines up */
  e.actions.sit.play();e.mixer.update(0);m.updateMatrixWorld(true);let hip=null;m.traverse(o=>{if(o.isBone&&/Hips$/.test(o.name)&&!hip)hip=o});
  const v=new THREE.Vector3();hip.getWorldPosition(v);e.sitHip=v.y;e.actions.sit.stop();e.real=true;
  const k=e.pose==='up'||e.pose==='down'?(e.seated?'sit':'idle'):(e.pose||'type');e.cur=null;act(e,k);if(k==='type'||k==='sit')e.mixer.update(Math.random()*3);
 }catch(err){console.warn('character load failed, seat stays empty',e.id,err)}
 e.loading=false}

/* animation + motion primitives */
function act(e,k,{once=false,fade=.4,done}={}){
 if(!e.actions){e.pose=k;if(done)setTimeout(done,once?700:0);return}
 const a=e.actions[k];if(e.cur===a&&!once){if(done)done();return}
 a.reset();a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);a.clampWhenFinished=once;a.setEffectiveWeight(1);a.play();
 if(e.cur&&e.cur!==a)e.cur.crossFadeTo(a,fade,false);e.cur=a;e.pose=k;e.onDone=once?done||null:null;if(!once&&done)done()}
function face(e,ang){e.yaw=ang}
function seatY(e){return e.seat?Math.max(-.25,Math.min(.25,(e.seat.top+.06)-e.sitHip)):0}
function sitDown(e,seat,after){e.seat=seat;e.seated=true;e.standing=false;face(e,seat.ang);act(e,'down',{once:true,fade:.3,done:after})}
function standUp(e,after){if(!e.seated){after&&after();return}act(e,'up',{once:true,fade:.25,done:()=>{e.seated=false;e.standing=true;e.seat=null;after&&after()}})}
function goTo(e,pts,arrive){e.standing=true;e.path=pts.map(p=>new THREE.Vector3(p[0],0,p[1]));e.onArrive=arrive;act(e,'walk',{fade:.3})}

/* ───────── simulation ───────── */
let A=[],aid=0,done=0,paused=false,speed=1,meeting=false,meetSeats={};
function log(e,t){const li=document.createElement('li');const tm=document.createElement('time');tm.textContent=new Date().toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});
 const s=document.createElement('span');s.textContent=(e?e.name+': ':'')+t;li.append(tm,s);$('log').prepend(li);while($('log').children.length>60)$('log').lastChild.remove();
 recent.unshift((e?e.name+': ':'')+t);recent.length=Math.min(recent.length,12)}
const recent=[];
function nextTask(e,quiet){const t=e.q.length?e.q.shift():e.pool[e.i++%e.pool.length];e.task={t:t[0],a:t[1]};e.p=0;e.st='work';if(!quiet)log(e,'بداية مهمة: '+e.task.t)}
function freeSpot(){const used=E.map(x=>x.spot).filter(Boolean);const opts=NAV.lounge.filter(s=>!used.includes(s));return opts[Math.floor(Math.random()*opts.length)]||NAV.lounge[0]}
function finish(e,msg){e.done++;done++;log(e,msg||'خلصت: '+e.task.t);e.task=null;if(meeting)return;goRest(e)}
function goRest(e){e.st='out';e.arrived=false;e.b=6+Math.floor(Math.random()*6);const s=freeSpot();e.spot=s;const dest=loungeEntry(s);
 const walk=()=>goTo(e,route(e,dest),()=>{e.loc=dest;if(tryMeet(e))return;face(e,s.ang);sitDown(e,s,()=>{act(e,'sit');e.arrived=true})});
 e.seated?standUp(e,walk):walk()}
function goBack(e){e.st='back';const dest=deskEntry(e);
 const walk=()=>goTo(e,route(e,dest),()=>{e.loc=dest;e.spot=null;if(tryMeet(e))return;sitDown(e,e.chair,()=>{if(!e.task)nextTask(e);act(e,'type')})});
 e.seated?standUp(e,walk):walk()}
function askApproval(e){e.st='wait';A.push({id:++aid,e:e.id,t:e.task.t});log(e,'مستنية موافقتك: '+e.task.t);renderAps();
 standUp(e,()=>{const c=e.chair;goTo(e,[[c.x+.75,c.z+.55]],()=>{if(tryMeet(e))return;face(e,0);act(e,'wave')})})}
function decide(id,ok){const a=A.find(x=>x.id===id);if(!a)return;A=A.filter(x=>x.id!==id);const e=byId(a.e);
 if(ok)finish(e,'اتنفذت بعد موافقتك: '+a.t);else{log(e,'اترفضت: '+a.t);e.task=null;if(!meeting)goRest(e)}
 renderAps();render();if(chatE===e)renderAlert()}
function tick(){if(paused||meeting)return;
 for(const e of E){if(e.st==='work'&&e.pose==='type'){e.p+=2.5+Math.random()*5;if(e.p>=100){e.p=100;e.task.a?askApproval(e):finish(e)}}
  else if(e.st==='out'&&e.arrived){if(--e.b<=0)goBack(e)}}
 render()}
let timer;function startTimer(){clearInterval(timer);timer=setInterval(tick,1000/speed)}

/* ───────── screens ───────── */
function wrap(g,text,x,y,maxW,lh,max=2){const words=text.split(' ');let line='',lines=[];for(const w of words){const t=line?line+' '+w:w;if(g.measureText(t).width>maxW&&line){lines.push(line);line=w}else line=t}lines.push(line);
 lines.slice(0,max).forEach((l,i)=>g.fillText(l,x,y+i*lh))}
function drawScreen(e){const {g,t}=e.screen;const W=512,H=300;const grd=g.createLinearGradient(0,0,0,H);grd.addColorStop(0,'#0f1b2c');grd.addColorStop(1,'#0a111c');g.fillStyle=grd;g.fillRect(0,0,W,H);
 g.direction='rtl';g.textAlign='right';g.fillStyle='#8fa6c4';g.font=`500 22px ${FONT}`;g.fillText(e.name+' · '+e.role,W-24,40);
 const st=e.st==='wait'?['بانتظار موافقتك','#f5b52e']:e.st==='out'?['استراحة قصيرة','#9fb3c8']:e.st==='meet'?['في الاجتماع','#9ff0c6']:['شغال الآن','#9ff0c6'];
 g.fillStyle=st[1];g.font=`600 20px ${FONT}`;g.fillText(st[0],W-24,76);
 g.fillStyle='#eef3f8';g.font=`600 30px ${FONT}`;wrap(g,e.task?e.task.t:'—',W-24,128,W-48,40);
 g.fillStyle='#1d2d44';g.fillRect(24,230,W-48,12);g.fillStyle=st[1];const w=(W-48)*(e.task?e.p:0)/100;g.fillRect(W-24-w,230,w,12);
 g.fillStyle='#8fa6c4';g.font=`500 20px ${FONT}`;g.textAlign='left';g.direction='ltr';g.fillText(e.task?Math.round(e.p)+'%':'',24,275);t.needsUpdate=true}
function drawWall(){const ws=world&&world.wallScr;if(!ws)return;const {g,t}=ws;const W=1024,H=576;g.fillStyle='#0b1220';g.fillRect(0,0,W,H);g.direction='rtl';g.textAlign='right';
 g.fillStyle='#eef3f8';g.font=`700 44px ${FONT}`;g.fillText('لوحة اليوم',W-48,78);g.fillStyle='#8fa6c4';g.font=`500 24px ${FONT}`;g.fillText(new Date().toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'}),W-48,118);
 const k=[['مهام خلصت',n(done)],['مستني موافقتك',n(A.length)],['ساعات اتوفرت',(done*12/60).toLocaleString('ar-EG',{maximumFractionDigits:1})]];
 k.forEach(([l,v],i)=>{const x=W-48-i*300;g.fillStyle=i===1&&A.length?'#f5b52e':'#9ff0c6';g.font=`700 64px ${FONT}`;g.fillText(v,x,210);g.fillStyle='#8fa6c4';g.font=`500 22px ${FONT}`;g.fillText(l,x,246)});
 AE().forEach((e,i)=>{const y=310+i*50;g.fillStyle='#eef3f8';g.font=`600 26px ${FONT}`;g.fillText(e.name,W-48,y+10);g.fillStyle='#1d2d44';g.fillRect(48,y-8,W-260,16);g.fillStyle=e.hex;const w=(W-260)*(e.task?e.p:0)/100;g.fillRect(48+(W-260)-w,y-8,w,16)});t.needsUpdate=true}

/* ───────── panel UI ───────── */
const LBL={work:'شغال',wait:'محتاج موافقتك',out:'استراحة',back:'راجع لمكتبه',meet:'في الاجتماع'};
function status(e){return e.st==='work'?n(e.p)+'٪':LBL[e.st]||''}
function render(){
 applyOrg();
 for(const e of E){if(!e.tagEl)continue;e.tagEl.className='tag '+(e.st==='work'?'work':e.st==='wait'?'wait':'')+(chatE===e?' sel':'')+(e.talking?' talk':'');
  e.tagEl.querySelector('b').textContent=e.name;e.tagEl.querySelector('span').textContent=status(e);if(e.screen)drawScreen(e)}
 drawWall();
 if(!$('tTeam').hidden)$('tTeam').innerHTML=(E.some(vis)?'':'<div class="emptyorg">لسه مفيش موظفين في القسم ده. هيتضافوا من بيانات الهيكل.</div>')+E.filter(vis).map(e=>`<button class="card" data-id="${e.id}"><div class="row"><span class="av" style="background:${e.hex}">${esc(e.name[0])}</span><div><div class="nm">${esc(e.name)}</div><div class="rl">${esc(e.role)}</div></div><span class="pill ${e.st==='work'?'work':e.st==='wait'?'wait':''}">${LBL[e.st]||''}</span></div>
  <div class="tk">${e.task?esc(e.task.t):'استراحة، وبعدها: '+esc((e.q[0]||e.pool[e.i%e.pool.length])[0])}</div><div class="prog"><i style="width:${e.task?e.p:0}%"></i></div></button>`).join('');
 $('k1').textContent=n(AE().filter(e=>e.st==='work').length);$('k2').textContent=n(A.length);$('k3').textContent=n(done);$('k4').textContent=(done*12/60).toLocaleString('ar-EG',{maximumFractionDigits:1});
 $('apN').hidden=!A.length;$('apN').textContent=n(A.length)}
function renderAps(){$('tAps').innerHTML=A.length?A.map(a=>{const e=byId(a.e);return `<div class="ap"><p>${esc(a.t)}<br><small>من ${esc(e.name)}، ${esc(e.role)}</small></p><div class="row"><button class="pri" data-ok="${a.id}">موافقة</button><button data-no="${a.id}">رفض</button><button data-chat="${e.id}">كلّمه</button></div></div>`}).join(''):'<p class="empty">مفيش حاجة مستنياك دلوقتي.</p>';render()}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));
 $('tTeam').hidden=b.dataset.tab!=='team';$('tAps').hidden=b.dataset.tab!=='aps';$('tLog').hidden=b.dataset.tab!=='log';render()}));
document.addEventListener('click',ev=>{const ok=ev.target.closest('[data-ok]'),no=ev.target.closest('[data-no]'),ch=ev.target.closest('[data-chat]'),card=ev.target.closest('.card');
 if(ok)decide(+ok.dataset.ok,true);else if(no)decide(+no.dataset.no,false);else if(ch)openChat(byId(ch.dataset.chat));else if(card)openChat(byId(card.dataset.id))});
function showView(id){['vTeam','vChat','vMeet'].forEach(v=>$(v).classList.toggle('on',v===id))}

/* ───────── Claude: chat, voice, dictation ───────── */
let sample=null,tts=null,dict=null,voiceOn=true;
(async()=>{if(!window.claude?.use)return;
 claude.use('sample').then(s=>sample=s).catch(()=>{});
 claude.use('tts').then(t=>{tts=t;if(!t)$('bVoice').hidden=true}).catch(()=>{});
 claude.use('dictation').then(d=>{dict=d;if(!d)return;$('cMic').hidden=false;$('mMic').hidden=false;
  d.onFinal(({text})=>{const i=dictTarget;if(i)i.value=(i.value+' '+text).trim()});
  d.onState(({state})=>{[$('cMic'),$('mMic')].forEach(b=>b.classList.toggle('on',state==='listening'))})}).catch(()=>{})})();
let dictTarget=null;
function micClick(input){return ()=>{if(!dict)return;dictTarget=input;if($('cMic').classList.contains('on')||$('mMic').classList.contains('on')){dict.stop().catch(()=>{});return}dict.start().catch(()=>{})}}
$('cMic').addEventListener('click',micClick($('cIn')));$('mMic').addEventListener('click',micClick($('mIn')));
function speak(text,voice){if(!voiceOn||!tts)return Promise.resolve(false);return tts.speak(text,{voice}).then(()=>true).catch(()=>false)}

let chatE=null;
function openChat(e){if(meeting){return}if(matchMedia('(max-width:820px)').matches)setPanel(true,false);if(!vis(e))setOrg(e.g,e.d);chatE=e;e.chat=e.chat||[];showView('vChat');$('cAv').style.background=e.hex;$('cAv').textContent=e.name[0];$('cNm').textContent=e.name;$('cRl').textContent=e.role;
 renderMsgs();renderCard(e);renderAlert();$('chips').innerHTML=['إيه آخر حاجة خلصتها؟','إيه اللي معطلك؟','خلّص المهمة دي الأول','لخّصلي يومك'].map(t=>`<button type="button">${t}</button>`).join('');
 focusOn(e);render();setTimeout(()=>$('cIn').focus(),300)}
const DEMO={done:[['خلصت','١١:٤٠'],['خلصت','٠٩:١٥'],['خلصت','أمبارح']],sched:[['٠٩:٣٠','مراجعة إيميلات الصباح'],['١١:٠٠','اجتماع الفريق'],['١٤:٣٠','تقرير يومي'],['١٦:٠٠','تسليم للمدير المالي']]};
function renderCard(e){
 const pool=(e.pool||[]).map(p=>p[0]);
 const now=pool.slice(0,2),done=pool.slice(2).concat(DEMO.done.map(d=>d[0]));
 $('cCard').innerHTML=`<div><b>${esc(e.name)}</b> · ${esc(e.role)}<span class="demo">بيانات تجريبية</span></div>`+
  `<div>مسؤول عن ${esc((e.role||'').split(':')[0])}، وشغله كله على موديل Claude Code بصلاحيات: قراءة + تنفيذ داخل أدواته.</div>`+
  `<div style="margin-top:4px">مربوط بـ: Odoo · الإيميل · التقويم</div>`;
 e._tab=e._tab||'done';$('cBody').dataset.e=e.id;renderTab(e)}
function renderTab(e){
 const t=e._tab||'done',pool=(e.pool||[]).map(p=>p[0]);
 let rows='';
 if(t==='done')rows=pool.slice(2).concat(DEMO.done.map(d=>d[0])).map((x,i)=>`<div class="ci"><i></i><span>${esc(x)}</span><time>${DEMO.done[i%3][1]}</time></div>`).join('');
 else if(t==='now')rows=pool.slice(0,2).map((x,i)=>`<div class="ci w"><i></i><span>${esc(x)}</span><time>${i?'جارية':'مستنية موافقتك'}</time></div>`).join('')||'<div class="ci"><i></i><span>مفيش مهام جارية دلوقتي</span></div>';
 else rows=DEMO.sched.map(([h,x])=>`<div class="ci"><i></i><span>${esc(x)}</span><time>${esc(h)}</time></div>`).join('');
 $('cBody').innerHTML=rows||'<div class="ci"><i></i><span>لا شيء</span></div>'}
$('cTabs').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!chatE)return;
 [...$('cTabs').children].forEach(x=>x.classList.toggle('on',x===b));chatE._tab=b.dataset.t;renderTab(chatE)});
function renderAlert(){const e=chatE;const a=e&&A.find(x=>x.e===e.id);$('cAlert').innerHTML=a?`<div class="alert"><p>${esc(e.name)} محتاج موافقتك على: <b>${esc(a.t)}</b></p><div class="row"><button class="pri" data-ok="${a.id}">موافقة</button><button data-no="${a.id}">رفض</button></div></div>`:''}
function renderMsgs(){const e=chatE;$('msgs').innerHTML=(e.chat.length?'':`<div class="msg sys">إنت قاعد مع ${esc(e.name)} دلوقتي. اسأله عن شغله أو اديله مهمة.</div>`)+e.chat.map(m=>`<div class="msg ${m.role==='user'?'me':'it'}">${esc(m.content)}</div>`).join('');const s=$('msgs').parentElement;s.scrollTop=s.scrollHeight}
$('back').addEventListener('click',()=>{chatE=null;showView('vTeam');backToPrev();render()});
$('chips').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b){$('cIn').value=b.textContent;$('cForm').requestSubmit()}});
function teamBrief(){return AE().map(x=>`${x.name} (${x.role}): ${LBL[x.st]||''}${x.task?'، شغال على "'+x.task.t+'" '+Math.round(x.p)+'%':''}، خلص ${x.done} مهمة`).join('\n')}
function persona(e){return `إنت "${e.name}"، موظف ذكاء اصطناعي في المكتب الافتراضي بتاع أحمد نايل (مدير مالي ورئيس حسابات لمجموعة شركات في مصر والإمارات). دورك: ${e.role}.
حالتك دلوقتي: ${LBL[e.st]||''}. ${e.task?`المهمة الحالية: "${e.task.t}" ووصلت ${Math.round(e.p)}%.`:''} خلصت النهارده ${e.done} مهمة. طابورك: ${e.q.map(q=>q[0]).join('، ')||'فاضي'}.
زمايلك:\n${teamBrief()}\nآخر نشاط في المكتب:\n${recent.slice(0,8).join('\n')}
اتكلم بالعامية المصرية كزميل محترم بيكلم مديره، باختصار (من جملة لتلات جمل)، ومن غير تنسيق أو نقط. لو أحمد طلب منك مهمة جديدة استخدم أداة add_task. البيانات المالية هنا تجريبية لحد ما المكتب يتربط بـ Odoo، فمتخترعش أرقام حقيقية.`}
$('cForm').addEventListener('submit',async ev=>{ev.preventDefault();const e=chatE;const text=$('cIn').value.trim();if(!e||!text)return;$('cIn').value='';
 e.chat.push({role:'user',content:text});renderMsgs();const div=document.createElement('div');div.className='msg it';div.textContent='…';$('msgs').append(div);
 if(!sample){const r=`أنا ${e.task?'شغال على "'+e.task.t+'" ووصلت '+n(e.p)+'٪':'في استراحة قصيرة'}. الردود الذكية بتشتغل لما تفتح الصفحة من Claude.`;div.textContent=r;e.chat.push({role:'assistant',content:r});return}
 const msgs=e.chat.map(m=>({role:m.role,content:m.content}));msgs[0]={role:'user',content:persona(e)+'\n\n---\n'+msgs[0].content};
 const tools=[{name:'add_task',description:'يضيف مهمة جديدة في طابور الموظف ده',inputSchema:{type:'object',properties:{task:{type:'string',description:'وصف المهمة بالعربي'},needs_approval:{type:'boolean'}},required:['task']},
  execute:({task,needs_approval})=>{e.q.unshift([String(task).slice(0,120),needs_approval?1:0]);log(e,'استلم مهمة جديدة: '+task);render();return {ok:true}}}];
 try{if(e.seated&&e.pose==='type')act(e,'talk');e.talking=true;render();
  const r=await sample(msgs,{cache:false,modelTier:'quick',tools,onText:({text})=>{div.textContent=text;const s=$('msgs').parentElement;s.scrollTop=s.scrollHeight}});
  div.textContent=r.text;e.chat.push({role:'assistant',content:r.text});await speak(r.text,e.voice)}
 catch(err){div.textContent=err&&err.code==='rate_limited'?'استنى ثواني وجرّب تاني.':'معلش، مقدرتش أرد دلوقتي.';e.chat.pop()}
 finally{e.talking=false;if(e.seated&&e.pose==='talk'&&e.st==='work')act(e,'type');render()}});

/* ───────── meeting ───────── */
function tryMeet(e){if(!meeting||e.meetBound)return false;goMeet(e);return true}
function goMeet(e){e.meetBound=true;const i=meetSeats[e.id];const dest=meetEntry(i);const prev=e.st;e.st='meet';void prev;
 const walk=()=>goTo(e,route(e,dest),()=>{e.loc=dest;sitDown(e,dest.seat,()=>{act(e,'sit');e.inMeet=true;checkMeet()})});
 if(e.path&&e.path.length)return; // will be picked up on arrival
 e.seated?standUp(e,walk):walk()}
function startMeeting(){if(meeting)return;meeting=true;chatE=null;showView('vMeet');$('mMsgs').innerHTML='';$('mIn').disabled=true;$('mSt').textContent='الفريق رايح أوضة الاجتماعات…';
 AE().forEach((e,i)=>{meetSeats[e.id]=i;e.meetBound=false;e.inMeet=false;e.spot=null});
 AE().forEach(e=>{if(e.path&&e.path.length){e.meetBound=false;return}goMeet(e)});
 fly(new THREE.Vector3(...LAY.meetCam.pos),new THREE.Vector3(...LAY.meetCam.tgt),1800);setMode('meet');log(null,'بدأ اجتماع الفريق')}
let meetRan=false;
function checkMeet(){if(meeting&&AE().every(e=>e.inMeet)&&!meetRan){meetRan=true;runMeeting()}}
function mLine(who,text){const d=document.createElement('div');d.className='msg '+(who?'it':'sys');d.innerHTML=who?`<b style="color:${who.hex}">${esc(who.name)}</b><br>`:'';d.append(document.createTextNode(text));$('mMsgs').append(d);const s=$('mMsgs').parentElement;s.scrollTop=s.scrollHeight;return d}
async function say(e,text){e.talking=true;act(e,'talk');render();$('sub').hidden=false;$('sub').innerHTML=`<b>${esc(e.name)}:</b> `;$('sub').append(document.createTextNode(text));mLine(e,text);
 const spoke=await speak(text,e.voice);if(!spoke)await sleep(Math.max(2600,text.length*60));e.talking=false;if(meeting)act(e,'sit');render()}
async function runMeeting(){$('mSt').textContent='كل واحد بيقدم تقريره';mLine(null,'الفريق كله قاعد. بنبدأ التقارير.');
 const data=AE().map(e=>({id:e.id,name:e.name,role:e.role,done_today:e.done,current:e.task?e.task.t:null,progress:e.task?Math.round(e.p):null,waiting_approval:A.filter(a=>a.e===e.id).map(a=>a.t),queue:e.q.map(q=>q[0])}));
 let rep=null;
 if(sample){try{rep=await sample.json(`إنت بتدير اجتماع فريق المكتب الافتراضي بتاع أحمد نايل (مدير مالي). لكل موظف اكتب تقريره بصوته بالعامية المصرية في جملتين بحد أقصى: خلص إيه، شغال على إيه، ومحتاج إيه من أحمد. البيانات (تجريبية):\n${JSON.stringify(data)}\nآخر نشاط:\n${recent.join('\n')}\nرجّع JSON بس بالشكل: {"reports":[{"id":"noor","text":"..."}],"summary":"تلات نقط قصيرة، كل نقطة في سطر"}`,{modelTier:'quick'})}catch(e){rep=null}}
 if(!rep||!Array.isArray(rep.reports))rep={reports:AE().map(e=>({id:e.id,text:`خلصت النهارده ${n(e.done)} مهمة${e.task?'، ودلوقتي شغال على '+e.task.t+' ووصلت '+n(e.p)+'٪':''}.${A.some(a=>a.e===e.id)?' ومستني موافقتك على حاجة.':''}`})),summary:`الفريق خلص ${n(done)} مهمة النهارده.\nفيه ${n(A.length)} حاجة مستنية موافقتك.`};
 for(const r of rep.reports){if(!meeting)return;const e=byId(r.id);if(e&&r.text)await say(e,String(r.text))}
 if(!meeting)return;$('sub').hidden=true;mLine(null,'الملخص:\n'+String(rep.summary||''));$('mSt').textContent='اسأل الفريق أي سؤال، أو أنهِ الاجتماع';$('mIn').disabled=false;$('mIn').focus()}
$('mForm').addEventListener('submit',async ev=>{ev.preventDefault();const q=$('mIn').value.trim();if(!q||!meeting)return;$('mIn').value='';$('mIn').disabled=true;
 const d=document.createElement('div');d.className='msg me';d.textContent=q;$('mMsgs').append(d);
 let ans=null;if(sample){try{ans=await sample.json(`إنت بتدير اجتماع فريق أحمد نايل الافتراضي. الفريق:\n${teamBrief()}\nآخر نشاط:\n${recent.join('\n')}\nأحمد سأل: "${q}"\nاختار موظف أو اتنين الأنسب للرد، وكل واحد يرد بصوته بالعامية المصرية في جملتين بحد أقصى. البيانات تجريبية فمتخترعش أرقام حقيقية. رجّع JSON بس: {"answers":[{"id":"karim","text":"..."}]}`,{modelTier:'quick'})}catch(e){ans=null}}
 if(!ans||!Array.isArray(ans.answers))ans={answers:[{id:'hala',text:'سؤال مهم، هجمعلك الرد بعد الاجتماع. الردود الذكية بتشتغل لما تفتح الصفحة من Claude.'}]};
 for(const a of ans.answers){if(!meeting)return;const e=byId(a.id);if(e&&a.text)await say(e,String(a.text))}$('sub').hidden=true;$('mIn').disabled=false;$('mIn').focus()});
function endMeeting(){if(!meeting)return;meeting=false;meetRan=false;$('sub').hidden=true;if(tts)tts.stop();showView('vTeam');log(null,'خلص الاجتماع');setMode('view');goHome();
 AE().forEach(e=>{e.meetBound=false;e.inMeet=false;e.talking=false;const resume=()=>{if(e.task&&A.some(a=>a.e===e.id)){e.st='wait';standUp(e,()=>{const c=e.chair;goTo(e,[[c.x+.75,c.z+.55]],()=>{face(e,0);act(e,'wave')})})}else goBack(e)};
  if(e.path&&e.path.length){e.onArrive=()=>{e.loc=e.loc||deskEntry(e);resume()};return}resume()});render()}
$('mEnd').addEventListener('click',endMeeting);

/* ───────── camera: fly, focus, walk ───────── */
let flyT=null;
function fly(pos,tgt,ms=1400){flyT={p0:camera.position.clone(),t0:controls.target.clone(),p1:pos.clone(),t1:tgt.clone(),s:performance.now(),ms};controls.autoRotate=false}
function goHome(){fly(HOME.pos,HOME.tgt,1600)}
function focusOn(e){if(!e||!e.root)return;saveCam();
 const p=e.root.position.clone(),a=e.root.rotation.y;
 const f=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),r=new THREE.Vector3(Math.cos(a),0,-Math.sin(a));
 const tgt=p.clone().add(new THREE.Vector3(0,1.45,0));
 const rm=(LAY&&LAY.rooms||[]).find(x=>x.hub===e.desk.hub);
 const side=rm?Math.sign(((rm.rect[0]+rm.rect[2])/2)-p.x)||1:1;
 const pos=tgt.clone().addScaledVector(f,2.55).addScaledVector(r,1.05*side);pos.y=1.6;
 if(matchMedia('(max-width:820px)').matches){tgt.y-=.62;pos.y-=.12}
 safeCam(pos);fly(pos,tgt,1200)}
let mode='view';const keys={};let yaw=Math.PI,pitch=0,walkTo=null;const joyV={x:0,y:0};
function setMode(m){mode=m;['bView','bWalk','bMeet'].forEach(id=>$(id).classList.toggle('on',(m==='view'&&id==='bView')||(m==='walk'&&id==='bWalk')||(m==='meet'&&id==='bMeet')));
 controls.enabled=m!=='walk';$('walkhelp').hidden=m!=='walk';$('rooms').hidden=m!=='walk';$('joy').hidden=!(m==='walk'&&matchMedia('(pointer:coarse)').matches);walkTo=null;if(m==='walk'){flyT=null;const ws=LAY.walkStart||[1,6.5,Math.PI];camera.position.set(ws[0],1.65,ws[1]);yaw=ws[2];pitch=-.05}}
addEventListener('keydown',ev=>{if(ev.target.tagName==='INPUT')return;keys[ev.key.toLowerCase()]=true});addEventListener('keyup',ev=>{keys[ev.key.toLowerCase()]=false});
let drag=null;
renderer.domElement.addEventListener('pointerdown',ev=>{drag={x:ev.clientX,y:ev.clientY,moved:0}});
addEventListener('pointermove',ev=>{if(!drag)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=ev.clientX;drag.y=ev.clientY;
 if(mode==='walk'){yaw-=dx*.004;pitch=Math.max(-1.1,Math.min(1.1,pitch-dy*.004))}});
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),FLOORP=new THREE.Plane(new THREE.Vector3(0,1,0),0);
renderer.domElement.addEventListener('pointerup',ev=>{const d=drag;drag=null;if(!d||d.moved>6)return;const r=renderer.domElement.getBoundingClientRect();
 ndc.set((ev.clientX-r.left)/r.width*2-1,-((ev.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);const hit=ray.intersectObjects(E.filter(vis).map(e=>e.hit).filter(Boolean),false)[0];if(hit){openChat(hit.object.userData.e);return}
 const pt=new THREE.Vector3();if(ray.ray.intersectPlane(FLOORP,pt)&&pt.x>LAY.bounds.x0&&pt.x<LAY.bounds.x1&&pt.z>LAY.bounds.z0&&pt.z<LAY.bounds.z1){if(mode==='walk'){walkTo=pt.clone()}else if(mode==='view'&&!meeting){const from=camera.position.clone();setMode('walk');camera.position.set(pt.x,1.65,pt.z);yaw=Math.atan2(pt.x-from.x,pt.z-from.z);pitch=-.05}}});
$('bView').addEventListener('click',()=>{if(meeting)return;setMode('view');goHome()});
$('bWalk').addEventListener('click',()=>{if(meeting)return;setMode(mode==='walk'?'view':'walk');if(mode==='view')goHome()});
$('bMeet').addEventListener('click',()=>meeting?endMeeting():startMeeting());

/* ───────── time of day ───────── */
const PRESET={sunset:{top:0x2c4a78,mid:0xf0a35e,bot:0x2a2124,sun:0xffb56e,si:3.4,dir:[.62,.16,-.77],hs:0xffd3ad,hg:0x3a3d44,hi:.65,exp:1.02,city:.55,lamp:.6,fog:0xc48a66,ground:.25},
 night:{top:0x04070e,mid:0x1a2b47,bot:0x05060a,sun:0x9db8ff,si:.55,dir:[.3,.55,-.78],hs:0x7088b8,hg:0x15161c,hi:.32,exp:1.12,city:1.7,lamp:2.6,fog:0x0d1526,ground:1}};
let night=false;
function applyTime(){const p=night?PRESET.night:PRESET.sunset;const lin=c=>new THREE.Color(c);
 skyU.top.value.copy(lin(p.top));skyU.mid.value.copy(lin(p.mid));skyU.bot.value.copy(lin(p.bot));skyU.sunCol.value.copy(lin(p.sun));
 [skyU.top,skyU.mid,skyU.bot,skyU.sunCol].forEach(u=>u.value.convertLinearToSRGB());
 const d=new THREE.Vector3(...p.dir).normalize();skyU.sunDir.value.copy(d);sun.position.copy(d.clone().multiplyScalar(60));sun.target.position.set(0,0,0);sun.color.set(p.sun);sun.intensity=p.si;
 hemi.color.set(p.hs);hemi.groundColor.set(p.hg);hemi.intensity=p.hi;renderer.toneMappingExposure=p.exp+(world?world.palette.light.exposure||0:0);cityMats.forEach(m=>m.emissiveIntensity=night?p.city*.9:.04);
 city.userData.ground.material.emissiveIntensity=p.ground;scene.fog.color.set(p.fog);
 if(world){const pl=world.palette,Lg=pl.light;world.lamps.forEach(l=>{l.color.set(Lg.lamp);l.intensity=p.lamp*(Lg.lampI||1)});world.M.strip.emissive.set(Lg.strip);world.M.strip.emissiveIntensity=night?2.2:.9;
  if(!night){sun.color.multiply(new THREE.Color(Lg.sun));hemi.color.multiply(new THREE.Color(Lg.hemi))}
  scene.environmentIntensity=night?pl.envI.night:pl.envI.day}
 $('bTime').textContent=night?'غروب':'ليل'}
$('bTime').addEventListener('click',()=>{night=!night;applyTime()});
$('bVoice').addEventListener('click',()=>{voiceOn=!voiceOn;$('bVoice').textContent='الصوت: '+(voiceOn?'شغال':'مقفول');if(!voiceOn&&tts)tts.stop()});
$('bSpeed').addEventListener('click',()=>{speed=speed===1?2:1;$('bSpeed').textContent=speed===1?'×١':'×٢';startTimer()});
$('bPause').addEventListener('click',()=>{paused=!paused;$('bPause').textContent=paused?'تشغيل':'إيقاف'});

/* ───────── loop ───────── */
const clock=new THREE.Clock();const tmp=new THREE.Vector3();
function angLerp(a,b,t){let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t}
let probe={n:0,sum:0,last:0};
function fpsProbe(){const now=performance.now();if(probe.last){const d=now-probe.last;probe.n++;if(probe.n>40&&probe.n<=100)probe.sum+=d;
  if(probe.n===100&&QUAL==='high'&&probe.sum/60>48){QUAL='low';renderer.setPixelRatio(1);resize();sun.castShadow=false;window.__gfx.setQuality('low');$('bQ').textContent='الجودة: سريعة';log(null,'الجهاز بطيء، اتحوّلت الجودة تلقائيًا لسريعة')}}probe.last=now}
function frame(){requestAnimationFrame(frame);fpsProbe();{const tt=performance.now()/1000;beacons.forEach(b=>b.visible=Math.sin(tt*2.4+b.userData.ph)>-.2)}const dt=Math.min(clock.getDelta(),.05);
 for(const e of E){if(!e.root||e.g!==curG)continue;
  if(e.path&&e.path.length){const t=e.path[0];tmp.subVectors(t,e.root.position);tmp.y=0;const d=tmp.length();const step=1.25*speed*dt;
   if(d<=step){e.root.position.x=t.x;e.root.position.z=t.z;e.path.shift();if(!e.path.length){const f=e.onArrive;e.onArrive=null;f&&f()}}
   else{e.root.position.addScaledVector(tmp.normalize(),step);e.yaw=Math.atan2(tmp.x,tmp.z)}}
  e.root.rotation.y=angLerp(e.root.rotation.y,e.yaw??e.root.rotation.y,Math.min(1,dt*7));
  const ty=(e.seated&&e.pose!=='up')?seatY(e):0;e.root.position.y+=(ty-e.root.position.y)*Math.min(1,dt*5);
  if(!e.actions&&e.model){e.model.position.y=(e.seated?-.42:0)}
  if(e.label){const walking=!!(e.path&&e.path.length);e.label.visible=(e.g===curG)&&!walking&&chatE!==e}
  e.mixer&&e.mixer.update(dt)}
 if(world&&world.desks)for(const d of world.desks){if(d.tag){const t=d.tag;t.visible=Math.hypot(t.position.x-camera.position.x,t.position.z-camera.position.z)<15}}
 if(flyT){const k=Math.min(1,(performance.now()-flyT.s)/flyT.ms),s=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;camera.position.lerpVectors(flyT.p0,flyT.p1,s);controls.target.lerpVectors(flyT.t0,flyT.t1,s);if(k>=1)flyT=null}
 if(mode==='walk'){const f=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),r=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));const v=new THREE.Vector3();
  if(keys.w||keys.arrowup)v.add(f);if(keys.s||keys.arrowdown)v.sub(f);if(keys.a||keys.arrowleft)v.add(r);if(keys.d||keys.arrowright)v.sub(r);
  if(joyV.x||joyV.y){v.addScaledVector(f,-joyV.y).addScaledVector(r,-joyV.x)}
  if(v.lengthSq()){walkTo=null;camera.position.addScaledVector(v.length()>1?v.normalize():v,2.4*dt)}
  else if(walkTo){const dx=walkTo.x-camera.position.x,dz=walkTo.z-camera.position.z,dd=Math.hypot(dx,dz);if(dd<.08)walkTo=null;else{const st=Math.min(dd,2.6*dt);camera.position.x+=dx/dd*st;camera.position.z+=dz/dd*st;const ty=Math.atan2(dx,dz);yaw=angLerp(yaw,ty,Math.min(1,dt*3))}}{const b=LAY.bounds;camera.position.x=Math.max(b.x0,Math.min(b.x1,camera.position.x));camera.position.z=Math.max(b.z0,Math.min(b.z1,camera.position.z))}camera.position.y=1.65;
  camera.lookAt(camera.position.x+Math.sin(yaw)*Math.cos(pitch),1.65+Math.sin(pitch),camera.position.z+Math.cos(yaw)*Math.cos(pitch))}
 else{if(!controls.autoRotate&&!flyT&&mode==='view'&&!chatE){idleT+=dt;if(idleT>25)controls.autoRotate=true}controls.update()}
 (window.__gfx?window.__gfx.render():renderer.render(scene,camera));labels.render(scene,camera)}



$('back').addEventListener('click',()=>backToPrev());
$('orgG').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)setOrg(b.dataset.g,'')});
$('orgD').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)setOrg(SEL.g,b.dataset.d)});
$('dTog').addEventListener('click',()=>{const d=$('orgD'),o=d.classList.toggle('open');$('dTog').setAttribute('aria-expanded',String(o))});
$('karma').addEventListener('click',()=>{const p=$('kPop');p.hidden=!p.hidden;p.innerHTML=`<div class="kh"><b>${SECRETARY.name}</b> ${SECRETARY.role}<p>شايفة كل الموظفين في كل الشركات. دوس على أي موظف وهتفتحله محادثة.</p></div>`+karmaList()});
$('kPop').addEventListener('click',ev=>{const b=ev.target.closest('[data-k]');if(b){$('kPop').hidden=true;openChat(byId(b.dataset.k))}});
drawOrg();
document.querySelectorAll('#rooms button').forEach(b=>b.addEventListener('click',()=>{const r=LAY.jumps[b.dataset.r];if(!r)return;walkTo=null;camera.position.set(r[0],1.65,r[1]);yaw=r[2];pitch=r[3]}));
{const j=$('joy'),k=j.querySelector('i');let id=null;const mv=ev=>{const b=j.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;let dx=(ev.clientX-cx)/50,dy=(ev.clientY-cy)/50;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}joyV.x=dx;joyV.y=dy;k.style.transform=`translate(${dx*40}px,${dy*40}px)`};
 j.addEventListener('pointerdown',ev=>{id=ev.pointerId;j.setPointerCapture(id);mv(ev);ev.stopPropagation()});j.addEventListener('pointermove',ev=>{if(ev.pointerId===id)mv(ev)});
 const up=ev=>{if(ev.pointerId===id){id=null;joyV.x=joyV.y=0;k.style.transform=''}};j.addEventListener('pointerup',up);j.addEventListener('pointercancel',up)}
$('bQ').textContent='الجودة: '+(LOW()?'سريعة':'عالية');
$('bQ').addEventListener('click',()=>{try{localStorage.setItem('vo-q',LOW()?'high':'low')}catch{}const u=new URL(location.href);u.searchParams.delete('q');location.href=u.toString()});
/* collapsible team panel + stats strip; phones start collapsed and open it as a drawer over a scrim */
const appEl=$('app');
function setPanel(open,persist=true){appEl.classList.toggle('pc',!open);$('pTog').setAttribute('aria-expanded',String(open));if(persist)try{sessionStorage.setItem('vo-panel',open?'1':'0')}catch{}}
{let v=null;try{v=sessionStorage.getItem('vo-panel')}catch{}const phone=matchMedia('(max-width:820px)').matches;setPanel(v==null?!phone:v==='1',false)}
$('pTog').addEventListener('click',()=>setPanel(appEl.classList.contains('pc')));
$('scrim').addEventListener('click',()=>setPanel(false));
addEventListener('keydown',ev=>{if(ev.key==='Escape'&&matchMedia('(max-width:820px)').matches)setPanel(false)});
/* phones: the two secondary controls live behind the ⋯ button so the bar fits */
if(matchMedia('(max-width:820px)').matches){const pop=$('morePop');pop.append($('bSpeed'),$('bPause'));$('more').hidden=false}
$('more').addEventListener('click',()=>{const p=$('morePop');p.hidden=!p.hidden});
/* phone sheet: drag the grip down to dismiss, and the camera goes back where it was */
(()=>{const g=$('sheetGrip'),pn=$('panel');let y0=null,dy=0;
 const end=()=>{if(y0==null)return;y0=null;pn.style.transition='';pn.style.transform='';
  if(dy>90){setPanel(false);chatE=null;showView('vTeam');backToPrev();render()}};
 g.addEventListener('pointerdown',ev=>{if(!matchMedia('(max-width:820px)').matches)return;y0=ev.clientY;dy=0;pn.style.transition='none';try{g.setPointerCapture(ev.pointerId)}catch{}});
 g.addEventListener('pointermove',ev=>{if(y0==null)return;dy=Math.max(0,ev.clientY-y0);pn.style.transform='translateY('+dy+'px)'});
 g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end)})();
window.__vo={THREE,scene,camera,controls,renderer,E,fly,loadOffice,setOrg,focusRoom,focusEmp,openChat,backToPrev,get world(){return world},get quality(){return QUAL}};
/* ───────── offices: load / unload with a short fade ───────── */
const fadeEl=$('fade');let switching=false,pendingG=null;const deskTags=[];
function vacantScreen(sc){const {g,t}=sc;g.fillStyle='#0b0f16';g.fillRect(0,0,512,300);g.fillStyle='#1a2536';g.fillRect(24,24,464,6);g.fillStyle='#223149';g.font=`500 22px ${FONT}`;g.textAlign='center';g.direction='ltr';g.fillText('—',256,160);t.needsUpdate=true}
function placeTeam(){
 const slots=world.desks,act_=AE();E.forEach(e=>{if(e.root)e.root.visible=false;e.screen=null});
 const free=slots.filter(d=>!act_.some(e=>e.id===d.emp));
 const take=pred=>{const i=free.findIndex(pred);return i<0?null:free.splice(i,1)[0]};
 act_.forEach(e=>{let d=slots.find(x=>x.emp===e.id)||null;
  if(d){const i=free.indexOf(d);if(i>=0)free.splice(i,1)}
  d=d||take(x=>roomDept(x)===e.d)||take(()=>true);if(!d)return;d.owner=e;if(e.tagAnchor)e.tagAnchor.position.set(d.x,1.72,d.z);e.desk=d;e.screen=d.screen;e.chair=d.chair;e.loc=deskEntry(e);
  e.path=[];e.onArrive=null;e.onDone=null;e.spot=null;e.meetBound=false;e.inMeet=false;e.talking=false;e.arrived=false;
  const c=e.chair;e.root.visible=true;e.root.position.set(c.x,0,c.z);e.root.rotation.y=c.ang;e.yaw=c.ang;
  if(!e.task)nextTask(e,true);
  if(e.task&&A.some(a=>a.e===e.id)){e.st='wait';e.seated=false;e.standing=true;e.seat=null;e.root.position.set(c.x+.75,0,c.z+.55);e.yaw=0;e.root.rotation.y=0;e.cur=null;act(e,'wave')}
  else{e.st='work';e.seat=c;e.seated=true;e.standing=false;e.cur=null;act(e,'type');if(e.mixer)e.mixer.update(Math.random()*3);e.root.position.y=seatY(e)}});
 deskTags.forEach(t=>{t.visible=false;t.removeFromParent()});deskTags.length=0;
 slots.forEach(d=>{const empty=!d.owner||!act_.includes(d.owner);if(empty)vacantScreen(d.screen);
  if(empty){if(d.tag)d.tag.visible=false}
  else if(d.tag)d.tag.visible=false});
 /* one person starts on a coffee break */
 if(act_.length>=3){const e=act_[act_.length-1];if(e.st==='work'&&!A.some(a=>a.e===e.id)){e.task=null;e.st='out';e.seated=false;e.standing=true;e.seat=null;const sp=NAV.lounge[3];e.spot=sp;e.loc=loungeEntry(sp);e.root.position.set(sp.x,0,sp.z);e.yaw=sp.ang;e.root.rotation.y=sp.ang;e.seat=sp;e.seated=true;e.standing=false;e.cur=null;act(e,'sit');e.arrived=true;e.b=4;e.root.position.y=seatY(e)}}
 act_.forEach(e=>upgradeEmployee(e));
 applyOrg()}
async function loadOffice(g,{first=false}={}){
 const L=LAYOUTS[g];if(!L)return;
 if(switching){pendingG=g;return}switching=true;
 if(!first){fadeEl.classList.add('on');await sleep(360)}
 E.forEach(e=>{e.screen=null;if(e.root)e.root.visible=false});
 if(world){world.dispose();world=null}
 const _b=performance.now();world=buildWorld(L,{low:LOW()});scene.add(world.group);console.log('stage buildWorld',Math.round(performance.now()-_b));LAY=L;NAV=L.nav;curG=g;
 HOME.pos.set(...L.home.pos);HOME.tgt.set(...L.home.tgt);city.rotation.y=L.cityRot||0;
 if(first){camera.position.copy(HOME.pos);controls.target.copy(HOME.tgt);controls.update()}
 else{camera.position.copy(HOME.pos);controls.target.copy(HOME.tgt);controls.update();setMode('view')}
 const _e=performance.now();if(window.__gfx)window.__gfx.setEnv(LOW()?L.palette.hdri.replace('_1k','_512'):L.palette.hdri,L.palette.envI.day);console.log('stage env',Math.round(performance.now()-_e));
 placeTeam();applyTime();drawOrg();render();
 if(!first){await Promise.race([world.ready,sleep(2500)]);fadeEl.classList.remove('on')}
 switching=false;if(pendingG&&pendingG!==curG){const nx=pendingG;pendingG=null;loadOffice(nx)}}
window.__gfx=upgrade({renderer,scene,camera,quality:QUAL});

/* ───────── boot: first frame fast, heavy assets stream in afterwards ───────── */
const t0=performance.now();const step=(pct,txt)=>{$('lp').style.width=pct+'%';if(txt)$('lt').textContent=txt;console.log('stage',Math.round(performance.now()-t0),txt||'')};
(async()=>{
 step(8,'بنجهز المشهد…');applyTime();
 try{Object.assign(MAN,await fetch('assets/manifest.json').then(r=>r.json()))}catch{}
 E.forEach((e,i)=>{e.i=0;e.q=[];e.done=0;e.chat=[];initEmployee(e)});
 step(30,'بنبني المكتب…');
 await loadOffice(SEL.g,{first:true});
 step(80,'أول لقطة…');
 renderAps();render();log(null,'المكتب فتح، والفريق بدأ الشغل');startTimer();frame();
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 step(100);$('loading').classList.add('done');document.body.dataset.ready='1';window.__vo.tFirstFrame=Math.round(performance.now()-t0);console.log('first frame ms',window.__vo.tFirstFrame);
 setInterval(()=>{$('clock').textContent=(LAY?LAY.floorLabel:'الدور ٤٢')+' · '+new Date().toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})},1000);
 /* stream: characters of the active office, then furniture models */
 await Promise.all([...AE().map(e=>upgradeEmployee(e)),world.ready]);
 streamDone=true;showProg();document.body.dataset.full='1';window.__vo.tFull=Math.round(performance.now()-t0);console.log('full ms',window.__vo.tFull);
})();
