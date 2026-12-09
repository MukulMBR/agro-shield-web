# Freefield (`neuregex/freefield`) + Scroll-Driven Video Playbook
## Open-Source Alternative to the Google Doc Higgsfield Workflow

Your reference Google Doc uses **Higgsfield** to chain consecutive **Start Keyframe → End Keyframe → Interpolated Video Clip** segments for a scroll-scrubbed interactive website.
Because this Windows laptop runs **Intel(R) Iris(R) Xe Graphics** (not a 24 GB NVIDIA CUDA GPU), [`neuregex/freefield`](https://github.com/neuregex/freefield) cannot run locally on this machine. Instead, run `freefield` on **Modal** or **RunPod/Vast.ai** (~$0.01–$0.08 per generation) and place the exported `.mp4` / `.webp` files in `public/scroll-scenes/`.

---

## Mapping Google Doc Workflow -> Freefield Open-Weight Apps

| Purpose in Website | Google Doc Method | Freefield App (`apps/<id>`) | Open-Weight Model |
|---|---|---|---|
| Clean Studio Bottle Packshots from phone photos | Reference image edit | `product-shot`, `packshot` | `FLUX 3 Image Klein (int8)` |
| Transparent Cutout Stickers for 3D Hover | Manual masking | `remove-bg` | `BiRefNet` |
| Start Frame -> End Frame Scroll Clips | Higgsfield Clip 1..10 | `transitions` (`video_ltx2_5_flf2v.json`) | `LTX-2.5` + transition LoRA |
| Damaged Leaf -> Thriving Green Leaf Morph | Transformation clip | `morph` | `FLUX 3 Klein` + `LTX-2.5` |
| 60fps Ultra-Smooth Scroll Frame Interpolation | Frame smoothing | `smooth`, `upscale-video` | `FILM` + `SeedVR2 3B` |
| Telugu / English Farmer Audio Demos | Dubbing / Voice | `speak`, `dub` | `LTX-2.5` audio-to-video |

---

## Exact 4-Section Scroll Sequence Prompts (Adapted for Nandaluru Agro Shield)

### SECTION 1: HERO — Nandaluru Orchard Telemetry (`public/scroll-scenes/clip_1_scan.mp4`)
- **Keyframe A (Pest Detection):**
  > Wide 16:9 macro scene of a sunlit Andhra Pradesh mango orchard near Nandaluru at dawn. Close-up of a mango panicle leaf showing subtle early pest spotting. Crisp botanical detail, shallow depth of field, clean obsidian-emerald natural morning contrast.
- **Keyframe B (Bio-Shield Lock):**
  > Same camera angle and leaf. Fine holographic emerald scanning grid lines lightly illuminate the leaf surface without obscuring natural texture. Dew drops glisten cleanly.
- **Freefield `transitions` Prompt (Keyframe A -> Keyframe B):**
  > Smooth static macro shot. Fine morning light sweeps across the mango leaf as gentle emerald telemetry light highlights the leaf veins cleanly.

### SECTION 2: PRECISION MOLECULE & MICRO-MIST (`public/scroll-scenes/clip_2_mist.mp4`)
- **Keyframe C (Product Arrival):**
  > Studio macro view of a dark emerald-and-amber agro-protection bottle standing on natural red soil of Kadapa district beside fresh leaves, condensation droplets on bottle, clean studio rim light.
- **Freefield `transitions` Prompt (Keyframe B -> Keyframe C):**
  > Camera smoothly pulls back from the orchard leaf into a sleek agricultural studio bench where the protective agro bottle rests upright on rich red earth.
- **Freefield `video` / `transitions` Mist Clip:**
  > Ultra-fine silvery-emerald micro-droplet spray mist drifts gently in slow motion above lush mango and chilli leaves, glistening in golden morning sunbeams, clean cinematic focus.

### SECTION 3: CALIBRATED PROTECTION (`public/scroll-scenes/clip_3_shield.mp4`)
- **Freefield `morph` Prompt (Damaged Leaf -> Healthy Canopy):**
  > Same overhead botanical view. Early pest marks dissolve smoothly as vibrant, glossy chlorophyll green leaves uncurl in healthy daylight, smooth natural transformation.

### SECTION 4: HARVEST SEAL (`public/scroll-scenes/clip_4_harvest.mp4`)
- **Keyframe J (Brand & Harvest):**
  > Front three-quarter hero shot of lush Banganapalli mangoes, red chillies, and paddy stalks on clean dark slate beside the sealed agro bottle with a crisp Annapurna Agro Shield emblem.

---

## Drop-In Integration in Code
Place generated clips at:
- `public/scroll-scenes/clip_1_scan.mp4`
- `public/scroll-scenes/clip_2_mist.mp4`
- `public/scroll-scenes/clip_3_shield.mp4`
- `public/scroll-scenes/clip_4_harvest.mp4`

The `DesktopScrollShowcase.tsx` component automatically prefers these `.mp4` files when present and seamlessly renders our **60fps Procedural Canvas Agro-Telemetry Engine** whenever clips are absent or on Mobile Data-Saver mode.
