/* Pecan: black and warm gold, oak and cream, plants, bright open studio.
   One floor, a single open department room across the whole north wing. */
import { planDept } from './plan_dept.js';
const DEPTS = [{ id: 'pecan', name: 'بيكان' }];
export default {
  id: 'pecan', group: 'pecan', name: 'بيكان', floorLabel: 'الدور ٧',
  palette: {
    hdri: 'assets/hdri/brown_photostudio_05_1k.hdr', envI: { day: .85, night: .2 },
    light: { kelvin: 3400, lamp: '#ffc98a', lampI: 1.1, strip: '#ffe0b0', sun: '#fff0d6', hemi: '#f2ece2', exposure: 0 },
    deskTop: 'oak', chairMat: 'chair',
    mats: {
      floor: { c: '#9a938a', r: .38, n: .07 }, wood: { c: '#7a5638', r: .48, n: .28 }, oak: { c: '#8a6038', r: .45 },
      wall: { c: '#efe9df', r: .9, n: .1 }, white: { c: '#f4efe6', r: .5 }, trim: { c: '#faf5ec' }, accent: { c: '#1b1917', r: .5 },
      sofa: { c: '#3a3632', r: 1 }, rug: { c: '#b3a894', r: 1, n: .3 }, dark: { c: '#141210' }, chair: { c: '#26221e' },
      frame: { c: '#c8a05a', m: .8 }, strip: { e: '#ffe0b0', ei: 1.2 }, tile: { c: '#eae2d4', r: .3, n: .12 }
    }
  },
  cityRot: 2.1,
  ...planDept({ brand: 'Pecan', sub: 'بيكان', logo: { bg: '#141210', fg: '#d9b26a' },
                depts: DEPTS, W: 28, D: 16, roomDepth: 5.8, desksPer: 8 })
};
