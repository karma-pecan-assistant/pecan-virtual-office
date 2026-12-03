import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {CSS2DRenderer,CSS2DObject} from 'three/addons/renderers/CSS2DRenderer.js';
import {upgrade} from './gfx.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>Math.round(x).toLocaleString('ar-EG');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FONT='"IBM Plex Sans Arabic", Tahoma, sans-serif';

/* ───────── renderer, camera, labels ───────── */
const host=$('scene');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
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
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-18,right:18,top:14,bottom:-14,near:1,far:120});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
scene.add(sun,sun.target);
const lamps=[[2,3.1,-4.6],[6,3.1,0.8],[-8.5,3.1,-5],[-9.5,3.1,4.6]].map(p=>{const l=new THREE.PointLight(0xffd6a0,1,13,1.6);l.position.set(...p);scene.add(l);return l});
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
 while(made<150&&guard++<3000){const hero=made<5;const a=hero?-Math.PI*.78+made*.28:-Math.PI*.95+Math.random()*Math.PI*1.25,r=hero?48+made*7:80+Math.random()*380;const x=Math.cos(a)*r+8,z=Math.sin(a)*r-6;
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

/* ───────── materials & helpers ───────── */
const M={
 floor:new THREE.MeshStandardMaterial({color:0xd8d2c8,roughness:.2}),
 wood:new THREE.MeshStandardMaterial({color:0x9a6a43,roughness:.5}),
 white:new THREE.MeshStandardMaterial({color:0xf1efea,roughness:.55}),
 dark:new THREE.MeshStandardMaterial({color:0x202328,roughness:.45}),
 chair:new THREE.MeshStandardMaterial({color:0x2a2c30,roughness:.5}),
 chrome:new THREE.MeshStandardMaterial({color:0xd0d4da,metalness:1,roughness:.22}),
 glass:new THREE.MeshStandardMaterial({color:0xcfeee9,transparent:true,opacity:.12,roughness:.04,metalness:.7,depthWrite:false}),
 frame:new THREE.MeshStandardMaterial({color:0x34383e,metalness:.7,roughness:.35}),
 wall:new THREE.MeshStandardMaterial({color:0xece7df,roughness:.9}),
 accent:new THREE.MeshStandardMaterial({color:0xa6d7c1,roughness:.85}),
 sofa:new THREE.MeshStandardMaterial({color:0x9fd3bb,roughness:.9}),
 rug:new THREE.MeshStandardMaterial({color:0xcbd9d0,roughness:1}),
 leaf:new THREE.MeshStandardMaterial({color:0x3f7d4f,roughness:.75}),
 leaf2:new THREE.MeshStandardMaterial({color:0x5c9a5f,roughness:.75}),
 pot:new THREE.MeshStandardMaterial({color:0xe9e5dd,roughness:.7}),
 strip:new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffe1b8,emissiveIntensity:1.2})};
const office=new THREE.Group();scene.add(office);
function B(w,h,d,mat,x,y,z,par=office,cast=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;par.add(m);return m}
function C(rt,rb,h,mat,x,y,z,par=office,seg=24){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;par.add(m);return m}
function canvasTex(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return {c,g:c.getContext('2d'),t}}

/* ───────── the floor ───────── */
B(26.4,.4,18.4,M.floor,0,-.2,0,office,false);
B(26.8,.7,18.8,M.dark,0,-.75,0,office,false);
B(.3,3.4,18.4,M.wall,-13.05,1.7,0);
B(.06,3.0,5.6,M.accent,-12.88,1.6,4.6);
B(26.4,3.4,.04,M.glass,0,1.7,-9.12,office,false);B(.04,3.4,18.4,M.glass,13.12,1.7,0,office,false);
for(let x=-13;x<=13.1;x+=2.93)B(.07,3.4,.12,M.frame,x,1.7,-9.1);
for(let z=-9.1;z<=9.2;z+=3.06)B(.12,3.4,.07,M.frame,13.1,1.7,z);
B(26.4,.12,.16,M.frame,0,3.42,-9.1);B(.16,.12,18.4,M.frame,13.1,3.42,0);B(26.4,.08,.14,M.frame,0,.04,-9.1);B(.14,.08,18.4,M.frame,13.1,.04,0);
B(.16,.12,18.4,M.frame,-13.05,3.42,0);
B(26.2,.04,.12,M.strip,0,3.34,-8.98,office,false);B(.12,.04,18.2,M.strip,12.98,3.34,0,office,false);
/* meeting room: glass box, door on the aisle */
const MR=new THREE.Group();office.add(MR);
B(.04,3.2,5.9,M.glass,-4,1.6,-6.15,MR,false);B(.04,3.2,1.0,M.glass,-4,1.6,-1.5,MR,false);B(9,3.2,.04,M.glass,-8.5,1.6,-1,MR,false);
[[-4,-9.1],[-4,-3.2],[-4,-2.0],[-4,-1],[-13,-1],[-8.5,-1]].forEach(([x,z])=>B(.08,3.2,.08,M.frame,x,1.6,z,MR));
B(.1,.08,8.1,M.frame,-4,3.2,-5.05,MR);B(9,.08,.1,M.frame,-8.5,3.2,-1,MR);B(.1,.05,1.2,M.frame,-4,2.4,-2.6,MR);
B(4.4,.07,1.7,M.wood,-8.5,.75,-5,MR);B(.3,.72,1,M.dark,-9.9,.36,-5,MR);B(.3,.72,1,M.dark,-7.1,.36,-5,MR);
B(5.2,.01,3.6,M.rug,-8.5,.006,-5,MR,false);
const wallScr=canvasTex(1024,576);
{const f=B(.1,2.14,3.78,M.dark,-12.85,1.78,-5,MR);const s=new THREE.Mesh(new THREE.PlaneGeometry(3.6,2.02),new THREE.MeshBasicMaterial({map:wallScr.t,toneMapped:false}));s.position.set(-12.79,1.78,-5);s.rotation.y=Math.PI/2;MR.add(s);void f}
/* lounge */
B(5.6,.01,5.2,M.rug,-9.9,.006,4.6,office,false);
B(.95,.42,4.3,M.sofa,-12.3,.21,4.6);B(.28,.9,4.3,M.sofa,-12.74,.58,4.6);B(.95,.62,.25,M.sofa,-12.3,.31,2.33);B(.95,.62,.25,M.sofa,-12.3,.31,6.87);
[3.4,4.6,5.8].forEach(z=>B(.8,.12,1.12,M.sofa,-12.22,.47,z));
[3.7,5.5].forEach(z=>{B(.85,.42,.85,M.sofa,-8.95,.21,z);B(.22,.8,.85,M.sofa,-8.6,.5,z);B(.85,.55,.16,M.sofa,-8.95,.3,z-.43);B(.85,.55,.16,M.sofa,-8.95,.3,z+.43)});
C(.55,.55,.04,M.wood,-10.4,.42,4.6);C(.06,.06,.4,M.dark,-10.4,.2,4.6);C(.3,.3,.02,M.dark,-10.4,.01,4.6);
B(3.2,1.0,.7,M.white,-8.6,.5,1.55);B(3.24,.05,.74,M.wood,-8.6,1.02,1.55);B(.45,.5,.4,M.dark,-9.6,1.3,1.5);C(.05,.05,.1,M.white,-8.9,1.1,1.6);C(.05,.05,.1,M.white,-8.75,1.1,1.62);
function plant(x,z,s=1){const g=new THREE.Group();g.position.set(x,0,z);g.userData={plant:1,s};office.add(g);C(.22*s,.17*s,.45*s,M.pot,0,.225*s,0,g);
 for(let i=0;i<7;i++){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(.28*s,0),i%2?M.leaf:M.leaf2);m.position.set((Math.random()-.5)*.4*s,(.6+Math.random()*.7)*s,(Math.random()-.5)*.4*s);m.scale.set(1,1.4,1);m.castShadow=true;g.add(m)}}
