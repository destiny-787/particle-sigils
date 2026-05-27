// js/GestureDetector.js
import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

// Landmark indices
const WRIST = 0;
const INDEX_MCP = 5, INDEX_TIP = 8;
const MIDDLE_MCP = 9, MIDDLE_TIP = 12;
const RING_MCP = 13, RING_TIP = 16;
const PINKY_MCP = 17, PINKY_TIP = 20;
const THUMB_MCP = 2, THUMB_TIP = 4;

// Finger pairs for open/close: [mcp, tip]
const FINGER_PAIRS = [
  [THUMB_MCP, THUMB_TIP],
  [INDEX_MCP, INDEX_TIP],
  [MIDDLE_MCP, MIDDLE_TIP],
  [RING_MCP, RING_TIP],
  [PINKY_MCP, PINKY_TIP],
];

// Extended finger threshold (MCP-to-tip distance) — lowered for better 2-finger detection
const EXTENDED_THRESHOLD = 0.09;

export class GestureDetector {
  constructor(options = {}) {
    this.openRatio = 0;
    this.smoothRatio = 0;
    this.landmarks = null;
    this.handDetected = false;
    this.onHandStatusChange = options.onHandStatusChange || (() => {});
    this.videoElement = options.videoElement || null;

    // Direction tracking via index+middle finger pointing from wrist
    this._rawDirX = 0;
    this._rawDirY = 0;
    this._smoothDirX = 0;
    this._smoothDirY = 0;

    // Downward swipe velocity tracking
    this._prevWrist = null;
    this._handVelocityY = 0;
    this._lastMode = 'BALL';

    // Time-based mode debounce (prevents flicker from single-frame misdetections)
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
      minDetectionConfidence: 0.55,
      minTrackingConfidence: 0.4,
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

      // --- Direction: index+middle finger pointing vector from wrist ---
      const wx = lm[WRIST].x;
      const wy = lm[WRIST].y;
      const midTipX = (lm[INDEX_TIP].x + lm[MIDDLE_TIP].x) / 2;
      const midTipY = (lm[INDEX_TIP].y + lm[MIDDLE_TIP].y) / 2;

      const rawDx = (wx - midTipX) * 7;
      const rawDy = (midTipY - wy) * 7;

      // Count extended fingers for robust pointing detection
      const extCount = this._getExtendedFingerCount();

      // --- Hand Y velocity (for downward swipe / meteor detection) ---
      if (!this._prevWrist) {
        this._prevWrist = { y: lm[WRIST].y, time: performance.now() };
        this._handVelocityY = 0;
      } else {
        const now = performance.now();
        const dt = now - this._prevWrist.time;
        if (dt > 30) {
          // MediaPipe: y increases downward, so positive = moving down
          const rawVel = (lm[WRIST].y - this._prevWrist.y) / (dt / 1000);
          const SMOOTH = 0.3;
          this._handVelocityY += (rawVel - this._handVelocityY) * SMOOTH;
          this._prevWrist.y = lm[WRIST].y;
          this._prevWrist.time = now;
        }
      }

      // Soft direction weight based on finger extension:
      // Full weight at 2 extended fingers (pointing), decays for 1 or 3+ fingers,
      // but never reaches 0 — direction always tracks, just with reduced strength.
      let dirWeight;
      if (extCount === 2) {
        dirWeight = 1.0;                           // perfect pointing
      } else if (extCount === 1 || extCount === 3) {
        dirWeight = 0.5;                           // partial pointing
      } else {
        dirWeight = 0.15;                          // open/closed hand — weak tracking
      }

      this._rawDirX += (rawDx * dirWeight - this._rawDirX) * 0.3;
      this._rawDirY += (rawDy * dirWeight - this._rawDirY) * 0.3;
      // Soft-clamp
      this._rawDirX = Math.max(-1, Math.min(1, this._rawDirX));
      this._rawDirY = Math.max(-1, Math.min(1, this._rawDirY));

      // --- Open/Close: fingertip-to-MCP distance (all 5 fingers) ---
      let totalDist = 0;
      for (const [mcpIdx, tipIdx] of FINGER_PAIRS) {
        const mcp = lm[mcpIdx];
        const tip = lm[tipIdx];
        const dx = tip.x - mcp.x;
        const dy = tip.y - mcp.y;
        const dz = (tip.z || 0) - (mcp.z || 0);
        totalDist += Math.sqrt(dx * dx + dy * dy + dz * dz);
      }

      const avgDist = totalDist / FINGER_PAIRS.length;
      this.openRatio = Math.max(0, Math.min(1, (avgDist - 0.07) / 0.28));
    } else {
      if (this.handDetected) {
        this.handDetected = false;
        this.onHandStatusChange(false);
        this._rawDirX = 0;
        this._rawDirY = 0;
        this._prevWrist = null;
        this._handVelocityY = 0;
      }
    }
  }

  /** Smoothed open/close ratio (0=fist, 1=open) */
  getOpenRatio() {
    const SMOOTH = 0.2;
    this.smoothRatio += (this.openRatio - this.smoothRatio) * SMOOTH;
    return this.smoothRatio;
  }

  /**
   * Smoothed hand direction vector.
   * Returns {dx, dy} each in [-1, 1].
   * dx>0=right, dy>0=up.
   */
  getDirection() {
    const SMOOTH = 0.25;
    this._smoothDirX += (this._rawDirX - this._smoothDirX) * SMOOTH;
    this._smoothDirY += (this._rawDirY - this._smoothDirY) * SMOOTH;
    return { dx: this._smoothDirX, dy: this._smoothDirY };
  }

  /**
   * Returns current active mode based on finger count + velocity.
   * Uses 150ms time-based debounce to prevent single-frame flicker.
   * @returns {string} 'BALL'|'SCATTER'|'METEOR'|'SNAKE'
   */
  getActiveMode() {
    const extCount = this._getExtendedFingerCount();
    const isMovingDown = this._handVelocityY > 0.3;

    if (!this.handDetected) {
      this._pendingMode = null;
      return this._lastMode || 'BALL';
    }

    // Determine target mode from raw finger count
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
      // 3 fingers: stay in current mode (ambiguous — could be sloppy 2 or 4)
      target = this._lastMode;
    }

    // 150ms debounce: target must be stable before committing
    const now = performance.now();
    if (target !== this._pendingMode) {
      this._pendingMode = target;
      this._debounceStart = now;
    }
    if (this._pendingMode && (now - this._debounceStart) >= 150) {
      this._lastMode = this._pendingMode;
    }

    return this._lastMode || 'BALL';
  }

  /**
   * Count extended fingers using existing landmarks.
   */
  _getExtendedFingerCount() {
    if (!this.landmarks) return 0;
    const lm = this.landmarks;

    const fingers = [
      Math.hypot(lm[THUMB_TIP].x - lm[THUMB_MCP].x, lm[THUMB_TIP].y - lm[THUMB_MCP].y),
      Math.hypot(lm[INDEX_TIP].x - lm[INDEX_MCP].x, lm[INDEX_TIP].y - lm[INDEX_MCP].y),
      Math.hypot(lm[MIDDLE_TIP].x - lm[MIDDLE_MCP].x, lm[MIDDLE_TIP].y - lm[MIDDLE_MCP].y),
      Math.hypot(lm[RING_TIP].x - lm[RING_MCP].x, lm[RING_TIP].y - lm[RING_MCP].y),
      Math.hypot(lm[PINKY_TIP].x - lm[PINKY_MCP].x, lm[PINKY_TIP].y - lm[PINKY_MCP].y),
    ];

    return fingers.filter(d => d > EXTENDED_THRESHOLD).length;
  }

  /**
   * Normalized downward velocity for meteor speed control.
   * @returns {number} 0-1 normalized downward speed
   */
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
