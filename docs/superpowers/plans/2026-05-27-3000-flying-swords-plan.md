# 三千飞剑 · 手势御剑系统 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将现有 3D 粒子手势系统改造为 3000 把红色粒子剑，四种手势控制球体/散开/流星/蛇形形态。

**Architecture:** 新建 SwordArmy.js 负责剑群位置生成（四种形态），重写 ParticleEngine.js 支持 60000 粒子+拖尾残影+形态插值+雾效，修改 GestureDetector.js 加入下挥检测和状态机，简化 ControlPanel 为状态指示器，main.js 编排状态流转。

**Tech Stack:** Vite + Three.js + MediaPipe Hands，纯 JS ES Modules

---

### Task 1: SwordArmy.js — 剑形生成器

**Files:**
- Create: `js/SwordArmy.js`

- [ ] **Step 1: 创建 SwordArmy 类骨架**

```js
// js/SwordArmy.js
const SWORD_COUNT = 3000;
const PARTICLES_PER_SWORD = 20;
const TOTAL_PARTICLES = SWORD_COUNT * PARTICLES_PER_SWORD; // 60000

export const MODES = ['BALL', 'SCATTER', 'METEOR', 'SNAKE'];

/**
 * SwordArmy — 生成 3000 把剑在四种形态下的粒子位置。
 * 每把剑 = 20 粒子排列成小剑轮廓。
 * 返回的 positions 数组长度为 TOTAL_PARTICLES * 3。
 */
export class SwordArmy {
  constructor() {
    // 当前目标形态
    this.activeMode = 'BALL';
    // 每把剑的中心坐标和朝向 (3000 条记录)
    this.swordCenters = new Float32Array(SWORD_COUNT * 3);
    this.swordDirs = new Float32Array(SWORD_COUNT * 3); // 剑尖朝向
    // 预生成的各形态剑中心（用于插值）
    this._modeCenters = {};
    this._modeDirs = {};
    // 蛇形参数
    this.snakeTarget = { x: 0, y: 0 };
  }

  /**
   * 获取当前形态的完整粒子位置 (60000 粒子)
   * 形态间插值在 ParticleEngine 中完成
   */
  getPositions(mode) {
    // 为 3000 把剑生成 60000 粒子坐标
    const positions = new Float32Array(TOTAL_PARTICLES * 3);
    const centers = this._ensureModeCache(mode);
    const dirs = this._modeDirs[mode];

    for (let s = 0; s < SWORD_COUNT; s++) {
      const cx = centers[s * 3];
      const cy = centers[s * 3 + 1];
      const cz = centers[s * 3 + 2];
      const dx = dirs[s * 3];
      const dy = dirs[s * 3 + 1];
      const dz = dirs[s * 3 + 2];

      // 剑的局部坐标系：剑尖方向 = (dx,dy,dz)，剑身沿此方向
      // 垂直于剑尖的任意向量（用于剑格宽度）
      const perpX = -dy;
      const perpY = dx;
      const perpZ = 0;
      const perpLen = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
      const px = perpX / perpLen;
      const py = perpY / perpLen;

      const base = s * PARTICLES_PER_SWORD * 3;

      // 剑尖 (1 particle)
      positions[base] = cx + dx * 0.15;
      positions[base + 1] = cy + dy * 0.15;
      positions[base + 2] = cz + dz * 0.15;

      // 剑身 (10 particles, 从尖到格均匀分布)
      for (let j = 1; j <= 10; j++) {
        const t = 1 - j / 11; // 1=toward tip, 0=toward guard
        const offset = t * 0.15;
        const idx = base + j * 3;
        positions[idx] = cx + dx * offset;
        positions[idx + 1] = cy + dy * offset;
        positions[idx + 2] = cz + dz * offset;
      }

      // 剑格/护手 (2 particles, 横向展开)
      const gBase = base + 11 * 3;
      positions[gBase] = cx + px * 0.015;
      positions[gBase + 1] = cy + py * 0.015;
      positions[gBase + 2] = cz;
      positions[gBase + 3] = cx - px * 0.015;
      positions[gBase + 4] = cy - py * 0.015;
      positions[gBase + 5] = cz;

      // 剑柄 (6 particles, 向后延伸)
      for (let j = 0; j < 6; j++) {
        const t = -(j + 1) / 6 * 0.08;
        const idx = base + (13 + j) * 3;
        positions[idx] = cx + dx * t;
        positions[idx + 1] = cy + dy * t;
        positions[idx + 2] = cz + dz * t;
      }
    }
    return positions;
  }

  /**
   * 确保某形态的缓存已生成
   */
  _ensureModeCache(mode) {
    if (this._modeCenters[mode]) return this._modeCenters[mode];

    const centers = new Float32Array(SWORD_COUNT * 3);
    const dirs = new Float32Array(SWORD_COUNT * 3);

    switch (mode) {
      case 'BALL':    this._genBall(centers, dirs); break;
      case 'SCATTER': this._genScatter(centers, dirs); break;
      case 'METEOR':  this._genMeteor(centers, dirs); break;
      case 'SNAKE':   this._genSnake(centers, dirs); break;
    }

    this._modeCenters[mode] = centers;
    this._modeDirs[mode] = dirs;
    return centers;
  }

  /**
   * BALL — 球壳分布 (Fibonacci sphere), 半径 1.5
   * 剑尖朝外（径向）
   */
  _genBall(centers, dirs) {
    const R = 1.5;
    const phi = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < SWORD_COUNT; i++) {
      const y = 1 - (i / (SWORD_COUNT - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi * i;

      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;

      // 加微小随机偏移让球面不完美
      const jitter = 0.02;
      const rx = x * R + (Math.random() - 0.5) * jitter;
      const ry = y * R + (Math.random() - 0.5) * jitter;
      const rz = z * R + (Math.random() - 0.5) * jitter;

      centers[i * 3] = rx;
      centers[i * 3 + 1] = ry;
      centers[i * 3 + 2] = rz;

      // 剑尖朝外 = 归一化位置向量
      const len = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
      dirs[i * 3] = rx / len;
      dirs[i * 3 + 1] = ry / len;
      dirs[i * 3 + 2] = rz / len;
    }
  }

  /**
   * SCATTER — 大球壳, 半径 3.5, 所有剑静止
   * 剑尖朝外
   */
  _genScatter(centers, dirs) {
    const R = 3.5;
    const phi = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < SWORD_COUNT; i++) {
      const y = 1 - (i / (SWORD_COUNT - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi * i;

      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;

      // 更大的随机偏移
      const jitter = 0.15;
      const rx = x * R + (Math.random() - 0.5) * jitter * R;
      const ry = y * R + (Math.random() - 0.5) * jitter * R;
      const rz = z * R + (Math.random() - 0.5) * jitter * R;

      centers[i * 3] = rx;
      centers[i * 3 + 1] = ry;
      centers[i * 3 + 2] = rz;

      const len = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
      dirs[i * 3] = rx / len;
      dirs[i * 3 + 1] = ry / len;
      dirs[i * 3 + 2] = rz / len;
    }
  }

  /**
   * METEOR — 锥形分布 (上宽下窄), 剑尖朝下
   */
  _genMeteor(centers, dirs) {
    for (let i = 0; i < SWORD_COUNT; i++) {
      // 锥形：顶部宽 2.0, 底部收窄到 0.2, 高度 4.0
      const y = 2.0 - (i / (SWORD_COUNT - 1)) * 4.0; // 2 → -2
      const coneRadius = 0.2 + (1 - (y + 2) / 4) * 2.0;
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * coneRadius;

      const rx = Math.cos(angle) * r;
      const rz = Math.sin(angle) * r;

      centers[i * 3] = rx;
      centers[i * 3 + 1] = y;
      centers[i * 3 + 2] = rz;

      // 剑尖朝下
      dirs[i * 3] = 0;
      dirs[i * 3 + 1] = -1;
      dirs[i * 3 + 2] = 0;
    }
  }

  /**
   * SNAKE — 正弦波蛇形曲线
   * 3D 曲线: x = sin(y*3)*0.4, y 从 tail 到 head, z = cos(y*3)*0.2
   */
  _genSnake(centers, dirs) {
    const snakeLen = 3.0;

    for (let i = 0; i < SWORD_COUNT; i++) {
      // 沿蛇身均匀分布，从尾到头
      const t = i / (SWORD_COUNT - 1); // 0=尾, 1=头
      const sy = -snakeLen / 2 + t * snakeLen;

      // 正弦波曲线
      const phase = t * Math.PI * 2.5;
      const sx = Math.sin(phase) * 0.4;
      const sz = Math.cos(phase) * 0.2;

      centers[i * 3] = sx;
      centers[i * 3 + 1] = sy;
      centers[i * 3 + 2] = sz;

      // 剑尖方向 = 曲线切线（向前）
      const dt = 0.01;
      const nextPhase = (t + dt) * Math.PI * 2.5;
      const nx = Math.sin(nextPhase) * 0.4;
      const nz = Math.cos(nextPhase) * 0.2;
      const dx = nx - sx;
      const dy = snakeLen * dt;
      const dz_t = nz - sz;
      const tLen = Math.sqrt(dx * dx + dy * dy + dz_t * dz_t) || 1;

      dirs[i * 3] = dx / tLen;
      dirs[i * 3 + 1] = dy / tLen;
      dirs[i * 3 + 2] = dz_t / tLen;
    }
  }

  /**
   * 更新蛇形方向（蛇头朝向跟随手指）
   */
  updateSnakeDirection(dx, dy) {
    this.snakeTarget.x += (dx - this.snakeTarget.x) * 0.1;
    this.snakeTarget.y += (dy - this.snakeTarget.y) * 0.1;
  }

  /**
   * 获取两形态的中心插值 (0=from, 1=to)
   */
  getInterpolatedCenters(fromMode, toMode, t) {
    const fromCenters = this._ensureModeCache(fromMode);
    const toCenters = this._ensureModeCache(toMode);
    const result = new Float32Array(SWORD_COUNT * 3);

    // easeInOutCubic
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    for (let i = 0; i < SWORD_COUNT * 3; i++) {
      result[i] = fromCenters[i] + (toCenters[i] - fromCenters[i]) * ease;
    }
    return result;
  }

  /**
   * 获取两形态的方向插值
   */
  getInterpolatedDirs(fromMode, toMode, t) {
    const fromDirs = this._modeDirs[fromMode];
    const toDirs = this._modeDirs[toMode];
    const result = new Float32Array(SWORD_COUNT * 3);

    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    for (let i = 0; i < SWORD_COUNT * 3; i++) {
      result[i] = fromDirs[i] + (toDirs[i] - fromDirs[i]) * ease;
      // 重新归一化方向
    }
    return result;
  }
}
```