[[-12.4,1.4,1.2],[-12.4,7.9,1.3],[-4.6,8.2,1],[12.4,-8.4,1.3],[12.4,8.3,1.2],[-3.4,-8.5,1.1],[10.7,3.4,.9],[-7.6,7.9,.9]].forEach(p=>plant(...p));

/* chairs & desks */
function chair(x,z,ang){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ang;office.add(g);
 B(.52,.08,.5,M.chair,0,.48,0,g);B(.5,.62,.07,M.chair,0,.86,-.25,g);B(.05,.08,.38,M.chrome,-.27,.62,-.02,g);B(.05,.08,.38,M.chrome,.27,.62,-.02,g);
 C(.03,.03,.38,M.chrome,0,.26,0,g,10);for(let i=0;i<5;i++){const a=i/5*Math.PI*2;const s=B(.34,.03,.04,M.chrome,Math.sin(a)*.17,.06,Math.cos(a)*.17,g);s.rotation.y=a+Math.PI/2}return g}
const chartTex=(()=>{const {c,g,t}=canvasTex(512,288);g.fillStyle='#0d1726';g.fillRect(0,0,512,288);g.strokeStyle='#1f3350';for(let y=40;y<288;y+=40){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke()}
 [['#7fe0b0',.5],['#f5b52e',.35]].forEach(([col,v])=>{g.strokeStyle=col;g.lineWidth=3;g.beginPath();let y=200;for(let x=0;x<=512;x+=16){y+=(Math.random()-.5+(.5-v)*.3)*26;y=Math.max(40,Math.min(260,y));x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()});void c;return t})();
function desk(x,z){B(1.8,.06,.86,M.wood,x,.74,z);B(.05,.72,.8,M.white,x-.86,.36,z);B(.42,.6,.78,M.white,x+.66,.3,z);
 B(.45,.02,.15,M.white,x,.78,z+.18);B(.08,.02,.11,M.white,x+.38,.78,z+.2);
 const mon=(mx,map)=>{B(.62,.38,.03,M.dark,mx,1.13,z-.25);B(.04,.28,.04,M.dark,mx,.9,z-.28);B(.2,.02,.14,M.dark,mx,.78,z-.28);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(.58,.34),new THREE.MeshBasicMaterial({map,toneMapped:false}));s.position.set(mx,1.13,z-.232);office.add(s)};
 const sc=canvasTex(512,300);mon(x-.33,sc.t);mon(x+.33,chartTex);C(.04,.035,.09,M.white,x-.75,.82,z+.1);return sc}

/* ───────── team ───────── */

