# 3D Particle Gesture Interaction System — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a real-time interactive 3D particle system controlled by webcam hand gestures with 5 shape templates and color controls.

**Architecture:** Four ES modules — ParticleEngine (Three.js rendering), GestureDetector (MediaPipe Hands), TemplateRegistry (shape generators), ControlPanel (UI). main.js wires them together. All communication via function calls and callback registrations.

**Tech Stack:** Vite + vanilla JS (ES Modules), Three.js r170+, MediaPipe Hands, no UI framework.

---

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `vite.config.js`
- Create: `index.html`
- Create: `style.css`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "particle-gesture-system",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "three": "^0.170.0",
    "@mediapipe/hands": "^0.4.1675469240",
    "@mediapipe/camera_utils": "^0.3.1675466862"
  },
  "devDependencies": {
    "vite": "^6.0.0"
  }
}
```

- [ ] **Step 2: Create vite.config.js**

```js
import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: 'public',
  server: {
    open: true,
    port: 3000
  },
  build: {
    outDir: 'dist'
  }
});
```

- [ ] **Step 3: Create index.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>3D Particle Gesture</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <div id="canvas-container"></div>
  <div id="control-bar">
    <div id="template-pills">
      <span class="bar-label">Templates</span>
      <button class="pill active" data-template="heart">Heart</button>
      <button class="pill" data-template="flower">Flower</button>
      <button class="pill" data-template="saturn">Saturn</button>
      <button class="pill" data-template="buddha">Buddha</button>
      <button class="pill" data-template="firework">Firework</button>
    </div>
    <div class="bar-divider"></div>
    <div id="color-swatches">
      <span class="bar-label">Color</span>
      <span class="swatch active" data-color="#e94560" style="background:#e94560"></span>
      <span class="swatch" data-color="#a855f7" style="background:#a855f7"></span>
      <span class="swatch" data-color="#16c79a" style="background:#16c79a"></span>
      <span class="swatch" data-color="#f0a500" style="background:#f0a500"></span>
      <span class="swatch" data-color="#4ea8de" style="background:#4ea8de"></span>
      <label class="swatch custom-swatch" title="Custom color">
        <span>+</span>
        <input type="color" id="custom-color" value="#e94560">
      </label>
    </div>
    <div class="bar-divider"></div>
    <div id="gesture-indicator">
      <span class="bar-label">Hand</span>
      <div class="gesture-bar-track">
        <div class="gesture-bar-fill" id="gesture-fill"></div>
      </div>
      <span class="gesture-label" id="gesture-label">Fist</span>
    </div>
  </div>
  <video id="webcam" autoplay playsinline style="display:none"></video>
  <canvas id="webcam-pip" width="160" height="120"></canvas>
  <div id="no-hand-overlay">No hand detected</div>

  <script type="module" src="/main.js"></script>
</body>
</html>
```

- [ ] **Step 4: Create style.css**