- [ ] **Step 2: 验证 SwordArmy 数据结构**

```bash
# 在浏览器控制台测试
import { SwordArmy } from './js/SwordArmy.js';
const sa = new SwordArmy();
console.log(sa.getPositions('BALL').length);  // 180000 (60000*3)
console.log(sa.getPositions('SCATTER').length); // 180000
```

- [ ] **Step 3: Commit**

```bash
git add js/SwordArmy.js
git commit -m "feat: add SwordArmy — 3000 swords in 4 formation modes"
```

---

### Task 2: ParticleEngine.js — 高粒子数引擎重写

**Files:**
- Modify: `js/ParticleEngine.js` — 完全重写

- [ ] **Step 1: 重写 ParticleEngine 类**

```js
// js/ParticleEngine.js
import * as THREE from 'three';

const TOTAL_PARTICLES = 60000;    // 3000 swords × 20 particles
const TRAIL_FRAMES = 4;           // 正常拖尾帧数
const TRAIL_FRAMES_METEOR = 8;    // 流星拖尾帧数
const TRANSITION_MS = 2000;       // 形态过渡时长

export class ParticleEngine {
  constructor(container) {
    this.container = container;

    // 当前和目标形态
    this.currentMode = 'BALL';
    this.targetMode = 'BALL';
    this.transitionStart = 0;
    this.isTransitioning = false;
    this.prevModeCenters = null;
    this.prevModeDirs = null;

    // 基础位置（每形态由 SwordArmy 提供）
    this.basePositions = new Float32Array(TOTAL_PARTICLES * 3);
    this.currentPositions = new Float32Array(TOTAL_PARTICLES * 3);

    // 拖尾历史（环形缓冲区）
    this._trailHistory = [];
    this._trailPtr = 0;
    this._maxTrailFrames = TRAIL_FRAMES;

    // 流星偏移
    this.meteorOffsetY = 0;

    // 球体自转角度
    this.ballRotation = 0;

    this._initScene();
    this._initParticles();
    this._initTrails();

    this._boundResize = () => this._onResize();
    window.addEventListener('resize', this._boundResize);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#000000');
    this.scene.fog = new THREE.Fog('#000000', 3, 12);

    this.camera = new THREE.PerspectiveCamera(
      60,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      100
    );
    this.camera.position.z = 5;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);
  }

  _initParticles() {
    const geometry = new THREE.BufferGeometry();

    // 初始化为随机球体位置
    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 1.0;
      this.basePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      this.basePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      this.basePositions[i * 3 + 2] = r * Math.cos(phi);
      this.currentPositions[i * 3] = this.basePositions[i * 3];
      this.currentPositions[i * 3 + 1] = this.basePositions[i * 3 + 1];
      this.currentPositions[i * 3 + 2] = this.basePositions[i * 3 + 2];
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(this.currentPositions, 3));

    // 顶点颜色 — 红色渐变
    const colors = new Float32Array(TOTAL_PARTICLES * 3);
    const color1 = new THREE.Color('#e94560');
    const color2 = new THREE.Color('#ff6b3d');
    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      const t = Math.random();
      const c = color1.clone().lerp(color2, t);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // 圆形发光 sprite
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.1, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.3, 'rgba(255,255,255,0.5)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    const texture = new THREE.CanvasTexture(canvas);

    const material = new THREE.PointsMaterial({
      size: 0.02,
      map: texture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.9,
    });

    this.points = new THREE.Points(geometry, material);
    this.scene.add(this.points);
  }

  _initTrails() {
    // 拖尾：创建 TRAIL_FRAMES_METEOR 个额外的 Points 层，每层渐隐
    this.trailLayers = [];
    for (let f = 0; f < TRAIL_FRAMES_METEOR; f++) {
      const geom = new THREE.BufferGeometry();
      const trailPositions = new Float32Array(TOTAL_PARTICLES * 3);
      for (let i = 0; i < TOTAL_PARTICLES * 3; i++) trailPositions[i] = 0;
      geom.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));

      const mat = new THREE.PointsMaterial({
        size: 0.015,
        map: this.points.material.map,
        vertexColors: false,
        color: new THREE.Color('#e94560'),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.12 * (1 - f / TRAIL_FRAMES_METEOR),
      });

      const layer = new THREE.Points(geom, mat);
      layer.visible = false;
      this.scene.add(layer);
      this.trailLayers.push({ points: layer, age: f });
    }
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /**
   * 触发形态切换
   * @param {string} targetMode - BALL|SCATTER|METEOR|SNAKE
   * @param {Float32Array} targetCenters - 目标形态剑中心
   * @param {Float32Array} targetDirs - 目标形态剑朝向
   */
  switchMode(targetMode, targetCenters, targetDirs) {
    if (targetMode === this.targetMode && !this.isTransitioning) return;
    this.prevModeCenters = this._snapshotCurrentCenters();
    this.prevModeDirs = this._snapshotCurrentDirs();
    this.prevMode = this.currentMode;
    this.targetMode = targetMode;
    this._targetCenters = targetCenters;
    this._targetDirs = targetDirs;
    this.transitionStart = performance.now();
    this.isTransitioning = true;
  }

  _snapshotCurrentCenters() {
    // 必须拷贝，否则过渡时 prev 会和 basePositions 同步变化导致动画失效
    const snap = new Float32Array(TOTAL_PARTICLES * 3);
    snap.set(this.basePositions);
    return snap;
  }

  _snapshotCurrentDirs() {
    // 从当前 basePositions 估算朝向（粗略，用于过渡）
    const dirs = new Float32Array(TOTAL_PARTICLES * 3);
    const ppu = PARTICLES_PER_SWORD || 20;
    // 简单使用剑中心+朝向，按剑分组
    for (let s = 0; s < SWORD_COUNT; s++) {
      // 取剑尖和剑柄中心估算朝向
      const base = s * PARTICLES_PER_SWORD * 3;
      const tipX = this.basePositions[base], tipY = this.basePositions[base+1], tipZ = this.basePositions[base+2];
      const hiltX = this.basePositions[base + (PARTICLES_PER_SWORD-1)*3], hiltY = this.basePositions[base + (PARTICLES_PER_SWORD-1)*3 + 1], hiltZ = this.basePositions[base + (PARTICLES_PER_SWORD-1)*3 + 2];
      const dx = tipX - hiltX, dy = tipY - hiltY, dz = tipZ - hiltZ;
      const len = Math.sqrt(dx*dx+dy*dy+dz*dz) || 1;
      for (let p = 0; p < PARTICLES_PER_SWORD; p++) {
        const idx = (s * PARTICLES_PER_SWORD + p) * 3;
        dirs[idx] = dx / len;
        dirs[idx + 1] = dy / len;
        dirs[idx + 2] = dz / len;
      }
    }
    return dirs;
  }

  /**
   * 更新蛇形目标方向
   */
  updateSnakeDirection(dx, dy) {
    // 存储供 update() 使用
    this._snakeDx = dx;
    this._snakeDy = dy;
  }

  /**
   * 主更新循环
   */
  update(swordArmy) {
    const now = performance.now();

    // 1. 形态过渡动画
    if (this.isTransitioning && this._targetCenters) {
      const elapsed = now - this.transitionStart;
      const progress = Math.min(1, elapsed / TRANSITION_MS);
      const ease = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
        this.basePositions[i] = this.prevModeCenters[i] + (this._targetCenters[i] - this.prevModeCenters[i]) * ease;
      }

      if (progress >= 1) {
        this.isTransitioning = false;
        this.currentMode = this.targetMode;
      }
    }

    // 2. 形态特定行为
    switch (this.currentMode) {
      case 'BALL':
        this.ballRotation += 0.005; // 缓慢自转
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
      case 'SCATTER':
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
      case 'METEOR':
        this._maxTrailFrames = TRAIL_FRAMES_METEOR;
        break;
      case 'SNAKE':
        // 蛇形位置实时更新（跟随手指方向）
        if (swordArmy && this._snakeDx !== undefined) {
          swordArmy.updateSnakeDirection(this._snakeDx, this._snakeDy);
          const newPos = swordArmy.getPositions('SNAKE');
          for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
            this.basePositions[i] += (newPos[i] - this.basePositions[i]) * 0.15;
          }
        }
        this._maxTrailFrames = TRAIL_FRAMES;
        break;
    }

    // 3. 拖尾更新
    this._updateTrails(now);

    // 4. Lerp 当前位置到基础位置
    const positions = this.points.geometry.attributes.position.array;
    const LERP = 0.12;
    for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
      positions[i] += (this.basePositions[i] - positions[i]) * LERP;
    }
    this.points.geometry.attributes.position.needsUpdate = true;

    // 5. 球体自转
    if (this.currentMode === 'BALL') {
      this.points.rotation.y += 0.005;
    } else {
      this.points.rotation.set(0, 0, 0);
    }

    // 6. 动态粒子大小
    const sizeMap = { BALL: 0.018, SCATTER: 0.022, METEOR: 0.025, SNAKE: 0.02 };
    this.points.material.size = sizeMap[this.currentMode] || 0.02;

    this.renderer.render(this.scene, this.camera);
  }

  _updateTrails(now) {
    // 推入新帧
    this._trailHistory.push(new Float32Array(this.currentPositions));
    if (this._trailHistory.length > this._maxTrailFrames) {
      this._trailHistory.shift();
    }

    // 更新拖尾层
    for (let layerIdx = 0; layerIdx < this.trailLayers.length; layerIdx++) {
      const { points, age } = this.trailLayers[layerIdx];
      const historyIdx = this._trailHistory.length - 1 - layerIdx;

      if (historyIdx >= 0 && layerIdx < this._maxTrailFrames) {
        points.visible = true;
        const trailPos = points.geometry.attributes.position.array;
        const hist = this._trailHistory[historyIdx];
        for (let i = 0; i < TOTAL_PARTICLES * 3; i++) {
          trailPos[i] = hist[i];
        }
        points.geometry.attributes.position.needsUpdate = true;
        points.material.opacity = 0.1 * (1 - layerIdx / this._maxTrailFrames);
      } else {
        points.visible = false;
      }
    }
  }

  getCanvas() {
    return this.renderer.domElement;
  }

  dispose() {
    window.removeEventListener('resize', this._boundResize);
    this.trailLayers.forEach(l => {
      l.points.geometry.dispose();
      l.points.material.dispose();
    });
    this.scene.remove(this.points);
    if (this.points.material.map) this.points.material.map.dispose();
    this.points.material.dispose();
    this.points.geometry.dispose();
    this.renderer.dispose();
  }
}
```

