// js/SwordArmy.js
// 720 swords — each a single entity (1 point = 1 complete sword sprite).
// 4 formations: BALL, SCATTER, METEOR, SNAKE.

const SWORD_COUNT = 720;
const TOTAL_PARTICLES = SWORD_COUNT;

const PATH_MAX = 400;  // ring buffer capacity for head position history

export const MODES = ['BALL', 'SCATTER', 'METEOR', 'SNAKE'];

export class SwordArmy {
  constructor() {
    this._modeCache = {};

    // --- Snake state ---
    // Ring buffer: Float32Array(PATH_MAX * 3), stores absolute head positions
    this._snakePath = new Float32Array(PATH_MAX * 3);
    this._snakePathLen = 0;      // how many entries filled
    this._snakePathHead = 0;     // next write index (most recent = head-1)

    // Head physics
    this._snakeHeadX = 0;
    this._snakeHeadY = 4;
    this._snakeHeadZ = 0;
    this._snakeVelX = 0;
    this._snakeVelY = 0;
    this._snakeVelZ = 0;
    this._snakeYaw = 0;          // horizontal facing angle
    this._snakePitch = 0;        // vertical facing angle
    this._snakeSpeed = 2.2;      // head speed — slow enough to see individual swords

    // Initialize path with a straight vertical line so snake is visible immediately
    this._initSnakePath();
  }

  /** Pre-fill ring buffer with a straight line for initial state */
  _initSnakePath() {
    for (let i = 0; i < PATH_MAX; i++) {
      const t = i / (PATH_MAX - 1);
      this._snakePath[i * 3] = 0;
      this._snakePath[i * 3 + 1] = 4.5 - t * 9;
      this._snakePath[i * 3 + 2] = 0;
    }
    this._snakePathLen = PATH_MAX;
    this._snakePathHead = 0;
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

  /** Fibonacci sphere, R=1.8 */
  _genBall(c) {
    const R = 1.8;
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < SWORD_COUNT; i++) {
      const y = 1 - (i / (SWORD_COUNT - 1)) * 2;
      const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;
      const jitter = 0.04 * R;
      c[i*3]   = Math.cos(theta) * rAtY * (R + (Math.random()-0.5)*jitter);
      c[i*3+1] = y * (R + (Math.random()-0.5)*jitter);
      c[i*3+2] = Math.sin(theta) * rAtY * (R + (Math.random()-0.5)*jitter);
    }
  }