/* ───────── enclosed rooms (data-driven): reception, kitchen, break area, bathroom ───────── */
M.tile=new THREE.MeshStandardMaterial({color:0xeeeeea,roughness:.35});
M.mirror=new THREE.MeshStandardMaterial({color:0xdfe8ee,roughness:.04,metalness:1});
M.steel=new THREE.MeshStandardMaterial({color:0xb9bfc6,roughness:.3,metalness:.85});
const ROOMS_DATA=[
 {id:'reception',name:'استقبال',x0:-2.5,x1:2.5,door:0,floor:M.wood,props:'reception'},
 {id:'kitchen',name:'مطبخ',x0:2.5,x1:7,door:4.75,floor:M.tile,props:'kitchen'},
 {id:'break',name:'بريك اريا',x0:7,x1:10.5,door:8.75,floor:M.rug,props:'break'},
 {id:'bath',name:'حمام',x0:10.5,x1:13,door:11.75,floor:M.tile,props:'bath',closed:true}];
{const Z0=3.8,Z1=8.95,H=3.2,DW=1.1;
 const label=(txt,x,y,z,w,h,rot)=>{const t=canvasTex(512,128);t.g.fillStyle='#1b2430';t.g.fillRect(0,0,512,128);t.g.fillStyle='#f4e3c1';t.g.font=`700 64px ${FONT}`;t.g.textAlign='center';t.g.textBaseline='middle';t.g.fillText(txt,256,66);t.t.needsUpdate=true;
  const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t.t,toneMapped:false}));p.position.set(x,y,z);p.rotation.y=rot;office.add(p);return t};
 const tag=document.fonts?document.fonts.ready:Promise.resolve();
 ROOMS_DATA.forEach(r=>{const w=r.x1-r.x0,cx=(r.x0+r.x1)/2,cz=(Z0+Z1)/2,d=Z1-Z0;
  B(w,.03,d,r.floor,cx,.015,cz,office,false);
  const L=r.door-DW/2-r.x0,Rr=r.x1-(r.door+DW/2);
  B(L,H,.12,M.wall,r.x0+L/2,H/2,Z0);B(Rr,H,.12,M.wall,r.x1-Rr/2,H/2,Z0);B(DW,H-2.15,.12,M.wall,r.door,2.15+(H-2.15)/2,Z0);
  B(.06,2.15,.16,M.dark,r.door-DW/2,1.075,Z0);B(.06,2.15,.16,M.dark,r.door+DW/2,1.075,Z0);B(DW,.06,.16,M.dark,r.door,2.15,Z0);
  if(r.closed)B(DW-.04,2.1,.05,M.wood,r.door,1.05,Z0);
  B(.12,H,d,M.wall,r.x0,H/2,cz);B(w,H,.12,M.wall,cx,H/2,Z1);
  B(L,.1,.04,M.dark,r.x0+L/2,.05,Z0+.08,office,false);B(Rr,.1,.04,M.dark,r.x1-Rr/2,.05,Z0+.08,office,false);B(w,.1,.04,M.dark,cx,.05,Z1-.08,office,false);
  B(w*.6,.04,.14,M.strip,cx,H-.04,cz,office,false);
  label(r.name,r.door,2.55,Z0-.07,.95,.24,Math.PI);
  const P=r.props,py=Z1;
  if(P==='reception'){B(2.4,1.05,.7,M.white,cx,.52,6.0);B(2.5,.05,.78,M.wood,cx,1.07,6.0);B(.4,.28,.3,M.dark,cx-.6,1.25,6.0);
   const lg=canvasTex(512,256);lg.g.fillStyle='#23201c';lg.g.fillRect(0,0,512,256);lg.g.fillStyle='#d9b46c';lg.g.font=`800 110px ${FONT}`;lg.g.textAlign='center';lg.g.textBaseline='middle';lg.g.fillText('Pecan',256,96);lg.g.font=`500 40px ${FONT}`;lg.g.fillText('بيكان لدعم الأعمال',256,190);
   const pl=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.6),new THREE.MeshBasicMaterial({map:lg.t,toneMapped:false}));pl.position.set(cx,1.9,Z1-.07);pl.rotation.y=Math.PI;office.add(pl);
   [-1.6,-.9,-.2].forEach((dx,i)=>B(.6,.42,.6,M.sofa,cx+dx-.1,.21,4.6));plant(r.x1-.45,Z1-.5,1.1);}
  if(P==='kitchen'){B(4.2,.9,.6,M.white,cx,.45,Z1-.4);B(4.26,.05,.66,M.wood,cx,.92,Z1-.4);B(4.2,.62,.03,M.tile,cx,1.25,Z1-.1);
   B(.7,.04,.42,M.steel,cx-.8,.95,Z1-.4);C(.02,.02,.3,M.steel,cx-.8,1.1,Z1-.6);B(4.2,.8,.35,M.white,cx,2.3,Z1-.25);
   B(.3,.35,.3,M.dark,cx+.6,1.12,Z1-.4);B(.5,.3,.4,M.dark,cx+1.4,1.1,Z1-.4);B(.8,1.9,.7,M.steel,r.x0+.55,.95,Z1-.5);
   B(1.2,.04,.8,M.wood,cx,.9,6.2);C(.04,.04,.86,M.dark,cx,.45,6.2);}
  if(P==='break'){B(2.4,.9,.5,M.white,cx,.45,Z1-.35);B(2.46,.05,.56,M.wood,cx,.92,Z1-.35);B(.3,.38,.3,M.dark,cx-.6,1.14,Z1-.35);C(.07,.06,.1,M.white,cx+.3,.99,Z1-.35);
   [[cx-.8,5.4],[cx+.8,5.4]].forEach(([tx,tz])=>{C(.38,.38,.04,M.wood,tx,.72,tz);C(.04,.04,.7,M.dark,tx,.35,tz);chair(tx-.5,tz,Math.PI/2);chair(tx+.5,tz,-Math.PI/2)});plant(r.x1-.4,4.4,.9);}
  if(P==='bath'){B(1.3,.8,.5,M.white,cx-.2,.4,Z1-.35);B(.6,.04,.4,M.steel,cx-.2,.82,Z1-.35);B(1.0,.9,.03,M.mirror,cx-.2,1.6,Z1-.1);
   B(.04,2.0,1.6,M.white,r.x0+1.1,1.0,Z1-.9);B(.4,.4,.55,M.white,r.x0+.5,.2,Z1-.5);}
 });}
const E=[
 {id:'noor',name:'نور',role:'السكرتارية والإيميلات',char:'Suzie',voice:'airy',hex:'#4f9c7a',desk:[0,-5],pool:[['فرز إيميلات الصبح من الشركات التلاتة',0],['مسودة رد على استفسار مورد',1],['تجهيز أجندة اجتماع بكرة',0],['متابعة توقيع عقد مع عميل',1]]},
 {id:'karim',name:'كريم',role:'المحاسب: قيود Odoo',char:'Josh',voice:'rounded',hex:'#3b5f8f',desk:[4,-5],pool:[['تسجيل ١٢ فاتورة مورد في Odoo',0],['قيد مصروفات من فويس نوت',1],['مطابقة كشف حساب البنك',0],['قيد إهلاك الشهر',1]]},
 {id:'laila',name:'ليلى',role:'الضرايب والالتزامات',char:'Martha',voice:'glassy',hex:'#a5523d',desk:[8,-5],pool:[['مراجعة الفواتير الإلكترونية المرفوضة',0],['تجهيز إقرار القيمة المضافة',1],['مراجعة استمارات التأمينات',0],['تنبيه بموعد إقرار الخصم والإضافة',0]]},
 {id:'youssef',name:'يوسف',role:'التحصيل والمتابعة',char:'Joe',voice:'buttery',hex:'#8a7424',desk:[2,.6],pool:[['تحديث أعمار الديون',0],['إيميل متابعة لعميل متأخر ٤٥ يوم',1],['مطابقة تحصيلات الأسبوع',0]]},
 {id:'hala',name:'هالة',role:'التقارير والتحليل',char:'Louise',voice:'airy',hex:'#6e4a6b',desk:[6,.6],pool:[['ملخص الأداء الأسبوعي لكل شركة',0],['تقرير التدفق النقدي المتوقع',1],['مقارنة الموازنة بالفعلي',0]]}];
const byId=id=>E.find(e=>e.id===id);
/* بيانات الهيكل: مجموعات ← شركات/أقسام ← موظفين. عدّل هنا بس من غير ما تلمس كود المشهد. */
const SECRETARY={name:'كارما',role:'سكرتيرة على كل الشركات'};
const GROUPS=[
 {id:'bd',name:'بيوند داتا',depts:[{id:'bd-eg',name:'مصر',emps:['karim','laila']},{id:'bd-ae',name:'دبي / الإمارات',emps:['youssef']},{id:'bd-au',name:'أستراليا',emps:[]},{id:'bd-tv',name:'ThreatVerse',emps:[]},{id:'bd-pr',name:'Praesidium',emps:[]},{id:'bd-mx',name:'Maxyield Holding',emps:[]}]},
 {id:'itex',name:'آيتكس',depts:[{id:'itex-ii',name:'Information Intelligence',emps:['hala']},{id:'itex-ar',name:'آيتكس العربية',emps:[]},{id:'itex-mi',name:'مياه للزراعات',emps:[]},{id:'itex-ae',name:'آيتكس دبي',emps:[]}]},
 {id:'pecan',name:'بيكان',depts:[{id:'pecan',name:'بيكان',emps:['noor']}]}];
