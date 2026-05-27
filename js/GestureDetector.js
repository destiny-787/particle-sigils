// js/GestureDetector.js
// Finger extension: project tip onto MCP→PIP direction.
// Orientation-invariant — works regardless of hand rotation.
import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

// Landmark indices
const WRIST = 0;
const INDEX_MCP = 5,  INDEX_PIP = 6,  INDEX_TIP = 8;
const MIDDLE_MCP = 9, MIDDLE_PIP = 10, MIDDLE_TIP = 12;
const RING_MCP = 13,   RING_PIP = 14,   RING_TIP = 16;
const PINKY_MCP = 17,  PINKY_PIP = 18,  PINKY_TIP = 20;
const THUMB_MCP = 2,   THUMB_IP = 3,    THUMB_TIP = 4;

// Four non-thumb fingers: [mcp, pip, tip]
const FINGERS = [
  [INDEX_MCP,  INDEX_PIP,  INDEX_TIP],
  [MIDDLE_MCP, MIDDLE_PIP, MIDDLE_TIP],
  [RING_MCP,   RING_PIP,   RING_TIP],
  [PINKY_MCP,  PINKY_PIP,  PINKY_TIP],
];

// Thumb check uses MCP→IP direction (thumb has no PIP)
const THUMB = [THUMB_MCP, THUMB_IP, THUMB_TIP];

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

    // Velocity for downward swipe
    this._prevWristY = null;
    this._prevWristTime = 0;
    this._handVelocityY = 0;
    this._lastMode = 'BALL';

    // Mode debounce (short — 120ms)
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

      // --- Direction: wrist → index+middle fingertip midpoint ---
      const wx = lm[WRIST].x, wy = lm[WRIST].y;
      const midTipX = (lm[INDEX_TIP].x + lm[MIDDLE_TIP].x) / 2;
      const midTipY = (lm[INDEX_TIP].y + lm[MIDDLE_TIP].y) / 2;
      // Direction from fingertips toward wrist = pointing direction
      const rawDx = (wx - midTipX) * 5;
      const rawDy = (midTipY - wy) * 5;

      // Smooth direction with fast EMA
      const dirSpeed = 0.35;
      this._rawDirX += (rawDx - this._rawDirX) * dirSpeed;
      this._rawDirY += (rawDy - this._rawDirY) * dirSpeed;
      this._rawDirX = Math.max(-1, Math.min(1, this._rawDirX));
      this._rawDirY = Math.max(-1, Math.min(1, this._rawDirY));

      // --- Hand Y velocity (for meteor) ---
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

      // --- Open/close ratio: average extension of 4 fingers ---
      let totalExt = 0;
      for (const [mcp, pip, tip] of FINGERS) {
        totalExt += this._fingerExtension(lm, mcp, pip, tip);
      }
      this.openRatio = Math.max(0, Math.min(1, totalExt / FINGERS.length));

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
   * Finger extension amount (0=curled, 1=fully extended).
   * Projects tip vector onto MCP→PIP direction.
   * Orientation-invariant — works for any hand rotation.
   */
  _fingerExtension(lm, mcpIdx, pipIdx, tipIdx) {
    const mcp = lm[mcpIdx];
    const pip = lm[pipIdx];
    const tip = lm[tipIdx];

    // Direction from MCP to PIP (= the finger's natural forward direction)
    const dx = pip.x - mcp.x;
    const dy = pip.y - mcp.y;
    const dz = (pip.z || 0) - (mcp.z || 0);
    const dirLen2 = dx * dx + dy * dy + dz * dz;
    if (dirLen2 < 0.0001) return 0;

    // Tip position relative to MCP
    const tx = tip.x - mcp.x;
    const ty = tip.y - mcp.y;
    const tz = (tip.z || 0) - (mcp.z || 0);

    // How far the tip projects along the finger direction
    const dot = tx * dx + ty * dy + tz * dz;

    // Ratio: dot / dirLen2
    // = 0 → tip at MCP (fully curled)
    // = 1 → tip at PIP
    // > 1.5 → tip well beyond PIP (fully extended)
    const ratio = dot / dirLen2;

    // Map to [0, 1]: ratio 0.6 or less = curled, ratio 1.3+ = extended
    return Math.max(0, Math.min(1, (ratio - 0.6) / 0.7));
  }

  /**
   * Count extended fingers (non-thumb only).
   * A finger is "extended" if tip projects >1.0× past PIP along MCP→PIP.
   */
  _getExtendedFingerCount() {
    if (!this.landmarks) return 0;
    const lm = this.landmarks;
    let count = 0;
    for (const [mcp, pip, tip] of FINGERS) {
      if (this._fingerExtension(lm, mcp, pip, tip) > 0.55) {
        count++;
      }
    }
    return count;
  }

  /** Smoothed open/close ratio (0=fist, 1=open) */
  getOpenRatio() {
    this.smoothRatio += (this.openRatio - this.smoothRatio) * 0.2;
    return this.smoothRatio;
  }

  /**
   * Smoothed hand direction vector.
   * Returns {dx, dy} each in [-1, 1]. dx>0=right, dy>0=up.
   */
  getDirection() {
    this._smoothDirX += (this._rawDirX - this._smoothDirX) * 0.3;
    this._smoothDirY += (this._rawDirY - this._smoothDirY) * 0.3;
    return { dx: this._smoothDirX, dy: this._smoothDirY };
  }

  /**
   * Active mode from finger count + downward velocity.
   * 120ms debounce prevents single-frame flicker.
   */
  getActiveMode() {
    const extCount = this._getExtendedFingerCount();
    const isMovingDown = this._handVelocityY > 0.35;

    if (!this.handDetected) {
      this._pendingMode = null;
      return this._lastMode || 'BALL';
    }

    // Map finger count to mode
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
      // 3 fingers: keep current (could be sloppy 2 or 4)
      target = this._lastMode;
    }

    // 120ms debounce
    const now = performance.now();
    if (target !== this._pendingMode) {
      this._pendingMode = target;
      this._debounceStart = now;
    }
    if (this._pendingMode && (now - this._debounceStart) >= 120) {
      this._lastMode = this._pendingMode;
    }

    return this._lastMode || 'BALL';
  }

  /** Normalized downward velocity (0-1) */
  getMeteorVelocity() {
    return Math.max(0, Math.min(1, this._handVelocityY / 0.8));
  }

  /** Draw hand skeleton overlay on PIP canvas */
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
      const a = this.landmarks[i], b = this.landmarks[j];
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
