// js/GestureDetector.js
import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

// Landmark indices
const WRIST = 0;
const INDEX_MCP = 5, INDEX_PIP = 6, INDEX_TIP = 8;
const MIDDLE_MCP = 9, MIDDLE_PIP = 10, MIDDLE_TIP = 12;
const RING_MCP = 13, RING_PIP = 14, RING_TIP = 16;
const PINKY_MCP = 17, PINKY_PIP = 18, PINKY_TIP = 20;
const THUMB_CMC = 1, THUMB_MCP = 2, THUMB_IP = 3, THUMB_TIP = 4;

// Each finger: [mcp, pip, tip]
const FINGERS = [
  [THUMB_MCP, THUMB_IP, THUMB_TIP],   // thumb (no PIP, use IP)
  [INDEX_MCP, INDEX_PIP, INDEX_TIP],
  [MIDDLE_MCP, MIDDLE_PIP, MIDDLE_TIP],
  [RING_MCP, RING_PIP, RING_TIP],
  [PINKY_MCP, PINKY_PIP, PINKY_TIP],
];

// Ratio threshold: tip-to-wrist / mcp-to-wrist must exceed this to count as extended.
// Orientation-invariant — works regardless of hand rotation or distance.
const EXTEND_RATIO = 1.25;

export class GestureDetector {
  constructor(options = {}) {
    this.openRatio = 0;
    this.smoothRatio = 0;
    this.landmarks = null;
    this.handDetected = false;
    this.onHandStatusChange = options.onHandStatusChange || (() => {});
    this.videoElement = options.videoElement || null;

    // Direction tracking
    this._rawDirX = 0;
    this._rawDirY = 0;
    this._smoothDirX = 0;
    this._smoothDirY = 0;

    // Velocity tracking for downward swipe
    this._prevWristY = null;
    this._prevWristTime = 0;
    this._handVelocityY = 0;
    this._lastMode = 'BALL';

    // Mode debounce
    this._pendingMode = null;
    this._debounceStart = 0;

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
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.45,
    });

    this.hands.onResults((results) => this._onResults(results));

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
      const wx = lm[WRIST].x, wy = lm[WRIST].y, wz = lm[WRIST].z || 0;

      // --- Direction: always track, use index+middle finger midpoint vs wrist ---
      const midTipX = (lm[INDEX_TIP].x + lm[MIDDLE_TIP].x) / 2;
      const midTipY = (lm[INDEX_TIP].y + lm[MIDDLE_TIP].y) / 2;
      const rawDx = (wx - midTipX) * 6;
      const rawDy = (midTipY - wy) * 6;

      this._rawDirX += (rawDx - this._rawDirX) * 0.25;
      this._rawDirY += (rawDy - this._rawDirY) * 0.25;
      this._rawDirX = Math.max(-1, Math.min(1, this._rawDirX));
      this._rawDirY = Math.max(-1, Math.min(1, this._rawDirY));

      // --- Hand Y velocity (for meteor detection) ---
      const now = performance.now();
      if (this._prevWristY !== null) {
        const dt = now - this._prevWristTime;
        if (dt > 30) {
          const rawVel = (lm[WRIST].y - this._prevWristY) / (dt / 1000);
          this._handVelocityY += (rawVel - this._handVelocityY) * 0.3;
          this._prevWristY = lm[WRIST].y;
          this._prevWristTime = now;
        }
      } else {
        this._prevWristY = lm[WRIST].y;
        this._prevWristTime = now;
        this._handVelocityY = 0;
      }

      // --- Open/Close ratio from average finger extension ratio ---
      let totalRatio = 0;
      for (const [mcpIdx, pipIdx, tipIdx] of FINGERS) {
        totalRatio += this._fingerExtendRatio(lm, mcpIdx, tipIdx, wx, wy, wz);
      }
      const avgRatio = totalRatio / FINGERS.length;
      // Map ratio from [0.8 (curled), 2.0 (fully extended)] to [0, 1]
      this.openRatio = Math.max(0, Math.min(1, (avgRatio - 0.9) / 0.9));

    } else {
      if (this.handDetected) {
        this.handDetected = false;
        this.onHandStatusChange(false);
        this._rawDirX = 0;
        this._rawDirY = 0;
        this._prevWristY = null;
        this._handVelocityY = 0;
      }
    }
  }

  /**
   * Orientation-invariant finger extension ratio.
   * tipDist / mcpDist > 1.25 → finger is extended.
   */
  _fingerExtendRatio(lm, mcpIdx, tipIdx, wx, wy, wz) {
    const mcp = lm[mcpIdx];
    const tip = lm[tipIdx];
    const mz = mcp.z || 0;
    const tz = tip.z || 0;

    const mcpDist = Math.sqrt(
      (mcp.x - wx) ** 2 + (mcp.y - wy) ** 2 + (mz - wz) ** 2
    );
    const tipDist = Math.sqrt(
      (tip.x - wx) ** 2 + (tip.y - wy) ** 2 + (tz - wz) ** 2
    );

    if (mcpDist < 0.01) return 1.0; // degenerate
    return tipDist / mcpDist;
  }

  /** Smoothed open/close ratio (0=fist, 1=open) */
  getOpenRatio() {
    this.smoothRatio += (this.openRatio - this.smoothRatio) * 0.2;
    return this.smoothRatio;
  }

  /**
   * Smoothed hand direction vector.
   * Returns {dx, dy} each in [-1, 1].
   */
  getDirection() {
    this._smoothDirX += (this._rawDirX - this._smoothDirX) * 0.25;
    this._smoothDirY += (this._rawDirY - this._smoothDirY) * 0.25;
    return { dx: this._smoothDirX, dy: this._smoothDirY };
  }

  /**
   * Returns current active mode based on finger count + velocity.
   * Uses 200ms time-based debounce.
   */
  getActiveMode() {
    const extCount = this._getExtendedFingerCount();
    const isMovingDown = this._handVelocityY > 0.35;

    if (!this.handDetected) {
      this._pendingMode = null;
      return this._lastMode || 'BALL';
    }

    // Determine target mode
    let target;
    if (extCount <= 1) {
      target = 'BALL';
    } else if (extCount === 2) {
      target = 'SNAKE';
    } else if (extCount >= 4 && isMovingDown) {
      target = 'METEOR';
    } else if (extCount >= 4) {
      target = 'SCATTER';
    } else {
      // 3 fingers ambiguous — keep last mode
      target = this._lastMode;
    }

    // 200ms debounce
    const now = performance.now();
    if (target !== this._pendingMode) {
      this._pendingMode = target;
      this._debounceStart = now;
    }
    if (this._pendingMode && (now - this._debounceStart) >= 200) {
      this._lastMode = this._pendingMode;
    }

    return this._lastMode || 'BALL';
  }

  /**
   * Count extended non-thumb fingers using orientation-invariant ratio method.
   * Thumb is EXCLUDED — its MCP is too close to wrist, making the ratio
   * method unreliable for thumb. Mode detection only uses the 4 other fingers.
   */
  _getExtendedFingerCount() {
    if (!this.landmarks) return 0;
    const lm = this.landmarks;
    const wx = lm[WRIST].x, wy = lm[WRIST].y, wz = lm[WRIST].z || 0;

    let count = 0;
    // Skip thumb (index 0), only check index/middle/ring/pinky
    for (let i = 1; i < FINGERS.length; i++) {
      const [mcpIdx, _pipIdx, tipIdx] = FINGERS[i];
      if (this._fingerExtendRatio(lm, mcpIdx, tipIdx, wx, wy, wz) > EXTEND_RATIO) {
        count++;
      }
    }
    return count;
  }

  /** Normalized downward velocity for meteor speed control. */
  getMeteorVelocity() {
    return Math.max(0, Math.min(1, this._handVelocityY / 0.8));
  }

  /** Draw hand skeleton on canvas (no clear — caller draws video first) */
  drawSkeleton(ctx, canvasWidth, canvasHeight) {
    if (!this.landmarks) return;

    ctx.save();

    const connections = [
      [0,1],[1,2],[2,3],[3,4],
      [0,5],[5,6],[6,7],[7,8],
      [0,9],[9,10],[10,11],[11,12],
      [0,13],[13,14],[14,15],[15,16],
      [0,17],[17,18],[18,19],[19,20],
      [5,9],[9,13],[13,17],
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
    if (this.camera) this.camera.stop();
    if (this.hands) this.hands.close();
  }
}
