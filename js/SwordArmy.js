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
    // Use SCATTER-like spread (R=3.5) — swords stay scattered while falling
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
   * SNAKE — longer, more spaced out.
   * snakeTarget.{x,y} controls screen-plane translation (finger following).
   */
  _genSnake(c) {
    const length = 8.0;
    const startY = 4.0;
    const waveAmpX = 1.2;
    const waveAmpZ = 0.6;

    for (let i = 0; i < SWORD_COUNT; i++) {
      const t = i / (SWORD_COUNT - 1);
      const y = startY - t * length;
      const x = Math.sin(t * Math.PI * 1.8) * waveAmpX;
      const z = Math.cos(t * Math.PI * 1.8) * waveAmpZ;

      // Apply snakeTarget as screen-plane translation
      c[i*3]   = x + this.snakeTarget.x * 3.0;
      c[i*3+1] = y + this.snakeTarget.y * 3.0;
      c[i*3+2] = z;
    }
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
