// js/GestureDetector.js
import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

// MediaPipe landmark indices
const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_TIP = 12;
const RING_TIP = 16;
const PINKY_TIP = 20;

const FINGER_TIPS = [THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP];

export class GestureDetector {
  constructor(options = {}) {
    this.openRatio = 0;
    this.smoothRatio = 0;
    this.landmarks = null;
    this.handDetected = false;
    this.onRatioChange = options.onRatioChange || (() => {});
    this.onHandStatusChange = options.onHandStatusChange || (() => {});
    this.videoElement = options.videoElement || null;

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

    // Use provided video element or find it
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

      // Calculate open ratio: average fingertip distance to wrist
      const wrist = lm[WRIST];
      let totalDist = 0;

      for (const tipIdx of FINGER_TIPS) {
        const tip = lm[tipIdx];
        const dx = tip.x - wrist.x;
        const dy = tip.y - wrist.y;
        const dz = (tip.z || 0) - (wrist.z || 0);
        totalDist += Math.sqrt(dx * dx + dy * dy + dz * dz);
      }

      const avgDist = totalDist / FINGER_TIPS.length;
      // Normalize: ~0.15 = fist, ~0.45 = fully open
      this.openRatio = Math.max(0, Math.min(1, (avgDist - 0.15) / 0.3));
    } else {
      if (this.handDetected) {
        this.handDetected = false;
        this.onHandStatusChange(false);
      }
    }
  }

  getOpenRatio() {
    const SMOOTH = 0.15;
    this.smoothRatio += (this.openRatio - this.smoothRatio) * SMOOTH;
    return this.smoothRatio;
  }

  drawSkeleton(ctx, canvasWidth, canvasHeight) {
    if (!this.landmarks) return;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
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
    if (this.camera) {
      this.camera.stop();
    }
    if (this.hands) {
      this.hands.close();
    }
  }
}
