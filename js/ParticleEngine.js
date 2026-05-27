// js/ParticleEngine.js
// 720 swords — each a single point sprite with sword-shaped texture.
// Pre-allocated trail ring buffer, zero per-frame allocations.
import * as THREE from 'three';

const TOTAL_PARTICLES = 720;
const TRAIL_FRAMES = 5;
const TRAIL_FRAMES_METEOR = 10;
const TRANSITION_MS = 1000;

export class ParticleEngine {
  constructor(container) {
    this.container = container;

    this.currentMode = 'BALL';
    this.targetMode = 'BALL';
    this.isTransitioning = false;
    this.prevModeCenters = null;
    this._targetCenters = null;
    this.transitionStart = 0;

    this.basePositions = new Float32Array(TOTAL_PARTICLES * 3);
    this.currentPositions = new Float32Array(TOTAL_PARTICLES * 3);

    this._maxTrailFrames = TRAIL_FRAMES;
    this.meteorOffsetY = 0;
    this.ballRotation = 0;

    // Snake
    this._snakeDx = 0;
    this._snakeDy = 0;
    this._lastSnakeUpdate = 0;

    // Camera sway
    this._cameraBaseZ = 5.5;
    this._cameraSwayX = 0;
    this._cameraSwayY = 0;

    this._initScene();
    this._initParticles();
    this._initTrails();

    this._boundResize = () => this._onResize();
    window.addEventListener('resize', this._boundResize);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#06060f');
    this.scene.fog = new THREE.Fog('#06060f', 4, 18);

    const aspect = (this.container.clientWidth && this.container.clientHeight)
      ? this.container.clientWidth / this.container.clientHeight
      : 16 / 9;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
    this.camera.position.set(0, 0, this._cameraBaseZ);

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

    // Vertex colors — jade-green spectrum with subtle variation
    const colors = new Float32Array(TOTAL_PARTICLES * 3);
    const cEmerald = new THREE.Color('#00dd77');
    const cJade    = new THREE.Color('#00ccaa');
    const cTeal    = new THREE.Color('#00bbcc');
    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      const t = Math.random();
      let c;
      if (t < 0.4) {
        c = cEmerald.clone().lerp(cJade, t / 0.4);
      } else if (t < 0.8) {
        c = cJade.clone().lerp(cTeal, (t - 0.4) / 0.4);
      } else {
        c = cTeal.clone().lerp(cEmerald, (t - 0.8) / 0.2);
      }
      // Subtle brightness variation
      const bright = 0.85 + Math.random() * 0.3;
      colors[i * 3] = Math.min(1, c.r * bright);
      colors[i * 3 + 1] = Math.min(1, c.g * bright);
      colors[i * 3 + 2] = Math.min(1, c.b * bright);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // --- Sword sprite: metallic blade with energy glow ---
    const texSize = 128;
    const canvas = document.createElement('canvas');
    canvas.width = texSize;
    canvas.height = texSize;
    const ctx = canvas.getContext('2d');
    const cx = texSize / 2;

    // -- Outer energy glow (soft green aura) --
    const glowGrad = ctx.createRadialGradient(cx, texSize * 0.42, texSize * 0.03, cx, texSize * 0.42, texSize * 0.56);
    glowGrad.addColorStop(0, 'rgba(0, 255, 150, 0.45)');
    glowGrad.addColorStop(0.2, 'rgba(0, 220, 130, 0.18)');
    glowGrad.addColorStop(0.5, 'rgba(0, 160, 100, 0.05)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, texSize, texSize);

    // Blade dimensions (elongated, filling ~80% of canvas)
    const bladeTop = 8;
    const bladeBottom = 90;
    const bladeHalfW = 5;
    const tipHalfW = 0.8;

    // -- Blade body --
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - tipHalfW, bladeTop);
    ctx.bezierCurveTo(
      cx + bladeHalfW * 0.4, bladeTop + 16,
      cx + bladeHalfW, bladeBottom - 10,
      cx + bladeHalfW, bladeBottom
    );
    ctx.lineTo(cx - bladeHalfW, bladeBottom);
    ctx.bezierCurveTo(
      cx - bladeHalfW, bladeBottom - 10,
      cx - bladeHalfW * 0.4, bladeTop + 16,
      cx + tipHalfW, bladeTop
    );
    ctx.closePath();

    // Metallic blade gradient: bright center ridge, darker toward edges
    const bladeGrad = ctx.createLinearGradient(cx - bladeHalfW, 0, cx + bladeHalfW, 0);
    bladeGrad.addColorStop(0, 'rgba(0, 60, 40, 0.9)');
    bladeGrad.addColorStop(0.25, 'rgba(0, 140, 100, 0.95)');
    bladeGrad.addColorStop(0.45, 'rgba(120, 255, 220, 0.98)');
    bladeGrad.addColorStop(0.5, 'rgba(200, 255, 240, 1)');
    bladeGrad.addColorStop(0.55, 'rgba(120, 255, 220, 0.98)');
    bladeGrad.addColorStop(0.75, 'rgba(0, 140, 100, 0.95)');
    bladeGrad.addColorStop(1, 'rgba(0, 60, 40, 0.9)');
    ctx.fillStyle = bladeGrad;
    ctx.fill();

    // Energy edge — bright green outline
    ctx.strokeStyle = 'rgba(150, 255, 200, 0.8)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Outer glow edge
    ctx.strokeStyle = 'rgba(0, 255, 150, 0.3)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // -- Ridge line (shinogi) --
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, bladeTop + 16);
    ctx.lineTo(cx, bladeBottom - 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // -- Guard (Tsuba) --
    const guardY = bladeBottom + 2;
    const guardHalfW = 16;
    const guardH = 4;

    ctx.save();
    const guardGrad = ctx.createLinearGradient(0, guardY - guardH / 2, 0, guardY + guardH / 2);
    guardGrad.addColorStop(0, '#cc9944');
    guardGrad.addColorStop(0.3, '#eebb66');
    guardGrad.addColorStop(0.5, '#ffdd99');
    guardGrad.addColorStop(0.7, '#eebb66');
    guardGrad.addColorStop(1, '#aa7722');
    ctx.fillStyle = guardGrad;

    const gr = 1.8;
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
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();

    // -- Hilt (Tsuka) --
    const hiltTop = guardY + guardH / 2;
    const hiltBottom = hiltTop + 20;
    const hiltHalfW = 3.2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - hiltHalfW, hiltTop);
    ctx.lineTo(cx + hiltHalfW, hiltTop);
    ctx.lineTo(cx + hiltHalfW - 0.6, hiltBottom);
    ctx.lineTo(cx - hiltHalfW + 0.6, hiltBottom);
    ctx.closePath();

