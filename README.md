# My Virtual Office (مكتبي الافتراضي) — v3, 3D

A browser-only 3D office where five AI "employees" work on finance tasks, take breaks, ask for approval,
chat with the owner (Ahmed) and hold spoken meetings. Built with three.js 0.170.0, plain ES modules,
no bundler, no backend. UI is Arabic, right-to-left.

Live (owner-only) artifact: https://claude.ai/artifact/Vi1h5tKkNaa3ucR4bgq9AP

---

## 1. Source tree

```
virtual-office/
├── README.md                 ← this file
├── package.json              ← exact versions + run scripts
├── index.html                ← page shell, CSS, import map, all UI markup
├── office.js                 ← the whole app (scene, characters, simulation, UI, Claude calls)
├── assets/
│   ├── chars/  noor.glb karim.glb laila.glb youssef.glb hala.glb
│   └── anims/  typing.fbx sitting-idle.fbx sitting-talking.fbx stand-up.fbx
│               stand-to-sit.fbx walking.fbx waving.fbx idle.fbx
├── docs/
│   ├── ASSETS.md             ← every binary: size, format, source URL, licence, hashes
│   └── PROMPTS.md            ← verbatim prompts, tool schema, fallbacks, team data
├── tools/convert/
│   ├── conv.html             ← FBX → GLB converter page (three.js FBXLoader + GLTFExporter)
│   ├── convert.py            ← drives conv.html in headless Chromium (Playwright)
│   ├── optimize.sh           ← meshopt compression with gltf-transform
│   └── preview.html          ← renders the 5 characters side by side with any clip (?a=typing)
└── previous-versions/
    ├── v1-svg/               ← first 2D SVG version (single file)
    └── v2-sprites/           ← second version: Gemini isometric render + sprite people
```

## 2. Run it locally

Requirements: Node 18+ (built with 22.23.5), a WebGL2 browser (Chrome/Edge/Safari/Firefox current).

```bash
npm ci            # installs three@0.170.0, http-server@14.1.1, @gltf-transform/cli@4.5.1
npm start         # serves the folder on http://localhost:8080 and opens index.html
```

Must be opened as **`http://localhost:8080`** (not `127.0.0.1`, not `file://`):
`office.js` uses `location.hostname==='localhost'` to load `assets/…` instead of the claude.ai blob urls.

three.js is loaded from jsDelivr through the import map in `index.html`. For fully offline work, replace
`https://cdn.jsdelivr.net/npm/three@0.170.0/` with `/node_modules/three/` in that import map.

Locally there is no Claude runtime, so chat, meeting reports, voice and microphone fall back to canned
text (see "Mocked / hardcoded"). Everything else (scene, characters, animation, simulation, approvals,
walk mode, day/night) works.

### Rebuilding the character files from Mixamo (optional)

```bash
pip install playwright==1.63.0 && python3 -m playwright install chromium
mkdir -p src out   # put the five Mixamo ChNN_nonPBR.fbx downloads in src/
npm run serve &
python3 tools/convert/convert.py \
  src/Ch41_nonPBR.fbx:out/noor.glb  src/Ch23_nonPBR.fbx:out/karim.glb \
  src/Ch27_nonPBR.fbx:out/laila.glb src/Ch33_nonPBR.fbx:out/youssef.glb \
  src/Ch07_nonPBR.fbx:out/hala.glb
for n in noor karim laila youssef hala; do bash tools/convert/optimize.sh out/$n.glb assets/chars/$n.glb; done
# check: http://localhost:8080/tools/convert/preview.html?a=typing
```

### Deploying as a claude.ai artifact (how the live copy is set up)

1. Publish `index.html` and `office.js` as the artifact's files.
2. Declare capabilities `{ "sample":{}, "tts":{}, "dictation":{}, "assets":{} }`.
3. Upload the 13 files in `assets/` as artifact assets (the static host refuses `.glb`/`.fbx`), then put
   the returned ids into the `BLOB` constant in `office.js`.

On any other static host: upload everything and make `assetUrl()` always return its second argument.

---

## 3. Architecture

Everything lives in `office.js`, in this order: renderer → sky/city → materials → office geometry →
team data → routes → character loading → animation helpers → simulation → screens → panel UI →
Claude (chat, voice, dictation) → meeting → camera modes → day/night → frame loop → boot.

### 3.1 Scene