- [ ] **Step 2: 验证**

浏览器加载页面，确认 60000 粒子渲染 + 雾效生效 + 无 JS 错误。

- [ ] **Step 3: Commit**

```bash
git add js/ParticleEngine.js
git commit -m "feat: rewrite ParticleEngine — 60k particles, trail system, fog, mode interpolation"
```

---

### Task 3: GestureDetector — 下挥检测 + 状态机

**Files:**
- Modify: `js/GestureDetector.js`

- [ ] **Step 1: 新增下挥检测和 getActiveMode()**

在现有 `_onResults()` 中添加手腕 Y 轴速度跟踪，并在类中新增 `getActiveMode()` 方法。

修改 `_onResults` 中的方向区域，在手检测到后添加速度跟踪：

```js
// 在 _onResults 中，landmarks 赋值之后新增：

      // --- 手部 Y 轴速度（用于下挥检测）---
      if (!this._prevWrist) {
        this._prevWrist = { y: lm[WRIST].y, time: performance.now() };
        this._handVelocityY = 0;
      } else {
        const now = performance.now();
        const dt = now - this._prevWrist.time;
        if (dt > 30) { // 至少 30ms 间隔避免噪声
          const rawVel = (lm[WRIST].y - this._prevWrist.y) / (dt / 1000);
          // MediaPipe y↓=positive, so positive rawVel = hand moving down
          const SMOOTH = 0.3;
          this._handVelocityY += (rawVel - this._handVelocityY) * SMOOTH;
          this._prevWrist.y = lm[WRIST].y;
          this._prevWrist.time = now;
        }
      }
```