GROUPS.forEach(g=>g.depts.forEach(d=>d.emps.forEach(id=>{const e=byId(id);if(e){e.g=g.id;e.d=d.id}})));
const SEL={g:null,d:null};
const vis=e=>!SEL.g||(SEL.d?e.d===SEL.d:e.g===SEL.g);
function applyOrg(){
 for(const e of E){const v=vis(e);if(e.root)e.root.visible=v;if(e.tagEl)e.tagEl.style.display=v?'':'none';if(e.hit)e.hit.userData.off=!v}}
function drawOrg(){
 const g=GROUPS.find(x=>x.id===SEL.g);
 $('orgG').innerHTML=`<button data-g="" class="${SEL.g?'':'on'}">الكل</button>`+GROUPS.map(x=>`<button data-g="${x.id}" class="${SEL.g===x.id?'on':''}">${esc(x.name)}</button>`).join('');
 $('orgD').hidden=!g;$('orgD').innerHTML=g?`<button data-d="" class="${SEL.d?'':'on'}">كل ${esc(g.name)}</button>`+g.depts.map(d=>`<button data-d="${d.id}" class="${SEL.d===d.id?'on':''}">${esc(d.name)}<small>${n(d.emps.length)}</small></button>`).join(''):''}
function setOrg(g,d){SEL.g=g||null;SEL.d=d||null;drawOrg();applyOrg();if(chatE&&!vis(chatE)){chatE=null;showView('vTeam');goHome()}render()}
function karmaList(){return GROUPS.map(g=>`<div class="kg">${esc(g.name)}</div>`+g.depts.map(d=>d.emps.map(id=>byId(id)).filter(Boolean).map(e=>`<button class="card" data-k="${e.id}"><div class="row"><span class="av" style="background:${e.hex}">${esc(e.name[0])}</span><div><div class="nm">${esc(e.name)}</div><div class="rl">${esc(d.name)} · ${esc(e.role)}</div></div></div></button>`).join('')).join('')).join('')}

E.forEach(e=>{const [x,z]=e.desk;e.screen=desk(x,z);e.chair={x,z:z+.72,ang:Math.PI,top:.52};chair(x,z+.72,Math.PI)});
const MEET=[[-9.9,-3.95,Math.PI],[-8.5,-3.95,Math.PI],[-7.1,-3.95,Math.PI],[-9.2,-6.05,0],[-7.8,-6.05,0]];
MEET.forEach(([x,z,a])=>chair(x,z,a));chair(-5.8,-5,-Math.PI/2);
const LOUNGE=[{x:-12.22,z:3.4,ang:Math.PI/2,top:.53,sofa:1},{x:-12.22,z:4.6,ang:Math.PI/2,top:.53,sofa:1},{x:-12.22,z:5.8,ang:Math.PI/2,top:.53,sofa:1},{x:-9.05,z:3.7,ang:-Math.PI/2,top:.5,sofa:2},{x:-9.05,z:5.5,ang:-Math.PI/2,top:.5,sofa:2}];

/* routes: two hubs on the west corridor; every place knows its way in from its hub */
const HUB={N:[-3,-2.6],S:[-3,3.2]};
const deskEntry=e=>{const c=e.chair;return c.z<0?{hub:'N',pts:[[c.x,-2.6],[c.x,c.z+.85],[c.x,c.z]],seat:c}:{hub:'S',pts:[[c.x,3.2],[c.x,c.z+.85],[c.x,c.z]],seat:c}};
const loungeEntry=s=>({hub:'S',pts:s.sofa===1?[[-8,3.35],[-11.45,3.35],[-11.45,s.z],[s.x,s.z]]:[[-8,3.0],[-9.75,3.0],[-9.75,s.z],[s.x,s.z]],seat:s,spot:s,ang:s.ang});
const meetEntry=i=>{const [x,z,a]=MEET[i];return {hub:'N',pts:z>-5?[[-4.6,-2.6],[x,-2.6],[x,z]]:[[-4.6,-2.6],[-11.6,-2.6],[-11.6,-6.9],[x,-6.9],[x,z]],seat:{x,z,ang:a,top:.52}}};
function route(e,dest){const p=e.loc.pts.slice(0,-1).reverse();p.push(HUB[e.loc.hub]);if(dest.hub!==e.loc.hub)p.push(HUB[dest.hub]);return p.concat(dest.pts)}

/* ───────── characters ───────── */
const ANIM={type:'typing',sit:'sitting-idle',talk:'sitting-talking',up:'stand-up',down:'stand-to-sit',walk:'walking',wave:'waving',idle:'idle'};
const base=s=>s.replace(/^mixamorig\d*/,'');
const BLOB={noor:'b56a95ba7599a089711529aa455590c7',karim:'d6e7481e6de603ab69cf821d482df86b',laila:'b9230297f78ba57133f11f7c0905056e',youssef:'9a29a209b0dc2ac0af8299872ef8b86e',hala:'3083ac84941c1a7a88d73ff819a68cc8',
 typing:'9fb5c717d460279d5fa6a732697717c8','sitting-idle':'d73b8b7bfd2140eb125b9439384df779','sitting-talking':'07ed16086d41364c513d9f703440964b','stand-up':'f16039aaee393083aac03801849f5831','stand-to-sit':'1d57297f23df96ff59cbaf625d31bd71',walking:'876b42c4c1607439e7a118ea2e0ab46a',waving:'5bb20be6aaadd5361001b6834ad5db05',idle:'95b9e2242032f3da78bb65e6e5dc211b'};
const LOCAL=true;
const assetUrl=(k,local)=>LOCAL?local:'/_blob/'+BLOB[k];
const prog={},progTotal={};
function showProg(){const l=Object.values(prog).reduce((a,b)=>a+b,0),t=Object.values(progTotal).reduce((a,b)=>a+b,0);
 $('lp').style.width=(t?Math.min(98,l/t*100):Math.min(90,l/3e5)).toFixed(1)+'%';$('lt').textContent='بنحمّل الفريق… '+(l/1048576).toLocaleString('ar-EG',{maximumFractionDigits:1})+' ميجا'}
