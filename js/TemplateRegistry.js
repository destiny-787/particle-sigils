// js/TemplateRegistry.js

const PARTICLE_COUNT = 5000;

export const TEMPLATES = ['heart', 'flower', 'saturn', 'buddha', 'firework'];

export class TemplateRegistry {
  constructor() {
    this.activeTemplate = 'heart';
    this.cache = {};
  }

  generate(name) {
    // Always regenerate (caching caused stale coords after edits)
    // if (this.cache[name]) return new Float32Array(this.cache[name]);

    let positions;
    switch (name) {
      case 'heart':   positions = this._generateHeart(); break;
      case 'flower':  positions = this._generateFlower(); break;
      case 'saturn':  positions = this._generateSaturn(); break;
      case 'buddha':  positions = this._generateBuddha(); break;
      case 'firework': positions = this._generateFirework(); break;
      default:        positions = this._generateHeart();
    }

    this.cache[name] = positions;
    return new Float32Array(positions);
  }

  _generateHeart() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const t = Math.random() * Math.PI * 2;
      const scale = 0.055 + Math.random() * 0.015;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
      arr[i * 3] = x * scale;
      arr[i * 3 + 1] = y * scale;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 1.2 * scale;
    }
    return arr;
  }

  _generateFlower() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const layers = 5;
    const petals = 6;
    const perLayer = Math.floor(PARTICLE_COUNT / layers);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const layer = Math.floor(i / perLayer);
      const radius = 0.15 + (layer / layers) * 0.7;
      const theta = Math.random() * Math.PI * 2;
      const petalEffect = Math.cos(petals * theta);
      const r = radius * (0.4 + 0.6 * Math.abs(petalEffect));
      const spiralOffset = layer === 0 ? theta * 0.15 : 0;
      arr[i * 3] = Math.cos(theta + spiralOffset) * r;
      arr[i * 3 + 1] = Math.sin(theta + spiralOffset) * r;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.3 * (1 + layer * 0.15);
    }
    return arr;
  }

  _generateSaturn() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const planetCount = Math.floor(PARTICLE_COUNT * 0.4);
    const phi_golden = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < planetCount; i++) {
      const y = 1 - (i / (planetCount - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi_golden * i;
      const r = 0.4 + Math.random() * 0.04;
      arr[i * 3] = Math.cos(theta) * radiusAtY * r;
      arr[i * 3 + 1] = y * r;
      arr[i * 3 + 2] = Math.sin(theta) * radiusAtY * r;
    }

    for (let i = planetCount; i < PARTICLE_COUNT; i++) {
      const u1 = Math.random();
      const u2 = Math.random();
      const gaussian = Math.sqrt(-2 * Math.log(u1 || 0.0001)) * Math.cos(2 * Math.PI * u2);
      const ringRadius = 0.82 + gaussian * 0.10;
      const angle = Math.random() * Math.PI * 2;
      arr[i * 3] = Math.cos(angle) * ringRadius;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 0.08;
      arr[i * 3 + 2] = Math.sin(angle) * ringRadius * 0.35;
    }
    return arr;
  }

  _generateBuddha() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const silhouette = [
      ...Array.from({ length: 20 }, (_, i) => {
        const a = Math.PI * i / 19;
        return [Math.sin(a) * 0.3, 0.9 + Math.cos(a) * 0.3];
      }),
      [0.22, 0.6], [-0.22, 0.6],
      [0.8, 0.5], [-0.8, 0.5],
      [0.75, 0.2], [-0.75, 0.2],
      [0.5, 0.0], [-0.5, 0.0],
      [0.9, -0.4], [0.3, -0.6], [-0.3, -0.6], [-0.9, -0.4],
      [0.7, -0.8], [-0.7, -0.8],
      [0.0, -0.9],
    ];

    const bounds = { xMin: -1, xMax: 1, yMin: -0.9, yMax: 1.3 };

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const x = bounds.xMin + Math.random() * (bounds.xMax - bounds.xMin);
      const y = bounds.yMin + Math.random() * (bounds.yMax - bounds.yMin);
      let inside = false;
      for (let j = 0, k = silhouette.length - 1; j < silhouette.length; k = j++) {
        const xi = silhouette[j][0], yi = silhouette[j][1];
        const xj = silhouette[k][0], yj = silhouette[k][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      const px = inside ? x : x * 0.5 * (1 - Math.abs(y) / bounds.yMax);
      arr[i * 3] = px;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    }
    return arr;
  }

  _generateFirework() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const dist = 0.08 + Math.random() * 1.0;
      arr[i * 3] = Math.sin(phi) * Math.cos(theta) * dist;
      arr[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * dist;
      arr[i * 3 + 2] = Math.cos(phi) * dist;
    }
    return arr;
  }

  switchTemplate(name) {
    if (!TEMPLATES.includes(name)) return null;
    this.activeTemplate = name;
    return this.generate(name);
  }
}