新增方法：

```js
  /**
   * 返回当前应激活的形态
   * @returns {string} 'BALL'|'SCATTER'|'METEOR'|'SNAKE'
   */
  getActiveMode() {
    const extCount = this._getExtendedFingerCount();
    const isMovingDown = this._handVelocityY > 0.3; // 下挥阈值

    // 仅在检测到手时返回有效模式
    if (!this.handDetected) return this._lastMode || 'BALL';

    if (extCount <= 1) {
      this._lastMode = 'BALL';
    } else if (extCount === 2) {
      this._lastMode = 'SNAKE';
    } else if (extCount >= 4 && isMovingDown) {
      this._lastMode = 'METEOR';
    } else if (extCount >= 4) {
      this._lastMode = 'SCATTER';
    }
    // 3 指保持上一状态

    return this._lastMode || 'BALL';
  }

  /**
   * 返回伸直手指数量
   */
  _getExtendedFingerCount() {
    if (!this.landmarks) return 0;
    const lm = this.landmarks;
    const extThreshold = 0.12;

    const idxExt = Math.hypot(lm[INDEX_TIP].x - lm[INDEX_MCP].x, lm[INDEX_TIP].y - lm[INDEX_MCP].y);
    const midExt = Math.hypot(lm[MIDDLE_TIP].x - lm[MIDDLE_MCP].x, lm[MIDDLE_TIP].y - lm[MIDDLE_MCP].y);
    const ringExt = Math.hypot(lm[RING_TIP].x - lm[RING_MCP].x, lm[RING_TIP].y - lm[RING_MCP].y);
    const pinkyExt = Math.hypot(lm[PINKY_TIP].x - lm[PINKY_MCP].x, lm[PINKY_TIP].y - lm[PINKY_MCP].y);
    const thumbExt = Math.hypot(lm[THUMB_TIP].x - lm[THUMB_MCP].x, lm[THUMB_TIP].y - lm[THUMB_MCP].y);

    return [thumbExt, idxExt, midExt, ringExt, pinkyExt].filter(d => d > extThreshold).length;
  }

  /**
   * 获取流星模式下的手部Y速度（归一化到 0-1 用于下落速度）
   */
  getMeteorVelocity() {
    return Math.max(0, Math.min(1, this._handVelocityY / 0.8));
  }
```