const loader=new FBXLoader();
const gltf=new GLTFLoader();gltf.setMeshoptDecoder(MeshoptDecoder);
const loadG=url=>gltf.loadAsync(url,ev=>{prog[url]=ev.loaded;if(ev.lengthComputable)progTotal[url]=ev.total;showProg()}).then(g=>g.scene);
const load=url=>loader.loadAsync(url,ev=>{prog[url]=ev.loaded;if(ev.lengthComputable)progTotal[url]=ev.total;showProg()});
function retarget(model,clip){const map={};model.traverse(o=>{if(o.isBone)map[base(o.name)]=o.name});const c=clip.clone();
 c.tracks=c.tracks.filter(t=>{const i=t.name.lastIndexOf('.'),b=t.name.slice(0,i),prop=t.name.slice(i+1);const nm=map[base(b)];if(!nm||prop==='scale')return false;if(prop==='position'&&!/Hips$/.test(nm))return false;t.name=nm+'.'+prop;
  if(prop==='position'&&/Hips$/.test(nm)){const v=t.values;for(let k=0;k<v.length;k+=3){v[k]=0;v[k+2]=0}}return true});return c}
function pbr(model){model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
 const conv=m=>{const s=new THREE.MeshStandardMaterial({name:m.name,color:m.color||0xffffff,map:m.map||null,normalMap:m.normalMap||null,roughness:.72,metalness:0,transparent:!!m.transparent,opacity:m.opacity??1,side:m.side});
  if(s.map)s.map.colorSpace=THREE.SRGBColorSpace;if(/lash|brow|hair/i.test(m.name)&&s.map){s.alphaTest=.45;s.transparent=false}return s};
 o.material=Array.isArray(o.material)?o.material.map(conv):conv(o.material)})}

function mannequin(e){const g=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color:e.hex,roughness:.6});
 const b=new THREE.Mesh(new THREE.CapsuleGeometry(.2,.75,6,12),mat);b.position.y=.95;b.castShadow=true;g.add(b);
 const h=new THREE.Mesh(new THREE.SphereGeometry(.14,20,14),new THREE.MeshStandardMaterial({color:0xe2bf9f,roughness:.6}));h.position.y=1.62;h.castShadow=true;g.add(h);return g}

async function buildTeam(){
 let clips=null,models={};
 try{const names=Object.values(ANIM);const files=await Promise.all(names.map(nm=>load(assetUrl(nm,`assets/anims/${nm}.fbx`))));clips={};names.forEach((nm,i)=>clips[nm]=files[i].animations[0]);
  await Promise.all(E.map(async e=>{models[e.id]=await loadG(assetUrl(e.id,`assets/chars/${e.id}.glb`))}))}
 catch(err){console.warn('characters not loaded, using stand-ins',err);clips=null}
 for(const e of E){
  e.root=new THREE.Group();scene.add(e.root);
  if(clips&&models[e.id]){const m=models[e.id];m.scale.setScalar(.01);pbr(m);e.root.add(m);e.model=m;e.mixer=new THREE.AnimationMixer(m);e.actions={};
   for(const [k,file] of Object.entries(ANIM))e.actions[k]=e.mixer.clipAction(retarget(m,clips[file]));
   e.mixer.addEventListener('finished',ev=>{if(ev.action===e.cur&&e.onDone){const f=e.onDone;e.onDone=null;f()}});
   /* measure sitting hip height so every seat lines up */
   e.actions.sit.play();e.mixer.update(0);m.updateMatrixWorld(true);let hip=null;m.traverse(o=>{if(o.isBone&&/Hips$/.test(o.name)&&!hip)hip=o});
   const v=new THREE.Vector3();hip.getWorldPosition(v);e.sitHip=v.y;e.actions.sit.stop()}
  else{e.model=mannequin(e);e.root.add(e.model);e.actions=null;e.sitHip=.95}
  const hit=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,1.8,10),new THREE.MeshBasicMaterial({visible:false}));hit.position.y=.9;hit.userData.e=e;e.root.add(hit);e.hit=hit;
  const d=document.createElement('div');d.className='tag';d.innerHTML='<i></i><b></b><span></span>';d.addEventListener('click',()=>openChat(e));e.tagEl=d;
  e.label=new CSS2DObject(d);e.label.position.set(0,1.5,0);e.root.add(e.label);
 }
 return !!clips}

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
function freeSpot(){const used=E.map(x=>x.spot).filter(Boolean);const opts=LOUNGE.filter(s=>!used.includes(s));return opts[Math.floor(Math.random()*opts.length)]||LOUNGE[0]}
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
function drawWall(){const {g,t}=wallScr;const W=1024,H=576;g.fillStyle='#0b1220';g.fillRect(0,0,W,H);g.direction='rtl';g.textAlign='right';
 g.fillStyle='#eef3f8';g.font=`700 44px ${FONT}`;g.fillText('لوحة اليوم',W-48,78);g.fillStyle='#8fa6c4';g.font=`500 24px ${FONT}`;g.fillText(new Date().toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'}),W-48,118);
 const k=[['مهام خلصت',n(done)],['مستني موافقتك',n(A.length)],['ساعات اتوفرت',(done*12/60).toLocaleString('ar-EG',{maximumFractionDigits:1})]];
 k.forEach(([l,v],i)=>{const x=W-48-i*300;g.fillStyle=i===1&&A.length?'#f5b52e':'#9ff0c6';g.font=`700 64px ${FONT}`;g.fillText(v,x,210);g.fillStyle='#8fa6c4';g.font=`500 22px ${FONT}`;g.fillText(l,x,246)});
 E.forEach((e,i)=>{const y=310+i*50;g.fillStyle='#eef3f8';g.font=`600 26px ${FONT}`;g.fillText(e.name,W-48,y+10);g.fillStyle='#1d2d44';g.fillRect(48,y-8,W-260,16);g.fillStyle=e.hex;const w=(W-260)*(e.task?e.p:0)/100;g.fillRect(48+(W-260)-w,y-8,w,16)});t.needsUpdate=true}

/* ───────── panel UI ───────── */
const LBL={work:'شغال',wait:'محتاج موافقتك',out:'استراحة',back:'راجع لمكتبه',meet:'في الاجتماع'};
function status(e){return e.st==='work'?n(e.p)+'٪':LBL[e.st]||''}
function render(){
 applyOrg();
 for(const e of E){if(!e.tagEl)continue;e.tagEl.className='tag '+(e.st==='work'?'work':e.st==='wait'?'wait':'')+(chatE===e?' sel':'')+(e.talking?' talk':'');
  e.tagEl.querySelector('b').textContent=e.name;e.tagEl.querySelector('span').textContent=status(e);drawScreen(e)}
 drawWall();
 if(!$('tTeam').hidden)$('tTeam').innerHTML=(E.some(vis)?'':'<div class="emptyorg">لسه مفيش موظفين في القسم ده. هيتضافوا من بيانات الهيكل.</div>')+E.filter(vis).map(e=>`<button class="card" data-id="${e.id}"><div class="row"><span class="av" style="background:${e.hex}">${esc(e.name[0])}</span><div><div class="nm">${esc(e.name)}</div><div class="rl">${esc(e.role)}</div></div><span class="pill ${e.st==='work'?'work':e.st==='wait'?'wait':''}">${LBL[e.st]||''}</span></div>
  <div class="tk">${e.task?esc(e.task.t):'استراحة، وبعدها: '+esc((e.q[0]||e.pool[e.i%e.pool.length])[0])}</div><div class="prog"><i style="width:${e.task?e.p:0}%"></i></div></button>`).join('');
 $('k1').textContent=n(E.filter(e=>e.st==='work').length);$('k2').textContent=n(A.length);$('k3').textContent=n(done);$('k4').textContent=(done*12/60).toLocaleString('ar-EG',{maximumFractionDigits:1});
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
function openChat(e){if(meeting){return}if(!vis(e))setOrg(e.g,e.d);chatE=e;e.chat=e.chat||[];showView('vChat');$('cAv').style.background=e.hex;$('cAv').textContent=e.name[0];$('cNm').textContent=e.name;$('cRl').textContent=e.role;
 renderMsgs();renderAlert();$('chips').innerHTML=['إيه آخر حاجة خلصتها؟','إيه اللي معطلك؟','خلّص المهمة دي الأول','لخّصلي يومك'].map(t=>`<button type="button">${t}</button>`).join('');
 focusOn(e);render();setTimeout(()=>$('cIn').focus(),300)}
function renderAlert(){const e=chatE;const a=e&&A.find(x=>x.e===e.id);$('cAlert').innerHTML=a?`<div class="alert"><p>${esc(e.name)} محتاج موافقتك على: <b>${esc(a.t)}</b></p><div class="row"><button class="pri" data-ok="${a.id}">موافقة</button><button data-no="${a.id}">رفض</button></div></div>`:''}
function renderMsgs(){const e=chatE;$('msgs').innerHTML=(e.chat.length?'':`<div class="msg sys">إنت قاعد مع ${esc(e.name)} دلوقتي. اسأله عن شغله أو اديله مهمة.</div>`)+e.chat.map(m=>`<div class="msg ${m.role==='user'?'me':'it'}">${esc(m.content)}</div>`).join('');const s=$('msgs').parentElement;s.scrollTop=s.scrollHeight}
$('back').addEventListener('click',()=>{chatE=null;showView('vTeam');goHome();render()});
$('chips').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b){$('cIn').value=b.textContent;$('cForm').requestSubmit()}});
function teamBrief(){return E.map(x=>`${x.name} (${x.role}): ${LBL[x.st]||''}${x.task?'، شغال على "'+x.task.t+'" '+Math.round(x.p)+'%':''}، خلص ${x.done} مهمة`).join('\n')}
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
 E.forEach((e,i)=>{meetSeats[e.id]=i;e.meetBound=false;e.inMeet=false;e.spot=null});
 E.forEach(e=>{if(e.path&&e.path.length){e.meetBound=false;return}goMeet(e)});
 fly(new THREE.Vector3(-4.5,3.7,-1.5),new THREE.Vector3(-8.7,.7,-5.1),1800);setMode('meet');log(null,'بدأ اجتماع الفريق')}