- `WebGLRenderer` with ACES filmic tone mapping, sRGB output, PCF soft shadows, pixel ratio ≤ 1.75.
- Image-based lighting: `RoomEnvironment` through `PMREMGenerator` (`scene.environmentIntensity = 0.42`).
- Sky: a back-faced sphere (r = 900) with a custom `ShaderMaterial`: three-stop vertical gradient plus a
  sun disc/glow from `sunDir`. Colours come from the day/night preset.
- Lights: `HemisphereLight`, one shadow-casting `DirectionalLight` (2048² map, ortho box ±18 × ±14 m),
  four warm `PointLight`s (desks, meeting room, lounge), emissive light strips along the glass.
- City: 190 random boxes outside the north/east glass (distance 70–450 m, base at y = −55, so the office
  is "high up"), four shared materials whose `emissiveMap` is a random lit-window canvas; a 1600 m ground
  plane with a city-lights canvas. Positions are random on every load.
- Office (y = 0, ~26 × 18 m) is built from boxes/cylinders with helper functions `B()` and `C()`:
  stone floor, west wall + accent panel, north/east glass with mullions, glass meeting room with a door on
  the aisle, table, KPI wall screen, lounge (sofa, two armchairs, coffee table, coffee bar), eight plants,
  five desks (`desk()`: top, legs, drawer unit, keyboard, mug, two monitors), office chairs (`chair()`).
  Layout coordinates are hardcoded in those calls.

### 3.2 Team and places

`E` (array) defines the five employees: `id, name, role, char, voice, hex, desk:[x,z], pool:[[task,approval]]`.
Each employee's chair is created at `desk + (0, 0.72)` facing −z (`ang = π`).

Places are described as **entries**: `{hub, pts, seat}` where `pts` is the walking path from a hub
into the place and the last point is where the person stands/sits.
- Two hubs on the west corridor: `HUB.N = (-3,-2.6)`, `HUB.S = (-3,3.2)`.
- `deskEntry(e)`: aisle point → behind the chair → chair.
- `loungeEntry(s)`: to one of five seats in `LOUNGE` (3 sofa, 2 armchair).
- `meetEntry(i)`: to one of five `MEET` chairs (3 south side, 2 north side; Ahmed's chair at the head
  is decorative).
- `route(e, dest)` = reverse of the current place's path (minus the seat) → current hub → (other hub if
  different) → destination path. No collision avoidance between people.

### 3.3 Characters: loading

`buildTeam()`:
1. Loads the 8 animation FBX files with `FBXLoader` and keeps `animations[0]` of each.
2. Loads each employee's GLB with `GLTFLoader` + `MeshoptDecoder`.
3. Model scale 0.01 (Mixamo units are cm). `pbr()` replaces every material with a
   `MeshStandardMaterial` (roughness 0.72; hair/eyelash/brow materials get `alphaTest 0.45`),
   enables shadows, disables frustum culling (skinned bounds are unreliable).
4. **Retargeting** (`retarget()`): Mixamo bone prefixes differ per character (`mixamorig`,
   `mixamorig4`, `mixamorig7`, …). Track names are rewritten by stripping `^mixamorig\d*` and mapping to
   the model's own bone names. Kept: all `.quaternion` tracks and the Hips `.position` track with **x and z
   zeroed** (root motion removed; the code moves the root itself). Dropped: scale tracks and every other
   bone's position track (they distort other characters' proportions).
5. Sitting height calibration: plays `sit` at t = 0, reads the Hips bone world height (`e.sitHip`).
   While seated, the root's y is eased toward `seat.top + 0.06 − sitHip` (clamped ±0.25 m) so the
   pelvis lands on chairs (top 0.52), sofa (0.53) and armchairs (0.50).
6. Adds an invisible cylinder (`e.hit`) for click picking and a CSS2D name tag.
7. If any file fails to load, every employee becomes a capsule "mannequin" and animation calls become
   timed no-ops, so the simulation still runs.

### 3.4 Characters: animation and movement

- One `AnimationMixer` per employee; `act(e, key, {once, fade, done})` cross-fades (0.3–0.4 s) to a clip.
  One-shot clips (`up`, `down`) use `LoopOnce` + `clampWhenFinished`; the mixer's `finished` event calls
  `done`.
