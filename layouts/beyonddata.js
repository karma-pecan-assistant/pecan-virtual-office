/* Beyond Data: corporate and calm. Dark walnut, warm grey, brass, warm light.
   One floor, six department rooms in the north wing, shared spaces in the south strip. */
import { planDept } from './plan_dept.js';
const DEPTS = [
  { id: 'bd-eg', name: 'مصر' },
  { id: 'bd-ae', name: 'دبي / الإمارات' },
  { id: 'bd-au', name: 'أستراليا' },
  { id: 'bd-tv', name: 'ThreatVerse' },
  { id: 'bd-pr', name: 'Praesidium' },
  { id: 'bd-mx', name: 'Maxyield Holding' }
];
export default {
  id: 'bd', group: 'bd', name: 'بيوند داتا', floorLabel: 'الدور ٤٢',
  palette: {
    hdri: 'assets/hdri/brown_photostudio_03_1k.hdr', envI: { day: .75, night: .15 },
    light: { kelvin: 3000, lamp: '#ffb673', lampI: 1, strip: '#ffcf94', sun: '#ffe2bd', hemi: '#eae4d8', exposure: 0 },
    deskTop: 'oak', chairMat: 'chair',
    mats: {
      floor: { c: '#8f8b85', r: .4, n: .08 }, wood: { c: '#6f4a31', r: .5, n: .3 }, oak: { c: '#5b3c29', r: .5 },
      wall: { c: '#dad6ce', r: .92, n: .12 }, white: { c: '#d8d3c9', r: .55 }, trim: { c: '#e6e0d4' }, accent: { c: '#4a3426', r: .55 },
      sofa: { c: '#6e675e', r: 1 }, rug: { c: '#6f6a63', r: 1, n: .35 }, dark: { c: '#27231f' }, chair: { c: '#2c2926' },
      frame: { c: '#3b352e', m: .75 }, strip: { e: '#ffcf94', ei: 1.1 }, tile: { c: '#dcd8d0', r: .28, n: .15 }
    }
  },
  cityRot: 0,
  ...planDept({ brand: 'Beyond Data', sub: 'بيوند داتا', logo: { bg: '#26211c', fg: '#c9a35a' },
                depts: DEPTS, W: 26.4, D: 18.4, roomDepth: 5.4, desksPer: 2 })
};
