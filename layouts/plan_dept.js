/* Plan D: a company is ONE open floor. Departments are zones, not rooms: each zone gets a floor
   tone, a rug, a low slat screen at its boundary, a planter, a hanging sign and an accent line,
   with no walls around it. Only the reception, kitchen, break area, bathroom and the boardroom
   are enclosed, in the south strip. Adding a department is a data edit: add it to
   depts[] here and to GROUPS in office.js. Coordinates: metres, x east, z south, y up. */
const PI = Math.PI;

export function planDept(o = {}) {
  const { brand, sub, logo = {}, depts = [], W = 26.4, D = 18.4, roomDepth = 5.4,
          desksPer = 2, plants = true } = o;
  const hx = W / 2, hz = D / 2;              // 13.2, 9.2
  const xW = -hx + .15, xE = hx - .15;       // inner faces of the side walls
  const zN = -hz + .1;                       // inner face of the north curtain wall
  const zF = zN + roomDepth;                 // room front line (glass)
  const zC = zF + 2.1;                       // south edge of the corridor
  const zS = 3.8;                            // wall of the shared south strip
  const zB = hz - .25;                       // back wall of the south strip
  const n = Math.max(1, depts.length);
  const w = (xE - xW) / n;
  const hubZ = zF + 1.05;

  const rooms = depts.map((d, i) => {
    const rx0 = xW + i * w, rx1 = rx0 + w, cx = (rx0 + rx1) / 2;
    return { dept: d.id, name: d.name, rect: [rx0, zN, rx1, zF], cx, hub: 'c' + i,
             cam: { pos: [cx, 8.2, zF + 7.8], tgt: [cx, .3, zN + 3.3] } };
  });

  /* walls */
  const walls = [
    { kind: 'solid', from: [xW, -hz], to: [xW, hz], h: 3.4, t: .3, base: false },
    { kind: 'curtain', from: [-hx, zN], to: [hx, zN], h: 3.4, mull: { every: 2.93, start: -13 } },
    { kind: 'curtain', from: [xE, -hz], to: [xE, hz], h: 3.4, mull: { every: 3.06, start: -9.1 } },
    /* departments are zones on one open floor: no dividers, no glass fronts */
    /* shared south strip: reception, kitchen, break area, bathroom (as the original floor) */
    { kind: 'solid', from: [-2.5, zS], to: [xE, zS], h: 3.2, doors: [
      { at: 0, w: 1.1, sign: { text: 'استقبال', side: -1 } },
      { at: 4.75, w: 1.1, sign: { text: 'مطبخ', side: -1 } },
      { at: 8.75, w: 1.1, sign: { text: 'بريك اريا', side: -1 } },
      { at: 11.75, w: 1.1, leaf: 'oak', sign: { text: 'حمام', side: -1 } }] },
    ...[-2.5, 2.5, 7, 10.5, xE].map(x => ({ kind: 'solid', from: [x, zS], to: [x, zB], h: 3.2 })),
    { kind: 'solid', from: [xW, zB], to: [xE, zB], h: 3.2 },
    /* boardroom in the south-west corner: glass front, one door */
    { kind: 'glass', from: [xW, zS], to: [-2.5, zS], h: 3.2,
      doors: [{ at: -7.6, w: 1.2, h: 2.4, sign: { text: 'قاعة الاجتماعات', side: -1 } }] }
  ];

  /* floors: shared rooms keep their materials, department rooms get their own mat + rug */
  const floors = [
    { rect: [-2.5, zS, 2.5, zB], mat: 'wood' },
    { rect: [2.5, zS, 7, zB], mat: 'tile' },
    { rect: [7, zS, 10.5, zB], mat: 'rug' },
    { rect: [10.5, zS, xE, zB], mat: 'tile' },
    { rect: [xW, zS, -2.5, zB], mat: 'rug' },
    { rect: [xW, zN, xE, zF], mat: 'floor' },
    { rect: [xW, zF, xE, zC], mat: 'wood' }
  ];
  const rugs = rooms.map(r => ({ rect: [r.rect[0] + .35, zN + .45, r.rect[2] - .35, zF - 1.0] }));
  rugs.push({ rect: [-12.6, .1, -7.4, 2.9] });

  /* desks: desksPer per department room, all routed through that room's door */
  const desks = [];
  rooms.forEach((r, i) => {
    const k = desksPer;
    for (let j = 0; j < k; j++) {
      const dx = k === 1 ? r.cx : r.cx + (j - (k - 1) / 2) * (k === 2 ? 2.35 : 2.5);
      const cz = zN + 2.62 - .72;                       // chair z (desk turned to face the room)
      const pts = Math.abs(dx - r.cx) < .01
        ? undefined
        : [[r.cx, hubZ], [r.cx, zF - .15], [r.cx, zF - .9], [dx, zF - .9], [dx, cz + .85], [dx, cz]];
      desks.push({ x: dx, z: zN + 2.62, hub: r.hub, face: 'room', ...(pts ? { pts } : {}) });
    }
  });

  /* a second desk row per zone, back to back with the first, so the band has depth */
  rooms.forEach((r) => {
    const k = Math.min(2, desksPer);
    for (let j = 0; j < k; j++) {
      const dx = k === 1 ? r.cx : r.cx + (j - (k - 1) / 2) * 2.35;
      desks.push({ x: dx, z: zN + 3.7, hub: r.hub });
    }
  });

  /* seats: boardroom around the table, lounge in the middle band */
  const meetTable = { x: -8.4, z: zS + 2.6 };
  const mpts = (x, z) => [[-7.6, zS - .8], [-7.6, zS + .6], [x, zS + .6], [x, z]];
  const meet = [
    { x: -9.8, z: zS + 1.75, ang: 0, top: .52, hub: 'S', pts: mpts(-9.8, zS + 1.75) },
    { x: -8.4, z: zS + 1.75, ang: 0, top: .52, hub: 'S', pts: mpts(-8.4, zS + 1.75) },
    { x: -7.0, z: zS + 1.75, ang: 0, top: .52, hub: 'S', pts: mpts(-7.0, zS + 1.75) },
    { x: -9.8, z: zS + 3.45, ang: PI, top: .52, hub: 'S', pts: mpts(-9.8, zS + 3.45) },
    { x: -7.0, z: zS + 3.45, ang: PI, top: .52, hub: 'S', pts: mpts(-7.0, zS + 3.45) }
  ];
  const lounge = [
    { x: -12.2, z: .35, ang: PI / 2, top: .53, hub: 'S', pts: [[-8, 1.5], [-11.4, 1.5], [-11.4, .35], [-12.2, .35]] },
    { x: -12.2, z: 1.35, ang: PI / 2, top: .53, hub: 'S', pts: [[-8, 1.5], [-11.4, 1.5], [-11.4, 1.35], [-12.2, 1.35]] },
    { x: -12.2, z: 2.35, ang: PI / 2, top: .53, hub: 'S', pts: [[-8, 1.5], [-11.4, 1.5], [-11.4, 2.35], [-12.2, 2.35]] },
    { x: -9.1, z: .6, ang: -PI / 2, top: .5, hub: 'S', pts: [[-8, 1.2], [-9.1, 1.2], [-9.1, .6]] },
    { x: -9.1, z: 2.2, ang: -PI / 2, top: .5, hub: 'S', pts: [[-8, 1.2], [-9.1, 1.2], [-9.1, 2.2]] }
  ];

  const hubs = { S: [-3.2, 2.2] };
  rooms.forEach((r, i) => { hubs[r.hub] = [r.cx, hubZ] });
  const hubOrder = ['S', ...rooms.map(r => r.hub)];

  /* ceiling light strips: one per department room, plus the shared strip */
  const strips = [
    ...rooms.map(r => ({ x: r.cx, z: zN + 2.6, w: Math.min(3.4, w - 1.4), d: .14, y: 3.02 })),
    { x: 0, z: -8.98, w: 26.2, d: .12, y: 3.34 }, { x: 12.98, z: 0, w: .12, d: 18.2, y: 3.34 },
    { x: 0, z: 6.375, w: 3, d: .14 }, { x: 4.75, z: 6.375, w: 2.7, d: .14 },
    { x: 8.75, z: 6.375, w: 2.1, d: .14 }, { x: 11.75, z: 6.375, w: 1.5, d: .14 },
    { x: -8.4, z: 6.4, w: 3.6, d: .14 }, { x: -10.5, z: 1.4, w: 2.4, d: .14 }
  ];

  const props = [
    /* boardroom */
    { t: 'meetTable', x: meetTable.x, z: meetTable.z, w: 4.2, d: 1.6 },
    { t: 'wallScreen', x: -8.4, y: 1.78, z: zB - .12, w: 3.2, h: 1.8, ry: 0 },
    { t: 'model', m: 'modern_wooden_cabinet', x: -12.3, z: 6.3, ry: PI / 2, w: 2.2 },
    /* lounge */
    { t: 'model', m: 'sofa_03', x: -12.25, z: 1.35, ry: PI / 2, w: 2.6 },
    { t: 'model', m: 'mid_century_lounge_chair', x: -9.15, z: .6, ry: -PI / 2, w: .9 },
    { t: 'model', m: 'modern_arm_chair_01', x: -9.15, z: 2.2, ry: -PI / 2, w: .9 },
    { t: 'model', m: 'modern_coffee_table_01', x: -10.7, z: 1.35, ry: PI / 2, w: .95 },
    /* reception */
    { t: 'counter', x: 0, z: 6.0, w: 2.4, d: .7, h: 1.05 },
    { t: 'model', d: 1, m: 'classic_laptop', x: -.6, z: 6.0, y: 1.1, w: .36, ry: PI },
    { t: 'plate', x: 0, y: 1.9, z: zB - .06, ry: PI, w: 3.2, h: 1.6, title: brand, sub, ...logo },
    { t: 'model', m: 'sofa_02', x: -1.65, z: 4.7, ry: PI / 2, w: 1.8 },
    { t: 'model', d: 1, m: 'side_table_01', x: -1.9, z: 5.75, ry: PI / 2, w: .45 },
    /* kitchen */
    { t: 'fridge', x: 3.05, z: 8.45, ry: PI },
    { t: 'model', d: 1, m: 'electric_stove', x: 3.95, z: 8.55, ry: PI, w: .72 },
    { t: 'kitchenRun', x0: 4.35, x1: 6.85, z: 8.6, sink: 5.0 },
    { t: 'model', d: 1, m: 'vintage_microwave', x: 5.95, z: 8.55, y: .925, w: .5, ry: PI },
    { t: 'coffeeMachine', x: 6.5, z: 8.55, ry: PI },
    { t: 'model', m: 'dining_table', x: 4.75, z: 6.3, w: 1.9, ry: 0 },
    { t: 'model', m: 'bar_chair_round_01', x: 4.1, z: 7.05, h: .78 },
    { t: 'model', m: 'bar_chair_round_01', x: 5.4, z: 7.05, h: .78 },
    /* break area */
    { t: 'model', m: 'CoffeeCart_01', x: 8.75, z: 8.3, ry: PI, w: 2.17 },
    { t: 'model', m: 'round_wooden_table_01', x: 8.0, z: 5.5, h: .74 },
    { t: 'model', m: 'round_wooden_table_01', x: 9.6, z: 5.5, h: .74 },
    { t: 'model', m: 'dining_chair_02', x: 7.35, z: 5.5, ry: PI / 2, h: .85 },
    { t: 'model', m: 'dining_chair_02', x: 8.65, z: 5.5, ry: -PI / 2, h: .85 },
    { t: 'model', d: 1, m: 'dining_chair_02', x: 8.95, z: 5.5, ry: PI / 2, h: .85 },
    { t: 'model', d: 1, m: 'dining_chair_02', x: 10.25, z: 5.5, ry: -PI / 2, h: .85 },
    /* bathroom */
    { t: 'box', s: [.04, 2.0, 1.7], x: 11.6, y: 1.0, z: 8.05, m: 'white' },
    { t: 'toilet', x: 11.0, z: 8.5, ry: PI },
    { t: 'basin', x: 12.1, z: 8.68, ry: PI },
    { t: 'mirror', x: 12.1, y: 1.6, z: 8.9, w: 1.0, h: .9, fz: .016 },
    { t: 'model', d: 1, m: 'metal_trash_can', x: 12.7, z: 8.45, h: .45 },
    /* open-plan zones: a slat screen and a planter at each boundary, a hanging sign per zone,
       and an accent line where the zone meets the corridor. No walls. */
    ...rooms.map(r => ({ t: 'slat', x: r.cx, z: zF - .85, len: Math.min(3.2, w - 1.8), h: 1.1, alongX: 1 })),
    ...rooms.map(r => ({ t: 'plant', d: 1, m: 'potted_plant_02', x: r.rect[0] + .75, z: zF - .55, s: .95 })),
    ...rooms.map(r => ({ t: 'sign', x: r.cx, z: zN + .55, y: 2.4, w: Math.min(2.2, w - 1.0), h: .34, text: r.name })),
    ...rooms.map(r => ({ t: 'nameplate', x: r.cx - Math.min(3.2, w - 1.8) / 2 - .8, z: zF + .25, w: 1.3, h: .34, y: 1.0, text: r.name })),
    /* aisle detail between the zones: a bin and a planter box at each boundary */
    ...rooms.slice(1).map(r => ({ t: 'model', d: 1, m: 'metal_trash_can', x: r.rect[0] + .45, z: zF - 1.5, h: .45 })),
    ...rooms.slice(1).map(r => ({ t: 'model', m: 'planter_box_01', x: r.rect[0] - .45, z: zF - 1.5, w: .8 })),
    { t: 'cableTray', x: 0, z: zN + 3.3, len: 24.6, y: 3.02, cables: 1 },
    ...rooms.map(r => ({ t: 'zoneLine', x1: r.rect[0] + .3, z1: zF + .35, x2: r.rect[2] - .3, z2: zF + .35 })),
    ...rooms.map(r => ({ t: 'credenza', x: r.rect[2] - .95, z: zN + .32, ry: 0, w: 1.5 })),
    ...rooms.map(r => ({ t: 'bookshelf', x: r.rect[0] + .85, z: zN + .3, ry: 0, w: 1.4, h: 1.5, shelves: 3 })),
    /* one plant per department room, kept off the low preset */
    ...rooms.map(r => ({ t: 'plant', d: 1, m: 'potted_plant_02', x: r.rect[2] - .5, z: zN + .55, s: 1.05 })),
    ...[[-12.4, 8.4, 1.2], [-4.6, 8.2, 1], [12.4, -8.4, 1.3], [12.4, 8.3, 1.2],
        [-3.4, -8.5, 1.1], [10.7, 3.4, .9], [-6.6, 2.0, .9], [2.05, 8.45, 1.1]]
      .map(([x, z, s], i) => ({ t: 'plant', d: i % 2, x, z, s,
        m: ['potted_plant_02', 'potted_plant_04', 'calathea_orbifolia_01', 'potted_plant_01'][i % 4] }))
  ];

  return {
    home: { pos: [24, 24, 30], tgt: [-1.6, .2, -2.6] },
    bounds: { x0: -12.6, x1: 12.7, z0: -8.7, z1: 9 },
    meetCam: { pos: [-5.2, 3.4, 1.6], tgt: [-9.4, .8, 7.0] },
    slab: { rect: [-hx, -hz, hx, hz], mat: 'floor', plinth: 'dark' },
    floors, rugs, walls, strips,
    lamps: [[2, 3.1, -4.6], [6, 3.1, .8], [-8.4, 3.1, 6.4], [-10.5, 3.1, 1.4]],
    desks,
    extraChairs: [],
    rooms,
    nav: { hubs, hubOrder, meet, lounge },
    jumps: { desks: [-3, -1.6, PI, -.05], meet: [-5.2, 1.6, 1.9, -.08],
             lounge: [-6.6, 1.4, -1.5, -.1], coffee: [-6.6, 2.4, -1.9, -.08], door: [10, 1.5, PI / 2, -.05] },
    props,
    boxes: [],
    walkStart: [-1, -1.4, PI]
  };
}
