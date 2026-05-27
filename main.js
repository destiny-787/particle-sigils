// main.js
import { ParticleEngine } from './js/ParticleEngine.js';
import { TemplateRegistry } from './js/TemplateRegistry.js';
import { GestureDetector } from './js/GestureDetector.js';
import { ControlPanel } from './js/ControlPanel.js';

// --- Init modules ---

const container = document.getElementById('canvas-container');
const particleEngine = new ParticleEngine(container);
const templateRegistry = new TemplateRegistry();
const controlPanel = new ControlPanel();

// Set initial template positions
const initialPositions = templateRegistry.generate('magic_circle');
particleEngine.setBasePositions(initialPositions);

// --- Gesture Detector ---

const video = document.getElementById('webcam');
const gestureDetector = new GestureDetector({
  videoElement: video,
  onHandStatusChange: (detected) => {
    controlPanel.setHandDetected(detected);
  }
});

gestureDetector.start().catch(err => {
  console.warn('Camera access denied or error:', err.message);
  controlPanel.setHandDetected(false);
  // Fallback: mouse-based control
  enableMouseFallback(particleEngine);
});

// --- Webcam PIP drawing ---

const pipCanvas = document.getElementById('webcam-pip');
const pipCtx = pipCanvas.getContext('2d');

function drawPIP() {
  // Draw webcam feed mirrored (clears previous frame)
  pipCtx.clearRect(0, 0, pipCanvas.width, pipCanvas.height);
  pipCtx.save();
  pipCtx.scale(-1, 1);
  pipCtx.drawImage(video, -pipCanvas.width, 0, pipCanvas.width, pipCanvas.height);
  pipCtx.restore();

  // Draw hand skeleton overlay on top of video
  if (gestureDetector.handDetected) {
    gestureDetector.drawSkeleton(pipCtx, pipCanvas.width, pipCanvas.height);
  }
}

// --- Control callbacks ---

controlPanel.onTemplateChange = (name) => {
  const positions = templateRegistry.switchTemplate(name);
  if (positions) {
    particleEngine.setBasePositions(positions);
  }
};

controlPanel.onColorChange = (hex) => {
  particleEngine.setColor(hex);
};

// --- Animation Loop ---

let pipFrameCounter = 0;

function loop() {
  requestAnimationFrame(loop);

  // --- Gesture → ParticleEngine ---
  // Priority: dual-hand > three-finger > single-hand > no-hand
  if (gestureDetector.isDualHandDetected()) {
    // Two hands: average spread controls zoom, model stays stationary
    const dualRatio = gestureDetector.getDualHandOpenRatio();
    particleEngine.setSpreadRatio(dualRatio);
    particleEngine.setRotationVelocity(0, 0);
    particleEngine.setFrozen(false);
    controlPanel.updateGestureBar(dualRatio);
  } else if (gestureDetector.isThreeFingerMode()) {
    // Three fingers: freeze model at current state
    particleEngine.setFrozen(true);
    particleEngine.setRotationVelocity(0, 0);
    // Keep current gesture bar display (don't change on freeze)
  } else {
    // Normal single-hand operation
    particleEngine.setFrozen(false);
    const openRatio = gestureDetector.getOpenRatio();
    particleEngine.setSpreadRatio(openRatio);
    controlPanel.updateGestureBar(openRatio);

    if (gestureDetector.handDetected) {
      const { dx, dy } = gestureDetector.getDirection();
      particleEngine.setRotationVelocity(dx, dy);
    } else {
      particleEngine.setRotationVelocity(0, 0);
    }
  }

  // Update PIP every 3 frames (~20fps for webcam overlay)
  pipFrameCounter++;
  if (pipFrameCounter % 3 === 0) {
    drawPIP();
  }

  // ParticleEngine renders internally
  particleEngine.update();
}

// --- Mouse fallback (when camera unavailable) ---

function enableMouseFallback(engine) {
  document.addEventListener('mousemove', (e) => {
    const ratio = e.clientX / window.innerWidth;
    engine.setSpreadRatio(ratio);
    controlPanel.updateGestureBar(ratio);
  });
  document.addEventListener('wheel', (e) => {
    const current = engine.targetSpread;
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    const newVal = Math.max(1.0, Math.min(2.8, current + delta));
    engine.setSpreadRatio((newVal - 1.0) / 1.8);
  });
  console.log('Mouse fallback enabled: move mouse X for spread, scroll for fine control');
}

// --- Start ---

loop();
