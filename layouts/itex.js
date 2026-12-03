/* ITEX: technology. Cool blue and charcoal, 5000K light. (Stage 3 replaces the plan: glass partitions, screen wall, cable trays.) */
import {planA} from './plan_a.js';
export default {
  id: 'itex', group: 'itex', name: 'آيتكس', floorLabel: 'الدور ٤٢',
  palette: {
    hdri: 'assets/hdri/blue_photo_studio_1k.hdr', envI: {day: .6, night: .15},
    light: {kelvin: 5000, lamp: '#dfeaff', lampI: 1, strip: '#d6e6ff', sun: '#eaf1ff', hemi: '#dbe8ff', exposure: 0},
    deskTop: 'white', chairMat: 'chair',
    mats: {
      floor: {c: '#59616b', r: .38, n: .08}, wood: {c: '#7d8791', r: .45, n: .2}, oak: {c: '#aeb6c0', r: .5},
      wall: {c: '#c4ccd6', r: .9, n: .1}, white: {c: '#dfe5ec', r: .5}, accent: {c: '#1f4fd8', r: .5},
      sofa: {c: '#2f4258', r: 1}, rug: {c: '#2e3a48', r: 1, n: .3}, dark: {c: '#14181d'}, chair: {c: '#1b2027'},
      frame: {c: '#252b33', m: .8}, strip: {e: '#cfe2ff', ei: 1.2}, tile: {c: '#d9dee4', r: .25, n: .15}, brass: {c: '#8fa1b8', m: 1, r: .3}
    }
  },
  cityRot: .9,
  ...planA({brand: 'ITEX', sub: 'آيتكس', logo: {bg: '#0f1a2c', fg: '#6fb2ff'}})
};
