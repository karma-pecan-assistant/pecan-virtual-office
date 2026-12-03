// Writes assets/manifest.json: {relative url: bytes}. The loader uses it for a real progress percentage. Run from the build root: node tools/manifest.mjs
import fs from 'fs'; import path from 'path';
const out = {}; const walk = d => { for (const f of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name !== 'manifest.json') out[p.split(path.sep).join('/')] = fs.statSync(p).size } };
walk('assets'); fs.writeFileSync('assets/manifest.json', JSON.stringify(out)); console.log(Object.keys(out).length, 'files');
