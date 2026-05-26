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
const initialPositions = templateRegistry.generate('heart');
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
  // Draw webcam feed mirrored
  pipCtx.save();
  pipCtx.scale(-1, 1);
  pipCtx.drawImage(video, -pipCanvas.width, 0, pipCanvas.width, pipCanvas.height);
  pipCtx.restore();

  // Draw hand skeleton overlay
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

  // Gesture → spread
  const openRatio = gestureDetector.getOpenRatio();
  particleEngine.setSpreadRatio(openRatio);
  controlPanel.updateGestureBar(openRatio);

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
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    const newVal = Math.max(0.3, Math.min(1.5, current + delta));
    engine.setSpreadRatio((newVal - 0.3) / 1.2);
  });
  console.log('Mouse fallback enabled: move mouse X for spread, scroll for fine control');
}

// --- Start ---

loop();
