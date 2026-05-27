// js/ControlPanel.js

export class ControlPanel {
  constructor(options = {}) {
    this.onColorChange = options.onColorChange || (() => {});
    this.container = document.getElementById('control-bar');
    this._activeColor = '#e94560';
    this._activeMode = 'BALL';
    this._init();
  }

  _init() {
    // Color swatches
    const swatches = this.container.querySelectorAll('.swatch:not(.custom-swatch)');
    swatches.forEach(swatch => {
      swatch.addEventListener('click', () => {
        const color = swatch.dataset.color;
        if (color === this._activeColor) return;

        swatches.forEach(s => s.classList.remove('active'));
        swatch.classList.add('active');
        this._activeColor = color;
        this.onColorChange(color);

        const customInput = document.getElementById('custom-color');
        if (customInput) customInput.value = color;
      });
    });

    // Custom color picker
    const customInput = document.getElementById('custom-color');
    if (customInput) {
      customInput.addEventListener('input', (e) => {
        const color = e.target.value;
        this._activeColor = color;
        swatches.forEach(s => s.classList.remove('active'));
        this.onColorChange(color);
      });
    }
  }

  /**
   * Highlight the active mode badge.
   */
  setActiveMode(mode) {
    if (mode === this._activeMode) return;
    this._activeMode = mode;
    const badges = this.container.querySelectorAll('.mode-badge');
    badges.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  }

  updateGestureBar(ratio) {
    const fill = document.getElementById('gesture-fill');
    const label = document.getElementById('gesture-label');
    if (!fill || !label) return;

    const pct = Math.round(ratio * 100);
    fill.style.width = pct + '%';

    const modeLabels = {
      BALL: 'Fist - Sphere',
      SCATTER: 'Open - Scatter',
      METEOR: 'Down - Meteor!',
      SNAKE: 'Point - Snake',
    };
    label.textContent = modeLabels[this._activeMode] || 'Ready';
  }

  setHandDetected(detected) {
    const overlay = document.getElementById('no-hand-overlay');
    if (overlay) {
      overlay.classList.toggle('hidden', detected);
    }
  }
}
