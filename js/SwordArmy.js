// js/SwordArmy.js
// Generates 3000 swords, each made of ~20 particles (tip + body + guard + hilt).
// Four formation modes: BALL, SCATTER, METEOR, SNAKE.

const SWORD_COUNT = 3000;
const PARTICLES_PER_SWORD = 20;
const TOTAL_PARTICLES = 60000;

export const MODES = ['BALL', 'SCATTER', 'METEOR', 'SNAKE'];

export class SwordArmy {
  constructor() {
    this.activeMode = 'BALL';
    this.swordCenters = new Float32Array(SWORD_COUNT * 3);
    this.swordDirs = new Float32Array(SWORD_COUNT * 3);
    this._modeCenters = {};  // cached per-mode center positions
    this._modeDirs = {};     // cached per-mode sword directions
    this.snakeTarget = { x: 0, y: 0 };
  }

  /**
   * Generate all 60000 particle positions for a given mode.
   * Each sword produces 20 particles in sword-outline shape:
   *   tip (1), body (10), guard (2), hilt (6).
   * @param {string} mode - One of MODES
   * @returns {Float32Array} Flat array of 180000 floats (60000 x,y,z)
   */
  getPositions(mode) {
    this._ensureModeCache(mode);
    const centers = this._modeCenters[mode];
    const dirs = this._modeDirs[mode];
    const positions = new Float32Array(TOTAL_PARTICLES * 3);

    for (let s = 0; s < SWORD_COUNT; s++) {
      const si = s * 3;
      const cx = centers[si];
      const cy = centers[si + 1];
      const cz = centers[si + 2];
      const dx = dirs[si];
      const dy = dirs[si + 1];
      const dz = dirs[si + 2];

      const base = s * PARTICLES_PER_SWORD * 3;

      // --- Perpendicular vector for guard (cross dir with least-aligned axis) ---
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const absZ = Math.abs(dz);
      let ux, uy, uz;
      if (absX <= absY && absX <= absZ) {
        ux = 1; uy = 0; uz = 0;
      } else if (absY <= absX && absY <= absZ) {
        ux = 0; uy = 1; uz = 0;
      } else {
        ux = 0; uy = 0; uz = 1;
      }
      const pxn = dy * uz - dz * uy;
      const pyn = dz * ux - dx * uz;
      const pzn = dx * uy - dy * ux;
      const plen = Math.hypot(pxn, pyn, pzn);
      const px = pxn / plen;
      const py = pyn / plen;
      const pz = pzn / plen;

      // --- Particle 0: tip at +0.15 along sword direction ---
      positions[base]     = cx + dx * 0.15;
      positions[base + 1] = cy + dy * 0.15;
      positions[base + 2] = cz + dz * 0.15;

      // --- Particles 1-10: body interpolated from near-tip toward guard ---
      // offsets: 0.135, 0.12, ..., 0.015
      for (let b = 0; b < 10; b++) {
        const offset = 0.15 * (1 - (b + 1) / 10);
        const bi = base + (b + 1) * 3;
        positions[bi]     = cx + dx * offset;
        positions[bi + 1] = cy + dy * offset;
        positions[bi + 2] = cz + dz * offset;
      }

      // --- Particles 11-12: guard perpendicular to sword direction, ±0.015 width ---
      // guard sits at the center position (offset 0)
      positions[base + 11 * 3]     = cx + px * 0.015;
      positions[base + 11 * 3 + 1] = cy + py * 0.015;
      positions[base + 11 * 3 + 2] = cz + pz * 0.015;

      positions[base + 12 * 3]     = cx - px * 0.015;
      positions[base + 12 * 3 + 1] = cy - py * 0.015;
      positions[base + 12 * 3 + 2] = cz - pz * 0.015;

      // --- Particles 13-18: hilt, 6 particles behind guard, 0.08 length ---
      for (let h = 0; h < 6; h++) {
        const offset = -(h + 1) * 0.08 / 6;
        const hi = base + (13 + h) * 3;
        positions[hi]     = cx + dx * offset;
        positions[hi + 1] = cy + dy * offset;
        positions[hi + 2] = cz + dz * offset;
      }
    }

    return positions;
  }

