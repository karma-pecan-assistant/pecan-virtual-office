# Asset manifest

Version 3 (the 3D office) ships **13 binary asset files** in this archive. Everything else you see
(buildings, sky, floor, furniture, plants, monitor contents, wall screen, city lights) is generated in
code at runtime. **No HDRI or image texture is used in v3.**

## 1. Characters (Mixamo → converted to GLB)

Source: Adobe Mixamo, https://www.mixamo.com (Characters tab, search "business"):
https://www.mixamo.com/#/?page=1&query=business&type=Character

Download settings used on Mixamo: **Format = FBX Binary (.fbx), Pose = T-pose**.
Mixamo names the downloaded files by internal id (`ChNN_nonPBR.fbx`). The originals (47–57 MB each,
4096px textures) are **not** in this archive; re-download them from Mixamo to rebuild from scratch.

| File in archive | Bytes | Format | Employee | Mixamo character | Original download (bytes) | SHA-256 (first 16) |
|---|---:|---|---|---|---|---|
| `assets/chars/noor.glb` | 1,747,068 | glTF binary, meshopt-compressed, 1024px textures | نور · Secretary | Suzie | `Ch41_nonPBR.fbx` (46,758,176) | 623f569e1be64f49 |
| `assets/chars/karim.glb` | 2,478,492 | same | كريم · Accountant | Josh | `Ch23_nonPBR.fbx` (53,403,248) | ddb983e72376a81c |
| `assets/chars/laila.glb` | 2,508,664 | same | ليلى · Tax & compliance | Martha | `Ch27_nonPBR.fbx` (56,679,376) | b65f3424c4c6c007 |
| `assets/chars/youssef.glb` | 2,614,072 | same | يوسف · Collections | Joe | `Ch33_nonPBR.fbx` (54,631,568) | d718c83c7ecc93be |
| `assets/chars/hala.glb` | 2,078,484 | same | هالة · Reports | Louise | `Ch07_nonPBR.fbx` (49,979,392) | 8c69c6ed8922f8db |

Skeletons: each character has a Mixamo rig whose bone prefix differs per character
(`mixamorig8Hips`, `mixamorigHips`, `mixamorig11Hips`, `mixamorig7Hips`, `mixamorig4Hips`). The loader
strips the prefix to match animation tracks (see README, "Retargeting").

Conversion pipeline (reproducible, see `tools/convert/`):
1. `conv.html` + `convert.py`: three.js `FBXLoader` in headless Chromium → materials converted to
   `MeshStandardMaterial` → `GLTFExporter` with `binary:true, maxTextureSize:1024`
   (colour/normal maps exported as JPEG, hair/eyelash maps as PNG). Output ≈ 10–11 MB per character.
2. `optimize.sh`: `@gltf-transform/cli@4.5.1 optimize --compress meshopt --texture-compress false
   --simplify false --flatten false --join false --instance false`. Output ≈ 1.7–2.6 MB per character.

## 2. Animations (Mixamo, FBX, "Without Skin")

Source: Adobe Mixamo, Animations tab, https://www.mixamo.com/#/?type=Motion%2CMotionPack
Downloaded while the character **Joe** was selected. Settings for all: **FBX Binary, Skin = Without Skin,
30 fps, Keyframe Reduction = none**, all sliders at Mixamo defaults. Clips are shared by all five
characters (same Mixamo skeleton).

| File in archive | Bytes | Mixamo animation (search term → card) | Notes | Code key | SHA-256 (first 16) |
|---|---:|---|---|---|---|
| `assets/anims/typing.fbx` | 1,605,984 | "typing" → **Typing** | seated typing loop | `type` | deba7b79be697a31 |
| `assets/anims/sitting-idle.fbx` | 588,896 | "sitting" → **Sitting Idle** ("Sitting Still In A Chair") | lounge / meeting idle | `sit` | d403ac4f91388dd4 |
| `assets/anims/sitting-talking.fbx` | 3,860,544 | "sitting" → **Sitting Talking** ("Sitting And Talking To Another Person", first card) | chat + meeting speech | `talk` | 46cb4f009f4a7cb5 |
| `assets/anims/stand-up.fbx` | 695,152 | "stand up" → **Stand Up** ("Standing Up From Seated Position") | played once | `up` | 7224b8ece1f920ad |
| `assets/anims/stand-to-sit.fbx` | 512,944 | "stand to sit" → **Stand To Sit** | played once | `down` | d38472fdd5528d56 |
| `assets/anims/walking.fbx` | 365,888 | "walking" → **Walking** | **"In Place" ticked** | `walk` | 21a14bf2ab5c356f |
| `assets/anims/waving.fbx` | 304,720 | "waving" → **Waving** (2nd card, one-hand wave) | approval request | `wave` | 0d8e37828ac14835 |
| `assets/anims/idle.fbx` | 463,872 | "idle" → **Idle** ("Standing Idle", 6th card) | loaded but no longer used (stance looks crouched) | `idle` | 30aecb51c72f68c7 |