- [ ] **Step 2: 添加初始化属性**

在 constructor 中添加：

```js
    this._prevWrist = null;
    this._handVelocityY = 0;
    this._lastMode = 'BALL';
```

- [ ] **Step 3: 验证**

```bash
# 浏览器 console
gd.getActiveMode() // 应返回 'BALL'|'SCATTER'|'METEOR'|'SNAKE'
```

- [ ] **Step 4: Commit**

```bash
git add js/GestureDetector.js
git commit -m "feat: add downward swipe detection and gesture-to-mode state machine"
```

---

### Task 4: ControlPanel + index.html — UI 适配

**Files:**
- Modify: `js/ControlPanel.js`
- Modify: `index.html`

- [ ] **Step 1: 更新 index.html — 替换模板栏为状态指示器**

将 `index.html` 的 control-bar 内容替换为：

```html
  <div id="control-bar">
    <div id="mode-indicator">
      <span class="bar-label">Mode</span>
      <span class="mode-badge active" data-mode="BALL">⚔️ Sphere</span>
      <span class="mode-badge" data-mode="SCATTER">💫 Scatter</span>
      <span class="mode-badge" data-mode="METEOR">☄️ Meteor</span>
      <span class="mode-badge" data-mode="SNAKE">🐍 Snake</span>
    </div>
    <div class="bar-divider"></div>
    <div id="color-swatches">
      <span class="bar-label">Color</span>
      <span class="swatch active" data-color="#e94560" style="background:#e94560"></span>
      <span class="swatch" data-color="#ff6b3d" style="background:#ff6b3d"></span>
      <span class="swatch" data-color="#a855f7" style="background:#a855f7"></span>
      <span class="swatch" data-color="#16c79a" style="background:#16c79a"></span>
      <span class="swatch" data-color="#f0a500" style="background:#f0a500"></span>
      <label class="swatch custom-swatch" title="Custom color">
        <span>+</span>
        <input type="color" id="custom-color" value="#e94560">
      </label>
    </div>
    <div class="bar-divider"></div>
    <div id="gesture-indicator">
      <span class="bar-label">Hand</span>
      <div class="gesture-bar-track">
        <div class="gesture-bar-fill" id="gesture-fill"></div>
      </div>
      <span class="gesture-label" id="gesture-label">Fist</span>
    </div>
  </div>
```