let meetRan=false;
function checkMeet(){if(meeting&&E.every(e=>e.inMeet)&&!meetRan){meetRan=true;runMeeting()}}
function mLine(who,text){const d=document.createElement('div');d.className='msg '+(who?'it':'sys');d.innerHTML=who?`<b style="color:${who.hex}">${esc(who.name)}</b><br>`:'';d.append(document.createTextNode(text));$('mMsgs').append(d);const s=$('mMsgs').parentElement;s.scrollTop=s.scrollHeight;return d}
async function say(e,text){e.talking=true;act(e,'talk');render();$('sub').hidden=false;$('sub').innerHTML=`<b>${esc(e.name)}:</b> `;$('sub').append(document.createTextNode(text));mLine(e,text);
 const spoke=await speak(text,e.voice);if(!spoke)await sleep(Math.max(2600,text.length*60));e.talking=false;if(meeting)act(e,'sit');render()}
async function runMeeting(){$('mSt').textContent='كل واحد بيقدم تقريره';mLine(null,'الفريق كله قاعد. بنبدأ التقارير.');
 const data=E.map(e=>({id:e.id,name:e.name,role:e.role,done_today:e.done,current:e.task?e.task.t:null,progress:e.task?Math.round(e.p):null,waiting_approval:A.filter(a=>a.e===e.id).map(a=>a.t),queue:e.q.map(q=>q[0])}));
 let rep=null;
 if(sample){try{rep=await sample.json(`إنت بتدير اجتماع فريق المكتب الافتراضي بتاع أحمد نايل (مدير مالي). لكل موظف اكتب تقريره بصوته بالعامية المصرية في جملتين بحد أقصى: خلص إيه، شغال على إيه، ومحتاج إيه من أحمد. البيانات (تجريبية):\n${JSON.stringify(data)}\nآخر نشاط:\n${recent.join('\n')}\nرجّع JSON بس بالشكل: {"reports":[{"id":"noor","text":"..."}],"summary":"تلات نقط قصيرة، كل نقطة في سطر"}`,{modelTier:'quick'})}catch(e){rep=null}}
 if(!rep||!Array.isArray(rep.reports))rep={reports:E.map(e=>({id:e.id,text:`خلصت النهارده ${n(e.done)} مهمة${e.task?'، ودلوقتي شغال على '+e.task.t+' ووصلت '+n(e.p)+'٪':''}.${A.some(a=>a.e===e.id)?' ومستني موافقتك على حاجة.':''}`})),summary:`الفريق خلص ${n(done)} مهمة النهارده.\nفيه ${n(A.length)} حاجة مستنية موافقتك.`};
 for(const r of rep.reports){if(!meeting)return;const e=byId(r.id);if(e&&r.text)await say(e,String(r.text))}
 if(!meeting)return;$('sub').hidden=true;mLine(null,'الملخص:\n'+String(rep.summary||''));$('mSt').textContent='اسأل الفريق أي سؤال، أو أنهِ الاجتماع';$('mIn').disabled=false;$('mIn').focus()}
