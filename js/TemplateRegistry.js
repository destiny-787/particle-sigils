// js/TemplateRegistry.js
// Complex geometric templates — magic circles, mandalas, galaxies, etc.

const PARTICLE_COUNT = 5000;

export const TEMPLATES = ['magic_circle', 'mandala', 'galaxy', 'dragon', 'pentagram'];

export class TemplateRegistry {
  constructor() {
    this.activeTemplate = 'magic_circle';
    this.cache = {};
  }

  generate(name) {
    let positions;
    switch (name) {
      case 'magic_circle': positions = this._generateMagicCircle(); break;
      case 'mandala':      positions = this._generateMandala(); break;
      case 'galaxy':       positions = this._generateGalaxy(); break;
      case 'dragon':       positions = this._generateDragon(); break;
      case 'pentagram':    positions = this._generatePentagram(); break;
      default:             positions = this._generateMagicCircle();
    }
    this.cache[name] = positions;
    return new Float32Array(positions);
  }

  // ─── Magic Circle (魔法阵) ───────────────────────────────────────
  // Concentric rings + hexagram + radial spokes + sparkles
  _generateMagicCircle() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;

    // Particle budget
    const ringParticles   = Math.floor(total * 0.35);  // 3 concentric rings
    const hexagramParticles = Math.floor(total * 0.25); // 六芒星
    const spokeParticles  = Math.floor(total * 0.20);  // 12 radial spokes
    const sparkleParticles = total - ringParticles - hexagramParticles - spokeParticles;

    let idx = 0;
    const ZF = 0.15; // z-depth factor

    // ── 3 concentric rings ──
    const rings = [
      { r: 0.90, count: Math.floor(ringParticles * 0.45), w: 0.03 }, // outer
      { r: 0.60, count: Math.floor(ringParticles * 0.35), w: 0.02 }, // middle
      { r: 0.28, count: ringParticles - Math.floor(ringParticles * 0.45) - Math.floor(ringParticles * 0.35), w: 0.015 }, // inner
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const angle = (i / ring.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.02;
        const r = ring.r + (Math.random() - 0.5) * ring.w;
        arr[idx++] = Math.cos(angle) * r;
        arr[idx++] = Math.sin(angle) * r;
        arr[idx++] = (Math.random() - 0.5) * ZF * 0.6;
      }
    }

    // ── Hexagram (two interlocking equilateral triangles) ──
    const hexR = 0.85;
    // Triangle 1 (pointing up)
    const tri1Pts = Math.floor(hexagramParticles / 2);
    for (let i = 0; i < tri1Pts; i++) {
      const seg = Math.floor(Math.random() * 3); // which edge
      const t = Math.random();
      const a1 = (seg * 2 * Math.PI) / 3 + Math.PI / 6;     // 30°, 150°, 270°
      const a2 = ((seg + 1) * 2 * Math.PI) / 3 + Math.PI / 6;
      const x = (1 - t) * Math.cos(a1) * hexR + t * Math.cos(a2) * hexR;
      const y = (1 - t) * Math.sin(a1) * hexR + t * Math.sin(a2) * hexR;
      arr[idx++] = x + (Math.random() - 0.5) * 0.02;
      arr[idx++] = y + (Math.random() - 0.5) * 0.02;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.5;
    }
    // Triangle 2 (pointing down / inverted)
    const tri2Pts = hexagramParticles - tri1Pts;
    for (let i = 0; i < tri2Pts; i++) {
      const seg = Math.floor(Math.random() * 3);
      const t = Math.random();
      const a1 = (seg * 2 * Math.PI) / 3 - Math.PI / 6;     // -30°, 90°, 210°
      const a2 = ((seg + 1) * 2 * Math.PI) / 3 - Math.PI / 6;
      const x = (1 - t) * Math.cos(a1) * hexR + t * Math.cos(a2) * hexR;
      const y = (1 - t) * Math.sin(a1) * hexR + t * Math.sin(a2) * hexR;
      arr[idx++] = x + (Math.random() - 0.5) * 0.02;
      arr[idx++] = y + (Math.random() - 0.5) * 0.02;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.5;
    }