- [ ] **Step 2: 更新 ControlPanel.js — 移除模板逻辑，添加模式高亮**

```js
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
   * 高亮当前模式 badge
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
      BALL: 'Fist → Sphere',
      SCATTER: 'Open → Scatter',
      METEOR: '↓ Meteor!',
      SNAKE: 'Point → Snake',
    };
    label.textContent = modeLabels[this._activeMode] || 'Gesturing';
  }

  setHandDetected(detected) {
    const overlay = document.getElementById('no-hand-overlay');
    if (overlay) {
      overlay.classList.toggle('hidden', detected);
    }
  }
}
```

- [ ] **Step 3: 添加 mode-badge CSS**

在 `style.css` 末尾添加：

```css
.mode-badge {
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 11px;
  background: rgba(255,255,255,0.05);
  color: rgba(255,255,255,0.4);
  cursor: default;
  transition: all 0.3s;
  border: 1px solid transparent;
}
.mode-badge.active {
  background: rgba(233,69,96,0.2);
  color: #e94560;
  border-color: rgba(233,69,96,0.3);
}
```

- [ ] **Step 4: 验证**

页面加载后 UI 显示 Mode 指示器，颜色选择器正常工作。

- [ ] **Step 5: Commit**

```bash
git add js/ControlPanel.js index.html style.css
git commit -m "feat: replace template selector with 4-mode status indicator"
```