```css
*, *::before, *::after {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #000;
  color: #e0e0e0;
  overflow: hidden;
  height: 100vh;
  display: flex;
  flex-direction: column;
  user-select: none;
}

#canvas-container {
  flex: 1;
  position: relative;
}

#canvas-container canvas {
  display: block;
}

/* Bottom Control Bar */
#control-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 20px;
  background: linear-gradient(180deg, rgba(10,10,20,0.95), rgba(15,15,30,0.98));
  border-top: 1px solid rgba(255,255,255,0.06);
  backdrop-filter: blur(10px);
  flex-shrink: 0;
}

.bar-label {
  color: #666;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-right: 4px;
}

/* Template Pills */
#template-pills {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pill {
  background: rgba(255,255,255,0.05);
  color: #888;
  border: 1px solid transparent;
  padding: 5px 14px;
  border-radius: 20px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.25s ease;
  white-space: nowrap;
}

.pill:hover {
  color: #ccc;
  background: rgba(255,255,255,0.1);
}

.pill.active {
  color: #e94560;
  background: rgba(233,69,96,0.12);
  border-color: rgba(233,69,96,0.35);
}

/* Divider */
.bar-divider {
  width: 1px;
  height: 20px;
  background: rgba(255,255,255,0.08);
  flex-shrink: 0;
}

/* Color Swatches */
#color-swatches {
  display: flex;
  align-items: center;
  gap: 6px;
}

.swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  cursor: pointer;
  border: 2px solid transparent;
  transition: all 0.2s ease;
  display: inline-block;
  flex-shrink: 0;
}

.swatch:hover {
  transform: scale(1.15);
}

.swatch.active {
  border-color: rgba(255,255,255,0.4);
  box-shadow: 0 0 8px currentColor;
}

.custom-swatch {
  border: 1px dashed rgba(255,255,255,0.2);
  background: transparent !important;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  cursor: pointer;
}

.custom-swatch span {
  color: #555;
  font-size: 12px;
  font-weight: 700;
}

.custom-swatch input[type="color"] {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
  width: 100%;
  height: 100%;
}

/* Gesture Indicator */
#gesture-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.gesture-bar-track {
  width: 100px;
  height: 6px;
  background: rgba(255,255,255,0.08);
  border-radius: 3px;
  overflow: hidden;
}

.gesture-bar-fill {
  width: 0%;
  height: 100%;
  background: linear-gradient(90deg, #16c79a, #e94560);
  border-radius: 3px;
  transition: width 0.1s linear;
}

.gesture-label {
  color: #ccc;
  font-size: 11px;
  min-width: 30px;
}

/* Webcam PIP */
#webcam-pip {
  position: absolute;
  bottom: 72px;
  right: 16px;
  width: 160px;
  height: 120px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.1);
  background: #111;
  object-fit: cover;
  z-index: 10;
}

#no-hand-overlay {
  position: absolute;
  bottom: 86px;
  right: 26px;
  color: rgba(255,255,255,0.5);
  font-size: 10px;
  z-index: 11;
  pointer-events: none;
}

#no-hand-overlay.hidden {
  display: none;
}
```

- [ ] **Step 5: Install dependencies**

Run: `npm install`

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vite.config.js index.html style.css
git commit -m "chore: scaffold Vite project with HTML/CSS structure

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 2: ParticleEngine.js — Three.js Particle System

**Files:**
- Create: `js/ParticleEngine.js`

- [ ] **Step 1: Create ParticleEngine with scene, camera, renderer, and BufferGeometry**