  /**
   * Lazily generate and cache centers + directions for a mode.
   * Subsequent calls return cached data.
   * @param {string} mode
   */
  _ensureModeCache(mode) {
    if (this._modeCenters[mode]) return;

    const centers = new Float32Array(SWORD_COUNT * 3);
    const dirs = new Float32Array(SWORD_COUNT * 3);

    switch (mode) {
      case 'BALL':
        this._genBall(centers, dirs);
        break;
      case 'SCATTER':
        this._genScatter(centers, dirs);
        break;
      case 'METEOR':
        this._genMeteor(centers, dirs);
        break;
      case 'SNAKE':
        this._genSnake(centers, dirs);
        break;
      default:
        this._genBall(centers, dirs);
    }

    this._modeCenters[mode] = centers;
    this._modeDirs[mode] = dirs;
  }

  /**
   * Fibonacci sphere distribution. Radius 1.5. Sword tips point outward (radial direction).
   * Small random jitter (0.02).
   */
  _genBall(centers, dirs) {
    const R = 1.5;
    const jitter = 0.02;
    const phi = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < SWORD_COUNT; i++) {
      const y = 1 - (i / (SWORD_COUNT - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;

      // Normalized direction (radial vector before scaling)
      const nx = Math.cos(theta) * radiusAtY;
      const ny = y;
      const nz = Math.sin(theta) * radiusAtY;
      const nrm = Math.hypot(nx, ny, nz);

      // Center with small position jitter
      const r = R + (Math.random() - 0.5) * jitter;
      centers[i * 3]     = nx * r;
      centers[i * 3 + 1] = ny * r;
      centers[i * 3 + 2] = nz * r;

      // Direction: outward radial + jitter, normalized
      let ddx = nx / nrm + (Math.random() - 0.5) * jitter;
      let ddy = ny / nrm + (Math.random() - 0.5) * jitter;
      let ddz = nz / nrm + (Math.random() - 0.5) * jitter;
      const dlen = Math.hypot(ddx, ddy, ddz);
      dirs[i * 3]     = ddx / dlen;
      dirs[i * 3 + 1] = ddy / dlen;
      dirs[i * 3 + 2] = ddz / dlen;
    }
  }

  /**
   * Larger sphere, radius 3.5, more jitter (0.15 * R). Tips point outward.
   */
  _genScatter(centers, dirs) {
    const R = 3.5;
    const jitter = 0.15 * R;
    const phi = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < SWORD_COUNT; i++) {
      const y = 1 - (i / (SWORD_COUNT - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;

      const nx = Math.cos(theta) * radiusAtY;
      const ny = y;
      const nz = Math.sin(theta) * radiusAtY;
      const nrm = Math.hypot(nx, ny, nz);

      const r = R + (Math.random() - 0.5) * jitter;
      centers[i * 3]     = nx * r;
      centers[i * 3 + 1] = ny * r;
      centers[i * 3 + 2] = nz * r;

      let ddx = nx / nrm;
      let ddy = ny / nrm;
      let ddz = nz / nrm;
      const dlen = Math.hypot(ddx, ddy, ddz);
      dirs[i * 3]     = ddx / dlen;
      dirs[i * 3 + 1] = ddy / dlen;
      dirs[i * 3 + 2] = ddz / dlen;
    }
  }

  /**
   * Cone shape, top wide (radius 2.0) narrowing to bottom (radius 0.2).
   * Height 4.0 from y = 2 to y = -2.
   * ALL sword tips point DOWN (dir = [0, -1, 0]).
   */
  _genMeteor(centers, dirs) {
    const topR = 2.0;
    const bottomR = 0.2;
    const height = 4.0;
    const topY = 2.0;

    for (let i = 0; i < SWORD_COUNT; i++) {
      const t = i / (SWORD_COUNT - 1);
      const y = topY - t * height;
      const radius = topR - t * (topR - bottomR);
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * radius;  // sqrt for area-uniform distribution

      centers[i * 3]     = Math.cos(angle) * dist;
      centers[i * 3 + 1] = y;
      centers[i * 3 + 2] = Math.sin(angle) * dist;

      // ALL tips point straight down
      dirs[i * 3]     = 0;
      dirs[i * 3 + 1] = -1;
      dirs[i * 3 + 2] = 0;
    }
  }

  /**
   * Sinusoidal snake curve. Parametric: x = sin(t * PI * 2.5) * 0.4,
   * y from 1.5 to -1.5 (length 3.0), z = cos(t * PI * 2.5) * 0.2.
   * Swords distributed along curve, tips tangent to curve.
   */
  _genSnake(centers, dirs) {
    const length = 3.0;
    const startY = 1.5;

    for (let i = 0; i < SWORD_COUNT; i++) {
      const t = i / (SWORD_COUNT - 1);
      const y = startY - t * length;
      const x = Math.sin(t * Math.PI * 2.5) * 0.4;
      const z = Math.cos(t * Math.PI * 2.5) * 0.2;

      centers[i * 3]     = x;
      centers[i * 3 + 1] = y;
      centers[i * 3 + 2] = z;

      // Tangent direction: sample slightly ahead on the curve
      const dt = 0.001;
      const t2 = Math.min(1, t + dt);
      const tx = Math.sin(t2 * Math.PI * 2.5) * 0.4 - x;
      const ty = (startY - t2 * length) - y;
      const tz = Math.cos(t2 * Math.PI * 2.5) * 0.2 - z;
      const tlen = Math.hypot(tx, ty, tz);

      dirs[i * 3]     = tx / tlen;
      dirs[i * 3 + 1] = ty / tlen;
      dirs[i * 3 + 2] = tz / tlen;
    }
  }

  /**
   * Smoothly update snake target direction using exponential moving average.
   * @param {number} dx - Horizontal direction
   * @param {number} dy - Vertical direction
   */
  updateSnakeDirection(dx, dy) {
    const weight = 0.1;
    this.snakeTarget.x += (dx - this.snakeTarget.x) * weight;
    this.snakeTarget.y += (dy - this.snakeTarget.y) * weight;
  }

  /**
   * Interpolate sword centers between two modes using easeInOutCubic.
   * @param {string} fromMode
   * @param {string} toMode
   * @param {number} t - Interpolation factor [0, 1]
   * @returns {Float32Array} Interpolated centers (SWORD_COUNT * 3)
   */
  getInterpolatedCenters(fromMode, toMode, t) {
    this._ensureModeCache(fromMode);
    this._ensureModeCache(toMode);

    const from = this._modeCenters[fromMode];
    const to = this._modeCenters[toMode];

    const easeT = t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const result = new Float32Array(SWORD_COUNT * 3);
    for (let i = 0; i < SWORD_COUNT * 3; i++) {
      result[i] = from[i] + (to[i] - from[i]) * easeT;
    }
    return result;
  }

  /**
   * Interpolate sword directions between two modes using easeInOutCubic.
   * @param {string} fromMode
   * @param {string} toMode
   * @param {number} t - Interpolation factor [0, 1]
   * @returns {Float32Array} Interpolated directions (SWORD_COUNT * 3)
   */
  getInterpolatedDirs(fromMode, toMode, t) {
    this._ensureModeCache(fromMode);
    this._ensureModeCache(toMode);

    const from = this._modeDirs[fromMode];
    const to = this._modeDirs[toMode];

    const easeT = t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const result = new Float32Array(SWORD_COUNT * 3);
    for (let i = 0; i < SWORD_COUNT * 3; i++) {
      result[i] = from[i] + (to[i] - from[i]) * easeT;
    }
    return result;
  }
}