---

### Task 5: main.js — 状态机编排

**Files:**
- Modify: `main.js`

- [ ] **Step 1: 重写 main.js 整合新模块**

```js
// main.js
import { ParticleEngine } from './js/ParticleEngine.js';
import { SwordArmy } from './js/SwordArmy.js';
import { GestureDetector } from './js/GestureDetector.js';
import { ControlPanel } from './js/ControlPanel.js';

// --- Init modules ---

const container = document.getElementById('canvas-container');
const particleEngine = new ParticleEngine(container);
const swordArmy = new SwordArmy();
const controlPanel = new ControlPanel();

// 初始形态 → BALL
const initialPositions = swordArmy.getPositions('BALL');
particleEngine.basePositions.set(initialPositions);

// --- Gesture Detector ---

const video = document.getElementById('webcam');
const gestureDetector = new GestureDetector({
  videoElement: video,
  onHandStatusChange: (detected) => {
    controlPanel.setHandDetected(detected);
  }
});

gestureDetector.start().catch(err => {
  console.warn('Camera access denied:', err.message);
  controlPanel.setHandDetected(false);
  enableMouseFallback(particleEngine, swordArmy);
});

// --- Webcam PIP ---

const pipCanvas = document.getElementById('webcam-pip');
const pipCtx = pipCanvas.getContext('2d');

function drawPIP() {
  pipCtx.clearRect(0, 0, pipCanvas.width, pipCanvas.height);
  pipCtx.save();
  pipCtx.scale(-1, 1);
  pipCtx.drawImage(video, -pipCanvas.width, 0, pipCanvas.width, pipCanvas.height);
  pipCtx.restore();
  if (gestureDetector.handDetected) {
    gestureDetector.drawSkeleton(pipCtx, pipCanvas.width, pipCanvas.height);
  }
}

// --- Control Panel ---

controlPanel.onColorChange = (hex) => {
  // 全局色调整（简化：更新 PointMaterial tint）
  // particleEngine.setColor(hex);
};

// --- Animation Loop ---

let pipFrameCounter = 0;
let lastMode = 'BALL';

function loop() {
  requestAnimationFrame(loop);

  // 手势 → 形态
  const activeMode = gestureDetector.getActiveMode();

  if (activeMode !== lastMode) {
    // 形态切换
    const targetCenters = swordArmy.getPositions(activeMode);
    const targetDirs = swordArmy._modeDirs[activeMode] || swordArmy._modeDirs['BALL'];
    particleEngine.switchMode(activeMode, targetCenters, targetDirs);
    controlPanel.setActiveMode(activeMode);
    lastMode = activeMode;
  }

  // 蛇形方向更新
  if (activeMode === 'SNAKE' && gestureDetector.handDetected) {
    const { dx, dy } = gestureDetector.getDirection();
    particleEngine.updateSnakeDirection(dx, dy);
  }

  // 流星速度
  if (activeMode === 'METEOR') {
    const vel = gestureDetector.getMeteorVelocity();
    particleEngine.meteorOffsetY -= vel * 0.05;
  }

  // 更新手势指示条
  const openRatio = gestureDetector.getOpenRatio();
  controlPanel.updateGestureBar(openRatio);

  // PIP
  pipFrameCounter++;
  if (pipFrameCounter % 3 === 0) drawPIP();

  // 粒子引擎更新
  particleEngine.update(swordArmy);
}

// --- Mouse fallback ---

function enableMouseFallback(engine, army) {
  let modeIdx = 0;
  const modes = ['BALL', 'SCATTER', 'METEOR', 'SNAKE'];
  document.addEventListener('keydown', (e) => {
    if (e.key === '1') modeIdx = 0;
    if (e.key === '2') modeIdx = 1;
    if (e.key === '3') modeIdx = 2;
    if (e.key === '4') modeIdx = 3;
    const mode = modes[modeIdx];
    const targetCenters = army.getPositions(mode);
    const targetDirs = army._modeDirs[mode];
    engine.switchMode(mode, targetCenters, targetDirs);
    controlPanel.setActiveMode(mode);
    lastMode = mode;
  });
  console.log('Mouse fallback: press 1-4 to switch modes (BALL/SCATTER/METEOR/SNAKE)');
}

// --- Start ---

loop();
```