```js
// js/ParticleEngine.js
import * as THREE from 'three';

const PARTICLE_COUNT = 5000;

export class ParticleEngine {
  constructor(container) {
    this.container = container;
    this.spread = 1.0;
    this.targetSpread = 1.0;
    this.activeColor = new THREE.Color('#e94560');
    this.basePositions = new Float32Array(PARTICLE_COUNT * 3);
    this.currentPositions = new Float32Array(PARTICLE_COUNT * 3);

    this._initScene();
    this._initParticles();
    this._initLights();

    window.addEventListener('resize', () => this._onResize());
  }

  _initScene() {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      60,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      100
    );
    this.camera.position.z = 5;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);
  }

  _initParticles() {
    const geometry = new THREE.BufferGeometry();

    // Initialize positions (default: random sphere)
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 1.0;
      this.basePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      this.basePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      this.basePositions[i * 3 + 2] = r * Math.cos(phi);
      this.currentPositions[i * 3] = this.basePositions[i * 3];
      this.currentPositions[i * 3 + 1] = this.basePositions[i * 3 + 1];
      this.currentPositions[i * 3 + 2] = this.basePositions[i * 3 + 2];
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(this.currentPositions, 3));

    // Vertex colors
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const c = this.activeColor;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Circle sprite texture
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.15, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.4)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    const texture = new THREE.CanvasTexture(canvas);

    const material = new THREE.PointsMaterial({
      size: 0.04,
      map: texture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.85,
    });

    this.points = new THREE.Points(geometry, material);
    this.scene.add(this.points);
  }

  _initLights() {
    // Ambient for subtle fill
    this.scene.add(new THREE.AmbientLight(0x222244, 0.5));
    // Particles use vertex colors, so lights don't directly affect them,
    // but included for any future mesh additions
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /**
   * Set new base positions (called on template change)
   * @param {Float32Array|Array} positions - flat array of x,y,z triplets
   */
  setBasePositions(positions) {
    if (positions.length !== PARTICLE_COUNT * 3) {
      console.warn('Position array size mismatch, expected', PARTICLE_COUNT * 3);
      return;
    }
    for (let i = 0; i < positions.length; i++) {
      this.basePositions[i] = positions[i];
    }
  }

  /**
   * Update spread target (called from gesture detector)
   * @param {number} ratio - 0 (fist) to 1 (open hand)
   */
  setSpreadRatio(ratio) {
    this.targetSpread = 0.3 + ratio * 1.2; // maps 0→0.3, 1→1.5
  }

  /**
   * Change particle color
   * @param {string} hex - CSS hex color
   */
  setColor(hex) {
    this.activeColor.set(hex);
    const geometry = this.points.geometry;
    const colors = geometry.attributes.color.array;
    const c = this.activeColor;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.attributes.color.needsUpdate = true;
  }

  /**
   * Main animation loop — lerp positions toward targets
   */
  update() {
    // Smooth spread transition
    this.spread += (this.targetSpread - this.spread) * 0.08;

    const positions = this.points.geometry.attributes.position.array;
    const LERP_SPEED = 0.08;

    for (let i = 0; i < PARTICLE_COUNT * 3; i += 3) {
      const tx = this.basePositions[i] * this.spread;
      const ty = this.basePositions[i + 1] * this.spread;
      const tz = this.basePositions[i + 2] * this.spread;

      positions[i] += (tx - positions[i]) * LERP_SPEED;
      positions[i + 1] += (ty - positions[i + 1]) * LERP_SPEED;
      positions[i + 2] += (tz - positions[i + 2]) * LERP_SPEED;
    }

    this.points.geometry.attributes.position.needsUpdate = true;

    // Gentle auto-rotation
    this.points.rotation.y += 0.0015;
    this.points.rotation.x += 0.0008;

    this.renderer.render(this.scene, this.camera);
  }

  /** Get the renderer DOM element */
  getCanvas() {
    return this.renderer.domElement;
  }

  dispose() {
    this.renderer.dispose();
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add js/ParticleEngine.js
git commit -m "feat: add ParticleEngine with Three.js BufferGeometry particle system

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 3: TemplateRegistry.js — Five Template Shape Generators

**Files:**
- Create: `js/TemplateRegistry.js`

- [ ] **Step 1: Create TemplateRegistry with all 5 shape generators**

```js
// js/TemplateRegistry.js

const PARTICLE_COUNT = 5000;

export const TEMPLATES = ['heart', 'flower', 'saturn', 'buddha', 'firework'];

export class TemplateRegistry {
  constructor() {
    this.activeTemplate = 'heart';
    this.cache = {};
  }

  /**
   * Generate particle positions for the given template.
   * Returns Float32Array of length PARTICLE_COUNT * 3.
   */
  generate(name) {
    if (this.cache[name]) return new Float32Array(this.cache[name]);

    let positions;
    switch (name) {
      case 'heart':   positions = this._generateHeart(); break;
      case 'flower':  positions = this._generateFlower(); break;
      case 'saturn':  positions = this._generateSaturn(); break;
      case 'buddha':  positions = this._generateBuddha(); break;
      case 'firework': positions = this._generateFirework(); break;
      default:        positions = this._generateHeart();
    }

    this.cache[name] = positions;
    return new Float32Array(positions);
  }

  /** Heart — parametric heart curve */
  _generateHeart() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const t = Math.random() * Math.PI * 2;
      const scale = 0.16 + Math.random() * 0.04; // varied density

