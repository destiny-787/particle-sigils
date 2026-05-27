// main.js — State Machine Orchestration
// Integrates SwordArmy, ParticleEngine, GestureDetector, and ControlPanel
// with a 4-mode gesture state machine (BALL / SCATTER / METEOR / SNAKE).

import { SwordArmy } from './js/SwordArmy.js';
import { ParticleEngine } from './js/ParticleEngine.js';
import { GestureDetector } from './js/GestureDetector.js';
import { ControlPanel } from './js/ControlPanel.js';

// --- Init modules ---

const container = document.getElementById('canvas-container');
const particleEngine = new ParticleEngine(container);
const swordArmy = new SwordArmy();
const controlPanel = new ControlPanel();

// Set initial base positions to BALL mode
const initialPositions = swordArmy.getPositions('BALL');
particleEngine.basePositions.set(initialPositions);

// ControlPanel color callback
controlPanel.onColorChange = (hex) => {
  // ParticleEngine does not currently expose a setColor method;
  // this is a placeholder for future integration.
};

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

// --- Animation Loop ---

let activeMode = 'BALL';
let pipFrameCounter = 0;

function loop() {
  requestAnimationFrame(loop);

  // 1. Poll gesture detector for current mode (only when hand detected)
  if (gestureDetector.handDetected) {
    const newMode = gestureDetector.getActiveMode();
    if (newMode !== activeMode) {
      // Reset meteor offset when leaving METEOR mode
      if (activeMode === 'METEOR') {
        particleEngine.meteorOffsetY = 0;
      }
      activeMode = newMode;
      const targetCenters = swordArmy.getPositions(activeMode);
      particleEngine.switchMode(activeMode, targetCenters);
      controlPanel.setActiveMode(activeMode);
    }
  }

  // 3. Always track snake direction (even outside SNAKE mode)
  // This ensures the snake responds immediately when mode switches.
  if (gestureDetector.handDetected) {
    const { dx, dy } = gestureDetector.getDirection();
    particleEngine.updateSnakeDirection(dx, dy);
  } else {
    // Auto-sway when no hand (keyboard mode)
    const t = performance.now() * 0.001;
    particleEngine.updateSnakeDirection(
      Math.sin(t * 1.2) * 0.5,
      Math.cos(t * 0.8) * 0.25
    );
  }

  // 4. Mode-specific behavior
  switch (activeMode) {
    case 'METEOR':
      // Pass hand velocity to engine for fall speed boost
      particleEngine.meteorOffsetY = gestureDetector.handDetected
        ? gestureDetector.getMeteorVelocity() : 0.3;
      break;
  }

  // 4. Gesture open ratio → gesture bar
  const openRatio = gestureDetector.getOpenRatio();
  controlPanel.updateGestureBar(openRatio);

  // 5. Update PIP every 3 frames (~20fps for webcam overlay)
  pipFrameCounter++;
  if (pipFrameCounter % 3 === 0) {
    drawPIP();
  }

  // 6. Main update — ParticleEngine renders internally
  particleEngine.update(swordArmy);
}

// --- Keyboard fallback (1-4 to switch modes) ---

document.addEventListener('keydown', (e) => {
  const keyMap = { '1': 'BALL', '2': 'SCATTER', '3': 'METEOR', '4': 'SNAKE' };
  const mode = keyMap[e.key];
  if (!mode) return;
  e.preventDefault();

  if (mode === activeMode) return;
  // Reset meteor offset when leaving METEOR mode
  if (activeMode === 'METEOR') {
    particleEngine.meteorOffsetY = 0;
  }
  activeMode = mode;
  const targetCenters = swordArmy.getPositions(activeMode);
  particleEngine.switchMode(activeMode, targetCenters);
  controlPanel.setActiveMode(activeMode);
});

// --- Start ---

loop();