    const hiltGrad = ctx.createLinearGradient(cx - hiltHalfW, 0, cx + hiltHalfW, 0);
    hiltGrad.addColorStop(0, '#0f0820');
    hiltGrad.addColorStop(0.3, '#2a1840');
    hiltGrad.addColorStop(0.5, '#382558');
    hiltGrad.addColorStop(0.7, '#2a1840');
    hiltGrad.addColorStop(1, '#0f0820');
    ctx.fillStyle = hiltGrad;
    ctx.fill();

    // Diamond wrapping (ito)
    ctx.strokeStyle = 'rgba(180, 160, 130, 0.25)';
    ctx.lineWidth = 0.5;
    for (let wy = hiltTop + 2.5; wy < hiltBottom - 1; wy += 3.5) {
      ctx.beginPath();
      ctx.moveTo(cx - hiltHalfW + 0.6, wy);
      ctx.lineTo(cx + hiltHalfW - 0.6, wy + 1.8);
      ctx.stroke();
    }
    ctx.restore();

    // -- Pommel (Kashira) --
    const pommelY = hiltBottom;
    const pommelR = 4;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, pommelY, pommelR, 0, Math.PI * 2);
    const pommelGrad = ctx.createRadialGradient(cx, pommelY, pommelR * 0.1, cx, pommelY, pommelR);
    pommelGrad.addColorStop(0, '#ffeecc');
    pommelGrad.addColorStop(0.3, '#ddaa55');
    pommelGrad.addColorStop(1, '#664411');
    ctx.fillStyle = pommelGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 110, 60, 0.6)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.restore();

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const material = new THREE.PointsMaterial({
      size: 0.24,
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
        size: 0.16,
        map: this.points.material.map,
        vertexColors: false,
        color: new THREE.Color('#00cc88'),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.06 * (1 - f / TRAIL_FRAMES_METEOR),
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

  switchMode(targetMode, targetCenters) {
    if (targetMode === this.targetMode && !this.isTransitioning) return;
    this.prevModeCenters = this._snapshotCurrentCenters();
    this.prevMode = this.currentMode;
    this.targetMode = targetMode;
    this._targetCenters = targetCenters;
    this.transitionStart = performance.now();
    this.isTransitioning = true;
    this._trailFrameCount = 0;
  }

  _snapshotCurrentCenters() {
    const snap = new Float32Array(TOTAL_PARTICLES * 3);
    snap.set(this.basePositions);
    return snap;
  }

  /**
   * Clamp all base positions + group translation to visible screen bounds.
   * Camera at z=5.5, FOV 60° → visible half-height ≈ 3.18 at z=0.
   * METEOR uses a reset-loop approach (fall through → reappear at top)
   * to avoid squishing the scattered sphere.
   */
  _clampToScreen() {
    const BX = 5.5, BY = 3.2, BZ = 4.0;

    if (this.currentMode === 'METEOR') {
      // METEOR: scattered sphere falls via group translation.
      // Don't clamp individual positions — they define the sphere shape.
      // Instead, reset group to top when swords have fallen through.
      if (this.points.position.y < -7.0) {
        this.points.position.y = 5.0;
      }
      // Also don't let group drift above top
      if (this.points.position.y > 5.0) {
        this.points.position.y = 5.0;
      }
      return;
    }

    // For other modes: clamp both base AND rendered positions to screen bounds
    const positions = this.points.geometry.attributes.position.array;
    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      const idx = i * 3;
      // Clamp target positions
      this.basePositions[idx]     = Math.max(-BX, Math.min(BX, this.basePositions[idx]));
      this.basePositions[idx + 1] = Math.max(-BY, Math.min(BY, this.basePositions[idx + 1]));
      this.basePositions[idx + 2] = Math.max(-BZ, Math.min(BZ, this.basePositions[idx + 2]));
      // Clamp rendered positions — prevents lerp from dragging swords off-screen
      positions[idx]     = Math.max(-BX, Math.min(BX, positions[idx]));
      positions[idx + 1] = Math.max(-BY, Math.min(BY, positions[idx + 1]));
      positions[idx + 2] = Math.max(-BZ, Math.min(BZ, positions[idx + 2]));
    }
    this.points.geometry.attributes.position.needsUpdate = true;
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
        this.points.position.y -= 0.025 + Math.abs(this.meteorOffsetY) * 0.05;
        break;
      default:
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
      case 'SNAKE': {
        // Multi-strand 3D snake: advance head physics each frame
        if (swordArmy) {
          const dt = this._lastSnakeUpdate
            ? Math.min((now - this._lastSnakeUpdate) / 1000, 0.05)
            : 0.016;
          swordArmy.updateSnakeDirection(this._snakeDx, this._snakeDy, dt);

          const newPos = swordArmy.getPositions('SNAKE');
          // Soft lerp for fluid following — body trails behind head movement
          for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
            this.basePositions[i] += (newPos[i] - this.basePositions[i]) * 0.45;
          }
          this._lastSnakeUpdate = now;
        }
        this._maxTrailFrames = TRAIL_FRAMES * 2;
        break;
      }
    }

    // 2b. Reset group translation when not in METEOR
    if (this.currentMode !== 'METEOR' && Math.abs(this.points.position.y) > 0.005) {
      this.points.position.y *= 0.85;
    }

    // 2c. Screen boundary clamping — keep all swords visible
    this._clampToScreen();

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
      this.points.rotation.set(0, 0, 0);
    }

    // 6. Dynamic particle size
    const sizeMap = { BALL: 0.24, SCATTER: 0.28, METEOR: 0.30, SNAKE: 0.26 };
    this.points.material.size = sizeMap[this.currentMode] || 0.22;

    // 7. Subtle camera sway for immersion
    const swayTargetX = this.currentMode === 'SNAKE'
      ? this._snakeDx * 0.4
      : 0;
    const swayTargetY = this.currentMode === 'SNAKE'
      ? -this._snakeDy * 0.2
      : 0;
    this._cameraSwayX += (swayTargetX - this._cameraSwayX) * 0.02;
    this._cameraSwayY += (swayTargetY - this._cameraSwayY) * 0.02;
    this.camera.position.x = this._cameraSwayX;
    this.camera.position.y = this._cameraSwayY;
    this.camera.lookAt(0, -0.5, 0);

    // 8. Render
    this.renderer.render(this.scene, this.camera);
  }

  _updateTrails() {
    this._trailRing[this._trailWriteIdx].set(this.currentPositions);
    this._trailWriteIdx = (this._trailWriteIdx + 1) % TRAIL_FRAMES_METEOR;
    if (this._trailFrameCount < TRAIL_FRAMES_METEOR) this._trailFrameCount++;

    for (let layerIdx = 0; layerIdx < this.trailLayers.length; layerIdx++) {
      const { points: trailPoints } = this.trailLayers[layerIdx];

      if (layerIdx < this._trailFrameCount && layerIdx < this._maxTrailFrames) {
        trailPoints.visible = true;
        const readIdx = (this._trailWriteIdx - 1 - layerIdx + TRAIL_FRAMES_METEOR) % TRAIL_FRAMES_METEOR;
        const trailPos = trailPoints.geometry.attributes.position.array;
        trailPos.set(this._trailRing[readIdx]);
        trailPoints.geometry.attributes.position.needsUpdate = true;
        trailPoints.material.opacity = 0.05 * (1 - layerIdx / this._maxTrailFrames);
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
