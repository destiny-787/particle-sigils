// js/SwordArmy.js
// 720 swords — each a single entity (1 point = 1 complete sword sprite).
// 4 formations: BALL, SCATTER, METEOR, SNAKE.

const SWORD_COUNT = 720;
const TOTAL_PARTICLES = SWORD_COUNT; // 1 point per sword

export const MODES = ['BALL', 'SCATTER', 'METEOR', 'SNAKE'];

export class SwordArmy {
  constructor() {
    this._modeCache = {};       // cached Float32Array centers per mode
    this.snakeTarget = { x: 0, y: 0 };
    this.snakeTime = 0;         // propagating wave time for 3D flow
  }

  /**
   * Returns Float32Array(SWORD_COUNT * 3) of sword center positions.
   */
  getPositions(mode) {
    const centers = this._ensureCache(mode);
    const out = new Float32Array(SWORD_COUNT * 3);
    out.set(centers);
    return out;
  }

  _ensureCache(mode) {
    if (this._modeCache[mode]) return this._modeCache[mode];
    const centers = new Float32Array(SWORD_COUNT * 3);
    switch (mode) {
      case 'BALL':    this._genBall(centers); break;
      case 'SCATTER': this._genScatter(centers); break;
      case 'METEOR':  this._genMeteor(centers); break;
      case 'SNAKE':   this._genSnake(centers); break;
      default:        this._genBall(centers);
    }
    this._modeCache[mode] = centers;
    return centers;
  }

  /** Fibonacci sphere, R=1.5 */
  _genBall(c) {
    const R = 1.5;
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < SWORD_COUNT; i++) {
      const y = 1 - (i / (SWORD_COUNT - 1)) * 2;
      const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;
      c[i*3]   = Math.cos(theta) * rAtY * (R + (Math.random()-0.5)*0.03);
      c[i*3+1] = y * (R + (Math.random()-0.5)*0.03);
      c[i*3+2] = Math.sin(theta) * rAtY * (R + (Math.random()-0.5)*0.03);
    }
  }

  /** Large sphere, R=3.5, bigger jitter */
  _genScatter(c) {
    const R = 3.5;
    const jitter = 0.15 * R;
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < SWORD_COUNT; i++) {
      const y = 1 - (i / (SWORD_COUNT - 1)) * 2;
      const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;
      c[i*3]   = Math.cos(theta) * rAtY * (R + (Math.random()-0.5)*jitter);
      c[i*3+1] = y * (R + (Math.random()-0.5)*jitter);
      c[i*3+2] = Math.sin(theta) * rAtY * (R + (Math.random()-0.5)*jitter);
    }
  }

  /**
   * METEOR — scattered positions (same as SCATTER spread) that then fall.
   * The downward movement is handled by ParticleEngine group translation.
   */
  _genMeteor(c) {
    const R = 3.5;
    const jitter = 0.2 * R;
    for (let i = 0; i < SWORD_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = R + (Math.random() - 0.5) * jitter;
      c[i*3]   = Math.sin(phi) * Math.cos(theta) * r;
      c[i*3+1] = Math.sin(phi) * Math.sin(theta) * r;
      c[i*3+2] = Math.cos(phi) * r;
    }
  }

  /**
   * SNAKE — 3D sword-stream flowing through space.
   * A helical coil that descends in Y while spiraling in X-Z,
   * with time-based wave propagation for flowing animation.
   * snakeTarget curves the head's direction in 3D.
   */
  _genSnake(c) {
    const length = 10.0;       // total Y descent
    const startY = 5.5;        // start above camera center
    const turns = 2.2;         // full rotations
    const time = this.snakeTime;

    for (let i = 0; i < SWORD_COUNT; i++) {
      const t = i / (SWORD_COUNT - 1);

      // 3D helix: spirals in X-Z while descending in Y
      const angle = t * Math.PI * 2 * turns + time * 1.2;
      // Radius varies along the body — wider in middle, tapering at ends
      const radius = 2.5 + Math.sin(t * Math.PI) * 1.0;
      const baseX = Math.cos(angle) * radius;
      const baseZ = Math.sin(angle) * radius;
      const baseY = startY - t * length;

      // Head follows finger with exponential influence decay toward tail
      const influence = Math.exp(-t * 2.5);
      const tx = this.snakeTarget.x;
      const ty = this.snakeTarget.y;
      // Finger X also pushes Z for 3D depth
      const headX = tx * 6.0 * influence;
      const headY = ty * 6.0 * influence;
      const headZ = tx * 3.5 * influence * Math.cos(time * 0.7);

      c[i*3]   = baseX + headX;
      c[i*3+1] = baseY + headY;
      c[i*3+2] = baseZ + headZ;
    }
  }

  /**
   * Advance the snake's internal wave time for flowing animation.
   */
  updateSnakeTime(dt) {
    this.snakeTime += dt;
    delete this._modeCache['SNAKE']; // invalidate cache each frame
  }

  /**
   * Update snake target from gesture direction.
   */
  updateSnakeDirection(dx, dy) {
    const w = 0.25;
    this.snakeTarget.x += (dx - this.snakeTarget.x) * w;
    this.snakeTarget.y += (dy - this.snakeTarget.y) * w;
    delete this._modeCache['SNAKE']; // invalidate cache
  }
}
