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

export class GestureDetector {
  constructor(options = {}) {
    this.openRatio = 0;
    this.smoothRatio = 0;
    this.landmarks = null;
    this.handDetected = false;
    this.onHandStatusChange = options.onHandStatusChange || (() => {});
    this.videoElement = options.videoElement || null;

    // Direction tracking via hand orientation (wrist→fingertips vector)
    this._rawDirX = 0;
    this._rawDirY = 0;
    this._smoothDirX = 0;
    this._smoothDirY = 0;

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
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5,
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

      // --- Direction: hand orientation (wrist → fingertip midpoint) ---
      // This tracks where the hand is POINTING, not just movement velocity.
      // Turn your hand → the pattern rotates and stays rotated.
      const wx = lm[WRIST].x, wy = lm[WRIST].y;
      const midTipX = (lm[INDEX_TIP].x + lm[MIDDLE_TIP].x) / 2;
      const midTipY = (lm[INDEX_TIP].y + lm[MIDDLE_TIP].y) / 2;

      // Direction from wrist to fingertip midpoint
      // dx>0 = pointing right, dy>0 = pointing up
      const rawDx = (midTipX - wx) * 4;
      const rawDy = (wy - midTipY) * 4;

      // Fast EMA smoothing
      const speed = 0.5;
      this._rawDirX += (rawDx - this._rawDirX) * speed;
      this._rawDirY += (rawDy - this._rawDirY) * speed;
      this._rawDirX = Math.max(-1, Math.min(1, this._rawDirX));
      this._rawDirY = Math.max(-1, Math.min(1, this._rawDirY));

      // --- Open/Close: fingertip-to-MCP distance (position-independent) ---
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
      // Fist: MCP-to-tip ~0.08-0.12, Open: ~0.25-0.35
      this.openRatio = Math.max(0, Math.min(1, (avgDist - 0.10) / 0.22));
    } else {
      if (this.handDetected) {
        this.handDetected = false;
        this.onHandStatusChange(false);
        this._rawDirX = 0;
        this._rawDirY = 0;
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