- [ ] **Step 2: 验证**

带摄像头测试四种手势切换。无摄像头时按 1-4 键切换模式。

- [ ] **Step 3: Commit**

```bash
git add main.js
git commit -m "feat: integrate SwordArmy + new ParticleEngine with 4-mode gesture state machine"
```

---

### Task 6: 集成验证与调优

**Files:**
- 所有文件（验证阶段）

- [ ] **Step 1: 整体启动验证**

```bash
npm run dev
```

打开 `http://localhost:3000`，验证：

1. 页面加载 → 看到红色球体剑阵
2. 握拳 → BALL 球体高亮
3. 张开手 → 剑群散开 (SCATTER)
4. 张开手下挥 → 流星下坠 (METEOR)
5. 双指 → 蛇形游动 (SNAKE)
6. 形态切换有平滑过渡
7. 拖尾效果可见
8. 无 JS 错误

- [ ] **Step 2: 调优参数（按需）**

```js
// 可能需要调整的参数：
// - 下挥阈值 (_handVelocityY > 0.3)
// - 过渡时长 (TRANSITION_MS = 2000)
// - 剑长/粒子大小
// - 拖尾帧数
```

- [ ] **Step 3: 打标签**

```bash
git tag -a v2-3000-swords -m "v2: 3000 flying swords — 4-mode gesture control system"
```

- [ ] **Step 4: 最终 Commit**

```bash
git add -A
git commit -m "chore: final tuning and v2 tag"
```
