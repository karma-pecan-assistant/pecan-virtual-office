// Packs the Mixamo FBX clips into one compact binary (anims.bin + anims.json).
// Drops scale tracks, keeps position only for Hips, resamples to 15 fps. Run: node pack.mjs <anims dir> <out dir>
import fs from 'fs'; import path from 'path';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
const [,, src, out] = process.argv;
const names = ['typing','sitting-idle','sitting-talking','stand-up','stand-to-sit','walking','waving','idle'];
const meta = []; const chunks = []; let off = 0;
const push = arr => { const f = new Float32Array(arr); chunks.push(Buffer.from(f.buffer)); const o = off; off += f.length; return [o, f.length] };
for (const n of names) {
  const buf = fs.readFileSync(path.join(src, n + '.fbx')); const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const g = new FBXLoader().parse(ab, ''); const clip = g.animations[0]; const tracks = [];
  for (const t of clip.tracks) {
    const i = t.name.lastIndexOf('.'), bone = t.name.slice(0, i), prop = t.name.slice(i + 1);
    if (prop === 'scale') continue; if (prop === 'position' && !/Hips$/.test(bone)) continue;
    const w = prop === 'quaternion' ? 4 : 3; const nk = t.times.length; const keep = [];
    for (let k = 0; k < nk; k++) if (k % 2 === 0 || k === nk - 1) keep.push(k);
    const times = keep.map(k => +t.times[k].toFixed(4)); const vals = []; keep.forEach(k => { for (let c = 0; c < w; c++) vals.push(+t.values[k * w + c].toFixed(5)) });
    tracks.push({n: t.name, q: prop === 'quaternion' ? 1 : 0, t: push(times), v: push(vals)});
  }
  meta.push({name: n, duration: clip.duration, tracks}); console.log(n, clip.tracks.length, '->', tracks.length, clip.duration.toFixed(2));
}
fs.mkdirSync(out, {recursive: true});
fs.writeFileSync(path.join(out, 'anims.bin'), Buffer.concat(chunks)); fs.writeFileSync(path.join(out, 'anims.json'), JSON.stringify(meta));
console.log('bin bytes', off * 4);
