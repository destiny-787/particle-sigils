# Particle Sigils · 粒子法阵

Real-time 3D particle system controlled by webcam hand gestures. Two versions in one repo: **v1** (5000 particles, geometric sigil templates, dual-hand + three-finger gestures) and **v2** (720 flying swords with 4 gesture-controlled formations).

实时 3D 粒子系统，通过摄像头手势控制。双版本：**v1**（5000 粒子几何法阵 + 双手/三指手势）和 **v2**（720 把飞剑，4 种手势形态切换）。

---

## Demo

| v1 — Particle Sigils | v2 — 3000 Flying Swords |
|---|---|
| 5 geometric templates, spread control, hand-orientation rotation, dual-hand zoom, three-finger freeze | 4 formations (BALL/SCATTER/METEOR/SNAKE), snake trail physics, finger-count mode switching |

---

## Tech Stack / 技术栈

- **3D**: Three.js (BufferGeometry + PointsMaterial, additive blending)
- **Hand Tracking**: MediaPipe Hands (21-landmark per hand)
- **Build**: Vite + vanilla JS (ES Modules)
- **Camera**: `@mediapipe/camera_utils`

---

## Quick Start / 快速开始

```bash
# Clone
git clone https://github.com/destiny-787/particle-sigils.git
cd particle-sigils

# Install
npm install

# Run
npm run dev
```

Open `http://localhost:5173` and allow camera access.

---

## Versions / 版本

### v1 — Particle Sigils (`main` branch, tag `v1`)

5000 glowing particles form complex geometric patterns. Gesture-controlled spread and rotation.

**Templates:** Magic Circle · Mandala · Galaxy · Dragon · Pentagram

**Gesture controls:**

| Gesture | Effect |
|---|---|
| Open/close fist | Spread/zoom particles |
| Rotate wrist | Rotate the pattern |
| Both hands open/close | Average spread, model stays still |
| Single hand, 3 fingers up | Freeze model at current size |

**Files:** `ParticleEngine.js`, `TemplateRegistry.js`, `GestureDetector.js`

### v2 — 3000 Flying Swords (`v2` branch, tag `v2`)

720 sword sprites in 4 formations, switched by finger count. Snake formation features elliptical-cylinder tube physics with Frenet-frame cross-section generation.

**Formations:**

| Fingers | Formation | Description |
|---|---|---|
| 0 (fist) | BALL | Swords orbit as a sphere |
| 1 | SCATTER | Swords explode outward |
| 2 | METEOR | Swords rain down from above |
| 3+ | SNAKE | Swords flow in a 3D elliptical-cylinder snake |

**Additional files:** `SwordArmy.js` (formation generators + snake physics)

---

## Switching Versions / 切换版本

```bash
# v1 (default on main)
git checkout main

# v2 (flying swords)
git checkout v2

npm install
npm run dev
```

---

## Project Structure / 项目结构

```
├── main.js               # Entry point, gesture→engine wiring
├── index.html            # DOM structure
├── style.css             # Dark theme UI
├── vite.config.js        # Vite config
├── package.json
└── js/
    ├── ParticleEngine.js  # Three.js renderer, spread/rotation/freeze
    ├── GestureDetector.js # MediaPipe Hands, finger tracking, dual-hand
    ├── TemplateRegistry.js# Geometric pattern generators (v1)
    ├── SwordArmy.js       # Sword formation generators (v2)
    └── ControlPanel.js    # Bottom bar UI: templates, colors, gesture bar
```

---

## License

MIT
