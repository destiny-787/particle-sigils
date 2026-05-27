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

    // Rotation velocity from gesture direction
    this._rotVelX = 0;
    this._rotVelY = 0;
    this._targetRotVelX = 0;
    this._targetRotVelY = 0;

    // Freeze state (three-finger gesture locks model in place)
    this._frozen = false;
    this._frozenSpread = 1.0;

    this._initScene();
    this._initParticles();

    this._boundResize = () => this._onResize();
    window.addEventListener('resize', this._boundResize);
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
      size: 0.05,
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
    this.targetSpread = 1.0 + ratio * 3.0; // fist→1.0, open→4.0 (fills most of screen)
  }

  /**
   * Set rotation velocity from hand direction.
   * @param {number} dx - horizontal direction (-1 left, +1 right)
   * @param {number} dy - vertical direction (-1 down, +1 up)
   */
  setRotationVelocity(dx, dy) {
    this._targetRotVelX = dy * 0.05; // up/down → rotate around X
    this._targetRotVelY = dx * 0.05; // left/right → rotate around Y
  }

  /**
   * Freeze/unfreeze the model. When frozen, spread and rotation are locked.
   * @param {boolean} frozen
   */
  setFrozen(frozen) {
    if (frozen && !this._frozen) {
      // Capture current spread on freeze
      this._frozenSpread = this.spread;
      this._rotVelX = 0;
      this._rotVelY = 0;
      this._targetRotVelX = 0;
      this._targetRotVelY = 0;
    }
    this._frozen = frozen;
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
    if (this._frozen) {
      // Frozen: use captured spread, no rotation
      this.spread += (this._frozenSpread - this.spread) * 0.08;
    } else {
      // Smooth spread transition
      this.spread += (this.targetSpread - this.spread) * 0.08;
    }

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

    if (!this._frozen) {
      // Rotation: smooth direction-driven velocity
      this._rotVelX += (this._targetRotVelX - this._rotVelX) * 0.25;
      this._rotVelY += (this._targetRotVelY - this._rotVelY) * 0.25;

      this.points.rotation.y += this._rotVelY;
      this.points.rotation.x += this._rotVelX;
    }

    this.renderer.render(this.scene, this.camera);
  }

  /** Get the renderer DOM element */
  getCanvas() {
    return this.renderer.domElement;
  }

  dispose() {
    window.removeEventListener('resize', this._boundResize);
    this.scene.remove(this.points);
    if (this.points.material.map) this.points.material.map.dispose();
    this.points.material.dispose();
    this.points.geometry.dispose();
    this.renderer.dispose();
  }
}