      // Classic heart parametric
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);

      arr[i * 3] = x * scale;
      arr[i * 3 + 1] = y * scale;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 2.5 * scale; // depth
    }
    return arr;
  }

  /** Flower — multi-layer rose curve */
  _generateFlower() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const layers = 5;
    const petals = 6;
    const perLayer = Math.floor(PARTICLE_COUNT / layers);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const layer = Math.floor(i / perLayer);
      const radius = 0.3 + (layer / layers) * 1.2;
      const theta = Math.random() * Math.PI * 2;

      // Rose curve: r varies with angle
      const petalEffect = Math.cos(petals * theta);
      const r = radius * (0.4 + 0.6 * Math.abs(petalEffect));

      // Add spiral offset for stamen
      const spiralOffset = layer === 0 ? theta * 0.15 : 0;

      arr[i * 3] = Math.cos(theta + spiralOffset) * r;
      arr[i * 3 + 1] = Math.sin(theta + spiralOffset) * r;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.3 * (1 + layer * 0.15);
    }
    return arr;
  }

  /** Saturn — planet sphere + ring disc */
  _generateSaturn() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const planetCount = Math.floor(PARTICLE_COUNT * 0.4);
    const ringCount = PARTICLE_COUNT - planetCount;

    // Planet: Fibonacci sphere
    const phi_golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < planetCount; i++) {
      const y = 1 - (i / (planetCount - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi_golden * i;

      const r = 0.55 + Math.random() * 0.05;
      arr[i * 3] = Math.cos(theta) * radiusAtY * r;
      arr[i * 3 + 1] = y * r;
      arr[i * 3 + 2] = Math.sin(theta) * radiusAtY * r;
    }

    // Ring: Gaussian radial distribution
    for (let i = planetCount; i < PARTICLE_COUNT; i++) {
      // Box-Muller for Gaussian
      const u1 = Math.random();
      const u2 = Math.random();
      const gaussian = Math.sqrt(-2 * Math.log(u1 || 0.0001)) * Math.cos(2 * Math.PI * u2);
      const ringRadius = 1.15 + gaussian * 0.12;

      const angle = Math.random() * Math.PI * 2;
      arr[i * 3] = Math.cos(angle) * ringRadius;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 0.08;
      arr[i * 3 + 2] = Math.sin(angle) * ringRadius * 0.35; // elliptical
    }
    return arr;
  }

  /** Buddha — silhouette contour with depth extrusion */
  _generateBuddha() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);

    // Simplified Buddha silhouette (seated meditation pose)
    // Points define the outline: dome head, shoulders, crossed legs
    const silhouette = [
      // Head dome (semicircle)
      ...Array.from({ length: 20 }, (_, i) => {
        const a = Math.PI * i / 19;
        return [Math.sin(a) * 0.3, 0.9 + Math.cos(a) * 0.3];
      }),
      // Neck
      [0.22, 0.6], [-0.22, 0.6],
      // Shoulders
      [0.8, 0.5], [-0.8, 0.5],
      // Arms down to lap
      [0.75, 0.2], [-0.75, 0.2],
      // Torso sides
      [0.5, 0.0], [-0.5, 0.0],
      // Crossed legs
      [0.9, -0.4], [0.3, -0.6], [-0.3, -0.6], [-0.9, -0.4],
      // Leg base
      [0.7, -0.8], [-0.7, -0.8],
      // Bottom
      [0.0, -0.9],
    ];

    // Fill interior by random sampling within bounds
    const bounds = { xMin: -1, xMax: 1, yMin: -0.9, yMax: 1.3 };

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const x = bounds.xMin + Math.random() * (bounds.xMax - bounds.xMin);
      const y = bounds.yMin + Math.random() * (bounds.yMax - bounds.yMin);

      // Simple inside-outside test using ray casting
      let inside = false;
      for (let j = 0, k = silhouette.length - 1; j < silhouette.length; k = j++) {
        const xi = silhouette[j][0], yi = silhouette[j][1];
        const xj = silhouette[k][0], yj = silhouette[k][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) {
          inside = !inside;
        }
      }

      const px = inside ? x : x * 0.5 * (1 - Math.abs(y) / bounds.yMax);
      const py = y;

      arr[i * 3] = px;
      arr[i * 3 + 1] = py;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.6; // depth extrusion
    }
    return arr;
  }

  /** Firework — radial burst particles */
  _generateFirework() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);

    // Particles emanate from center, explode outward
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Random direction on sphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      // Distance: clustered near center (will be scaled by gesture)
      const dist = 0.1 + Math.random() * 1.4;

      arr[i * 3] = Math.sin(phi) * Math.cos(theta) * dist;
      arr[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * dist;
      arr[i * 3 + 2] = Math.cos(phi) * dist;
    }
    return arr;
  }

  /** Switch active template and return new positions */
  switchTemplate(name) {
    if (!TEMPLATES.includes(name)) return null;
    this.activeTemplate = name;
    return this.generate(name);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add js/TemplateRegistry.js
git commit -m "feat: add TemplateRegistry with 5 shape generators

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 4: GestureDetector.js — MediaPipe Hands Integration

**Files:**
- Create: `js/GestureDetector.js`

- [ ] **Step 1: Create GestureDetector with MediaPipe Hands pipeline**

```js
// js/GestureDetector.js
import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

// MediaPipe landmark indices
const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_TIP = 12;
const RING_TIP = 16;
const PINKY_TIP = 20;

const FINGER_TIPS = [THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP];

export class GestureDetector {
  constructor(options = {}) {
    this.openRatio = 0;
    this.smoothRatio = 0;
    this.landmarks = null;
    this.handDetected = false;
    this.onRatioChange = options.onRatioChange || (() => {});
    this.onHandStatusChange = options.onHandStatusChange || (() => {});
    this.videoElement = options.videoElement || null;

    this.hands = null;
    this.camera = null;
  }

  async start() {
    this.hands = new Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    this.hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5,
    });

    this.hands.onResults((results) => this._onResults(results));

    // Use provided video element or find it
    const video = this.videoElement || document.getElementById('webcam');
    if (!video) {
      console.error('No video element found for GestureDetector');
      return;
    }

    this.camera = new Camera(video, {
      onFrame: async () => {
        await this.hands.send({ image: video });
      },
      width: 640,
      height: 480,
    });

    await this.camera.start();
  }

  _onResults(results) {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const lm = results.multiHandLandmarks[0];

      if (!this.handDetected) {
        this.handDetected = true;
        this.onHandStatusChange(true);
      }

      this.landmarks = lm;

      // Calculate open ratio: average fingertip distance to wrist
      // normalized by a reference distance
      const wrist = lm[WRIST];
      let totalDist = 0;

      for (const tipIdx of FINGER_TIPS) {
        const tip = lm[tipIdx];
        const dx = tip.x - wrist.x;
        const dy = tip.y - wrist.y;
        const dz = (tip.z || 0) - (wrist.z || 0);
        totalDist += Math.sqrt(dx * dx + dy * dy + dz * dz);
      }

      const avgDist = totalDist / FINGER_TIPS.length;
      // Normalize: ~0.15 = fist, ~0.45 = fully open
      this.openRatio = Math.max(0, Math.min(1, (avgDist - 0.15) / 0.3));
    } else {
      if (this.handDetected) {
        this.handDetected = false;
        this.onHandStatusChange(false);
      }
      // Keep last open ratio when hand disappears
    }
  }

  /**
   * Get smoothed open ratio for stable particle control
   */
  getOpenRatio() {
    const SMOOTH = 0.15;
    this.smoothRatio += (this.openRatio - this.smoothRatio) * SMOOTH;
    return this.smoothRatio;
  }

  /**
   * Draw hand skeleton on a 2D canvas (for PIP overlay)
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} canvasWidth
   * @param {number} canvasHeight
   */
  drawSkeleton(ctx, canvasWidth, canvasHeight) {
    if (!this.landmarks) return;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.save();

    const connections = [
      [0,1],[1,2],[2,3],[3,4],    // thumb
      [0,5],[5,6],[6,7],[7,8],    // index
      [0,9],[9,10],[10,11],[11,12], // middle
      [0,13],[13,14],[14,15],[15,16], // ring
      [0,17],[17,18],[18,19],[19,20], // pinky
      [5,9],[9,13],[13,17],         // palm
    ];

    ctx.strokeStyle = '#16c79a';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#e94560';

    for (const [i, j] of connections) {
      const a = this.landmarks[i];
      const b = this.landmarks[j];
      ctx.beginPath();
      ctx.moveTo(a.x * canvasWidth, a.y * canvasHeight);
      ctx.lineTo(b.x * canvasWidth, b.y * canvasHeight);
      ctx.stroke();
    }

    for (const lm of this.landmarks) {
      ctx.beginPath();
      ctx.arc(lm.x * canvasWidth, lm.y * canvasHeight, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  stop() {
    if (this.camera) {
      this.camera.stop();
    }
    if (this.hands) {
      this.hands.close();
    }
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add js/GestureDetector.js
git commit -m "feat: add GestureDetector with MediaPipe Hands integration

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 5: ControlPanel.js — Bottom Bar UI Logic

**Files:**
- Create: `js/ControlPanel.js`

- [ ] **Step 1: Create ControlPanel wiring DOM elements to callbacks**

```js
// js/ControlPanel.js

export class ControlPanel {
  constructor(options = {}) {
    this.onTemplateChange = options.onTemplateChange || (() => {});
    this.onColorChange = options.onColorChange || (() => {});
    this.container = document.getElementById('control-bar');
    this._activeTemplate = 'heart';
    this._activeColor = '#e94560';
    this._init();
  }

  _init() {
    // Template pills
    const pills = this.container.querySelectorAll('.pill');
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        const template = pill.dataset.template;
        if (template === this._activeTemplate) return;

        // Update active state
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this._activeTemplate = template;
        this.onTemplateChange(template);
      });
    });

    // Color swatches
    const swatches = this.container.querySelectorAll('.swatch:not(.custom-swatch)');
    swatches.forEach(swatch => {
      swatch.addEventListener('click', () => {
        const color = swatch.dataset.color;
        if (color === this._activeColor) return;

        swatches.forEach(s => s.classList.remove('active'));
        swatch.classList.add('active');
        this._activeColor = color;
        this.onColorChange(color);

        // Also update custom color picker value
        const customInput = document.getElementById('custom-color');
        if (customInput) customInput.value = color;
      });
    });

    // Custom color picker
    const customInput = document.getElementById('custom-color');
    if (customInput) {
      customInput.addEventListener('input', (e) => {
        const color = e.target.value;
        this._activeColor = color;
        swatches.forEach(s => s.classList.remove('active'));
        this.onColorChange(color);
      });
    }
  }

  /**
   * Update gesture bar UI
   * @param {number} ratio - 0 to 1
   */
  updateGestureBar(ratio) {
    const fill = document.getElementById('gesture-fill');
    const label = document.getElementById('gesture-label');
    if (!fill || !label) return;

    const pct = Math.round(ratio * 100);
    fill.style.width = pct + '%';
    label.textContent = ratio < 0.25 ? 'Fist' : ratio < 0.5 ? 'Closed' : ratio < 0.75 ? 'Open' : 'Wide';
  }

  /**
   * Show/hide "no hand" overlay
   * @param {boolean} detected
   */
  setHandDetected(detected) {
    const overlay = document.getElementById('no-hand-overlay');
    if (overlay) {
      overlay.classList.toggle('hidden', detected);
    }
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add js/ControlPanel.js
git commit -m "feat: add ControlPanel for bottom bar UI interactions

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 6: main.js — Wire Everything Together + PIP Webcam

**Files:**
- Create: `main.js`

- [ ] **Step 1: Create main.js entry point**

```js
// main.js
import { ParticleEngine } from './js/ParticleEngine.js';
import { TemplateRegistry } from './js/TemplateRegistry.js';
import { GestureDetector } from './js/GestureDetector.js';
import { ControlPanel } from './js/ControlPanel.js';

// --- Init modules ---

const container = document.getElementById('canvas-container');
const particleEngine = new ParticleEngine(container);
const templateRegistry = new TemplateRegistry();
const controlPanel = new ControlPanel();

// Set initial template positions
const initialPositions = templateRegistry.generate('heart');
particleEngine.setBasePositions(initialPositions);

// --- Gesture Detector ---

const video = document.getElementById('webcam');
const gestureDetector = new GestureDetector({
  videoElement: video,
  onHandStatusChange: (detected) => {
    controlPanel.setHandDetected(detected);
  }
});

gestureDetector.start().catch(err => {
  console.warn('Camera access denied or error:', err.message);
  controlPanel.setHandDetected(false);
  // Fallback: mouse-based control
  enableMouseFallback(particleEngine);
});

// --- Webcam PIP drawing ---

const pipCanvas = document.getElementById('webcam-pip');
const pipCtx = pipCanvas.getContext('2d');

function drawPIP() {
  // Draw webcam feed mirrored
  pipCtx.save();
  pipCtx.scale(-1, 1);
  pipCtx.drawImage(video, -pipCanvas.width, 0, pipCanvas.width, pipCanvas.height);
  pipCtx.restore();

  // Draw hand skeleton overlay
  if (gestureDetector.handDetected) {
    gestureDetector.drawSkeleton(pipCtx, pipCanvas.width, pipCanvas.height);
  }
}

// --- Control callbacks ---

controlPanel.onTemplateChange = (name) => {
  const positions = templateRegistry.switchTemplate(name);
  if (positions) {
    particleEngine.setBasePositions(positions);
  }
};

controlPanel.onColorChange = (hex) => {
  particleEngine.setColor(hex);
};

// --- Animation Loop ---

let pipFrameCounter = 0;

function loop() {
  requestAnimationFrame(loop);

  // Gesture → spread
  const openRatio = gestureDetector.getOpenRatio();
  particleEngine.setSpreadRatio(openRatio);
  controlPanel.updateGestureBar(openRatio);

  // Update PIP every 3 frames (~20fps for webcam overlay)
  pipFrameCounter++;
  if (pipFrameCounter % 3 === 0) {
    drawPIP();
  }

  // ParticleEngine renders internally
  particleEngine.update();
}

// --- Mouse fallback (when camera unavailable) ---

function enableMouseFallback(engine) {
  document.addEventListener('mousemove', (e) => {
    const ratio = e.clientX / window.innerWidth;
    engine.setSpreadRatio(ratio);
    controlPanel.updateGestureBar(ratio);
  });
  document.addEventListener('wheel', (e) => {
    const current = engine.targetSpread;
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    const newVal = Math.max(0.3, Math.min(1.5, current + delta));
    engine.setSpreadRatio((newVal - 0.3) / 1.2);
  });
  console.log('Mouse fallback enabled: move mouse X for spread, scroll for fine control');
}

// --- Start ---

loop();
```

- [ ] **Step 2: Commit**

```bash
git add main.js
git commit -m "feat: add main.js entry point wiring all modules together

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 7: Verification — Run and Test

**Files:** (none new)

- [ ] **Step 1: Verify dev server starts**

Run: `npm run dev`
Expected: Vite starts on http://localhost:3000, browser opens

- [ ] **Step 2: Verify particle rendering**

Expected: 3D particle cloud visible, auto-rotating, colored particles on dark background

- [ ] **Step 3: Verify template switching**

Expected: Click "Flower", "Saturn", "Buddha", "Firework" pills → particles morph to new shapes. Active pill highlighted.

- [ ] **Step 4: Verify color switching**

Expected: Click color swatches → particles change color. Click "+" picker → custom color applies.

- [ ] **Step 5: Verify gesture bar**

Expected: Gesture indicator bar updates. Labels change: Fist → Closed → Open → Wide.

- [ ] **Step 6: Verify webcam PIP**

Expected: Bottom-right PIP shows mirror webcam feed. When hand detected, green skeleton overlay appears. "No hand detected" overlay shows/hides correctly.

- [ ] **Step 7: Verify mouse fallback (optional)**

Expected: If camera denied, moving mouse X controls particle spread. Scroll wheel fine-tunes.

- [ ] **Step 8: Final commit if any fixes applied**

```bash
git add -A
git commit -m "chore: final adjustments after verification

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```
