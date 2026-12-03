/* Pecan: warm modern. Black and warm gold brand palette, oak and cream, plants, bright. */
import {planA} from './plan_a.js';
export default {
  id: 'pecan', group: 'pecan', name: 'بيكان', floorLabel: 'الدور ٤٢',
  palette: {
    hdri: 'assets/hdri/brown_photostudio_05_1k.hdr', envI: {day: .9, night: .18},
    light: {kelvin: 3200, lamp: '#ffd9a6', lampI: 1, strip: '#ffe6bd', sun: '#ffeccf', hemi: '#fff0dc', exposure: .05},
    deskTop: 'oak', chairMat: 'chair',
    mats: {
      floor: {c: '#d6cbb8', r: .45, n: .08}, wood: {c: '#c99d6b', r: .5, n: .25}, oak: {c: '#c9a174', r: .5},
      wall: {c: '#f0e7d6', r: .92, n: .1}, white: {c: '#f4efe4', r: .55}, accent: {c: '#c9a24a', r: .5},
      sofa: {c: '#d7c4a0', r: 1}, rug: {c: '#e4d6bc', r: 1, n: .3}, dark: {c: '#161513'}, chair: {c: '#1b1a18'},
      frame: {c: '#2b2823', m: .7}, strip: {e: '#ffe6bd', ei: 1.1}, tile: {c: '#efe9dd', r: .28, n: .15}, brass: {c: '#c9a24a', m: 1, r: .28}
    }
  },
  cityRot: -.7,
  ...planA({brand: 'Pecan', sub: 'بيكان لدعم الأعمال', logo: {bg: '#161513', fg: '#d9b46c'}})
};
