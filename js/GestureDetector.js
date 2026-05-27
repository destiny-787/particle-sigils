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

const FINGER_EXT_THRESHOLD = 0.35; // ratio threshold for "extended"
const THREE_FINGER_DEBOUNCE = 8;   // frames to confirm three-finger gesture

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

    // --- Dual-hand support ---
    this._hand0Detected = false;
    this._hand1Detected = false;
    this._hand0Landmarks = null;
    this._hand1Landmarks = null;
    this._hand0OpenRatio = 0;
    this._hand1OpenRatio = 0;
    this._smoothDualOpenRatio = 0;

    // Per-finger extension (hand 0): [thumb, index, middle, ring, pinky]
    this._fingerExt = [false, false, false, false, false];

    // Three-finger mode debounce
    this._threeFingerFrames = 0;
    this._isThreeFingerMode = false;

    this.hands = null;
    this.camera = null;
  }

  async start() {
    this.hands = new Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    this.hands.setOptions({
      maxNumHands: 2,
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
    const hands = results.multiHandLandmarks || [];

    if (hands.length >= 1) {
      const lm0 = hands[0];

      // --- Hand 0 detection ---
      if (!this._hand0Detected) {
        this._hand0Detected = true;
        if (!this.handDetected) {
          this.handDetected = true;
          this.onHandStatusChange(true);
        }
      }

      this.landmarks = lm0;
      this._hand0Landmarks = lm0;

      // --- Direction: hand orientation (wrist → fingertip midpoint) ---
      const wx = lm0[WRIST].x, wy = lm0[WRIST].y;
      const midTipX = (lm0[INDEX_TIP].x + lm0[MIDDLE_TIP].x) / 2;
      const midTipY = (lm0[INDEX_TIP].y + lm0[MIDDLE_TIP].y) / 2;

      const rawDx = (midTipX - wx) * 4;
      const rawDy = (wy - midTipY) * 4;

      const speed = 0.5;
      this._rawDirX += (rawDx - this._rawDirX) * speed;
      this._rawDirY += (rawDy - this._rawDirY) * speed;
      this._rawDirX = Math.max(-1, Math.min(1, this._rawDirX));
      this._rawDirY = Math.max(-1, Math.min(1, this._rawDirY));

      // --- Per-finger extension (hand 0) ---
      for (let i = 0; i < FINGER_PAIRS.length; i++) {
        const [mcpIdx, tipIdx] = FINGER_PAIRS[i];
        const mcp = lm0[mcpIdx];
        const tip = lm0[tipIdx];
        const dx = tip.x - mcp.x;
        const dy = tip.y - mcp.y;
        const dz = (tip.z || 0) - (mcp.z || 0);
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const fingerOpen = Math.max(0, Math.min(1, (dist - 0.10) / 0.22));
        this._fingerExt[i] = fingerOpen > FINGER_EXT_THRESHOLD;
      }

      // --- Open/Close ratio (hand 0) ---
      let totalDist = 0;
      for (const [mcpIdx, tipIdx] of FINGER_PAIRS) {
        const mcp = lm0[mcpIdx];
        const tip = lm0[tipIdx];
        const dx = tip.x - mcp.x;
        const dy = tip.y - mcp.y;
        const dz = (tip.z || 0) - (mcp.z || 0);
        totalDist += Math.sqrt(dx * dx + dy * dy + dz * dz);
      }
      const avgDist = totalDist / FINGER_PAIRS.length;
      this.openRatio = Math.max(0, Math.min(1, (avgDist - 0.10) / 0.22));
      this._hand0OpenRatio = this.openRatio;

      // --- Three-finger mode detection (hand 0 only, single-hand) ---
      if (hands.length === 1) {
        const extCount = this._fingerExt.filter(Boolean).length;
        if (extCount === 3) {
          this._threeFingerFrames++;
          if (this._threeFingerFrames >= THREE_FINGER_DEBOUNCE) {
            this._isThreeFingerMode = true;
          }
        } else {
          this._threeFingerFrames = 0;
          this._isThreeFingerMode = false;
        }
      } else {
        this._threeFingerFrames = 0;
        this._isThreeFingerMode = false;
      }

      // --- Hand 1 (second hand) ---
      if (hands.length >= 2) {
        const lm1 = hands[1];
        this._hand1Detected = true;
        this._hand1Landmarks = lm1;

        let totalDist1 = 0;
        for (const [mcpIdx, tipIdx] of FINGER_PAIRS) {
          const mcp = lm1[mcpIdx];
          const tip = lm1[tipIdx];
          const dx = tip.x - mcp.x;
          const dy = tip.y - mcp.y;
          const dz = (tip.z || 0) - (mcp.z || 0);
          totalDist1 += Math.sqrt(dx * dx + dy * dy + dz * dz);
        }
        const avgDist1 = totalDist1 / FINGER_PAIRS.length;
        this._hand1OpenRatio = Math.max(0, Math.min(1, (avgDist1 - 0.10) / 0.22));
      } else {
        this._hand1Detected = false;
        this._hand1Landmarks = null;
        this._hand1OpenRatio = 0;
      }
    } else {
      // No hands detected
      if (this._hand0Detected || this._hand1Detected) {
        this._hand0Detected = false;
        this._hand1Detected = false;
        this._hand0Landmarks = null;
        this._hand1Landmarks = null;
        this._fingerExt = [false, false, false, false, false];
        this._threeFingerFrames = 0;
        this._isThreeFingerMode = false;
      }
      if (this.handDetected) {
        this.handDetected = false;
        this.onHandStatusChange(false);
        this._rawDirX = 0;
        this._rawDirY = 0;
      }
    }
  }

  /** Smoothed open/close ratio (0=fist, 1=open) for primary hand */
  getOpenRatio() {
    const SMOOTH = 0.2;
    this.smoothRatio += (this.openRatio - this.smoothRatio) * SMOOTH;
    return this.smoothRatio;
  }

  /**
   * Smoothed hand direction vector for primary hand.
   * Returns {dx, dy} each in [-1, 1].
   * dx>0=right, dy>0=up.
   */
  getDirection() {
    const SMOOTH = 0.25;
    this._smoothDirX += (this._rawDirX - this._smoothDirX) * SMOOTH;
    this._smoothDirY += (this._rawDirY - this._smoothDirY) * SMOOTH;
    return { dx: this._smoothDirX, dy: this._smoothDirY };
  }

  /** Whether two hands are both detected */
  isDualHandDetected() {
    return this._hand0Detected && this._hand1Detected;
  }

  /**
   * Smoothed average open ratio of both hands (0=fists, 1=both open).
   * Only meaningful when isDualHandDetected() is true.
   */
  getDualHandOpenRatio() {
    const avgRaw = (this._hand0OpenRatio + this._hand1OpenRatio) / 2;
    const SMOOTH = 0.2;
    this._smoothDualOpenRatio += (avgRaw - this._smoothDualOpenRatio) * SMOOTH;
    return this._smoothDualOpenRatio;
  }

  /**
   * Whether the three-finger freeze gesture is active.
   * Requires: single hand detected, exactly 3 fingers extended,
   * sustained for debounce frames.
   */
  isThreeFingerMode() {
    return this._isThreeFingerMode && this._hand0Detected && !this._hand1Detected;
  }

  /** Draw hand skeleton on canvas (no clear — caller draws video first) */
  drawSkeleton(ctx, canvasWidth, canvasHeight) {
    const landmarksList = [];
    if (this._hand0Landmarks) landmarksList.push(this._hand0Landmarks);
    if (this._hand1Landmarks) landmarksList.push(this._hand1Landmarks);
    if (landmarksList.length === 0) return;

    ctx.save();

    const connections = [
      [0,1],[1,2],[2,3],[3,4],
      [0,5],[5,6],[6,7],[7,8],
      [0,9],[9,10],[10,11],[11,12],
      [0,13],[13,14],[14,15],[15,16],
      [0,17],[17,18],[18,19],[19,20],
      [5,9],[9,13],[13,17],
    ];

    for (const landmarks of landmarksList) {
      // Use different colors for each hand
      const isHand0 = landmarks === this._hand0Landmarks;
      ctx.strokeStyle = isHand0 ? '#16c79a' : '#f0a500';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = isHand0 ? '#e94560' : '#f0a500';

      for (const [i, j] of connections) {
        const a = landmarks[i];
        const b = landmarks[j];
        ctx.beginPath();
        ctx.moveTo(a.x * canvasWidth, a.y * canvasHeight);
        ctx.lineTo(b.x * canvasWidth, b.y * canvasHeight);
        ctx.stroke();
      }

      for (const lm of landmarks) {
        ctx.beginPath();
        ctx.arc(lm.x * canvasWidth, lm.y * canvasHeight, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  stop() {
    if (this.camera) this.camera.stop();
    if (this.hands) this.hands.close();
  }
}
