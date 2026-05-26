# 3D Particle Gesture Interaction System — Design Spec

## Overview

A real-time interactive 3D particle system controlled by webcam hand gestures. Users shape and color particle swarms with their hands, choosing from five template presets.

## Tech Stack

- **Build**: Vite + vanilla JS (ES Modules)
- **3D**: Three.js (BufferGeometry particles, custom shaders)
- **Hand Tracking**: MediaPipe Hands (@mediapipe/hands)
- **No frameworks** — vanilla DOM for UI controls

## Architecture

### Modules

```
main.js              — Entry: init scene, camera, gesture, UI
ParticleEngine.js    — Three.js scene, ~5000 particles, animation loop, lerp-to-target
GestureDetector.js   — MediaPipe Hands pipeline, webcam capture, openRatio calc
TemplateRegistry.js  — 5 shape generators, template switching, position arrays
ControlPanel.js      — Bottom bar UI: template pills, color swatches, gesture bar
```

### Data Flow (per frame)

```
Webcam frame → MediaPipe Hands → 21 landmarks
Landmarks → GestureDetector → openRatio (0..1)
openRatio + activeTemplate → TemplateRegistry → targetPositions[N]
targetPositions → ParticleEngine.update(targets) → lerp particles
UI events → TemplateRegistry.setTemplate(name) + setColor(hex)
```

## Gesture Mapping

- **Single hand** detected, open/close state via fingertip-to-palm distance ratio
- `openRatio = 0` → fist (particles contract, spread=0.3x)
- `openRatio = 1` → fully open (particles expand, spread=1.5x)
- Landmarks used: wrist(0), thumb tip(4), index tip(8), middle tip(12), ring tip(16), pinky tip(20)
- Ratio = average of (tip distance to wrist) / max extension

## UI Layout

**Bottom bar** (maximizes 3D canvas):

| Section | Contents |
|---------|----------|
| Template pills | Heart / Flower / Saturn / Buddha / Firework (rounded pills, active has colored border) |
| Color swatches | 5 presets (red, purple, teal, gold, blue) + custom color picker button |
| Gesture indicator | Progress bar (0→100%), color gradient green→red, label "Fist ↔ Open" |
| Webcam PIP | 120×80px bottom-right, hand skeleton overlay |

## Template Shapes (~5000 particles each)

1. **Heart** — Parametric curve: x=16sin³(t), y=13cos(t)−5cos(2t)−2cos(3t)−cos(4t), z-noise
2. **Flower** — Rose curve r=cos(k·θ), k petals, multi-layer concentric, spiral stamens
3. **Saturn** — Fibonacci sphere (planet) + Gaussian ring disc with randomized orbit
4. **Buddha** — Pre-defined 2D silhouette contour, depth-extruded, seated meditation pose
5. **Firework** — Radial burst from center, gravity arcs. openRatio drives burst phase

### Particle Behavior

```
spread = lerp(0.3, 1.5, openRatio)
target[i] = template.basePosition[i] * spread
particle[i].position += (target[i] - current) * 0.08  // smooth follow
```

Template switch → regenerate basePositions → particles lerp to new targets over ~2s.

## Color System

- Default: #e94560 (vibrant red-pink)
- Particles use vertex colors in BufferGeometry
- Color change: update `geometry.attributes.color` array, `needsUpdate = true`
- 5 preset swatches + native `<input type="color">` for custom

## File Structure

```
/
├── index.html
├── style.css
├── main.js
├── js/
│   ├── ParticleEngine.js
│   ├── GestureDetector.js
│   ├── TemplateRegistry.js
│   └── ControlPanel.js
├── package.json
└── vite.config.js
```

## Edge Cases & States

- **No hand detected**: particles idle at last spread value, webcam PIP shows "no hand" overlay
- **Camera denied**: fallback message, particles still interactive via mouse/keyboard fallback
- **Performance**: target 60fps. Limit particles to 5000. Use BufferGeometry (not PointsMaterial per-particle). Throttle MediaPipe to 30fps detection.
- **Template switch mid-morph**: interrupt current lerp, immediately assign new targets

## Dependencies

```json
{
  "three": "^0.170.0",
  "@mediapipe/hands": "^0.4.0",
  "@mediapipe/camera_utils": "^0.3.0"
}
```

- `three` — 3D rendering
- `@mediapipe/hands` — hand landmark detection
- `@mediapipe/camera_utils` — webcam stream helper
- Vite — dev server + build
