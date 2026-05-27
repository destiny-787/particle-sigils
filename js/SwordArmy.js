// js/SwordArmy.js
// 720 swords — each a single entity (1 point = 1 complete sword sprite).
// 4 formations: BALL, SCATTER, METEOR, SNAKE.

const SWORD_COUNT = 720;
const TOTAL_PARTICLES = SWORD_COUNT;

// Snake config
const STRAND_COUNT = 6;
const SWORDS_PER_STRAND = Math.floor(SWORD_COUNT / STRAND_COUNT); // 120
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
    this._snakeSpeed = 8.0;      // head speed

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
   * SNAKE — Multi-strand "river of swords".
   * 8 parallel strands flowing along a 3D path carved by the head.
   * Head moves with momentum-based physics, full 720° freedom.
   */
  _genSnake(c) {
    const pathLen = this._snakePathLen;
    if (pathLen < 2) return;

    const halfStrands = (STRAND_COUNT - 1) / 2;
    const spacing = 0.28;

    let idx = 0;
    for (let s = 0; s < STRAND_COUNT; s++) {
      const offset = (s - halfStrands) * spacing;

      for (let j = 0; j < SWORDS_PER_STRAND && idx < SWORD_COUNT; j++) {
        const t = j / (SWORDS_PER_STRAND - 1); // 0=head, 1=tail
        // Read from ring buffer: newer entries first (head at t=0)
        const readOff = Math.floor(t * (pathLen - 1));
        const readIdx = (this._snakePathHead - 1 - readOff + PATH_MAX) % PATH_MAX;

        const px = this._snakePath[readIdx * 3];
        const py = this._snakePath[readIdx * 3 + 1];
        const pz = this._snakePath[readIdx * 3 + 2];

        // Compute path tangent for perpendicular offset
        const nextI = (readIdx + 1) % PATH_MAX;
        const prevI = (readIdx - 1 + PATH_MAX) % PATH_MAX;
        const tx = this._snakePath[nextI * 3] - this._snakePath[prevI * 3];
        const ty = this._snakePath[nextI * 3 + 1] - this._snakePath[prevI * 3 + 1];
        const tz = this._snakePath[nextI * 3 + 2] - this._snakePath[prevI * 3 + 2];

        // Perpendicular in XZ plane (cross with up vector)
        const tLen = Math.sqrt(tx * tx + tz * tz) || 0.001;
        const perpX = -tz / tLen;
        const perpZ = tx / tLen;

        // Add subtle organic variation
        const jitterX = (Math.random() - 0.5) * 0.06;
        const jitterY = (Math.random() - 0.5) * 0.06;
        const jitterZ = (Math.random() - 0.5) * 0.06;

        // Hard clamp to screen bounds — no sword ever leaves the visible area
        const SBX = 5.2, SBY = 3.0, SBZ = 3.5;
        c[idx * 3]     = Math.max(-SBX, Math.min(SBX, px + perpX * offset + jitterX));
        c[idx * 3 + 1] = Math.max(-SBY, Math.min(SBY, py + jitterY));
        c[idx * 3 + 2] = Math.max(-SBZ, Math.min(SBZ, pz + perpZ * offset + jitterZ));
        idx++;
      }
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
    const targetYaw = dx * Math.PI * 1.4;        // ±252° horizontal
    const targetPitch = -dy * Math.PI * 0.6;      // ±108° vertical

    // Smooth steering toward target
    const steerRate = 8.0;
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
    const bx = 4.5, by = 3.0, bz = 3.0;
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