- Primitives: `sitDown(e, seat, after)`, `standUp(e, after)`, `goTo(e, points, arrive)`, `face(e, ang)`.
- Frame loop: walking moves the root at **1.25 m/s × speed** toward `path[0]`, sets `yaw` toward the
  direction of travel; yaw is eased (`angLerp`, factor dt×7); seated height and tag height are eased.
- Characters face +z in model space, so `rotation.y = atan2(dx, dz)`.

### 3.5 Simulation: tasks, progress, approvals (all simulated)

- `tick()` runs every `1000 / speed` ms (speed ×1 or ×2), paused during meetings or by the Pause button.
- WORKING (only while the `type` clip is active): `p += 2.5 + random·5` per tick (so a task takes
  ~15–40 s). At 100 %:
  - task needs approval (`pool` flag or tool flag) → `askApproval`: push to `A`, stand up, walk 0.75 m
    beside the chair, face the camera, `wave` loop, amber tag.
  - otherwise → `finish` → `goRest`: walk to a random free lounge seat, sit, stay **6–11 ticks**,
    then `goBack`: walk to desk, sit, `nextTask` (queue first, else the next item of `pool`, looping), type.
- Approve / Reject (Approvals tab or chat banner) → `decide()` → finish (approve) or drop the task (reject),
  then the break.
- KPIs: working now = employees in `work`; waiting = `A.length`; done today = counter since page load;
  hours saved = `done × 12 / 60` (12 minutes per task, an assumption).
- Activity log: last 60 entries in the Log tab; last 12 kept in `recent` for prompts.
- At boot every employee starts typing at a random 10–70 %; Youssef starts on an armchair break.
- **No persistence**: a refresh resets everything.

### 3.6 Name tags

`CSS2DRenderer` overlays an HTML layer (`.labels`) on the canvas. Each employee root has a `CSS2DObject`
whose element is `<div class="tag"><i></i><b>name</b><span>status</span></div>`. Tag height eases to 1.5 m
seated / 2.0 m standing. Class drives colour: `work` (mint dot), `wait` (amber pill), `talk` (mint ring),
`sel` (selected). The labels layer is forced `direction:ltr` and tags positioned at `left:0;top:0`
because CSS2DRenderer's transforms break in an RTL document; tags themselves are `direction:rtl` and
clickable.

### 3.7 Monitor and wall screens

- Each desk's left monitor is a 512×300 `CanvasTexture` on a `MeshBasicMaterial` (`toneMapped:false`).
  `drawScreen(e)` redraws on every `render()` (each tick and on events): name·role, status line
  (colour per state), task text wrapped to 2 lines (RTL), progress bar and %.
- The right monitor shares one static chart texture drawn once with random lines.
- The meeting-room wall screen (1024×576) is drawn by `drawWall()`: date, three KPIs, one progress bar
  per employee.
- Arabic text in canvas uses `ctx.direction='rtl'`; boot waits for the IBM Plex Sans Arabic font.

### 3.8 UI panels (`index.html` + `office.js`)

- Smoked-glass overlays over the full-screen canvas: brand + clock, KPI strip, side panel, subtitle bar,
  bottom toolbar, loading screen (shows MB downloaded).
- Side panel has three views: `vTeam` (tabs Team / Approvals / Log), `vChat`, `vMeet`.
  Team cards are re-rendered from state on every `render()`; one delegated click handler handles
  approve, reject, "talk to", and card clicks.
- Toolbar: Overview (fly home), Walk (first-person: WASD/arrows, drag to look, clamped to the floor),
  Meeting (start/end), Day⇄Night (preset swap), Voice on/off, Speed ×1/×2, Pause.
- Camera: `OrbitControls` (damped, polar ≤ 1.42, distance 2.5–48), auto-rotate resumes after 25 s idle;
  `fly()` eases camera + target over 1.4–1.8 s. Clicking a person or tag runs `focusOn(e)` (3/4 view in
  front of the employee) and opens chat.
- Mobile (≤ 820 px): panel becomes a bottom sheet (42 vh), KPI strip hidden.

### 3.9 Claude integration (only on claude.ai)

`window.claude.use()` is the artifact runtime. All three capabilities are optional; when `null` the UI hides
the related control and uses fallbacks.
- **Chat** (`sample`): history per employee; persona prompt (docs/PROMPTS.md §1) prepended to the first
  message; streamed reply; tool `add_task` (§2) pushes a task to the front of that employee's queue. While
  the model replies, a seated typing employee switches to `talk`.
