import puppeteer from 'puppeteer-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root=process.env.ROOT||process.cwd(), port=+process.env.PORT||8301;
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json','.hdr':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});r.end(d);});}).listen(port);
const shots=JSON.parse(process.argv[2]);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--window-size=1500,860']});
const pg=await b.newPage();await pg.setViewport({width:1500,height:860});
pg.on('console',m=>console.log('console:',m.text().slice(0,300)));pg.on('pageerror',e=>console.log('pageerror:',e.message.slice(0,400)));
await pg.goto(`http://localhost:${port}/index.html`,{waitUntil:"domcontentloaded",timeout:120000});
await pg.waitForFunction('document.body.dataset.ready==="1"',{timeout:400000});if(!process.env.NOFULL)await pg.waitForFunction('document.body.dataset.full==="1"',{timeout:300000});
for(const s of shots){ if(s.cam){await pg.evaluate(c=>{const v=window.__vo;v.controls.autoRotate=false;v.camera.position.set(c[0],c[1],c[2]);v.controls.target.set(c[3],c[4],c[5]);v.controls.update();},s.cam);}
 if(s.ev){console.log('ev:',JSON.stringify(await pg.evaluate(s.ev)));}
 await new Promise(r=>setTimeout(r,s.wait||2500));await pg.screenshot({path:'/downloads/'+s.name});console.log('saved',s.name);}
await b.close();srv.close();process.exit(0);