$('mForm').addEventListener('submit',async ev=>{ev.preventDefault();const q=$('mIn').value.trim();if(!q||!meeting)return;$('mIn').value='';$('mIn').disabled=true;
 const d=document.createElement('div');d.className='msg me';d.textContent=q;$('mMsgs').append(d);
 let ans=null;if(sample){try{ans=await sample.json(`إنت بتدير اجتماع فريق أحمد نايل الافتراضي. الفريق:\n${teamBrief()}\nآخر نشاط:\n${recent.join('\n')}\nأحمد سأل: "${q}"\nاختار موظف أو اتنين الأنسب للرد، وكل واحد يرد بصوته بالعامية المصرية في جملتين بحد أقصى. البيانات تجريبية فمتخترعش أرقام حقيقية. رجّع JSON بس: {"answers":[{"id":"karim","text":"..."}]}`,{modelTier:'quick'})}catch(e){ans=null}}
 if(!ans||!Array.isArray(ans.answers))ans={answers:[{id:'hala',text:'سؤال مهم، هجمعلك الرد بعد الاجتماع. الردود الذكية بتشتغل لما تفتح الصفحة من Claude.'}]};
 for(const a of ans.answers){if(!meeting)return;const e=byId(a.id);if(e&&a.text)await say(e,String(a.text))}$('sub').hidden=true;$('mIn').disabled=false;$('mIn').focus()});
function endMeeting(){if(!meeting)return;meeting=false;meetRan=false;$('sub').hidden=true;if(tts)tts.stop();showView('vTeam');log(null,'خلص الاجتماع');setMode('view');goHome();
 E.forEach(e=>{e.meetBound=false;e.inMeet=false;e.talking=false;const resume=()=>{if(e.task&&A.some(a=>a.e===e.id)){e.st='wait';standUp(e,()=>{const c=e.chair;goTo(e,[[c.x+.75,c.z+.55]],()=>{face(e,0);act(e,'wave')})})}else goBack(e)};
  if(e.path&&e.path.length){e.onArrive=()=>{e.loc=e.loc||deskEntry(e);resume()};return}resume()});render()}
$('mEnd').addEventListener('click',endMeeting);

/* ───────── camera: fly, focus, walk ───────── */
let flyT=null;
function fly(pos,tgt,ms=1400){flyT={p0:camera.position.clone(),t0:controls.target.clone(),p1:pos.clone(),t1:tgt.clone(),s:performance.now(),ms};controls.autoRotate=false}
function goHome(){fly(HOME.pos,HOME.tgt,1600)}
function focusOn(e){const p=e.root.position,a=e.root.rotation.y;const f=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),r=new THREE.Vector3(Math.cos(a),0,-Math.sin(a));
 const tgt=p.clone().add(new THREE.Vector3(0,1.05,0));const pos=tgt.clone().addScaledVector(f,2.3).addScaledVector(r,1.7).add(new THREE.Vector3(0,1.25,0));fly(pos,tgt,1500)}
let mode='view';const keys={};let yaw=Math.PI,pitch=0,walkTo=null;const joyV={x:0,y:0};
function setMode(m){mode=m;['bView','bWalk','bMeet'].forEach(id=>$(id).classList.toggle('on',(m==='view'&&id==='bView')||(m==='walk'&&id==='bWalk')||(m==='meet'&&id==='bMeet')));
 controls.enabled=m!=='walk';$('walkhelp').hidden=m!=='walk';$('rooms').hidden=m!=='walk';$('joy').hidden=!(m==='walk'&&matchMedia('(pointer:coarse)').matches);walkTo=null;if(m==='walk'){flyT=null;camera.position.set(1,1.65,6.5);yaw=Math.PI;pitch=-.05}}
addEventListener('keydown',ev=>{if(ev.target.tagName==='INPUT')return;keys[ev.key.toLowerCase()]=true});addEventListener('keyup',ev=>{keys[ev.key.toLowerCase()]=false});
let drag=null;
renderer.domElement.addEventListener('pointerdown',ev=>{drag={x:ev.clientX,y:ev.clientY,moved:0}});
addEventListener('pointermove',ev=>{if(!drag)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=ev.clientX;drag.y=ev.clientY;
 if(mode==='walk'){yaw-=dx*.004;pitch=Math.max(-1.1,Math.min(1.1,pitch-dy*.004))}});
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),FLOORP=new THREE.Plane(new THREE.Vector3(0,1,0),0);
renderer.domElement.addEventListener('pointerup',ev=>{const d=drag;drag=null;if(!d||d.moved>6)return;const r=renderer.domElement.getBoundingClientRect();
 ndc.set((ev.clientX-r.left)/r.width*2-1,-((ev.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);const hit=ray.intersectObjects(E.filter(vis).map(e=>e.hit).filter(Boolean),false)[0];if(hit){openChat(hit.object.userData.e);return}
 const pt=new THREE.Vector3();if(ray.ray.intersectPlane(FLOORP,pt)&&Math.abs(pt.x)<12.6&&pt.z>-8.7&&pt.z<9){if(mode==='walk'){walkTo=pt.clone()}else if(mode==='view'&&!meeting){const from=camera.position.clone();setMode('walk');camera.position.set(pt.x,1.65,pt.z);yaw=Math.atan2(pt.x-from.x,pt.z-from.z);pitch=-.05}}});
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
 hemi.color.set(p.hs);hemi.groundColor.set(p.hg);hemi.intensity=p.hi;renderer.toneMappingExposure=p.exp;cityMats.forEach(m=>m.emissiveIntensity=night?p.city*.9:.04);
 city.userData.ground.material.emissiveIntensity=p.ground;lamps.forEach(l=>l.intensity=p.lamp);M.strip.emissiveIntensity=night?2.2:.9;scene.fog.color.set(p.fog);
 scene.userData.envI=night?.12:.8;scene.environmentIntensity=scene.userData.envI;
 $('bTime').textContent=night?'غروب':'ليل'}
$('bTime').addEventListener('click',()=>{night=!night;applyTime()});
$('bVoice').addEventListener('click',()=>{voiceOn=!voiceOn;$('bVoice').textContent='الصوت: '+(voiceOn?'شغال':'مقفول');if(!voiceOn&&tts)tts.stop()});
$('bSpeed').addEventListener('click',()=>{speed=speed===1?2:1;$('bSpeed').textContent=speed===1?'×١':'×٢';startTimer()});
$('bPause').addEventListener('click',()=>{paused=!paused;$('bPause').textContent=paused?'تشغيل':'إيقاف'});

/* ───────── loop ───────── */
const clock=new THREE.Clock();const tmp=new THREE.Vector3();
function angLerp(a,b,t){let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t}
function frame(){requestAnimationFrame(frame);{const tt=performance.now()/1000;beacons.forEach(b=>b.visible=Math.sin(tt*2.4+b.userData.ph)>-.2)}const dt=Math.min(clock.getDelta(),.05);
 for(const e of E){if(!e.root)continue;
  if(e.path&&e.path.length){const t=e.path[0];tmp.subVectors(t,e.root.position);tmp.y=0;const d=tmp.length();const step=1.25*speed*dt;
   if(d<=step){e.root.position.x=t.x;e.root.position.z=t.z;e.path.shift();if(!e.path.length){const f=e.onArrive;e.onArrive=null;f&&f()}}
   else{e.root.position.addScaledVector(tmp.normalize(),step);e.yaw=Math.atan2(tmp.x,tmp.z)}}
  e.root.rotation.y=angLerp(e.root.rotation.y,e.yaw??e.root.rotation.y,Math.min(1,dt*7));
  const ty=(e.seated&&e.pose!=='up')?seatY(e):0;e.root.position.y+=(ty-e.root.position.y)*Math.min(1,dt*5);
  if(!e.actions){e.model.position.y=(e.seated?-.42:0)}
  e.label.position.y+=(((e.seated&&e.pose!=='up')?1.5:2.0)-e.label.position.y)*Math.min(1,dt*4);
  e.mixer&&e.mixer.update(dt)}
 if(flyT){const k=Math.min(1,(performance.now()-flyT.s)/flyT.ms),s=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;camera.position.lerpVectors(flyT.p0,flyT.p1,s);controls.target.lerpVectors(flyT.t0,flyT.t1,s);if(k>=1)flyT=null}
 if(mode==='walk'){const f=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),r=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));const v=new THREE.Vector3();
  if(keys.w||keys.arrowup)v.add(f);if(keys.s||keys.arrowdown)v.sub(f);if(keys.a||keys.arrowleft)v.add(r);if(keys.d||keys.arrowright)v.sub(r);
  if(joyV.x||joyV.y){v.addScaledVector(f,-joyV.y).addScaledVector(r,-joyV.x)}
  if(v.lengthSq()){walkTo=null;camera.position.addScaledVector(v.length()>1?v.normalize():v,2.4*dt)}
  else if(walkTo){const dx=walkTo.x-camera.position.x,dz=walkTo.z-camera.position.z,dd=Math.hypot(dx,dz);if(dd<.08)walkTo=null;else{const st=Math.min(dd,2.6*dt);camera.position.x+=dx/dd*st;camera.position.z+=dz/dd*st;const ty=Math.atan2(dx,dz);yaw=angLerp(yaw,ty,Math.min(1,dt*3))}}camera.position.x=Math.max(-12.6,Math.min(12.7,camera.position.x));camera.position.z=Math.max(-8.7,Math.min(9,camera.position.z));camera.position.y=1.65;
  camera.lookAt(camera.position.x+Math.sin(yaw)*Math.cos(pitch),1.65+Math.sin(pitch),camera.position.z+Math.cos(yaw)*Math.cos(pitch))}
 else{if(!controls.autoRotate&&!flyT&&mode==='view'&&!chatE){idleT+=dt;if(idleT>25)controls.autoRotate=true}controls.update()}
 (window.__gfx?window.__gfx.render():renderer.render(scene,camera));labels.render(scene,camera)}