## 3. Hosted copies (live artifact only)

On claude.ai the files above are not served from `assets/…`; they were uploaded as artifact assets
(the static host does not serve `.glb`/`.fbx`). `office.js` maps each key to a blob id in `BLOB` and uses
`/_blob/<id>` unless the page runs on `localhost`. Ids: see the `BLOB` constant in `office.js`.
If you host elsewhere, change `assetUrl()` to return the `assets/…` path.

## 4. Code libraries, fonts, services (loaded at runtime, not in the archive)

| Item | Version | Where from | Licence |
|---|---|---|---|
| three.js core + addons (OrbitControls, FBXLoader, GLTFLoader, CSS2DRenderer, RoomEnvironment, meshopt_decoder) | 0.170.0 | `https://cdn.jsdelivr.net/npm/three@0.170.0/` (import map in `index.html`) | MIT |
| IBM Plex Sans Arabic (400/500/600/700) | Google Fonts current | `https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic` | SIL Open Font License 1.1 |
| Claude model (chat, meeting reports), text-to-speech, dictation | artifact runtime contract 0.2.100 | `claude.use("sample" | "tts" | "dictation")` — only on claude.ai | Anthropic terms |

Environment lighting uses three.js `RoomEnvironment` (procedural, no file).

## 5. Licence notes for the Mixamo files

- Adobe's Mixamo FAQ: characters and animations may be used royalty-free in personal, commercial and
  non-profit projects. https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html
- Adobe's community licensing FAQ adds that files downloaded for a team may be used by all members of
  that project team, but must not be distributed to customers or non-team members, and raw character
  or animation files must not be redistributed as a product.
  https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775
- **Therefore: share this archive only with engineers working on this project.** Do not publish the
  `assets/` folder in a public repository. Anyone outside the team should download the files from
  Mixamo with their own Adobe ID.

## 6. Previous versions (in `previous-versions/`, for reference only)

| Folder | What | Binary assets | Origin / licence |
|---|---|---|---|
| `v1-svg/` | 2D floor-plan simulation, all SVG drawn in code | none | written for this project |
| `v2-sprites/` | Isometric render with sprite characters | `assets/office.webp` (2000×1116) and 15 sprites `{mint,navy,terra,mustard,plum}-{sit,walk,wave}.webp` | Cut and recoloured from two images the owner generated with Google Gemini and uploaded (`Gemini_Generated_Image_*.jpeg`). Subject to the owner's Google Gemini terms. |

## Graphics upgrade (gfx.js)
- three.js r170 (MIT), vendored in vendor/three.
- HDRI photo_studio_loft_hall_1k: Poly Haven, CC0 (polyhaven.com/license).
- Models in assets/models (mid_century_lounge_chair, modern_arm_chair_01, modern_coffee_table_01, potted_plant_02, potted_plant_04): Poly Haven, CC0. sofa_02/sofa_03 are unused leftovers.
- Textures in assets/tex (Concrete034, WoodFloor040, PaintedPlaster017, Carpet016, Tiles141, Wood049): ambientCG, CC0 (ambientcg.com/license).
- Characters and animations: Mixamo (Adobe). Per Adobe's FAQ they may be used in an app or project, not redistributed as standalone models.
- Post-processing: GTAO, bloom, 4x MSAA (three.js addons). Quality toggle button in the toolbar.

## Navigation added
Click floor to walk, room buttons (walk mode), touch joystick, drag to look. Company selector: GROUPS array in office.js.
