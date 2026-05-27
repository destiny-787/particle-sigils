// js/ParticleEngine.js
import * as THREE from 'three';

const TOTAL_PARTICLES = 60000;
const TRAIL_FRAMES = 4;
const TRAIL_FRAMES_METEOR = 8;
const TRANSITION_MS = 1000;
const SWORD_COUNT = 3000;
const PARTICLES_PER_SWORD = 20;

export class ParticleEngine {
  constructor(container) {
    this.container = container;

    // Current and target mode
    this.currentMode = 'BALL';
    this.targetMode = 'BALL';
    this.isTransitioning = false;
    this.prevModeCenters = null;
    this._targetCenters = null;
    this.transitionStart = 0;

    // 60000 particle positions
    this.basePositions = new Float32Array(TOTAL_PARTICLES * 3);
    this.currentPositions = new Float32Array(TOTAL_PARTICLES * 3);

    // Trail
    this._maxTrailFrames = TRAIL_FRAMES;

    // Meteor offset
    this.meteorOffsetY = 0;

    // Ball rotation
    this.ballRotation = 0;

    // Snake direction
    this._snakeDx = 0;
    this._snakeDy = 0;
    this._lastSnakeUpdate = 0;

    this._initScene();
    this._initParticles();
    this._initTrails();

    this._boundResize = () => this._onResize();
    window.addEventListener('resize', this._boundResize);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#000000');
    this.scene.fog = new THREE.Fog('#000000', 3, 12);

    const aspect = (this.container.clientWidth && this.container.clientHeight)
      ? this.container.clientWidth / this.container.clientHeight
      : 16 / 9;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
    this.camera.position.z = 4;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);
  }

  _initParticles() {
    const geometry = new THREE.BufferGeometry();

    // Initialize to random sphere
    for (let i = 0; i < TOTAL_PARTICLES; i++) {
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

    // Vertex colors — red gradient (#e94560 → #ff6b3d)
    const colors = new Float32Array(TOTAL_PARTICLES * 3);
    const color1 = new THREE.Color('#e94560');
    const color2 = new THREE.Color('#ff6b3d');
    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      const t = Math.random();
      const c = color1.clone().lerp(color2, t);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Glow sprite texture
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.1, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.3, 'rgba(255,255,255,0.5)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    const texture = new THREE.CanvasTexture(canvas);

    const material = new THREE.PointsMaterial({
      size: 0.028,
      map: texture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.9,
    });

    this.points = new THREE.Points(geometry, material);
    this.scene.add(this.points);
  }

  _initTrails() {
    // Pre-allocated ring buffer: no per-frame allocations
    this._trailRing = [];
    this._trailWriteIdx = 0;
    this._trailFrameCount = 0;
    for (let i = 0; i < TRAIL_FRAMES_METEOR; i++) {
      this._trailRing.push(new Float32Array(TOTAL_PARTICLES * 3));
    }

    this.trailLayers = [];
    for (let f = 0; f < TRAIL_FRAMES_METEOR; f++) {
      const geom = new THREE.BufferGeometry();
      const trailPositions = new Float32Array(TOTAL_PARTICLES * 3);
      geom.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));

      const mat = new THREE.PointsMaterial({
        size: 0.012,
        map: this.points.material.map,
        vertexColors: false,
        color: new THREE.Color('#e94560'),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.10 * (1 - f / TRAIL_FRAMES_METEOR),
      });

      const layer = new THREE.Points(geom, mat);
      layer.visible = false;
      this.scene.add(layer);
      this.trailLayers.push({ points: layer });
    }
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /**
   * Trigger mode switch with transition animation
   */
  switchMode(targetMode, targetCenters) {
    if (targetMode === this.targetMode && !this.isTransitioning) return;
    this.prevModeCenters = this._snapshotCurrentCenters();
    this.prevMode = this.currentMode;
    this.targetMode = targetMode;
    this._targetCenters = targetCenters;
    this.transitionStart = performance.now();
    this.isTransitioning = true;

    // Clear trail on mode switch
    this._trailFrameCount = 0;
  }

  _snapshotCurrentCenters() {
    const snap = new Float32Array(TOTAL_PARTICLES * 3);
    snap.set(this.basePositions);
    return snap;
  }

  updateSnakeDirection(dx, dy) {
    this._snakeDx = dx;
    this._snakeDy = dy;
  }

  /**
   * Main update loop — called every frame
   */
  update(swordArmy) {
    const now = performance.now();

    // 1. Mode transition animation
    if (this.isTransitioning && this._targetCenters) {
      const elapsed = now - this.transitionStart;
      const progress = Math.min(1, elapsed / TRANSITION_MS);
      const easedProgress = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
        this.basePositions[i] = this.prevModeCenters[i] +
          (this._targetCenters[i] - this.prevModeCenters[i]) * easedProgress;
      }

      if (progress >= 1) {
        this.isTransitioning = false;
        this.currentMode = this.targetMode;
      }
    }

    // 2. Mode-specific behavior
    switch (this.currentMode) {
      case 'BALL':
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
      case 'SCATTER':
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
      case 'METEOR':
        this._maxTrailFrames = TRAIL_FRAMES_METEOR;
        // Continuous fall — speed boosted by hand velocity
        this.points.position.y -= 0.025 + Math.abs(this.meteorOffsetY) * 0.05;
        break;
      default:
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
      case 'SNAKE':
        // Real-time snake: regenerate snake positions toward target
        if (swordArmy) {
          swordArmy.updateSnakeDirection(this._snakeDx, this._snakeDy);
          // Regenerate every other frame for responsiveness
          if (!this._lastSnakeUpdate || now - this._lastSnakeUpdate > 16) {
            const newPos = swordArmy.getPositions('SNAKE');
            for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
              this.basePositions[i] += (newPos[i] - this.basePositions[i]) * 0.7;
            }
            this._lastSnakeUpdate = now;
          }
        }
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
    }

    // 2b. Reset group translation when not in METEOR
    if (this.currentMode !== 'METEOR' && Math.abs(this.points.position.y) > 0.005) {
      this.points.position.y *= 0.85;
    }

    // 3. Trail update
    this._updateTrails();

    // 4. Lerp current positions toward base positions
    const positions = this.points.geometry.attributes.position.array;
    const LERP = 0.12;
    for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
      positions[i] += (this.basePositions[i] - positions[i]) * LERP;
    }
    this.points.geometry.attributes.position.needsUpdate = true;

    // 5. Ball auto-rotation
    if (this.currentMode === 'BALL') {
      this.points.rotation.y += 0.005;
    } else if (this.currentMode !== 'BALL' && this.points.rotation.y !== 0) {
      // Reset rotation for non-ball modes
      this.points.rotation.set(0, 0, 0);
    }

    // 6. Dynamic particle size
    const sizeMap = { BALL: 0.028, SCATTER: 0.035, METEOR: 0.040, SNAKE: 0.032 };
    this.points.material.size = sizeMap[this.currentMode] || 0.02;

    // 7. Render
    this.renderer.render(this.scene, this.camera);
  }

  _updateTrails() {
    // Write into pre-allocated ring buffer (zero allocation)
    this._trailRing[this._trailWriteIdx].set(this.currentPositions);
    this._trailWriteIdx = (this._trailWriteIdx + 1) % TRAIL_FRAMES_METEOR;
    if (this._trailFrameCount < TRAIL_FRAMES_METEOR) this._trailFrameCount++;

    // Update trail layers from ring buffer (oldest = trailWriteIdx, newest = trailWriteIdx-1)
    for (let layerIdx = 0; layerIdx < this.trailLayers.length; layerIdx++) {
      const { points: trailPoints } = this.trailLayers[layerIdx];

      if (layerIdx < this._trailFrameCount && layerIdx < this._maxTrailFrames) {
        trailPoints.visible = true;
        // Read from ring: newest frame first (trailWriteIdx-1), then older
        const readIdx = (this._trailWriteIdx - 1 - layerIdx + TRAIL_FRAMES_METEOR) % TRAIL_FRAMES_METEOR;
        const trailPos = trailPoints.geometry.attributes.position.array;
        trailPos.set(this._trailRing[readIdx]);
        trailPoints.geometry.attributes.position.needsUpdate = true;
        trailPoints.material.opacity = 0.08 * (1 - layerIdx / this._maxTrailFrames);
      } else {
        trailPoints.visible = false;
      }
    }
  }

  getCanvas() {
    return this.renderer.domElement;
  }

  dispose() {
    window.removeEventListener('resize', this._boundResize);
    this.trailLayers.forEach(l => {
      l.points.geometry.dispose();
      l.points.material.dispose();
    });
    this.scene.remove(this.points);
    if (this.points.material.map) this.points.material.map.dispose();
    this.points.material.dispose();
    this.points.geometry.dispose();
    this.renderer.dispose();
  }
}