$('orgG').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)setOrg(b.dataset.g,'')});
$('orgD').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)setOrg(SEL.g,b.dataset.d)});
$('karma').addEventListener('click',()=>{const p=$('kPop');p.hidden=!p.hidden;p.innerHTML=`<div class="kh"><b>${SECRETARY.name}</b> ${SECRETARY.role}<p>شايفة كل الموظفين في كل الشركات. دوس على أي موظف وهتفتحله محادثة.</p></div>`+karmaList()});
$('kPop').addEventListener('click',ev=>{const b=ev.target.closest('[data-k]');if(b){$('kPop').hidden=true;openChat(byId(b.dataset.k))}});
drawOrg();
const ROOMS={desks:[2,-1.8,Math.PI,-.05],meet:[-4.9,-2.9,-2.0,-.08],lounge:[-6.4,4.2,-1.45,-.1],coffee:[-6.6,2.4,-1.9,-.08],door:[10,1.5,Math.PI/2,-.05]};
document.querySelectorAll('#rooms button').forEach(b=>b.addEventListener('click',()=>{const r=ROOMS[b.dataset.r];walkTo=null;camera.position.set(r[0],1.65,r[1]);yaw=r[2];pitch=r[3]}));
{const j=$('joy'),k=j.querySelector('i');let id=null;const mv=ev=>{const b=j.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;let dx=(ev.clientX-cx)/50,dy=(ev.clientY-cy)/50;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}joyV.x=dx;joyV.y=dy;k.style.transform=`translate(${dx*40}px,${dy*40}px)`};
 j.addEventListener('pointerdown',ev=>{id=ev.pointerId;j.setPointerCapture(id);mv(ev);ev.stopPropagation()});j.addEventListener('pointermove',ev=>{if(ev.pointerId===id)mv(ev)});
 const up=ev=>{if(ev.pointerId===id){id=null;joyV.x=joyV.y=0;k.style.transform=''}};j.addEventListener('pointerup',up);j.addEventListener('pointercancel',up)}
$('bQ').addEventListener('click',()=>{const q=window.__gfx.toggle();$('bQ').textContent='الجودة: '+(q==='low'?'سريعة':'عالية')});
window.__gfx=upgrade({renderer,scene,camera,M,office});
window.__vo={THREE,scene,camera,controls,renderer,E,fly};
/* ───────── boot ───────── */
(async()=>{console.log('stage boot');applyTime();try{await Promise.race([document.fonts.load(`600 28px ${FONT}`),sleep(2500)])}catch{}
 console.log('stage fonts');await buildTeam();console.log('stage team loaded');
 E.forEach((e,i)=>{e.i=0;e.q=[];e.done=0;e.chat=[];const c=e.chair;e.loc=deskEntry(e);e.root.position.set(c.x,0,c.z);e.root.rotation.y=Math.PI;e.yaw=Math.PI;
  e.seat=c;e.seated=true;nextTask(e,true);e.p=10+Math.random()*60;act(e,'type');if(e.mixer){e.mixer.update(Math.random()*3)}e.root.position.y=seatY(e);void i});
 /* one person starts on a coffee break */
 {const e=E[3];e.task=null;e.st='out';e.seated=false;e.standing=true;e.seat=null;const s=LOUNGE[3];e.spot=s;e.loc=loungeEntry(s);e.root.position.set(s.x,0,s.z);e.yaw=s.ang;e.root.rotation.y=s.ang;e.seat=s;e.seated=true;e.standing=false;act(e,'sit');e.arrived=true;e.b=4;e.root.position.y=seatY(e)}
 renderAps();render();log(null,'المكتب فتح، والفريق بدأ الشغل');startTimer();console.log('stage first frame');frame();
 $('lp').style.width='100%';setTimeout(()=>$('loading').classList.add('done'),300);document.body.dataset.ready='1';
 setInterval(()=>{$('clock').textContent='الدور ٤٢ · '+new Date().toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})},1000)})();