  /** Large sphere, R=2.8 */
  _genScatter(c) {
    const R = 2.8;
    const jitter = 0.12 * R;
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
   * METEOR — scattered positions that then fall.
   * Fall movement is handled by ParticleEngine group translation.
   */
  _genMeteor(c) {
    const R = 3.0;
    const jitter = 0.15 * R;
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
   * SNAKE — Elliptical cylinder tube of swords flowing along 3D path.
   * Each sword is placed on a random point of the elliptical cross-section
   * perpendicular to the path tangent, creating a thick 3D "river."
   * No flat parallel strands — full volumetric distribution.
   */
  _genSnake(c) {
    const pathLen = this._snakePathLen;
    if (pathLen < 2) return;

    // Elliptical cross-section semi-axes — larger for visible gaps
    const a = 0.72;  // horizontal radius
    const b = 0.32;  // vertical radius

    for (let i = 0; i < SWORD_COUNT; i++) {
      // Position along path: 0 = head, 1 = tail
      const t = i / (SWORD_COUNT - 1);
      const readOff = Math.floor(t * (pathLen - 1));
      const readIdx = (this._snakePathHead - 1 - readOff + PATH_MAX) % PATH_MAX;

      const px = this._snakePath[readIdx * 3];
      const py = this._snakePath[readIdx * 3 + 1];
      const pz = this._snakePath[readIdx * 3 + 2];

      // Path tangent via central difference
      const nextI = (readIdx + 1) % PATH_MAX;
      const prevI = (readIdx - 1 + PATH_MAX) % PATH_MAX;
      const ttx = this._snakePath[nextI * 3] - this._snakePath[prevI * 3];
      const tty = this._snakePath[nextI * 3 + 1] - this._snakePath[prevI * 3 + 1];
      const ttz = this._snakePath[nextI * 3 + 2] - this._snakePath[prevI * 3 + 2];
      const tLen = Math.sqrt(ttx * ttx + tty * tty + ttz * ttz) || 0.001;
      const Tx = ttx / tLen, Ty = tty / tLen, Tz = ttz / tLen;

      // Build stable cross-section frame (Frenet-style)
      // N = normalized cross(world-up, T), B = cross(T, N)
      let Nx, Ny, Nz, Bx, By, Bz;
      if (Math.abs(Ty) > 0.99) {
        // T nearly vertical — use world X as normal
        Nx = 0; Ny = -Tz; Nz = Ty;
        const nLen = Math.sqrt(Ny * Ny + Nz * Nz) || 0.001;
        Ny /= nLen; Nz /= nLen;
        // B = T × N ≈ (T_y*N_z - T_z*N_y, T_z*N_x - T_x*N_z, T_x*N_y - T_y*N_x)
        Bx = Ty * Nz - Tz * Ny;
        By = Tz * Nx - Tx * Nz;
        Bz = Tx * Ny - Ty * Nx;
      } else {
        // N = cross((0,1,0), T) / |...|
        const nLen = Math.sqrt(Tx * Tx + Tz * Tz); // |cross((0,1,0),T)|
        Nx = -Tz / nLen;
        Ny = 0;
        Nz = Tx / nLen;
        // B = cross(T, N) — automatically unit if T⊥N
        Bx = Ty * Nz - Tz * Ny;
        By = Tz * Nx - Tx * Nz;
        Bz = Tx * Ny - Ty * Nx;
      }

      // Random position on elliptical cross-section
      const theta = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()); // sqrt for uniform area fill
      const ex = r * a * Math.cos(theta);
      const ey = r * b * Math.sin(theta);

      // Final position: path point + cross-section offset
      const sx = px + ex * Nx + ey * Bx;
      const sy = py + ex * Ny + ey * By;
      const sz = pz + ex * Nz + ey * Bz;

      // Hard clamp to visible bounds
      const SBX = 3.5, SBY = 2.3, SBZ = 2.8;
      c[i * 3]     = Math.max(-SBX, Math.min(SBX, sx));
      c[i * 3 + 1] = Math.max(-SBY, Math.min(SBY, sy));
      c[i * 3 + 2] = Math.max(-SBZ, Math.min(SBZ, sz));
    }
  }

  /**
   * Update snake head physics from finger direction.
   * dx, dy in [-1, 1], dt in seconds.
   * Uses yaw/pitch steering for full 720° 3D freedom.
   */
  updateSnakeDirection(dx, dy, dt = 0.016) {
    // Clamp dt to avoid physics explosion on frame spikes
    const step = Math.min(dt, 0.05);

    // Map 2D finger to 3D target yaw/pitch
    // dx → yaw (horizontal rotation), dy → pitch (vertical rotation)
    const targetYaw = dx * Math.PI * 1.0;         // ±180° horizontal
    const targetPitch = -dy * Math.PI * 0.4;       // ±72° vertical

    // Smooth steering toward target
    const steerRate = 5.0;
    this._snakeYaw += angleDelta(targetYaw, this._snakeYaw) * Math.min(1, steerRate * step);
    this._snakePitch += angleDelta(targetPitch, this._snakePitch) * Math.min(1, steerRate * step);

    // Forward direction from yaw/pitch (head looks forward, moves forward)
    const cosP = Math.cos(this._snakePitch);
    const fwdX = cosP * Math.sin(this._snakeYaw);
    const fwdY = -Math.sin(this._snakePitch);
    const fwdZ = cosP * Math.cos(this._snakeYaw);

    // Accelerate toward target velocity
    const accel = 18.0;
    const damping = 5.0;
    const targetVX = fwdX * this._snakeSpeed;
    const targetVY = fwdY * this._snakeSpeed;
    const targetVZ = fwdZ * this._snakeSpeed;

    this._snakeVelX += (targetVX - this._snakeVelX) * accel * step;
    this._snakeVelY += (targetVY - this._snakeVelY) * accel * step;
    this._snakeVelZ += (targetVZ - this._snakeVelZ) * accel * step;

    // Damping
    const dampFactor = Math.exp(-damping * step);
    this._snakeVelX *= dampFactor;
    this._snakeVelY *= dampFactor;
    this._snakeVelZ *= dampFactor;

    // Move head
    this._snakeHeadX += this._snakeVelX * step;
    this._snakeHeadY += this._snakeVelY * step;
    this._snakeHeadZ += this._snakeVelZ * step;

    // HARD boundary: clamp head position immediately — no sword ever leaves screen
    // This prevents the soft pull force from being overwhelmed by high velocity.
    const bx = 3.5, by = 2.4, bz = 2.8;
    this._snakeHeadX = Math.max(-bx, Math.min(bx, this._snakeHeadX));
    this._snakeHeadY = Math.max(-by, Math.min(by, this._snakeHeadY));
    this._snakeHeadZ = Math.max(-bz, Math.min(bz, this._snakeHeadZ));
    // Kill velocity component toward boundary to prevent sticking
    if (this._snakeHeadX >= bx || this._snakeHeadX <= -bx) this._snakeVelX *= 0.2;
    if (this._snakeHeadY >= by || this._snakeHeadY <= -by) this._snakeVelY *= 0.2;
    if (this._snakeHeadZ >= bz || this._snakeHeadZ <= -bz) this._snakeVelZ *= 0.2;

    // Store position in ring buffer
    const h = this._snakePathHead;
    this._snakePath[h * 3]     = this._snakeHeadX;
    this._snakePath[h * 3 + 1] = this._snakeHeadY;
    this._snakePath[h * 3 + 2] = this._snakeHeadZ;
    this._snakePathHead = (h + 1) % PATH_MAX;
    if (this._snakePathLen < PATH_MAX) this._snakePathLen++;

    // Invalidate cache so getPositions regenerates
    delete this._modeCache['SNAKE'];
  }
}

/** Shortest angular distance from current to target */
function angleDelta(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