    // ── 12 radial spokes (from center to outer ring) ──
    const spokeR = 0.88;
    for (let i = 0; i < spokeParticles; i++) {
      const spokeIdx = i % 12;
      const angle = (spokeIdx / 12) * Math.PI * 2;
      const t = Math.random(); // 0=center, 1=edge
      const r = t * spokeR;
      arr[idx++] = Math.cos(angle) * r + (Math.random() - 0.5) * 0.015;
      arr[idx++] = Math.sin(angle) * r + (Math.random() - 0.5) * 0.015;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.4;
    }

    // ── Sparkles — scattered around the perimeter and center ──
    for (let i = 0; i < sparkleParticles; i++) {
      const angle = Math.random() * Math.PI * 2;
      let r;
      if (Math.random() < 0.6) {
        // near outer ring
        r = 0.85 + (Math.random() - 0.5) * 0.15;
      } else if (Math.random() < 0.7) {
        // near inner ring
        r = 0.25 + (Math.random() - 0.5) * 0.15;
      } else {
        // center core
        r = Math.random() * 0.10;
      }
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF;
    }

    return arr;
  }

  // ─── Mandala (曼陀罗) ──────────────────────────────────────────
  // 8-fold rotational symmetry, concentric petals, geometric layers
  _generateMandala() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const folds = 8;
    const total = PARTICLE_COUNT;

    const ringParticles = Math.floor(total * 0.30);
    const petalParticles = Math.floor(total * 0.40);
    const dotParticles = Math.floor(total * 0.15);
    const coreParticles = total - ringParticles - petalParticles - dotParticles;

    let idx = 0;
    const ZF = 0.18;

    // ── Concentric rings with scalloped edges ──
    const ringRadii = [0.30, 0.50, 0.70, 0.88];
    const perRing = Math.floor(ringParticles / ringRadii.length);
    for (let ri = 0; ri < ringRadii.length; ri++) {
      const baseR = ringRadii[ri];
      const count = (ri === ringRadii.length - 1) ? ringParticles - perRing * ri : perRing;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        // Scalloped modulation
        const scallop = 1 + 0.06 * Math.cos(folds * angle);
        const r = baseR * scallop + (Math.random() - 0.5) * 0.02;
        arr[idx++] = Math.cos(angle) * r;
        arr[idx++] = Math.sin(angle) * r;
        arr[idx++] = (Math.random() - 0.5) * ZF * (1 - ri * 0.2);
      }
    }

    // ── Petals between rings ──
    for (let i = 0; i < petalParticles; i++) {
      const fold = Math.floor(Math.random() * folds);
      const baseAngle = (fold / folds) * Math.PI * 2;
      const spreadAngle = baseAngle + (Math.random() - 0.5) * 0.35; // narrow fan
      // Petal shape: two arcs connected at tip
      const t = Math.random(); // 0=base, 1=tip
      const baseR = 0.35;
      const tipR = 0.82;
      const r = baseR + t * (tipR - baseR);
      // Width tapers: wide at base, narrow at tip
      const widthMod = (Math.random() - 0.5) * 0.25 * (1 - t);
      const finalAngle = spreadAngle + widthMod / (r + 0.1);
      arr[idx++] = Math.cos(finalAngle) * r;
      arr[idx++] = Math.sin(finalAngle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.7;
    }

    // ── Dot accents at key symmetry points ──
    for (let i = 0; i < dotParticles; i++) {
      const fold = Math.floor(Math.random() * folds);
      const angle = (fold / folds) * Math.PI * 2;
      // Dots at outer ring intersections
      const variants = [0.88, 0.50];
      const r = variants[Math.floor(Math.random() * variants.length)] + (Math.random() - 0.5) * 0.04;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.4;
    }

    // ── Dense core ──
    for (let i = 0; i < coreParticles; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.25;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.3;
    }

    return arr;
  }

  // ─── Spiral Galaxy (螺旋星系) ──────────────────────────────────
  // 4 logarithmic spiral arms + dense core + scattered halo
  _generateGalaxy() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;

    const armParticles  = Math.floor(total * 0.55);
    const coreParticles = Math.floor(total * 0.20);
    const haloParticles = total - armParticles - coreParticles;

    let idx = 0;
    const arms = 4;
    const ZF = 0.20;

    // ── Spiral arms ──
    for (let i = 0; i < armParticles; i++) {
      const arm = i % arms;
      const baseAngle = (arm / arms) * Math.PI * 2;
      // Logarithmic spiral: r = a * e^(b*theta)
      const t = Math.random(); // distance along arm
      const spiralAngle = t * Math.PI * 3.5; // ~1.75 turns
      const r = 0.08 + t * 0.95 * (0.3 + 0.7 * t); // accelerates outward
      // Arm width increases with distance
      const scatter = (Math.random() - 0.5) * (0.04 + t * 0.18);
      const angle = baseAngle + spiralAngle + scatter / (r + 0.05);

      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      // Slight vertical warp — arms twist in Z
      arr[idx++] = Math.sin(spiralAngle) * ZF * 0.3 + (Math.random() - 0.5) * ZF * 0.15;
    }

    // ── Bright core ──
    for (let i = 0; i < coreParticles; i++) {
      // Gaussian-like radial distribution near center
      const u1 = Math.random(), u2 = Math.random();
      const gauss = Math.sqrt(-2 * Math.log(u1 || 0.0001)) * Math.cos(2 * Math.PI * u2);
      const r = Math.abs(gauss) * 0.15;
      const angle = Math.random() * Math.PI * 2;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.2;
    }

    // ── Scattered halo ──
    for (let i = 0; i < haloParticles; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.random() * 0.5;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.8;
    }

    return arr;
  }

  // ─── Dragon (龙纹) ──────────────────────────────────────────────
  // Serpentine body with head cluster, spine ridge, and flame wisps
  _generateDragon() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;

    const bodyParticles  = Math.floor(total * 0.55);
    const headParticles  = Math.floor(total * 0.20);
    const spineParticles = Math.floor(total * 0.12);
    const wispParticles  = total - bodyParticles - headParticles - spineParticles;

    let idx = 0;
    const ZF = 0.22;

    // ── Serpentine body: parametric S-curve ──
    for (let i = 0; i < bodyParticles; i++) {
      const t = i / bodyParticles; // 0=tail, 1=head base
      // Sinuous curve with decreasing amplitude toward tail
      const waveAmp = 0.45 * t; // tail thinner, head wider
      const x = Math.sin(t * Math.PI * 2.8) * waveAmp + Math.cos(t * 5.3) * 0.12 * t;
      const y = t * 1.6 - 0.5; // rises from bottom-left to top-right
      // Body width: thicker in middle, tapering at ends
      const bodyWidth = 0.06 + Math.sin(t * Math.PI) * 0.10;
      const ox = (Math.random() - 0.5) * bodyWidth;
      const oy = (Math.random() - 0.5) * bodyWidth * 0.6;
      arr[idx++] = x + ox;
      arr[idx++] = y + oy;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.5;
    }

    // ── Head cluster (dense at the front) ──
    const headX = Math.sin(Math.PI * 2.8) * 0.45 + Math.cos(5.3) * 0.12;
    const headY = 1.6 - 0.5;
    for (let i = 0; i < headParticles; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.16;
      arr[idx++] = headX + Math.cos(angle) * r;
      arr[idx++] = headY + Math.sin(angle) * r * 0.7 + 0.06;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.4;
    }

    // ── Spine ridge (dorsal spikes along the body) ──
    for (let i = 0; i < spineParticles; i++) {
      const t = Math.random() * 0.95; // along body, excluding head
      const waveAmp = 0.45 * t;
      const bx = Math.sin(t * Math.PI * 2.8) * waveAmp + Math.cos(t * 5.3) * 0.12 * t;
      const by = t * 1.6 - 0.5;
      // Spine points away from body centerline
      const tanX = Math.cos(t * Math.PI * 2.8) * 2.8 * waveAmp + Math.sin(t * 5.3) * 0.12 * t;
      const tanY = 1.6;
      const spineLen = 0.04 + Math.random() * 0.12;
      const perpX = -tanY, perpY = tanX;
      const plen = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
      arr[idx++] = bx + (perpX / plen) * spineLen;
      arr[idx++] = by + (perpY / plen) * spineLen;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.4;
    }

    // ── Flame wisps around the perimeter ──
    for (let i = 0; i < wispParticles; i++) {
      const t = Math.random();
      const waveAmp = 0.45 * t;
      const bx = Math.sin(t * Math.PI * 2.8) * waveAmp + Math.cos(t * 5.3) * 0.12 * t;
      const by = t * 1.6 - 0.5;
      const angle = Math.random() * Math.PI * 2;
      const r = 0.08 + Math.random() * 0.18;
      arr[idx++] = bx + Math.cos(angle) * r;
      arr[idx++] = by + Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF;
    }

    return arr;
  }

  // ─── Pentagram (五芒星阵) ──────────────────────────────────────
  // Five-pointed star + outer circle + inner pentagon + vertex orbits
  _generatePentagram() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;

    const starParticles    = Math.floor(total * 0.35);
    const circleParticles  = Math.floor(total * 0.20);
    const pentagonParticles = Math.floor(total * 0.15);
    const orbitParticles   = Math.floor(total * 0.18);
    const fillParticles    = total - starParticles - circleParticles - pentagonParticles - orbitParticles;

    let idx = 0;
    const ZF = 0.16;

    // Star vertices: 5 points at angles 90°, 90+144=234°, etc (alternating)
    const starOuterR = 0.90;
    const starInnerR = 0.34;
    const starAngles = [];
    for (let v = 0; v < 10; v++) {
      const angle = -Math.PI / 2 + (v * Math.PI) / 5;
      starAngles.push({ angle, r: v % 2 === 0 ? starOuterR : starInnerR });
    }

    // ── Star edges ──
    for (let i = 0; i < starParticles; i++) {
      const edge = Math.floor(Math.random() * 10);
      const a = starAngles[edge];
      const b = starAngles[(edge + 1) % 10];
      const t = Math.random();
      const r = a.r + t * (b.r - a.r);
      // Interpolate angle with slight arc
      let angle = a.angle + t * ((b.angle - a.angle + Math.PI) % (Math.PI * 2) - Math.PI);
      if (b.angle < a.angle) angle = a.angle + t * (b.angle + Math.PI * 2 - a.angle);
      if (angle > Math.PI * 2) angle -= Math.PI * 2;
      // Add slight inward curve for realism
      const midT = 2 * t * (1 - t);
      const curveR = r * (1 - 0.12 * midT);
      arr[idx++] = Math.cos(angle) * curveR + (Math.random() - 0.5) * 0.018;
      arr[idx++] = Math.sin(angle) * curveR + (Math.random() - 0.5) * 0.018;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.5;
    }

    // ── Outer circle ──
    const circR = 0.93;
    for (let i = 0; i < circleParticles; i++) {
      const angle = (i / circleParticles) * Math.PI * 2;
      const r = circR + (Math.random() - 0.5) * 0.03;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.6;
    }

    // ── Inner pentagon ──
    const pentR = 0.40;
    for (let i = 0; i < pentagonParticles; i++) {
      const edge = Math.floor(Math.random() * 5);
      const t = Math.random();
      const a1 = -Math.PI / 2 + (edge * 2 * Math.PI) / 5;
      const a2 = -Math.PI / 2 + ((edge + 1) * 2 * Math.PI) / 5;
      const angle = a1 + t * (a2 - a1);
      const r = pentR + (Math.random() - 0.5) * 0.02;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.5;
    }

    // ── Orbiting dots at each vertex ──
    for (let i = 0; i < orbitParticles; i++) {
      const vertex = Math.floor(Math.random() * 5);
      const angle = -Math.PI / 2 + (vertex * 2 * Math.PI) / 5;
      const orbitR = 0.06 + Math.random() * 0.08;
      const orbitAngle = Math.random() * Math.PI * 2;
      const r = starOuterR + 0.06 + Math.cos(orbitAngle) * orbitR;
      arr[idx++] = Math.cos(angle) * r + Math.sin(orbitAngle) * orbitR * 0.3;
      arr[idx++] = Math.sin(angle) * r + Math.cos(orbitAngle) * orbitR * 0.3;
      arr[idx++] = (Math.random() - 0.5) * ZF * 0.4;
    }

    // ── Fill — scattered light inside the star ──
    for (let i = 0; i < fillParticles; i++) {
      const angle = Math.random() * Math.PI * 2;
      const maxR = 0.82;
      const r = Math.sqrt(Math.random()) * maxR;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * ZF;
    }

    return arr;
  }

  switchTemplate(name) {
    if (!TEMPLATES.includes(name)) return null;
    this.activeTemplate = name;
    return this.generate(name);
  }
}