- **Voice** (`tts`): `speak(text, {voice})`; voices per employee: airy, rounded, glassy, buttery, airy.
- **Mic** (`dictation`): `start()` from the click, final phrases appended to the active input.
- **Meeting**: everyone walks to `MEET` seats; when all are seated, one `sample.json` call returns
  `{reports:[{id,text}], summary}` (§3). Each report is spoken in turn with subtitles; then questions use
  another `sample.json` call returning `{answers:[{id,text}]}` (§4). End meeting → everyone walks back
  (or back to waving if an approval is still pending).

### 3.10 Day / night

`PRESET.sunset` and `PRESET.night` set sky stops, sun colour/intensity/direction, hemisphere light,
exposure, city emissive, ground lights, lamp intensity, strip glow and fog colour. `applyTime()` applies
one instantly.

---

## 4. Mocked or hardcoded

| Thing | Status |
|---|---|
| Tasks, task lists, approval flags | Hardcoded per employee in `E[].pool`, looped. Plus tasks added by the owner (form or chat tool). |
| Progress % | Random increments per tick, only while typing. Not tied to any real work. |
| Done today / hours saved | Session counters; hours saved assumes 12 min per task. |
| Activity log, approvals | In memory only; lost on refresh. |
| Employee knowledge | The model only sees the simulated state + recent log; prompts tell it data is sample data. |
| Chat / meeting without Claude runtime | Canned sentences (docs/PROMPTS.md §5). |
| Floor plan, furniture, seats, routes | Hardcoded coordinates. |
| City skyline | Random each load. |
| Right-hand monitor chart | Random static lines. |
| Odoo / n8n / email / calendar | **Not connected.** Nothing real is read or written. |
| Asset urls on claude.ai | Hardcoded blob ids in `BLOB`. |

---

## 5. Known limitations

1. The Mixamo "Idle" clip looks crouched on these rigs, so nobody stands idle; breaks are always seated.
   `idle.fbx` is still loaded (wasted ~0.45 MB).
2. Walking is straight lines between waypoints: no navmesh, no avoidance, people can pass through each
   other; the last step goes "into" the chair/sofa before sitting.
3. Sitting relies on one hip-height calibration; legs/hands can intersect chair arms or the desk edge.
4. Animations are loaded as FBX at runtime (FBXLoader is heavy); ~8.4 MB anims + ~11.4 MB characters.
   First load takes several seconds on slow connections.
5. `LOCAL` detection only matches `localhost`.
6. Only four TTS voices exist, so two employees share "airy". Arabic pronunciation of model replies is
   guessed by the TTS (language not forced).
7. Meeting reports are generated in one call; if JSON is malformed the fallback text is used silently.
8. If a meeting is started while someone is mid-walk, they join when they arrive; edge cases (e.g. ending
   the meeting during a walk) were reasoned about, not exhaustively tested.
9. Tested in headless Chromium with SwiftShader (scene, asset loading, retargeting of all clips, tags, chat panel,
   meeting camera) and once in the owner's Chrome (load + walking). SwiftShader runs at a few fps, so full
   break/meeting round trips were not watched end to end. Chat replies, TTS and dictation could not be tested
   outside claude.ai.
10. Name tags and the side panel can overlap on very small screens; no reduced-quality mode for weak GPUs
    (shadows and 190 buildings always on).

## 6. What I would do next

1. Convert the animation FBX files to one GLB clip library (smaller, faster) and drop `idle`; download a
   neutral standing idle and a "drink coffee" / "phone call" set.
2. Add the owner's personal assistant (Claude) as a sixth employee at a front desk that routes tasks.
3. Replace simulated tasks with real ones: an n8n webhook (or the artifact `db` capability) as the task
   queue; employees' progress driven by workflow events; approvals written back.
4. Use the artifact `mcp` capability so employees can read the owner's connected apps (mail, calendar,
   Drive) and answer from real data.
5. Persist state (`db` capability): tasks, approvals, logs, chat history.
6. Navmesh pathfinding (e.g. three-pathfinding) and simple separation between walkers.
7. Quality presets (shadow size, building count, pixel ratio) and a proper mobile layout.
8. Apply the visual redesign the owner is preparing in Instinct (consistent camera angle, design tokens).
