// js/ParticleEngine.js
// 720 swords — each a single point sprite with sword-shaped texture.
// Pre-allocated trail ring buffer, zero per-frame allocations.
import * as THREE from 'three';

const TOTAL_PARTICLES = 720;   // 720 swords × 1 point each
const TRAIL_FRAMES = 5;
const TRAIL_FRAMES_METEOR = 10;
const TRANSITION_MS = 1000;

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

    // 720 sword positions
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
    this.scene.background = new THREE.Color('#0a0a14');
    this.scene.fog = new THREE.Fog('#0a0a14', 3, 14);

    const aspect = (this.container.clientWidth && this.container.clientHeight)
      ? this.container.clientWidth / this.container.clientHeight
      : 16 / 9;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
    this.camera.position.z = 5.5;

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

    // Vertex colors — green-to-cyan gradient (matching reference video style)
    const colors = new Float32Array(TOTAL_PARTICLES * 3);
    const color1 = new THREE.Color('#00ff88'); // bright green
    const color2 = new THREE.Color('#00ccdd'); // cyan
    const color3 = new THREE.Color('#33ffaa'); // light green
    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      const t = Math.random();
      let c;
      if (t < 0.5) {
        c = color1.clone().lerp(color2, t * 2);
      } else {
        c = color2.clone().lerp(color3, (t - 0.5) * 2);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Sword-shaped sprite texture
    const texSize = 128;
    const canvas = document.createElement('canvas');
    canvas.width = texSize;
    canvas.height = texSize;
    const ctx = canvas.getContext('2d');

    const cx = texSize / 2;
    const cy = texSize / 2;

    // --- Outer glow (large soft radial gradient behind sword) ---
    const glowGrad = ctx.createRadialGradient(cx, cy - 4, texSize * 0.08, cx, cy, texSize * 0.52);
    glowGrad.addColorStop(0, 'rgba(0, 255, 180, 0.35)');
    glowGrad.addColorStop(0.3, 'rgba(0, 220, 150, 0.12)');
    glowGrad.addColorStop(0.6, 'rgba(0, 180, 130, 0.03)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, texSize, texSize);

    // --- Blade ---
    const bladeTop = cy - 46;
    const bladeBottom = cy + 6;
    const bladeHalfWidth = 8;
    const tipHalfWidth = 1.5;

    ctx.save();
    ctx.beginPath();
    // Blade shape: narrow tip at top, wider at base
    ctx.moveTo(cx - tipHalfWidth, bladeTop);
    // Right edge curves outward then back in
    ctx.bezierCurveTo(
      cx + bladeHalfWidth * 0.6, bladeTop + 18,
      cx + bladeHalfWidth, bladeBottom - 14,
      cx + bladeHalfWidth, bladeBottom
    );
    ctx.lineTo(cx - bladeHalfWidth, bladeBottom);
    ctx.bezierCurveTo(
      cx - bladeHalfWidth, bladeBottom - 14,
      cx - bladeHalfWidth * 0.6, bladeTop + 18,
      cx + tipHalfWidth, bladeTop
    );
    ctx.closePath();

    // Blade fill gradient
    const bladeGrad = ctx.createLinearGradient(cx - bladeHalfWidth, 0, cx + bladeHalfWidth, 0);
    bladeGrad.addColorStop(0, '#008866');
    bladeGrad.addColorStop(0.25, '#00dd88');
    bladeGrad.addColorStop(0.5, '#44ffcc');
    bladeGrad.addColorStop(0.75, '#00dd88');
    bladeGrad.addColorStop(1, '#008866');
    ctx.fillStyle = bladeGrad;
    ctx.fill();

    // Blade edge highlight
    ctx.strokeStyle = 'rgba(150, 255, 220, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // --- Fullers (center lines on blade) ---
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, bladeTop + 16);
    ctx.lineTo(cx, bladeBottom - 4);
    ctx.strokeStyle = 'rgba(200, 255, 240, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // --- Guard (Tsuba) ---
    const guardY = bladeBottom + 2;
    const guardHalfW = 16;
    const guardH = 4;

    ctx.save();
    // Guard body
    const guardGrad = ctx.createLinearGradient(0, guardY - guardH / 2, 0, guardY + guardH / 2);
    guardGrad.addColorStop(0, '#ffcc66');
    guardGrad.addColorStop(0.3, '#ffdd88');
    guardGrad.addColorStop(0.5, '#ffeebb');
    guardGrad.addColorStop(0.7, '#ffdd88');
    guardGrad.addColorStop(1, '#cc9944');
    ctx.fillStyle = guardGrad;

    // Rounded rectangle for guard
    const gr = 2;
    ctx.beginPath();
    ctx.moveTo(cx - guardHalfW + gr, guardY - guardH / 2);
    ctx.lineTo(cx + guardHalfW - gr, guardY - guardH / 2);
    ctx.arcTo(cx + guardHalfW, guardY - guardH / 2, cx + guardHalfW, guardY - guardH / 2 + gr, gr);
    ctx.lineTo(cx + guardHalfW, guardY + guardH / 2 - gr);
    ctx.arcTo(cx + guardHalfW, guardY + guardH / 2, cx + guardHalfW - gr, guardY + guardH / 2, gr);
    ctx.lineTo(cx - guardHalfW + gr, guardY + guardH / 2);
    ctx.arcTo(cx - guardHalfW, guardY + guardH / 2, cx - guardHalfW, guardY + guardH / 2 - gr, gr);
    ctx.lineTo(cx - guardHalfW, guardY - guardH / 2 + gr);
    ctx.arcTo(cx - guardHalfW, guardY - guardH / 2, cx - guardHalfW + gr, guardY - guardH / 2, gr);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(180, 140, 80, 0.7)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // --- Hilt (Tsuka) ---
    const hiltTop = guardY + guardH / 2;
    const hiltBottom = hiltTop + 20;
    const hiltHalfW = 4;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - hiltHalfW, hiltTop);
    ctx.lineTo(cx + hiltHalfW, hiltTop);
    ctx.lineTo(cx + hiltHalfW - 1, hiltBottom);
    ctx.lineTo(cx - hiltHalfW + 1, hiltBottom);
    ctx.closePath();

    const hiltGrad = ctx.createLinearGradient(cx - hiltHalfW, 0, cx + hiltHalfW, 0);
    hiltGrad.addColorStop(0, '#1a1030');
    hiltGrad.addColorStop(0.3, '#3d2b5c');
    hiltGrad.addColorStop(0.5, '#4a3568');
    hiltGrad.addColorStop(0.7, '#3d2b5c');
    hiltGrad.addColorStop(1, '#1a1030');
    ctx.fillStyle = hiltGrad;
    ctx.fill();

    // Hilt wrapping lines (ito)
    ctx.strokeStyle = 'rgba(180, 160, 140, 0.3)';
    ctx.lineWidth = 0.6;
    for (let wy = hiltTop + 3; wy < hiltBottom; wy += 3.5) {
      ctx.beginPath();
      ctx.moveTo(cx - hiltHalfW + 0.5, wy);
      ctx.lineTo(cx + hiltHalfW - 0.5, wy + 1.5);
      ctx.stroke();
    }
    ctx.restore();

    // --- Pommel (Kashira) ---
    const pommelY = hiltBottom;
    const pommelR = 4;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, pommelY, pommelR, 0, Math.PI * 2);
    const pommelGrad = ctx.createRadialGradient(cx, pommelY, pommelR * 0.2, cx, pommelY, pommelR);
    pommelGrad.addColorStop(0, '#ffdd88');
    pommelGrad.addColorStop(0.4, '#ddaa44');
    pommelGrad.addColorStop(1, '#886622');
    ctx.fillStyle = pommelGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 100, 50, 0.6)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const material = new THREE.PointsMaterial({
      size: 0.18,
      map: texture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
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
        size: 0.10,
        map: this.points.material.map,
        vertexColors: false,
        color: new THREE.Color('#00dd88'),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.08 * (1 - f / TRAIL_FRAMES_METEOR),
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
        // Real-time snake: regenerate positions toward target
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
    const LERP = 0.14;
    for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
      positions[i] += (this.basePositions[i] - positions[i]) * LERP;
    }
    this.points.geometry.attributes.position.needsUpdate = true;

    // 5. Ball auto-rotation
    if (this.currentMode === 'BALL') {
      this.points.rotation.y += 0.005;
    } else if (this.currentMode !== 'BALL' && this.points.rotation.y !== 0) {
      this.points.rotation.set(0, 0, 0);
    }

    // 6. Dynamic particle size (larger for sword sprites)
    const sizeMap = { BALL: 0.20, SCATTER: 0.24, METEOR: 0.26, SNAKE: 0.22 };
    this.points.material.size = sizeMap[this.currentMode] || 0.18;

    // 7. Render
    this.renderer.render(this.scene, this.camera);
  }

  _updateTrails() {
    // Write into pre-allocated ring buffer (zero allocation)
    this._trailRing[this._trailWriteIdx].set(this.currentPositions);
    this._trailWriteIdx = (this._trailWriteIdx + 1) % TRAIL_FRAMES_METEOR;
    if (this._trailFrameCount < TRAIL_FRAMES_METEOR) this._trailFrameCount++;

    // Update trail layers from ring buffer
    for (let layerIdx = 0; layerIdx < this.trailLayers.length; layerIdx++) {
      const { points: trailPoints } = this.trailLayers[layerIdx];

      if (layerIdx < this._trailFrameCount && layerIdx < this._maxTrailFrames) {
        trailPoints.visible = true;
        const readIdx = (this._trailWriteIdx - 1 - layerIdx + TRAIL_FRAMES_METEOR) % TRAIL_FRAMES_METEOR;
        const trailPos = trailPoints.geometry.attributes.position.array;
        trailPos.set(this._trailRing[readIdx]);
        trailPoints.geometry.attributes.position.needsUpdate = true;
        trailPoints.material.opacity = 0.06 * (1 - layerIdx / this._maxTrailFrames);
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
