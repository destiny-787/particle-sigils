// js/TemplateRegistry.js
// Complex geometric sigils — dense, intricate, 3D depth.
// Each template distributes 5000 particles across multiple feature layers.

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

  // ═══════════════════════════════════════════════════════════════
  // Magic Circle (魔法阵) — 5 rings + hexagram + 12 spokes + runes
  // ═══════════════════════════════════════════════════════════════
  _generateMagicCircle() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;
    let idx = 0;
    const Z = 0.20;

    // Budget
    const ringPts    = Math.floor(total * 0.30);
    const hexPts     = Math.floor(total * 0.20);
    const spokePts   = Math.floor(total * 0.15);
    const runePts    = Math.floor(total * 0.12);
    const innerPts   = Math.floor(total * 0.10);
    const sparklePts = total - ringPts - hexPts - spokePts - runePts - innerPts;

    // ── 5 concentric rings with increasing detail ──
    const rings = [
      { r: 0.94, w: 0.020, n: Math.floor(ringPts * 0.28) },
      { r: 0.80, w: 0.025, n: Math.floor(ringPts * 0.24) },
      { r: 0.62, w: 0.018, n: Math.floor(ringPts * 0.20) },
      { r: 0.42, w: 0.022, n: Math.floor(ringPts * 0.16) },
      { r: 0.18, w: 0.015, n: ringPts - Math.floor(ringPts * 0.88) },
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.n; i++) {
        const angle = (i / ring.n) * Math.PI * 2 + (Math.random() - 0.5) * 0.015;
        const r = ring.r + (Math.random() - 0.5) * ring.w;
        arr[idx++] = Math.cos(angle) * r;
        arr[idx++] = Math.sin(angle) * r;
        arr[idx++] = (Math.random() - 0.5) * Z * 0.4;
      }
    }

    // ── Hexagram — interlocking triangles with cross-lines ──
    const hexR = 0.88;
    // Outer triangle (up)
    const tri1Pts = Math.floor(hexPts * 0.40);
    for (let i = 0; i < tri1Pts; i++) {
      const seg = Math.floor(Math.random() * 3);
      const t = Math.random();
      const a1 = seg * Math.PI * 2 / 3 + Math.PI / 6;
      const a2 = ((seg + 1) % 3) * Math.PI * 2 / 3 + Math.PI / 6;
      const x = lerp(Math.cos(a1), Math.cos(a2), t) * hexR;
      const y = lerp(Math.sin(a1), Math.sin(a2), t) * hexR;
      arr[idx++] = x + (Math.random() - 0.5) * 0.015;
      arr[idx++] = y + (Math.random() - 0.5) * 0.015;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.3;
    }
    // Inner triangle (down)
    const tri2Pts = Math.floor(hexPts * 0.35);
    for (let i = 0; i < tri2Pts; i++) {
      const seg = Math.floor(Math.random() * 3);
      const t = Math.random();
      const a1 = seg * Math.PI * 2 / 3 - Math.PI / 6;
      const a2 = ((seg + 1) % 3) * Math.PI * 2 / 3 - Math.PI / 6;
      const x = lerp(Math.cos(a1), Math.cos(a2), t) * hexR;
      const y = lerp(Math.sin(a1), Math.sin(a2), t) * hexR;
      arr[idx++] = x + (Math.random() - 0.5) * 0.015;
      arr[idx++] = y + (Math.random() - 0.5) * 0.015;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.5;
    }
    // Cross-connections between triangle vertices
    const crossPts = hexPts - tri1Pts - tri2Pts;
    const vertices = [0, 1, 2, 3, 4, 5].map(i => {
      const a = i * Math.PI / 3;
      return [Math.cos(a) * hexR, Math.sin(a) * hexR];
    });
    for (let i = 0; i < crossPts; i++) {
      const vi = Math.floor(Math.random() * 6);
      const vj = (vi + 2 + Math.floor(Math.random() * 3)) % 6;
      const t = Math.random();
      const x = lerp(vertices[vi][0], vertices[vj][0], t);
      const y = lerp(vertices[vi][1], vertices[vj][1], t);
      arr[idx++] = x + (Math.random() - 0.5) * 0.012;
      arr[idx++] = y + (Math.random() - 0.5) * 0.012;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.45;
    }

    // ── 12 radial spokes with branching ──
    for (let i = 0; i < spokePts; i++) {
      const spoke = i % 12;
      const angle = (spoke / 12) * Math.PI * 2;
      const t = Math.random();
      const r = t * 0.90;
      // Branches near outer ring
      const branch = t > 0.7 ? (Math.random() - 0.5) * 0.15 * (t - 0.7) : 0;
      const fa = angle + branch;
      arr[idx++] = Math.cos(fa) * r;
      arr[idx++] = Math.sin(fa) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.3;
    }

    // ── Rune symbols — small arcs and dots at ring intersections ──
    for (let i = 0; i < runePts; i++) {
      const spoke = Math.floor(Math.random() * 12);
      const baseAngle = (spoke / 12) * Math.PI * 2;
      // Place at ring 2 or 3 radius
      const r = (Math.random() < 0.5 ? 0.62 : 0.80) + (Math.random() - 0.5) * 0.06;
      // Small arc segment
      const arcAngle = baseAngle + (Math.random() - 0.5) * 0.3;
      arr[idx++] = Math.cos(arcAngle) * r;
      arr[idx++] = Math.sin(arcAngle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.6;
    }

    // ── Inner core — nested geometry ──
    for (let i = 0; i < innerPts; i++) {
      const angle = Math.random() * Math.PI * 2;
      let r;
      const choice = Math.random();
      if (choice < 0.35) {
        r = Math.random() * 0.08; // center point
      } else if (choice < 0.65) {
        // tiny inner triangle
        const a = Math.floor(Math.random() * 3) * Math.PI * 2 / 3;
        r = 0.10;
        arr[idx++] = Math.cos(a) * r + (Math.random() - 0.5) * 0.02;
        arr[idx++] = Math.sin(a) * r + (Math.random() - 0.5) * 0.02;
        arr[idx++] = (Math.random() - 0.5) * Z * 0.2;
        continue;
      } else {
        r = 0.12 + Math.random() * 0.10;
      }
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.25;
    }

    // ── Sparkles — scattered around all rings ──
    for (let i = 0; i < sparklePts; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 0.88 + Math.random() * 0.15;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z;
    }

    return arr;
  }

  // ═══════════════════════════════════════════════════════════════
  // Mandala (曼陀罗) — 12-fold symmetry, 6 ring layers, dense petals
  // ═══════════════════════════════════════════════════════════════
  _generateMandala() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;
    let idx = 0;
    const folds = 12;
    const Z = 0.22;

    const ringPts   = Math.floor(total * 0.25);
    const petalPts  = Math.floor(total * 0.32);
    const filigreePts = Math.floor(total * 0.18);
    const dotPts    = Math.floor(total * 0.12);
    const corePts   = Math.floor(total * 0.08);
    const auraPts   = total - ringPts - petalPts - filigreePts - dotPts - corePts;

    // ── 6 scalloped concentric rings ──
    const ringRadii = [0.22, 0.38, 0.55, 0.68, 0.82, 0.93];
    const ringWeights = [0.12, 0.15, 0.18, 0.20, 0.20, 0.15];
    let rAcc = 0;
    for (let ri = 0; ri < ringRadii.length; ri++) {
      const n = Math.floor(ringPts * ringWeights[ri]);
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2;
        const scallop = 1 + 0.05 * Math.cos(folds * angle + ri * 0.4);
        const r = ringRadii[ri] * scallop + (Math.random() - 0.5) * 0.018;
        arr[idx++] = Math.cos(angle) * r;
        arr[idx++] = Math.sin(angle) * r;
        arr[idx++] = (Math.random() - 0.5) * Z * (0.3 + ri * 0.1);
      }
      rAcc += n;
    }

    // ── Layered petals between each ring pair ──
    for (let i = 0; i < petalPts; i++) {
      const fold = Math.floor(Math.random() * folds);
      const baseAngle = (fold / folds) * Math.PI * 2;
      const layer = Math.floor(Math.random() * 4); // which inter-ring gap
      const baseR = [0.24, 0.40, 0.57, 0.70][layer];
      const tipR  = [0.36, 0.53, 0.66, 0.80][layer];
      const t = Math.random();
      const r = baseR + t * (tipR - baseR);
      // Petal width: wider at base, narrower at tip
      const spread = (Math.random() - 0.5) * (0.22 * (1 - t * 0.7));
      const finalAngle = baseAngle + spread / (r + 0.1);
      arr[idx++] = Math.cos(finalAngle) * r;
      arr[idx++] = Math.sin(finalAngle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * (0.4 + layer * 0.15);
    }

    // ── Filigree — diamond shapes between petals ──
    for (let i = 0; i < filigreePts; i++) {
      const fold = Math.floor(Math.random() * folds);
      // Position between two adjacent petals
      const baseAngle = ((fold + 0.5) / folds) * Math.PI * 2;
      const r = 0.35 + Math.random() * 0.50;
      const scatter = (Math.random() - 0.5) * 0.12;
      arr[idx++] = Math.cos(baseAngle + scatter) * r;
      arr[idx++] = Math.sin(baseAngle + scatter) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.7;
    }

    // ── Dot clusters at symmetry points ──
    for (let i = 0; i < dotPts; i++) {
      const fold = Math.floor(Math.random() * folds);
      const angle = (fold / folds) * Math.PI * 2;
      const r = [0.38, 0.55, 0.82, 0.93][Math.floor(Math.random() * 4)];
      const spread = (Math.random() - 0.5) * 0.05;
      arr[idx++] = Math.cos(angle + spread) * (r + (Math.random() - 0.5) * 0.03);
      arr[idx++] = Math.sin(angle + spread) * (r + (Math.random() - 0.5) * 0.03);
      arr[idx++] = (Math.random() - 0.5) * Z * 0.3;
    }

    // ── Dense core with tiny inner mandala ──
    for (let i = 0; i < corePts; i++) {
      const angle = Math.random() * Math.PI * 2;
      // Inner 6-fold star
      const starEffect = Math.abs(Math.cos(6 * angle));
      const r = (0.03 + Math.random() * 0.18) * (0.3 + 0.7 * starEffect);
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.2;
    }

    // ── Aura — faint outer glow ──
    for (let i = 0; i < auraPts; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 0.90 + Math.random() * 0.20;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 1.2;
    }

    return arr;
  }

  // ═══════════════════════════════════════════════════════════════
  // Spiral Galaxy (星系) — 6 arms, core bar, clusters, dark matter halo
  // ═══════════════════════════════════════════════════════════════
  _generateGalaxy() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;
    let idx = 0;
    const arms = 6;
    const Z = 0.25;

    const armPts     = Math.floor(total * 0.45);
    const corePts    = Math.floor(total * 0.18);
    const barPts     = Math.floor(total * 0.10);
    const clusterPts = Math.floor(total * 0.12);
    const haloPts    = total - armPts - corePts - barPts - clusterPts;

    // ── 6 logarithmic spiral arms ──
    for (let i = 0; i < armPts; i++) {
      const arm = i % arms;
      const baseAngle = (arm / arms) * Math.PI * 2;
      const t = Math.random();
      const spiralAngle = t * Math.PI * 3.2;
      // r grows faster at the end for arm flaring
      const r = 0.05 + t * 1.02 * (0.25 + 0.75 * t);
      const scatter = (Math.random() - 0.5) * (0.03 + t * 0.25);
      const angle = baseAngle + spiralAngle + scatter / (r + 0.04);

      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      // Arms twist above/below the plane
      const zTwist = Math.sin(spiralAngle * 0.7) * Z * 0.4 + (Math.random() - 0.5) * Z * 0.15;
      arr[idx++] = zTwist;
    }

    // ── Bright core — Gaussian + tight spiral ──
    for (let i = 0; i < corePts; i++) {
      const u1 = Math.random(), u2 = Math.random();
      const gauss = Math.sqrt(-2 * Math.log(u1 || 0.0001)) * Math.cos(2 * Math.PI * u2);
      const r = Math.abs(gauss) * 0.12;
      const angle = Math.random() * Math.PI * 2;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.15;
    }

    // ── Central bar — elongated core structure ──
    for (let i = 0; i < barPts; i++) {
      const x = (Math.random() - 0.5) * 0.35;
      const y = (Math.random() - 0.5) * 0.08;
      const angle = Math.random() * Math.PI * 2;
      const r = 0.01 + Math.random() * 0.04;
      arr[idx++] = x + Math.cos(angle) * r;
      arr[idx++] = y + Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.12;
    }

    // ── Star clusters — dense knots along arms ──
    for (let i = 0; i < clusterPts; i++) {
      const arm = Math.floor(Math.random() * arms);
      const baseAngle = (arm / arms) * Math.PI * 2;
      const t = 0.3 + Math.random() * 0.6; // mid-to-outer arm
      const spiralAngle = t * Math.PI * 3.2;
      const r = 0.05 + t * 1.02 * (0.25 + 0.75 * t);
      const ca = baseAngle + spiralAngle;
      // Cluster scatter
      const cr = (Math.random() - 0.5) * 0.08;
      const ct = Math.random() * Math.PI * 2;
      arr[idx++] = Math.cos(ca) * r + Math.cos(ct) * cr;
      arr[idx++] = Math.sin(ca) * r + Math.sin(ct) * cr;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.2;
    }

    // ── Halo — scattered spherical envelope ──
    for (let i = 0; i < haloPts; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 0.6 + Math.random() * 0.5;
      arr[idx++] = Math.sin(phi) * Math.cos(theta) * r;
      arr[idx++] = Math.sin(phi) * Math.sin(theta) * r;
      arr[idx++] = Math.cos(phi) * r * 0.4;
    }

    return arr;
  }

  // ═══════════════════════════════════════════════════════════════
  // Dragon (龙纹) — detailed serpent + head + horns + fire breath
  // ═══════════════════════════════════════════════════════════════
  _generateDragon() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;
    let idx = 0;
    const Z = 0.25;

    const bodyPts   = Math.floor(total * 0.42);
    const headPts   = Math.floor(total * 0.18);
    const hornPts   = Math.floor(total * 0.08);
    const ridgePts  = Math.floor(total * 0.12);
    const firePts   = Math.floor(total * 0.10);
    const scalePts  = total - bodyPts - headPts - hornPts - ridgePts - firePts;

    // ── Body: multi-frequency serpentine curve ──
    for (let i = 0; i < bodyPts; i++) {
      const t = i / bodyPts;
      // Complex curve with 3 frequency components
      const wave = Math.sin(t * Math.PI * 2.5) * 0.35 * t
                 + Math.cos(t * 5.0) * 0.10 * t
                 + Math.sin(t * 8.3) * 0.05 * t * t;
      const x = wave;
      const y = t * 1.5 - 0.45;
      // Body thickness: thicker in middle
      const thickness = 0.04 + Math.sin(t * Math.PI) * 0.09;
      const ox = (Math.random() - 0.5) * thickness;
      const oy = (Math.random() - 0.5) * thickness * 0.55;
      arr[idx++] = x + ox;
      arr[idx++] = y + oy;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.5;
    }

    // ── Head — dense cluster at front ──
    const headX = Math.sin(Math.PI * 2.5) * 0.35 + Math.cos(5.0) * 0.10 + Math.sin(8.3) * 0.05;
    const headY = 1.5 - 0.45;
    for (let i = 0; i < headPts; i++) {
      const angle = Math.random() * Math.PI * 2;
      // Elongated head shape
      const rx = 0.16, ry = 0.10;
      const ex = Math.cos(angle) * rx;
      const ey = Math.sin(angle) * ry;
      // Tilt head forward
      const tilt = -0.3;
      arr[idx++] = headX + ex * Math.cos(tilt) - ey * Math.sin(tilt);
      arr[idx++] = headY + ex * Math.sin(tilt) + ey * Math.cos(tilt) + 0.05;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.4;
    }

    // ── Horns — branching upward from head ──
    for (let i = 0; i < hornPts; i++) {
      const side = Math.random() < 0.5 ? 1 : -1;
      const t = Math.random();
      // Curved horns
      const hornBaseX = headX + side * 0.08;
      const hornBaseY = headY + 0.08;
      const hornLen = 0.18;
      const curve = side * t * 0.08 + Math.sin(t * 1.8) * side * 0.05;
      arr[idx++] = hornBaseX + curve + (Math.random() - 0.5) * 0.03;
      arr[idx++] = hornBaseY + t * hornLen + (Math.random() - 0.5) * 0.03;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.4;
    }

    // ── Dorsal ridge — spines along the body ──
    for (let i = 0; i < ridgePts; i++) {
      const t = Math.random() * 0.92;
      const wave = Math.sin(t * Math.PI * 2.5) * 0.35 * t
                 + Math.cos(t * 5.0) * 0.10 * t
                 + Math.sin(t * 8.3) * 0.05 * t * t;
      const bx = wave;
      const by = t * 1.5 - 0.45;
      const side = Math.random() < 0.5 ? 1 : -1;
      const spineLen = 0.03 + Math.random() * 0.10;
      // Spine points roughly perpendicular to body
      const tx = Math.cos(t * Math.PI * 2.5) * 2.5 * 0.35 * t;
      const ty = 1.5;
      const plen = Math.sqrt(tx * tx + ty * ty) || 1;
      arr[idx++] = bx + (-ty / plen) * spineLen * side;
      arr[idx++] = by + (tx / plen) * spineLen * 0.6;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.35;
    }

    // ── Fire breath — streaming from mouth ──
    const mouthX = headX + 0.10;
    const mouthY = headY - 0.02;
    for (let i = 0; i < firePts; i++) {
      const t = Math.random();
      const spread = (Math.random() - 0.5) * 0.15 * (1 + t);
      const angle = -0.2 + spread;
      const r = t * 0.30;
      arr[idx++] = mouthX + Math.cos(angle) * r + (Math.random() - 0.5) * 0.03;
      arr[idx++] = mouthY + Math.sin(angle) * r + (Math.random() - 0.5) * 0.03;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.8;
    }

    // ── Scales — textured surface on body ──
    for (let i = 0; i < scalePts; i++) {
      const t = Math.random() * 0.90;
      const wave = Math.sin(t * Math.PI * 2.5) * 0.35 * t
                 + Math.cos(t * 5.0) * 0.10 * t
                 + Math.sin(t * 8.3) * 0.05 * t * t;
      const bx = wave;
      const by = t * 1.5 - 0.45;
      // Small offsets from body surface
      const angle = Math.random() * Math.PI * 2;
      const r = 0.02 + Math.random() * 0.06;
      arr[idx++] = bx + Math.cos(angle) * r;
      arr[idx++] = by + Math.sin(angle) * r * 0.5;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.5;
    }

    return arr;
  }

  // ═══════════════════════════════════════════════════════════════
  // Pentagram (五芒星阵) — double star, circles, sigils, orbitals
  // ═══════════════════════════════════════════════════════════════
  _generatePentagram() {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    const total = PARTICLE_COUNT;
    let idx = 0;
    const Z = 0.18;

    const outerR = 0.92;
    const innerR = 0.35;

    // Precompute star vertices
    const starVerts = [];
    for (let v = 0; v < 10; v++) {
      const angle = -Math.PI / 2 + v * Math.PI / 5;
      starVerts.push({ angle, r: v % 2 === 0 ? outerR : innerR });
    }

    const starPts    = Math.floor(total * 0.28);
    const circlePts  = Math.floor(total * 0.16);
    const innerStarPts = Math.floor(total * 0.14);
    const pentaPts   = Math.floor(total * 0.12);
    const orbitPts   = Math.floor(total * 0.12);
    const sigilPts   = Math.floor(total * 0.08);
    const fillPts    = total - starPts - circlePts - innerStarPts - pentaPts - orbitPts - sigilPts;

    // ── Outer star — thick edges with glow ──
    for (let i = 0; i < starPts; i++) {
      const edge = Math.floor(Math.random() * 10);
      const a = starVerts[edge];
      const b = starVerts[(edge + 1) % 10];
      const t = Math.random();
      const r = a.r + t * (b.r - a.r);
      let angle = a.angle;
      if (b.angle < a.angle) {
        angle += t * (b.angle + Math.PI * 2 - a.angle);
      } else {
        angle += t * (b.angle - a.angle);
      }
      // Slight inward curve
      const curve = 1 - 0.10 * (2 * t * (1 - t));
      const rr = r * curve;
      arr[idx++] = Math.cos(angle) * rr + (Math.random() - 0.5) * 0.015;
      arr[idx++] = Math.sin(angle) * rr + (Math.random() - 0.5) * 0.015;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.35;
    }

    // ── Outer circle — dotted/dashed for occult feel ──
    const segments = 36;
    const segPts = Math.floor(circlePts / segments);
    const circR = 0.95;
    for (let s = 0; s < segments; s++) {
      const baseAngle = (s / segments) * Math.PI * 2;
      for (let j = 0; j < segPts; j++) {
        const angle = baseAngle + (Math.random() - 0.5) * 0.06;
        const r = circR + (Math.random() - 0.5) * 0.025;
        arr[idx++] = Math.cos(angle) * r;
        arr[idx++] = Math.sin(angle) * r;
        arr[idx++] = (Math.random() - 0.5) * Z * 0.5;
      }
    }
    // Remaining circle particles as continuous arc
    const contPts = circlePts - segments * segPts;
    for (let i = 0; i < contPts; i++) {
      const angle = (i / contPts) * Math.PI * 2;
      const r = circR + (Math.random() - 0.5) * 0.02;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.5;
    }

    // ── Inner inverted star (smaller, at 0.55) ──
    const iOuterR = 0.58;
    const iInnerR = 0.22;
    const iVerts = [];
    for (let v = 0; v < 10; v++) {
      const angle = -Math.PI / 2 + Math.PI / 5 + v * Math.PI / 5;
      iVerts.push({ angle, r: v % 2 === 0 ? iOuterR : iInnerR });
    }
    for (let i = 0; i < innerStarPts; i++) {
      const edge = Math.floor(Math.random() * 10);
      const a = iVerts[edge];
      const b = iVerts[(edge + 1) % 10];
      const t = Math.random();
      const r = a.r + t * (b.r - a.r);
      let angle = a.angle + t * ((b.angle - a.angle + Math.PI * 2) % (Math.PI * 2));
      if (angle > Math.PI * 2) angle -= Math.PI * 2;
      arr[idx++] = Math.cos(angle) * r + (Math.random() - 0.5) * 0.012;
      arr[idx++] = Math.sin(angle) * r + (Math.random() - 0.5) * 0.012;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.6;
    }

    // ── Inner pentagon ──
    const pentR = 0.42;
    for (let i = 0; i < pentaPts; i++) {
      const edge = Math.floor(Math.random() * 5);
      const t = Math.random();
      const a1 = -Math.PI / 2 + edge * Math.PI * 2 / 5;
      const a2 = -Math.PI / 2 + ((edge + 1) % 5) * Math.PI * 2 / 5;
      const angle = a1 + t * (a2 - a1);
      const r = pentR + (Math.random() - 0.5) * 0.02;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.5;
    }

    // ── Orbiting particles at each star vertex ──
    for (let i = 0; i < orbitPts; i++) {
      const vertex = Math.floor(Math.random() * 5);
      const angle = -Math.PI / 2 + vertex * Math.PI * 2 / 5;
      const orbitR = 0.04 + Math.random() * 0.10;
      const orbitAngle = Math.random() * Math.PI * 2;
      const cr = outerR + 0.07;
      const cx = Math.cos(angle) * cr;
      const cy = Math.sin(angle) * cr;
      arr[idx++] = cx + Math.cos(orbitAngle) * orbitR;
      arr[idx++] = cy + Math.sin(orbitAngle) * orbitR;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.4;
    }

    // ── Sigil marks — small shapes at mid-radius ──
    for (let i = 0; i < sigilPts; i++) {
      const spoke = Math.floor(Math.random() * 5);
      const angle = -Math.PI / 2 + (spoke + 0.5) * Math.PI * 2 / 5;
      const r = 0.65 + (Math.random() - 0.5) * 0.10;
      // Small diamond clusters
      const ds = (Math.random() - 0.5) * 0.08;
      arr[idx++] = Math.cos(angle) * r + Math.cos(angle + Math.PI / 2) * ds;
      arr[idx++] = Math.sin(angle) * r + Math.sin(angle + Math.PI / 2) * ds;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.5;
    }

    // ── Fill — interior light ──
    for (let i = 0; i < fillPts; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.85;
      arr[idx++] = Math.cos(angle) * r;
      arr[idx++] = Math.sin(angle) * r;
      arr[idx++] = (Math.random() - 0.5) * Z * 0.9;
    }

    return arr;
  }

  switchTemplate(name) {
    if (!TEMPLATES.includes(name)) return null;
    this.activeTemplate = name;
    return this.generate(name);
  }
}

function lerp(a, b, t) { return a + (b - a) * t; }
