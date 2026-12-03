/* Plan A: the original floor (26.4 x 18.4 m), now as data. Beyond Data, ITEX and Pecan all start from it
   and override palette, signage and props in their own file. Stage 3 gives each its own footprint.
   Coordinates: metres, x east, z south, y up. Walls are axis-aligned segments {from,to}. */
const PI = Math.PI;
export function planA({brand, sub, logo = {}, plants = true} = {}) {
  const roomSign = (text) => ({text, side: -1});
  return {
    home: {pos: [16.5, 16.5, 22], tgt: [-1.2, 0.2, -2.4]},
    bounds: {x0: -12.6, x1: 12.7, z0: -8.7, z1: 9},
    meetCam: {pos: [-4.5, 3.7, -1.5], tgt: [-8.7, 0.7, -5.1]},
    slab: {rect: [-13.2, -9.2, 13.2, 9.2], mat: 'floor', plinth: 'dark'},
    floors: [
      {rect: [-2.5, 3.8, 2.5, 8.95], mat: 'wood'},   // reception
      {rect: [2.5, 3.8, 7, 8.95], mat: 'tile'},      // kitchen
      {rect: [7, 3.8, 10.5, 8.95], mat: 'rug'},      // break area
      {rect: [10.5, 3.8, 13, 8.95], mat: 'tile'}     // bathroom
    ],
    rugs: [{rect: [-12.7, 2.0, -7.1, 7.2]}, {rect: [-11.1, -6.8, -5.9, -3.2]}],
    walls: [
      {kind: 'solid', from: [-13.05, -9.2], to: [-13.05, 9.2], h: 3.4, t: .3, base: false},
      {kind: 'curtain', from: [-13.2, -9.1], to: [13.2, -9.1], h: 3.4, mull: {every: 2.93, start: -13}},
      {kind: 'curtain', from: [13.1, -9.2], to: [13.1, 9.2], h: 3.4, mull: {every: 3.06, start: -9.1}},
      {kind: 'glass', from: [-4, -9.1], to: [-4, -1], h: 3.2, doors: [{at: -2.6, w: 1.2, h: 2.4}]},
      {kind: 'glass', from: [-13, -1], to: [-4, -1], h: 3.2, posts: [-8.5]},
      {kind: 'solid', from: [-2.5, 3.8], to: [13, 3.8], h: 3.2, doors: [
        {at: 0, w: 1.1, sign: roomSign('استقبال')}, {at: 4.75, w: 1.1, sign: roomSign('مطبخ')},
        {at: 8.75, w: 1.1, sign: roomSign('بريك اريا')}, {at: 11.75, w: 1.1, leaf: 'oak', sign: roomSign('حمام')}]},
      ...[-2.5, 2.5, 7, 10.5, 13].map(x => ({kind: 'solid', from: [x, 3.8], to: [x, 8.95], h: 3.2})),
      {kind: 'solid', from: [-2.5, 8.95], to: [13, 8.95], h: 3.2}
    ],
    boxes: [{s: [.06, 3.0, 5.6], p: [-12.88, 1.6, 4.6], m: 'accent'}],
    strips: [
      {x: 0, z: -8.98, w: 26.2, d: .12, y: 3.34}, {x: 12.98, z: 0, w: .12, d: 18.2, y: 3.34},
      {x: 0, z: 6.375, w: 3, d: .14}, {x: 4.75, z: 6.375, w: 2.7, d: .14}, {x: 8.75, z: 6.375, w: 2.1, d: .14}, {x: 11.75, z: 6.375, w: 1.5, d: .14}],
    lamps: [[2, 3.1, -4.6], [6, 3.1, .8], [-8.5, 3.1, -5], [-9.5, 3.1, 4.6]],
    desks: [
      {x: 0, z: -5, hub: 'N'}, {x: 4, z: -5, hub: 'N', emp: 'karim'}, {x: 8, z: -5, hub: 'N', emp: 'laila'},
      {x: 2, z: .6, hub: 'S', emp: 'youssef'}, {x: 6, z: .6, hub: 'S'}],
    extraChairs: [[-5.8, -5, -PI / 2]],
    nav: {
      hubs: {N: [-3, -2.6], S: [-3, 3.2]}, hubOrder: ['N', 'S'],
      meet: [
        {x: -9.9, z: -3.95, ang: PI, top: .52, hub: 'N', pts: [[-4.6, -2.6], [-9.9, -2.6], [-9.9, -3.95]]},
        {x: -8.5, z: -3.95, ang: PI, top: .52, hub: 'N', pts: [[-4.6, -2.6], [-8.5, -2.6], [-8.5, -3.95]]},
        {x: -7.1, z: -3.95, ang: PI, top: .52, hub: 'N', pts: [[-4.6, -2.6], [-7.1, -2.6], [-7.1, -3.95]]},
        {x: -9.2, z: -6.05, ang: 0, top: .52, hub: 'N', pts: [[-4.6, -2.6], [-11.6, -2.6], [-11.6, -6.9], [-9.2, -6.9], [-9.2, -6.05]]},
        {x: -7.8, z: -6.05, ang: 0, top: .52, hub: 'N', pts: [[-4.6, -2.6], [-11.6, -2.6], [-11.6, -6.9], [-7.8, -6.9], [-7.8, -6.05]]}],
      lounge: [
        {x: -12.22, z: 3.7, ang: PI / 2, top: .53, hub: 'S', pts: [[-8, 3.35], [-11.45, 3.35], [-11.45, 3.7], [-12.22, 3.7]]},
        {x: -12.22, z: 4.65, ang: PI / 2, top: .53, hub: 'S', pts: [[-8, 3.35], [-11.45, 3.35], [-11.45, 4.65], [-12.22, 4.65]]},
        {x: -12.22, z: 5.6, ang: PI / 2, top: .53, hub: 'S', pts: [[-8, 3.35], [-11.45, 3.35], [-11.45, 5.6], [-12.22, 5.6]]},
        {x: -9.05, z: 3.7, ang: -PI / 2, top: .5, hub: 'S', pts: [[-8, 3.0], [-9.75, 3.0], [-9.75, 3.7], [-9.05, 3.7]]},
        {x: -9.05, z: 5.5, ang: -PI / 2, top: .5, hub: 'S', pts: [[-8, 3.0], [-9.75, 3.0], [-9.75, 5.5], [-9.05, 5.5]]}]
    },
    jumps: {desks: [2, -1.8, PI, -.05], meet: [-4.9, -2.9, -2.0, -.08], lounge: [-6.4, 4.2, -1.45, -.1], coffee: [-6.6, 2.4, -1.9, -.08], door: [10, 1.5, PI / 2, -.05]},
    props: [
      /* meeting room */
      {t: 'meetTable', x: -8.5, z: -5, w: 4.4, d: 1.7},
      {t: 'wallScreen', x: -12.85, y: 1.78, z: -5, w: 3.6, h: 2.02, ry: PI / 2},
      /* lounge: real models */
      {t: 'model', m: 'sofa_03', x: -12.2, z: 4.65, ry: PI / 2, w: 3.0},
      {t: 'model', m: 'mid_century_lounge_chair', x: -8.95, z: 3.7, ry: -PI / 2, w: .9},
      {t: 'model', m: 'modern_arm_chair_01', x: -8.95, z: 5.5, ry: -PI / 2, w: .9},
      {t: 'model', m: 'modern_coffee_table_01', x: -10.4, z: 4.6, ry: PI / 2, w: .95},
      {t: 'model', d: 1, m: 'side_table_01', x: -12.4, z: 2.7, ry: PI / 2, w: .5},
      {t: 'model', d: 1, m: 'side_table_01', x: -12.4, z: 6.6, ry: PI / 2, w: .5},
      {t: 'model', m: 'modern_wooden_cabinet', x: -8.6, z: 1.55, ry: 0, w: 2.6},
      {t: 'model', d: 1, m: 'brass_vase_01', x: -9.5, z: 1.5, y: .74, h: .38},
      {t: 'model', d: 1, m: 'tea_set_01', x: -8.2, z: 1.55, y: .74, w: .3},
      /* reception */
      {t: 'counter', x: 0, z: 6.0, w: 2.4, d: .7, h: 1.05},
      {t: 'model', d: 1, m: 'classic_laptop', x: -.6, z: 6.0, y: 1.1, w: .36, ry: PI},
      {t: 'plate', x: 0, y: 1.9, z: 8.88, ry: PI, w: 3.2, h: 1.6, title: brand, sub, ...logo},
      {t: 'model', m: 'sofa_02', x: -1.65, z: 4.7, ry: PI / 2, w: 1.8},
      {t: 'model', d: 1, m: 'side_table_01', x: -1.9, z: 5.75, ry: PI / 2, w: .45},
      /* kitchen */
      {t: 'fridge', x: 3.05, z: 8.45, ry: PI},
      {t: 'model', d: 1, m: 'electric_stove', x: 3.95, z: 8.55, ry: PI, w: .72},
      {t: 'kitchenRun', x0: 4.35, x1: 6.85, z: 8.6, sink: 5.0},
      {t: 'model', d: 1, m: 'vintage_microwave', x: 5.95, z: 8.55, y: .925, w: .5, ry: PI},
      {t: 'coffeeMachine', x: 6.5, z: 8.55, ry: PI},
      {t: 'model', m: 'dining_table', x: 4.75, z: 6.3, w: 1.9, ry: 0},
      {t: 'model', m: 'bar_chair_round_01', x: 4.1, z: 7.05, h: .78},
      {t: 'model', m: 'bar_chair_round_01', x: 5.4, z: 7.05, h: .78},
      /* break area */
      {t: 'model', m: 'CoffeeCart_01', x: 8.75, z: 8.3, ry: PI, w: 2.17},
      {t: 'model', m: 'round_wooden_table_01', x: 8.0, z: 5.5, h: .74},
      {t: 'model', m: 'round_wooden_table_01', x: 9.6, z: 5.5, h: .74},
      {t: 'model', m: 'dining_chair_02', x: 7.35, z: 5.5, ry: PI / 2, h: .85},
      {t: 'model', m: 'dining_chair_02', x: 8.65, z: 5.5, ry: -PI / 2, h: .85},
      {t: 'model', d: 1, m: 'dining_chair_02', x: 8.95, z: 5.5, ry: PI / 2, h: .85},
      {t: 'model', d: 1, m: 'dining_chair_02', x: 10.25, z: 5.5, ry: -PI / 2, h: .85},
      /* bathroom */
      {t: 'box', s: [.04, 2.0, 1.7], x: 11.6, y: 1.0, z: 8.05, m: 'white'},
      {t: 'toilet', x: 11.0, z: 8.5, ry: PI},
      {t: 'basin', x: 12.1, z: 8.68, ry: PI},
      {t: 'mirror', x: 12.1, y: 1.6, z: 8.9, w: 1.0, h: .9, fz: .016},
      {t: 'model', d: 1, m: 'metal_trash_can', x: 12.7, z: 8.45, h: .45},
      /* plants */
      ...[[-12.4, 1.4, 1.2], [-12.4, 7.9, 1.3], [-4.6, 8.2, 1], [12.4, -8.4, 1.3], [12.4, 8.3, 1.2], [-3.4, -8.5, 1.1], [10.7, 3.4, .9], [-7.6, 7.9, .9], [2.05, 8.45, 1.1], [10.1, 4.4, .9]]
        .map(([x, z, s], i) => ({t: 'plant', d: i % 2, x, z, s, m: ['potted_plant_02', 'potted_plant_04', 'calathea_orbifolia_01', 'potted_plant_01'][i % 4]}))
    ]
  };
}
