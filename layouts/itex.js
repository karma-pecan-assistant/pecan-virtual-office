/* ITEX: cool, technical, bright. Blue and charcoal, glass partitions, monitors, cable trays, 5000K.
   One floor, four department rooms, wider and shallower than Beyond Data. */
import { planDept } from './plan_dept.js';
const DEPTS = [
  { id: 'itex-ii', name: 'Information Intelligence' },
  { id: 'itex-ar', name: 'آيتكس العربية' },
  { id: 'itex-mi', name: 'مياه للزراعات' },
  { id: 'itex-ae', name: 'آيتكس دبي' }
];
export default {
  id: 'itex', group: 'itex', name: 'آيتكس', floorLabel: 'الدور ١٨',
  palette: {
    hdri: 'assets/hdri/blue_photo_studio_1k.hdr', envI: { day: .9, night: .3 },
    light: { kelvin: 5000, lamp: '#cfe2ff', lampI: .8, strip: '#dcecff', sun: '#eaf2ff', hemi: '#dfe8f4', exposure: 0 },
    deskTop: 'white', chairMat: 'chair',
    mats: {
      floor: { c: '#7f858c', r: .35, n: .05 }, wood: { c: '#4a5a6b', r: .45 }, oak: { c: '#8a939c', r: .4 },
      wall: { c: '#e3e8ee', r: .9, n: .1 }, white: { c: '#eef2f6', r: .5 }, trim: { c: '#f2f6fa' }, accent: { c: '#1d3550', r: .5 },
      sofa: { c: '#43505c', r: 1 }, rug: { c: '#586470', r: 1, n: .3 }, dark: { c: '#151a20' }, chair: { c: '#20272e' },
      frame: { c: '#2b333b', m: .7 }, strip: { e: '#dcecff', ei: 1.3 }, tile: { c: '#dfe4e9', r: .3, n: .12 }
    }
  },
  cityRot: 1.2,
  ...planDept({ brand: 'ITEX', sub: 'آيتكس', logo: { bg: '#16233a', fg: '#7fb2ff' },
                depts: DEPTS, W: 24, D: 17, roomDepth: 4.8, desksPer: 3 })
};
