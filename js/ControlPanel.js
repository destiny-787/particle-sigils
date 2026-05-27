// js/ControlPanel.js

export class ControlPanel {
  constructor(options = {}) {
    this.onTemplateChange = options.onTemplateChange || (() => {});
    this.onColorChange = options.onColorChange || (() => {});
    this.container = document.getElementById('control-bar');
    this._activeTemplate = 'magic_circle';
    this._activeColor = '#e94560';
    this._init();
  }

  _init() {
    // Template pills
    const pills = this.container.querySelectorAll('.pill');
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        const template = pill.dataset.template;
        if (template === this._activeTemplate) return;

        // Update active state
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this._activeTemplate = template;
        this.onTemplateChange(template);
      });
    });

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

        // Also update custom color picker value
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

  updateGestureBar(ratio) {
    const fill = document.getElementById('gesture-fill');
    const label = document.getElementById('gesture-label');
    if (!fill || !label) return;

    const pct = Math.round(ratio * 100);
    fill.style.width = pct + '%';
    label.textContent = ratio < 0.25 ? 'Fist' : ratio < 0.5 ? 'Closed' : ratio < 0.75 ? 'Open' : 'Wide';
  }

  setHandDetected(detected) {
    const overlay = document.getElementById('no-hand-overlay');
    if (overlay) {
      overlay.classList.toggle('hidden', detected);
    }
  }
}
