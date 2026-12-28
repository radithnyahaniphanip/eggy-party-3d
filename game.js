"use strict";
/* ============================================================================
   EGGY PARTY 3D — Zero-Dependency WebGL2 Party Royale (900+ Stages)
   ============================================================================ */

/* ── 1. MATH HELPERS & SEEDED PRNG ──────────────────────────────────────── */
const M = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  hexRgb(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  },
  mat4Perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov * 0.5), nf = 1 / (near - far);
    const m = new Float32Array(16);
    m[0] = f / aspect; m[5] = f; m[10] = (far + near) * nf; m[11] = -1; m[14] = 2 * far * near * nf;
    return m;
  },
  mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const m = new Float32Array(16);
    m[0] = xx; m[1] = yx; m[2] = zx; m[4] = xy; m[5] = yy; m[6] = zy; m[8] = xz; m[9] = yz; m[10] = zz;
    m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    m[15] = 1;
    return m;
  },
  mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return out;
  },
  mat4TRS(px, py, pz, rx, ry, rz, sx, sy, sz) {
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);
    const m = new Float32Array(16);
    m[0] = cy * cz * sx;
    m[1] = (sxr * syr * cz + cx * szr) * sx;
    m[2] = (-cx * syr * cz + sxr * szr) * sx;
    m[4] = -cy * szr * sy;
    m[5] = (-sxr * syr * szr + cx * cz) * sy;
    m[6] = (cx * syr * szr + sxr * cz) * sy;
    m[8] = syr * sz;
    m[9] = -sxr * cy * sz;
    m[10] = cx * cy * sz;
    m[12] = px; m[13] = py; m[14] = pz; m[15] = 1;
    return m;
  }
};

/* ── 2. PROCEDURAL WEB AUDIO ────────────────────────────────────────────── */
class EggyAudio {
  constructor() { this.ctx = null; this.muted = false; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) this.ctx = new AC();
  }
  _tone(f0, f1, dur, type = 'sine', gain = 0.12) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  jump() { this._tone(260, 620, 0.16, 'sine', 0.12); }
  roll() { this._tone(180, 420, 0.22, 'triangle', 0.11); }
  dive() { this._tone(340, 140, 0.15, 'triangle', 0.11); }
  bounce() { this._tone(200, 880, 0.26, 'sine', 0.16); }
  bonk() { this._tone(220, 75, 0.18, 'square', 0.09); }
  coin() { this._tone(880, 1320, 0.12, 'sine', 0.09); }
  boom() { this._tone(140, 35, 0.35, 'sawtooth', 0.15); }
  slap() { this._tone(520, 110, 0.12, 'triangle', 0.14); }
  note(idx) {
    const scale = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25];
    this._tone(scale[idx % scale.length], scale[idx % scale.length] * 1.01, 0.38, 'triangle', 0.14);
  }
  fanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => this._tone(f, f * 1.02, 0.26, 'triangle', 0.13), i * 85));
  }
}
const sfx = new EggyAudio();

/* ── 3. THEMES, WARDROBE, ITEMS & 900+ STAGE CATALOG ────────────────────── */
const THEMES = [
  { id: 'candy',  name: 'Candy Land',    skyTop: [0.42, 0.80, 1.00], skyBot: [1.00, 0.82, 0.92], plat: '#fff5f7', trim: '#ff5d8f', haz: '#ff2e63', acc: '#ffe04d' },
  { id: 'sky',    name: 'Sky Cloud',     skyTop: [0.22, 0.62, 0.98], skyBot: [0.78, 0.94, 1.00], plat: '#f8fafc', trim: '#38bdf8', haz: '#f97316', acc: '#fde047' },
  { id: 'neon',   name: 'Neon Cyber',    skyTop: [0.06, 0.08, 0.22], skyBot: [0.24, 0.12, 0.44], plat: '#1e293b', trim: '#22d3ee', haz: '#f43f5e', acc: '#a3e635' },
  { id: 'lava',   name: 'Lava Factory',  skyTop: [0.28, 0.09, 0.08], skyBot: [0.95, 0.38, 0.14], plat: '#44403c', trim: '#f97316', haz: '#ef4444', acc: '#facc15' },
  { id: 'ice',    name: 'Ice Palace',    skyTop: [0.30, 0.65, 0.92], skyBot: [0.85, 0.96, 1.00], plat: '#e0f2fe', trim: '#0284c7', haz: '#ec4899', acc: '#67e8f9' },
  { id: 'space',  name: 'Space Station', skyTop: [0.04, 0.06, 0.16], skyBot: [0.16, 0.22, 0.48], plat: '#cbd5e1', trim: '#6366f1', haz: '#f59e0b', acc: '#38bdf8' },
  { id: 'jungle', name: 'Jungle Ruins',  skyTop: [0.18, 0.68, 0.62], skyBot: [0.80, 0.95, 0.66], plat: '#d6d3d1', trim: '#22c55e', haz: '#ea580c', acc: '#eab308' },
  { id: 'toy',    name: 'Toy Box',       skyTop: [0.98, 0.80, 0.36], skyBot: [1.00, 0.95, 0.78], plat: '#fef9c3', trim: '#3b82f6', haz: '#ef4444', acc: '#a855f7' }
];

const EGGY_COLORS = ['#ffcf33', '#ff5d8f', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c', '#f87171', '#f1f5f9', '#2dd4bf', '#f472b6'];
const EGGY_FACES = [
  { id: 'happy',  name: 'Ceria 😊' },
  { id: 'wink',   name: 'Kedip 😉' },
  { id: 'angry',  name: 'Garang 😠' },
  { id: 'derp',   name: 'Kocak 🤪' },
  { id: 'sleepy', name: 'Kalem 😌' },
  { id: 'cool',   name: 'Keren 😎' }
];
const EGGY_HATS = [
  { id: 'none',   name: 'Polos' },
  { id: 'crown',  name: 'Mahkota 👑' },
  { id: 'sprout', name: 'Tunas 🌱' },
  { id: 'halo',   name: 'Halo 😇' },
  { id: 'cat',    name: 'Kucing 🐱' },
  { id: 'wizard', name: 'Sulap 🧙' },
  { id: 'viking', name: 'Viking 🪖' },
  { id: 'prop',   name: 'Baling 🚁' }
];
const ITEMS = [
  { id: 'fish',    name: 'Ikan Penampar', ico: '🐟' },
  { id: 'bowling', name: 'Bola Bowling',  ico: '🎳' },
  { id: 'bomb',    name: 'Bom Waktu',     ico: '💣' },
  { id: 'rocket',  name: 'Roket Boost',   ico: '🚀' }
];

const BOT_NAMES = ['Boba', 'Mochi', 'Yuzu', 'Koko', 'Pudding', 'Taro', 'Milo', 'Choco', 'Matcha', 'Kiwi', 'Lulu', 'Pipi', 'Nori', 'Waffle', 'Zuzu', 'Pochi', 'Ramen', 'Sora', 'Kiki', 'Tama'];

const STAGE_ADJ = ['Turbo', 'Super', 'Mega', 'Gila', 'Cepat', 'Melayang', 'Ajaib', 'Kacau', 'Kilat', 'Ekstrem', 'Ceria', 'Berputar', 'Raksasa', 'Mini', 'Licin', 'Mewah'];
const STAGE_NOUN = {
  race: ['Dash', 'Sprint', 'Track', 'Run', 'Gauntlet', 'Bridge', 'Slide', 'Rush', 'Parkour', 'Circuit'],
  survival: ['Hex Drop', 'Sweep Spin', 'Ring Arena', 'Bomb Floor', 'Laser Zone', 'Crumble Pit', 'Knockout', 'Last Egg'],
  score: ['Coin Rush', 'Star Feast', 'Treasure Pit', 'Gold Spin', 'Crown Hunt', 'Jackpot']
};

// Generate 900 deterministic unique playable stages!
const STAGE_CATALOG = [];
for (let i = 1; i <= 900; i++) {
  const rng = M.mulberry32(i * 2654435761);
  const mode = i <= 450 ? 'race' : i <= 700 ? 'survival' : 'score';
  const theme = THEMES[(i - 1) % THEMES.length];
  const adj = STAGE_ADJ[Math.floor(rng() * STAGE_ADJ.length)];
  const nouns = STAGE_NOUN[mode];
  const noun = nouns[Math.floor(rng() * nouns.length)];
  const diff = M.clamp(1 + Math.floor(((i - 1) % 100) / 20), 1, 5);
  STAGE_CATALOG.push({
    id: i,
    code: '#' + String(i).padStart(3, '0'),
    name: `${adj} ${noun}`,
    mode,
    themeId: theme.id,
    theme,
    diff,
    seed: i * 97 + 13
  });
}

/* ── 4. 3D WEBGL2 RENDERER & PROCEDURAL MESHES ──────────────────────────── */
const SHADERS = {
  skyVS: `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.999, 1.0);
}`,
  skyFS: `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uSkyTop;
uniform vec3 uSkyBot;
out vec4 outColor;
void main(){
  float t = smoothstep(0.0, 1.0, vUv.y);
  vec3 c = mix(uSkyBot, uSkyTop, t);
  // Subtle joyful clouds band
  float w = sin(vUv.x * 10.0) * 0.04 + sin(vUv.x * 23.0 + 1.2) * 0.02;
  float cl = smoothstep(0.18 + w, 0.32 + w, vUv.y) * (1.0 - smoothstep(0.45 + w, 0.62 + w, vUv.y));
  c = mix(c, vec3(1.0), cl * 0.14);
  outColor = vec4(c, 1.0);
}`,
  toyVS: `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
uniform mat4 uModel;
uniform mat4 uViewProj;
out vec3 vNorm;
out vec3 vWorld;
out vec3 vLocal;
void main(){
  vLocal = aPos;
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorld = wp.xyz;
  vNorm = mat3(uModel) * aNorm;
  gl_Position = uViewProj * wp;
}`,
  toyFS: `#version 300 es
precision highp float;
in vec3 vNorm;
in vec3 vWorld;
in vec3 vLocal;
uniform vec3 uColor;
uniform vec3 uEmissive;
uniform vec3 uFogCol;
uniform vec3 uCamPos;
uniform float uAlpha;
uniform float uGloss;
uniform float uChecker;
out vec4 outColor;
void main(){
  vec3 N = vNorm / max(length(vNorm), 1e-5);
  vec3 V = (uCamPos - vWorld) / max(length(uCamPos - vWorld), 1e-5);
  vec3 L = normalize(vec3(0.48, 0.86, 0.42));
  float ndl = max(dot(N, L), 0.0);
  float hemi = 0.5 + 0.5 * N.y;
  vec3 H = (L + V) / max(length(L + V), 1e-5);
  float spec = pow(max(dot(N, H), 0.0), mix(18.0, 56.0, uGloss)) * (0.18 + 0.5 * uGloss);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.8) * 0.25;
  vec3 base = uColor;
  if (uChecker > 0.5) {
    float cx = floor(vWorld.x * 0.55) + floor(vWorld.z * 0.55);
    float ch = mod(cx, 2.0);
    base = mix(base * 0.90, base * 1.08, ch);
  }
  vec3 col = base * (0.42 + 0.22 * hemi + 0.62 * ndl) + vec3(1.0) * (spec + rim) + uEmissive;
  float dist = length(uCamPos - vWorld);
  float fog = smoothstep(38.0, 118.0, dist);
  col = mix(col, uFogCol, fog);
  outColor = vec4(col, uAlpha);
}`
};

function mkProg(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('Shader:', gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

function uploadMesh(gl, pos, norm, idx) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b1);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const b2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b2);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  const b3 = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b3);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: idx.length };
}

function buildMeshes(gl) {
  const box = () => {
    const faces = [
      { n:[0,0,1],  v:[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]] },
      { n:[0,0,-1], v:[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]] },
      { n:[1,0,0],  v:[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]] },
      { n:[-1,0,0], v:[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]] },
      { n:[0,1,0],  v:[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]] },
      { n:[0,-1,0], v:[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]] }
    ];
    const p = [], n = [], i = [];
    faces.forEach((f, fi) => { f.v.forEach(v => { p.push(...v); n.push(...f.n); }); const b = fi * 4; i.push(b, b+1, b+2, b, b+2, b+3); });
    return uploadMesh(gl, p, n, i);
  };
  const sphere = (lat = 16, lon = 20, egg = false) => {
    const p = [], n = [], idx = [];
    for (let y = 0; y <= lat; y++) {
      const th = (y / lat) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let x = 0; x <= lon; x++) {
        const ph = (x / lon) * Math.PI * 2;
        const sx = st * Math.cos(ph), sy = ct, sz = st * Math.sin(ph);
        const taper = egg ? (1.0 - Math.max(0, sy) * 0.14) : 1.0;
        const hScale = egg ? 1.16 : 1.0;
        p.push(sx * taper, sy * hScale, sz * taper);
        n.push(sx, sy / hScale, sz);
      }
    }
    for (let y = 0; y < lat; y++) for (let x = 0; x < lon; x++) {
      const a = y * (lon + 1) + x, b = a + lon + 1; idx.push(a, b, a+1, b, b+1, a+1);
    }
    return uploadMesh(gl, p, n, idx);
  };
  const cyl = (seg = 12, rTop = 0.5, rBot = 0.5) => {
    const p = [], n = [], idx = [];
    for (let y = 0; y <= 1; y++) {
      const py = y - 0.5, r = y === 0 ? rBot : rTop;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        p.push(ca * r, py, sa * r); n.push(ca, 0, sa);
      }
    }
    for (let i = 0; i < seg; i++) { const a = i, b = i + seg + 1; idx.push(a, a+1, b, b, a+1, b+1); }
    const bc = p.length / 3; p.push(0, -0.5, 0); n.push(0, -1, 0);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * rBot, -0.5, Math.sin(a) * rBot); n.push(0, -1, 0); }
    for (let i = 0; i < seg; i++) idx.push(bc, bc + 2 + i, bc + 1 + i);
    const tc = p.length / 3; p.push(0, 0.5, 0); n.push(0, 1, 0);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * rTop, 0.5, Math.sin(a) * rTop); n.push(0, 1, 0); }
    for (let i = 0; i < seg; i++) idx.push(tc, tc + 1 + i, tc + 2 + i);
    return uploadMesh(gl, p, n, idx);
  };
  const torus = (R = 0.72, r = 0.14, sR = 20, sr = 10) => {
    const p = [], n = [], idx = [];
    for (let i = 0; i <= sR; i++) {
      const a = (i / sR) * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j <= sr; j++) {
        const b = (j / sr) * 6.2832, cb = Math.cos(b), sb = Math.sin(b);
        p.push((R + r * cb) * ca, r * sb, (R + r * cb) * sa);
        n.push(cb * ca, sb, cb * sa);
      }
    }
    for (let i = 0; i < sR; i++) for (let j = 0; j < sr; j++) {
      const a = i * (sr + 1) + j, b = a + sr + 1; idx.push(a, b, a+1, b, b+1, a+1);
    }
    return uploadMesh(gl, p, n, idx);
  };
  return {
    box: box(),
    sphere: sphere(14, 18, false),
    egg: sphere(16, 20, true),
    cyl: cyl(14, 0.5, 0.5),
    cone: cyl(12, 0.02, 0.5),
    hex: cyl(6, 0.5, 0.5),
    torus: torus(0.75, 0.13)
  };
}

/* ── 5. STAGE & OBSTACLE GENERATOR (900+ STAGES, 15 ARCHETYPES) ─────────── */
function buildLevel(stage) {
  const rng = M.mulberry32(stage.seed);
  const th = stage.theme;
  const plats = [];
  const hazards = [];
  const coins = [];
  const pickups = [];
  const pianoKeys = [];
  const props = []; // decorative towers/ferris wheel/finish arch
  let finishZ = 0;
  let spawn = [0, 1.5, 0];
  let soccer = null;

  const addPlat = (x, y, z, w, h, d, type = 'static', extra = {}) => {
    plats.push({
      x, y, z, w, h, d, type,
      color: extra.color || th.plat,
      trim: extra.trim || th.trim,
      baseX: x, baseY: y, baseZ: z,
      phase: extra.phase ?? rng() * 6.28,
      amp: extra.amp ?? 0,
      speed: extra.speed ?? 1.2,
      dir: extra.dir ?? 1,
      fallTimer: -1,
      fallen: false,
      checker: extra.checker ?? true,
      noteIdx: extra.noteIdx ?? -1
    });
  };
  const addHaz = (type, x, y, z, extra = {}) => {
    hazards.push({
      type, x, y, z,
      r: extra.r ?? 4.2,
      speed: (extra.speed ?? 1.8) * (rng() < 0.5 ? 1 : -1),
      phase: extra.phase ?? rng() * 6.28,
      color: extra.color || th.haz,
      amp: extra.amp ?? 3.5,
      w: extra.w ?? 2.2,
      h: extra.h ?? 2.0,
      bx: x, by: y, bz: z
    });
  };
  const addPickup = (x, y, z) => {
    const it = ITEMS[Math.floor(rng() * ITEMS.length)];
    pickups.push({ x, y, z, item: it.id, ico: it.ico, active: true, respawn: 0 });
  };

  if (stage.mode === 'island') {
    // ── EGGY ISLAND INTERACTIVE HUB ──
    addPlat(0, -1, 0, 34, 2, 34, 'static', { color: '#7dd3fc', checker: true });
    addPlat(0, 0.2, 0, 26, 0.5, 26, 'static', { color: '#fef9c3', checker: false });
    // Interactive Floor Piano (8 glowing musical tiles!)
    const pCols = ['#ef4444','#f97316','#facc15','#22c55e','#06b6d4','#3b82f6','#8b5cf6','#ec4899'];
    for (let i = 0; i < 8; i++) {
      pianoKeys.push({ x: -7 + i * 2, y: 0.5, z: -6, w: 1.7, h: 0.22, d: 4.5, col: pCols[i], note: i, press: 0 });
    }
    // Giant Trampoline Zone
    addPlat(8, 0.5, 6, 5.2, 0.6, 5.2, 'bounce', { color: '#ff5d8f' });
    addPlat(-8, 0.5, 6, 5.2, 0.6, 5.2, 'bounce', { color: '#22d3ee' });
    // Spinning Carousel Turntable
    addPlat(0, 0.45, 7, 7, 0.45, 7, 'turntable', { color: '#fde047' });
    // Mini obstacle corner
    addHaz('sweeper', 0, 0.9, 7, { r: 3.1, speed: 1.0, color: '#ff5d8f' });
    // Ferris wheel prop in background
    props.push({ type: 'ferris', x: 0, y: 9.5, z: -16.5, r: 7.5 });
    // Decorative arches
    props.push({ type: 'arch', x: 0, y: 0, z: -12, col: '#ffcf33' });
    soccer = { x: 0, y: 2.0, z: 1.5, vx: 0, vy: 0, vz: 0, r: 0.95 };
    // Ambient coins
    for (let i = 0; i < 8; i++) coins.push({ x: Math.cos(i * 0.785) * 9, y: 1.3, z: Math.sin(i * 0.785) * 9, got: false });
    finishZ = -999;
    spawn = [0, 1.8, 12];
  } else if (stage.mode === 'workshop') {
    addPlat(0, -1, 4, 14, 2, 12, 'static', { color: '#fef9c3' });
    (stage.customObjs || []).forEach(o => {
      if (o.kind === 'plat') addPlat(o.x, o.y, o.z, 5.5, 1.0, 5.5, 'static', { color: '#fff' });
      else if (o.kind === 'bounce') addPlat(o.x, o.y, o.z, 4.2, 0.7, 4.2, 'bounce', { color: '#ff5d8f' });
      else if (o.kind === 'ice') addPlat(o.x, o.y, o.z, 6, 0.8, 6, 'ice', { color: '#bae6fd' });
      else if (o.kind === 'speed') addPlat(o.x, o.y, o.z, 4.5, 0.6, 6.5, 'speed', { color: '#22c55e' });
      else if (o.kind === 'moving') addPlat(o.x, o.y, o.z, 5, 0.9, 5, 'moving', { color: '#fde047', amp: 4.5, speed: 1.5 });
      else if (o.kind === 'hammer') { addPlat(o.x, o.y - 0.5, o.z, 6, 1, 6, 'static'); addHaz('hammer', o.x, o.y + 1.6, o.z, { r: 3.4, speed: 2.0 }); }
      else if (o.kind === 'sweeper') { addPlat(o.x, o.y - 0.5, o.z, 7, 1, 7, 'static'); addHaz('sweeper', o.x, o.y + 0.7, o.z, { r: 3.6, speed: 1.9 }); }
      else if (o.kind === 'finish') { addPlat(o.x, o.y - 0.5, o.z, 10, 1.5, 6, 'finish', { color: '#fde047' }); finishZ = o.z; props.push({ type: 'arch', x: o.x, y: o.y, z: o.z, col: '#ff5d8f' }); }
    });
    if (finishZ === 0) { finishZ = -28; addPlat(0, -1, -28, 12, 2, 7, 'finish', { color: '#fde047' }); props.push({ type: 'arch', x: 0, y: 0, z: -28, col: '#ff5d8f' }); }
    spawn = [0, 1.5, 6];
  } else if (stage.mode === 'race') {
    // ── RACE PARTY: Start -> 4..7 segments from 15 obstacle archetypes -> Finish! ──
    addPlat(0, -1, 0, 15, 2, 10, 'static', { color: th.plat });
    let z = -5, y = 0;
    const segCount = 4 + Math.min(3, Math.floor(stage.diff * 0.65));
    const speedMul = 0.85 + stage.diff * 0.22;
    const pool = ['hammer', 'sweeper', 'conveyor', 'moving', 'bounce', 'turntable', 'ice', 'speed', 'pendulum', 'gate', 'laser', 'boulder', 'beam', 'hex_bridge'];

    for (let s = 0; s < segCount; s++) {
      const pick = pool[Math.floor(rng() * pool.length)];
      if (pick === 'hammer') {
        addPlat(0, y - 1, z - 8, 12, 2, 16, 'static');
        addHaz('hammer', -3, y + 1.4, z - 5, { r: 3.4, speed: 2.0 * speedMul });
        addHaz('hammer', 3, y + 1.4, z - 11, { r: 3.4, speed: 2.2 * speedMul });
        addPickup(0, y + 1.2, z - 8);
        z -= 16;
      } else if (pick === 'sweeper') {
        addPlat(0, y - 1, z - 7, 13, 2, 14, 'static');
        addHaz('sweeper', 0, y + 0.55, z - 7, { r: 5.2, speed: 1.9 * speedMul });
        coins.push({ x: -3.5, y: y + 1.2, z: z - 7, got: false }, { x: 3.5, y: y + 1.2, z: z - 7, got: false });
        z -= 14;
      } else if (pick === 'conveyor') {
        addPlat(0, y - 1, z - 8, 10, 2, 16, 'conveyor', { color: '#334155', dir: rng() < 0.5 ? 1 : -1 });
        addHaz('hammer', 0, y + 1.4, z - 8, { r: 3.8, speed: 2.1 * speedMul });
        z -= 16;
      } else if (pick === 'moving') {
        addPlat(0, y - 1, z - 5, 5.5, 1.4, 5.5, 'moving', { color: th.acc, amp: 4.0, speed: 1.4 * speedMul });
        addPlat(0, y - 1, z - 12, 5.5, 1.4, 5.5, 'moving', { color: th.trim, amp: 4.0, speed: 1.6 * speedMul, phase: 2.1 });
        z -= 16;
      } else if (pick === 'bounce') {
        addPlat(0, y - 1, z - 3.5, 10, 2, 7, 'static');
        addPlat(0, y + 0.1, z - 3.5, 4.4, 0.5, 4.4, 'bounce', { color: '#ff5d8f' });
        y += 2.6;
        addPlat(0, y - 1, z - 13, 12, 2, 8, 'static');
        coins.push({ x: 0, y: y + 1.6, z: z - 8.5, got: false });
        z -= 17;
      } else if (pick === 'turntable') {
        addPlat(0, y - 0.8, z - 7, 11, 1.6, 11, 'turntable', { color: th.acc });
        coins.push({ x: 0, y: y + 1.2, z: z - 7, got: false });
        z -= 14;
      } else if (pick === 'ice') {
        addPlat(0, y - 1, z - 8, 11, 2, 16, 'ice', { color: '#bae6fd' });
        addHaz('pendulum', 0, y + 5.2, z - 8, { amp: 4.2, speed: 2.1 * speedMul });
        z -= 16;
      } else if (pick === 'speed') {
        addPlat(0, y - 1, z - 8, 10, 2, 16, 'speed', { color: '#22c55e' });
        addPickup(-2.5, y + 1.2, z - 6);
        addPickup(2.5, y + 1.2, z - 6);
        z -= 16;
      } else if (pick === 'pendulum') {
        addPlat(0, y - 1, z - 7, 10, 2, 14, 'static');
        addHaz('pendulum', 0, y + 5.2, z - 4, { amp: 4.0, speed: 2.0 * speedMul });
        addHaz('pendulum', 0, y + 5.2, z - 10, { amp: 4.0, speed: 2.3 * speedMul, phase: 1.5 });
        z -= 14;
      } else if (pick === 'gate') {
        addPlat(0, y - 1, z - 7, 12, 2, 14, 'static');
        addHaz('gate', -3.2, y + 1.3, z - 7, { w: 4.2, h: 2.4, amp: 2.6, speed: 1.8 * speedMul });
        addHaz('gate', 3.2, y + 1.3, z - 7, { w: 4.2, h: 2.4, amp: 2.6, speed: 1.8 * speedMul, phase: 3.14 });
        z -= 14;
      } else if (pick === 'laser') {
        addPlat(0, y - 1, z - 7, 11, 2, 14, 'static');
        addHaz('laser', 0, y + 0.7, z - 5, { w: 10.5, speed: 1.6 * speedMul });
        addHaz('laser', 0, y + 0.7, z - 9, { w: 10.5, speed: 1.8 * speedMul, phase: 2.0 });
        z -= 14;
      } else if (pick === 'boulder') {
        addPlat(0, y - 1, z - 8, 12, 2, 16, 'static');
        addHaz('boulder', -3.2, y + 1.0, z - 14, { r: 1.25, speed: 7.5 * speedMul, amp: 14 });
        addHaz('boulder', 3.2, y + 1.0, z - 14, { r: 1.25, speed: 6.5 * speedMul, amp: 14, phase: 1.8 });
        z -= 16;
      } else if (pick === 'beam') {
        addPlat(0, y - 1, z - 7, 2.8, 1.8, 14, 'static', { color: th.trim });
        addPlat(-4.4, y - 1, z - 7, 2.2, 1.8, 12, 'static', { color: th.acc });
        addPlat(4.4, y - 1, z - 7, 2.2, 1.8, 12, 'static', { color: th.acc });
        coins.push({ x: 0, y: y + 1.2, z: z - 7, got: false });
        z -= 14;
      } else {
        // hex bridge
        for (let r = 0; r < 4; r++) {
          for (let c = -1; c <= 1; c++) {
            addPlat(c * 3.4 + (r % 2) * 1.4, y - 0.5, z - 2.6 - r * 3.1, 3.0, 0.8, 3.0, 'hex', { color: ['#ffcf33','#ff5d8f','#22d3ee','#4ade80'][(r + c + 4) % 4] });
          }
        }
        z -= 14;
      }
      // Checkpoint / breather pad
      addPlat(0, y - 1, z - 2.5, 11, 2, 5, 'checkpoint', { color: th.plat, trim: '#22c55e' });
      z -= 5;
    }
    finishZ = z - 5;
    addPlat(0, y - 1, finishZ, 16, 2, 10, 'finish', { color: '#fde047' });
    props.push({ type: 'arch', x: 0, y, z: finishZ, col: th.trim });
    props.push({ type: 'crown', x: 0, y: y + 3.2, z: finishZ });
    spawn = [0, 1.5, 2];
  } else if (stage.mode === 'survival') {
    // ── SURVIVAL PARTY: Hex Drop / Sweeper Arena / Crumble Ring ──
    const variant = stage.id % 3;
    const sp = 0.9 + stage.diff * 0.25;
    if (variant === 0) {
      // Multi-layer Hex-a-Drop!
      const colors = ['#ff5d8f', '#ffcf33', '#22d3ee'];
      for (let layer = 0; layer < 2; layer++) {
        const ly = -layer * 5.2;
        for (let q = -3; q <= 3; q++) {
          for (let r = -3; r <= 3; r++) {
            const x = q * 3.0 + (r & 1 ? 1.5 : 0);
            const z = r * 2.65;
            if (Math.hypot(x, z) > 10.6) continue;
            addPlat(x, ly - 0.5, z, 2.75, 0.7, 2.75, 'hex', { color: colors[(layer + Math.abs(q + r)) % 3] });
          }
        }
      }
      spawn = [0, 1.4, 0];
    } else if (variant === 1) {
      // Sweeper Spin + Turntable Knockout
      addPlat(0, -1, 0, 19, 2, 19, 'turntable', { color: th.plat });
      addHaz('sweeper', 0, 0.65, 0, { r: 8.8, speed: 1.5 * sp });
      addHaz('sweeper', 0, 0.65, 0, { r: 8.8, speed: 1.5 * sp, phase: 3.14 });
      addPickup(4.5, 1.2, 0); addPickup(-4.5, 1.2, 0);
      spawn = [0, 1.5, 5];
    } else {
      // Laser & Hammer Ring Arena
      addPlat(0, -1, 0, 18, 2, 18, 'static', { color: th.plat });
      addHaz('hammer', 0, 1.4, 0, { r: 6.5, speed: 1.7 * sp });
      addHaz('laser', 0, 0.65, -4.5, { w: 15, speed: 1.4 * sp });
      addHaz('laser', 0, 0.65, 4.5, { w: 15, speed: 1.4 * sp, phase: 1.8 });
      addPickup(0, 1.2, 6); addPickup(0, 1.2, -6);
      spawn = [0, 1.5, 6];
    }
    finishZ = -999;
  } else {
    // ── SCORE PARTY: Coin & Star Rush Arena ──
    addPlat(0, -1, 0, 26, 2, 26, 'static', { color: th.plat });
    addPlat(0, 0.1, 0, 6, 0.6, 6, 'bounce', { color: '#ff5d8f' });
    addHaz('sweeper', 0, 0.75, 0, { r: 10.5, speed: 1.4 + stage.diff * 0.22 });
    addHaz('hammer', -7, 1.5, -7, { r: 3.5, speed: 1.8 });
    addHaz('hammer', 7, 1.5, 7, { r: 3.5, speed: -1.8 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283;
      const rad = 4 + (i % 3) * 3.5;
      coins.push({ x: Math.cos(a) * rad, y: 1.2 + (i % 2) * 0.8, z: Math.sin(a) * rad, got: false });
    }
    addPickup(-8, 1.2, 0); addPickup(8, 1.2, 0); addPickup(0, 1.2, -8); addPickup(0, 1.2, 8);
    finishZ = -999;
    spawn = [0, 1.5, 9];
  }

  return { stage, plats, hazards, coins, pickups, pianoKeys, props, finishZ, spawn, soccer };
}

/* ── 6. EGGY PARTY 3D GAME CONTROLLER ───────────────────────────────────── */
class EggyPartyApp {
  constructor() {
    this.canvas = document.getElementById('gl-canvas');
    this.gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!this.gl) { document.getElementById('no-webgl').style.display = 'flex'; return; }

    this.skyProg = mkProg(this.gl, SHADERS.skyVS, SHADERS.skyFS);
    this.toyProg = mkProg(this.gl, SHADERS.toyVS, SHADERS.toyFS);
    this.fsVao = this.gl.createVertexArray();
    this.meshes = buildMeshes(this.gl);

    // Saved player profile
    this.profile = { color: '#ffcf33', face: 'happy', hat: 'crown', coins: 250, wins: 0 };
    try { Object.assign(this.profile, JSON.parse(localStorage.getItem('eggy_profile') || '{}')); } catch (_) {}
    this.customObjs = [
      { kind: 'plat', x: 0, y: 0, z: -6 },
      { kind: 'bounce', x: 0, y: 0.4, z: -13 },
      { kind: 'hammer', x: 0, y: 0.8, z: -20 },
      { kind: 'finish', x: 0, y: 0.8, z: -28 }
    ];
    try { const s = localStorage.getItem('eggy_workshop'); if (s) this.customObjs = JSON.parse(s); } catch (_) {}

    // Game state
    this.screen = 'menu'; // 'menu' | 'play' | 'workshop'
    this.classicRound = 0; // 1..3 when in classic tournament
    this.level = null;
    this.entities = [];
    this.player = null;
    this.bombs = [];
    this.bowlings = [];
    this.particles = [];
    this.timer = 90;
    this.elapsed = 0;
    this.qualified = 0;
    this.qualLimit = 10;
    this.score = 0;
    this.time = 0;
    this.ended = false;

    // Camera
    this.camYaw = 0;
    this.camPitch = 0.44;
    this.camDist = 11.5;

    // Controls
    this.keys = {};
    this.joy = { x: 0, y: 0, active: false, id: null, ox: 0, oy: 0 };
    this.dragCam = { active: false, id: null, lx: 0, ly: 0 };
    this.wsTool = 'plat';

    // Stage browser filters
    this.stFilter = { mode: 'all', theme: 'all', q: '', page: 0 };

    this._initUI();
    this._bindEvents();
    this._resize();
    this._enterIsland(true); // Live 3D Eggy Island behind main menu!
    this._last = performance.now();
    requestAnimationFrame(t => this._loop(t));
  }

  _saveProfile() {
    try { localStorage.setItem('eggy_profile', JSON.stringify(this.profile)); } catch (_) {}
    document.getElementById('stat-coins').textContent = this.profile.coins;
    document.getElementById('stat-wins').textContent = this.profile.wins;
  }

  _resize() {
    const dpr = Math.min(2.0, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
    this.canvas.height = Math.max(240, Math.floor(window.innerHeight * dpr));
    this.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    this.camDist = this.aspect < 0.8 ? 13.5 : 10.8;
  }

  _banner(txt, dur = 1.6) {
    const el = document.getElementById('center-banner');
    el.textContent = txt;
    el.classList.add('show');
    clearTimeout(this._banT);
    this._banT = setTimeout(() => el.classList.remove('show'), dur * 1000);
  }

  _spawnEntities(count = 16) {
    this.entities = [];
    const sp = this.level.spawn;
    const mkEgg = (isPlayer, i) => ({
      isPlayer,
      name: isPlayer ? 'Kamu' : BOT_NAMES[i % BOT_NAMES.length],
      x: sp[0] + ((i % 4) - 1.5) * 1.9,
      y: sp[1] + 0.5,
      z: sp[2] + Math.floor(i / 4) * 1.7 - 1.2,
      vx: 0, vy: 0, vz: 0,
      rotY: Math.PI,
      radius: 0.65,
      color: isPlayer ? this.profile.color : EGGY_COLORS[(i + 1) % EGGY_COLORS.length],
      face: isPlayer ? this.profile.face : EGGY_FACES[i % EGGY_FACES.length].id,
      hat: isPlayer ? this.profile.hat : EGGY_HATS[i % EGGY_HATS.length].id,
      grounded: false,
      rollTimer: 0, rollCD: 0,
      diveTimer: 0, diveCD: 0,
      item: null,
      finished: false,
      eliminated: false,
      score: 0,
      cp: [sp[0], sp[1] + 0.5, sp[2]],
      aiStrafe: (Math.random() - 0.5) * 2.5,
      aiTimer: Math.random() * 2,
      squash: 1,
      rollSpin: 0,
      stun: 0
    });
    this.player = mkEgg(true, 0);
    this.entities.push(this.player);
    for (let i = 1; i < count; i++) this.entities.push(mkEgg(false, i));
  }

  _enterIsland(isMenuBg = false) {
    const stage = { id: 0, code: 'HUB', name: 'Eggy Island', mode: 'island', theme: THEMES[0], diff: 1, seed: 777 };
    this.level = buildLevel(stage);
    this._spawnEntities(isMenuBg ? 10 : 12);
    this.bombs = []; this.bowlings = []; this.particles = [];
    this.ended = false; this.classicRound = 0;
    this.screen = isMenuBg ? 'menu' : 'play';
    document.getElementById('menu-overlay').style.display = isMenuBg ? 'flex' : 'none';
    document.getElementById('hud').style.display = isMenuBg ? 'none' : 'block';
    document.getElementById('workshop-hud').style.display = 'none';
    document.getElementById('island-bar').style.display = isMenuBg ? 'none' : 'flex';
    document.getElementById('hud-qual-wrap').style.display = 'none';
    document.getElementById('hud-progress-wrap').style.display = 'none';
    document.getElementById('hud-round').textContent = 'Lobby Santai';
    document.getElementById('hud-stage').textContent = 'Eggy Island';
    document.getElementById('hud-timer').textContent = '∞';
    this.camYaw = 0; this.camPitch = 0.42;
  }

  startClassic() {
    sfx.unlock();
    this.classicRound = 1;
    this._startClassicRound();
  }

  _startClassicRound() {
    const pool = this.classicRound === 1
      ? STAGE_CATALOG.filter(s => s.mode === 'race')
      : this.classicRound === 2
        ? STAGE_CATALOG.filter(s => s.mode === 'survival')
        : STAGE_CATALOG.filter(s => s.mode === 'score' || s.mode === 'survival');
    const st = pool[Math.floor(Math.random() * pool.length)];
    this.startStage(st, true);
  }

  startStage(stage, isClassic = false) {
    sfx.unlock();
    if (!isClassic) this.classicRound = 0;
    this.level = buildLevel(stage);
    const botCount = this.classicRound === 3 ? 6 : this.classicRound === 2 ? 10 : 16;
    this._spawnEntities(botCount);
    this.bombs = []; this.bowlings = []; this.particles = [];
    this.timer = stage.mode === 'race' ? 95 : 60;
    this.elapsed = 0;
    this.qualified = 0;
    this.qualLimit = this.classicRound === 3 ? 1 : Math.max(1, Math.floor(botCount * 0.62));
    this.score = 0;
    this.ended = false;
    this.camYaw = 0; this.camPitch = 0.42;
    this.screen = 'play';
    document.getElementById('menu-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    document.getElementById('workshop-hud').style.display = 'none';
    document.getElementById('island-bar').style.display = 'none';
    document.getElementById('hud-qual-wrap').style.display = 'inline-flex';
    document.getElementById('hud-progress-wrap').style.display = stage.mode === 'race' ? 'block' : 'none';
    document.getElementById('hud-round').textContent = this.classicRound ? `Ronde ${this.classicRound}/3` : stage.mode.toUpperCase();
    document.getElementById('hud-stage').textContent = `${stage.code} ${stage.name}`;
    document.getElementById('hud-qual-lbl').textContent = stage.mode === 'score' ? 'Skor' : (stage.mode === 'survival' ? 'Tersisa' : 'Lolos');
    this._updateItemUI();
    this._banner('MULAI! 🎉', 1.2);
  }

  enterWorkshop() {
    sfx.unlock();
    this.screen = 'workshop';
    this.level = buildLevel({ id: 999, code: 'WS', name: 'Custom Map', mode: 'workshop', theme: THEMES[0], diff: 2, seed: 1, customObjs: this.customObjs });
    this.entities = [];
    this.camYaw = 0.45; this.camPitch = 0.68; this.camDist = 26;
    document.getElementById('menu-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'none';
    document.getElementById('workshop-hud').style.display = 'block';
    document.getElementById('ws-count').textContent = `${this.customObjs.length} objek`;
  }

  _updateItemUI() {
    const btn = document.getElementById('btn-item');
    const ico = document.getElementById('item-ico');
    if (this.player && this.player.item) {
      const it = ITEMS.find(x => x.id === this.player.item);
      ico.textContent = it ? it.ico : '📦';
      btn.classList.add('ready');
    } else {
      ico.textContent = '📦';
      btn.classList.remove('ready');
    }
  }

  _doJump(e) {
    if (!e.grounded && e.vy < -2) return;
    if (e.grounded) {
      e.vy = 11.4; e.grounded = false; e.squash = 1.32;
      if (e.isPlayer) sfx.jump();
    }
  }
  _doRoll(e) {
    if (e.rollCD > 0) return;
    e.rollTimer = 2.0; e.rollCD = 4.2;
    if (e.isPlayer) sfx.roll();
  }
  _doDive(e) {
    if (e.diveCD > 0) return;
    e.diveTimer = 0.35; e.diveCD = 1.4;
    const fx = Math.sin(e.rotY), fz = Math.cos(e.rotY);
    e.vx += fx * 11; e.vz += fz * 11; e.vy = Math.max(e.vy, 4.2); e.grounded = false;
    if (e.isPlayer) sfx.dive();
  }
  _useItem(e) {
    if (!e.item) return;
    const it = e.item; e.item = null;
    if (e.isPlayer) this._updateItemUI();
    const fx = Math.sin(e.rotY), fz = Math.cos(e.rotY);
    if (it === 'rocket') {
      e.vx += fx * 18; e.vz += fz * 18; e.vy = 5; e.rollTimer = 1.4;
      if (e.isPlayer) sfx.bounce();
    } else if (it === 'fish') {
      if (e.isPlayer) sfx.slap();
      for (const o of this.entities) {
        if (o === e) continue;
        const d = Math.hypot(o.x - e.x, o.z - e.z);
        if (d < 3.6) {
          const nx = (o.x - e.x) / (d || 1), nz = (o.z - e.z) / (d || 1);
          o.vx += nx * 16; o.vz += nz * 16; o.vy = 7; o.stun = 0.6;
        }
      }
      this._burst(e.x + fx, e.y + 0.5, e.z + fz, [1, 0.85, 0.2], 12);
    } else if (it === 'bowling') {
      this.bowlings.push({ x: e.x + fx * 1.1, y: e.y + 0.5, z: e.z + fz * 1.1, vx: fx * 18, vz: fz * 18, life: 4.0, owner: e });
      if (e.isPlayer) sfx.roll();
    } else if (it === 'bomb') {
      this.bombs.push({ x: e.x, y: e.y + 0.3, z: e.z, fuse: 2.0 });
      if (e.isPlayer) sfx.bonk();
    }
  }

  _burst(x, y, z, col, count = 10) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 8, vy: 2 + Math.random() * 6, vz: (Math.random() - 0.5) * 8,
        col, life: 0.45 + Math.random() * 0.35, maxLife: 0.8, s: 0.16 + Math.random() * 0.16
      });
    }
  }

  _endRound(win, title, sub, coins) {
    if (this.ended) return;
    this.ended = true;
    this.profile.coins += coins;
    if (this.classicRound === 3 && win) this.profile.wins += 1;
    this._saveProfile();
    if (win) sfx.fanfare();
    document.getElementById('res-emoji').textContent = win ? (this.classicRound === 3 ? '👑' : '🎉') : '😢';
    document.getElementById('res-title').textContent = title;
    document.getElementById('res-sub').textContent = sub;
    const mm = String(Math.floor(this.elapsed / 60)).padStart(2, '0');
    const ss = String(Math.floor(this.elapsed % 60)).padStart(2, '0');
    document.getElementById('res-time').textContent = `${mm}:${ss}`;
    document.getElementById('res-coins').textContent = `+${coins} 🪙`;
    const pb = document.getElementById('res-primary');
    if (win && this.classicRound > 0 && this.classicRound < 3) {
      pb.textContent = `Ronde ${this.classicRound + 1}/3 →`;
      pb.onclick = () => { document.getElementById('modal-result').close(); this.classicRound++; this._startClassicRound(); };
    } else if (this.level.stage.mode === 'workshop') {
      pb.textContent = 'Kembali ke Workshop';
      pb.onclick = () => { document.getElementById('modal-result').close(); this.enterWorkshop(); };
    } else {
      pb.textContent = 'Main Lagi ↻';
      pb.onclick = () => {
        document.getElementById('modal-result').close();
        if (this.classicRound) this.startClassic();
        else this.startStage(this.level.stage);
      };
    }
    document.getElementById('modal-result').showModal();
  }

  _update(dt) {
    this.time += dt;
    const lv = this.level;
    if (!lv) return;

    // Update moving platforms & hazards
    for (const p of lv.plats) {
      if (p.type === 'moving') {
        p.x = p.baseX + Math.sin(this.time * p.speed + p.phase) * p.amp;
      } else if (p.type === 'hex' && p.fallTimer >= 0 && !p.fallen) {
        p.fallTimer -= dt;
        if (p.fallTimer <= 0) { p.fallen = true; p.y -= 30; }
      }
    }
    for (const h of lv.hazards) {
      if (h.type === 'hammer' || h.type === 'sweeper') h.phase += h.speed * dt;
      else if (h.type === 'pendulum') {
        h.phase += h.speed * dt;
        h.x = h.bx + Math.sin(h.phase) * h.amp;
        h.y = h.by - Math.cos(Math.sin(h.phase) * 0.7) * 3.8;
      } else if (h.type === 'gate') {
        h.x = h.bx + Math.sin(this.time * h.speed + h.phase) * h.amp;
      } else if (h.type === 'boulder') {
        h.phase += dt * h.speed * 0.35;
        h.z = h.bz + ((h.phase * 4) % h.amp);
      } else if (h.type === 'laser') {
        h.phase += dt * h.speed;
      }
    }
    for (const pk of lv.pickups) {
      if (!pk.active) { pk.respawn -= dt; if (pk.respawn <= 0) pk.active = true; }
    }
    for (const k of lv.pianoKeys) { k.press = Math.max(0, k.press - dt * 4); }

    if (this.screen === 'workshop') return;

    // Soccer ball on Eggy Island
    if (lv.soccer) {
      const b = lv.soccer;
      b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.vx *= Math.pow(0.4, dt); b.vz *= Math.pow(0.4, dt);
      if (b.y < 1.35) { b.y = 1.35; if (b.vy < -1) b.vy *= -0.65; else b.vy = 0; }
      if (Math.hypot(b.x, b.z) > 12) { const d = Math.hypot(b.x, b.z); b.x *= 12/d; b.z *= 12/d; b.vx *= -0.6; b.vz *= -0.6; }
    }

    // Update entities
    const mode = lv.stage.mode;
    for (const e of this.entities) {
      if (e.finished || e.eliminated) continue;
      e.rollCD = Math.max(0, e.rollCD - dt);
      e.diveCD = Math.max(0, e.diveCD - dt);
      e.rollTimer = Math.max(0, e.rollTimer - dt);
      e.diveTimer = Math.max(0, e.diveTimer - dt);
      e.stun = Math.max(0, e.stun - dt);
      e.squash = M.lerp(e.squash, 1, Math.min(1, dt * 12));

      let mx = 0, mz = 0;
      if (e.isPlayer && this.screen === 'play' && !this.ended) {
        let ix = this.joy.x, iy = this.joy.y;
        if (this.keys['a'] || this.keys['arrowleft']) ix -= 1;
        if (this.keys['d'] || this.keys['arrowright']) ix += 1;
        if (this.keys['w'] || this.keys['arrowup']) iy -= 1;
        if (this.keys['s'] || this.keys['arrowdown']) iy += 1;
        const l = Math.hypot(ix, iy);
        if (l > 1) { ix /= l; iy /= l; }
        const sY = Math.sin(this.camYaw), cY = Math.cos(this.camYaw);
        mx = ix * cY + iy * sY;
        mz = -ix * sY + iy * cY;
      } else {
        // AI Brain
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) { e.aiTimer = 1.0 + Math.random() * 1.4; e.aiStrafe = (Math.random() - 0.5) * 4.0; }
        if (mode === 'race' || mode === 'workshop') {
          mx = M.clamp((e.aiStrafe - e.x) * 0.35, -0.8, 0.8);
          mz = -1;
          if (Math.random() < 0.008) this._doRoll(e);
          if (Math.random() < 0.015) this._doJump(e);
        } else if (mode === 'survival') {
          // Seek nearest solid hex or stay near center
          let tx = Math.sin(this.time * 0.8 + e.x) * 4, tz = Math.cos(this.time * 0.8 + e.z) * 4;
          const dist = Math.hypot(e.x, e.z);
          if (dist > 7.5) { tx = 0; tz = 0; }
          mx = M.clamp((tx - e.x) * 0.5, -1, 1);
          mz = M.clamp((tz - e.z) * 0.5, -1, 1);
          if (Math.random() < 0.018) this._doJump(e);
        } else if (mode === 'score') {
          const nc = lv.coins.find(c => !c.got);
          if (nc) { const d = Math.hypot(nc.x - e.x, nc.z - e.z) || 1; mx = (nc.x - e.x) / d; mz = (nc.z - e.z) / d; }
        } else {
          mx = Math.sin(this.time * 0.6 + e.aiStrafe) * 0.6;
          mz = Math.cos(this.time * 0.5 + e.aiStrafe) * 0.6;
        }
        if (e.item && Math.random() < 0.01) this._useItem(e);
      }

      const maxSp = e.rollTimer > 0 ? 13.8 : 8.2;
      if (e.stun <= 0) {
        const accel = e.grounded ? (e._onIce ? 8 : 34) : 14;
        e.vx = M.lerp(e.vx, mx * maxSp, Math.min(1, dt * accel * 0.2));
        e.vz = M.lerp(e.vz, mz * maxSp, Math.min(1, dt * accel * 0.2));
        if (Math.hypot(mx, mz) > 0.12) e.rotY = Math.atan2(mx, mz);
      }
      if (e.rollTimer > 0) e.rollSpin += dt * 14; else e.rollSpin = 0;

      // Gravity & integrate
      e.vy -= 26 * dt;
      e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
      e.grounded = false; e._onIce = false;

      // Platform collisions
      for (const p of lv.plats) {
        if (p.fallen) continue;
        if (Math.abs(e.x - p.x) < p.w * 0.5 + 0.36 && Math.abs(e.z - p.z) < p.d * 0.5 + 0.36) {
          const top = p.y + p.h * 0.5;
          if (e.y - e.radius <= top + 0.22 && e.y - e.radius >= top - 0.9 && e.vy <= 0.5) {
            e.y = top + e.radius;
            e.vy = 0; e.grounded = true;
            if (p.type === 'bounce') { e.vy = 17.5; e.grounded = false; e.squash = 1.4; if (e.isPlayer) sfx.bounce(); this._burst(e.x, top, e.z, [1,0.4,0.6], 8); }
            else if (p.type === 'ice') e._onIce = true;
            else if (p.type === 'conveyor') e.vz += p.dir * 8.5 * dt;
            else if (p.type === 'speed') e.vz -= 18 * dt;
            else if (p.type === 'turntable') {
              const a = 1.15 * dt, dx = e.x - p.x, dz = e.z - p.z;
              e.x = p.x + dx * Math.cos(a) - dz * Math.sin(a);
              e.z = p.z + dx * Math.sin(a) + dz * Math.cos(a);
            } else if (p.type === 'hex' && p.fallTimer < 0) {
              p.fallTimer = 0.55;
            } else if (p.type === 'checkpoint') {
              e.cp = [p.x, top + 1.0, p.z];
            } else if (p.type === 'finish' && !e.finished && (mode === 'race' || mode === 'workshop')) {
              e.finished = true; this.qualified++;
              this._burst(e.x, e.y + 1, e.z, [1, 0.85, 0.2], 18);
              if (e.isPlayer) {
                this._endRound(true, this.qualified === 1 ? 'JUARA #1! 🏆' : 'LOLOS! 🎉', `Kamu finis di posisi #${this.qualified}`, 45 + Math.max(0, (10 - this.qualified) * 10));
              }
            }
          }
        }
      }

      // Floor Piano on Eggy Island
      if (mode === 'island') {
        for (const k of lv.pianoKeys) {
          if (Math.abs(e.x - k.x) < k.w * 0.5 && Math.abs(e.z - k.z) < k.d * 0.5 && e.y < 1.6 && e.grounded) {
            if (k.press <= 0.1 && e.isPlayer) sfx.note(k.note);
            k.press = 1.0;
          }
        }
        if (lv.soccer) {
          const b = lv.soccer, d = Math.hypot(b.x - e.x, b.z - e.z);
          if (d < b.r + e.radius) {
            const nx = (b.x - e.x) / (d || 1), nz = (b.z - e.z) / (d || 1);
            b.vx += nx * 12; b.vz += nz * 12; b.vy = 4.5;
            if (e.isPlayer) sfx.bonk();
          }
        }
      }

      // Hazard collisions
      for (const h of lv.hazards) {
        if (h.type === 'hammer' || h.type === 'sweeper') {
          const hx = h.x + Math.cos(h.phase) * (h.r * 0.6);
          const hz = h.z + Math.sin(h.phase) * (h.r * 0.6);
          const dist = Math.hypot(e.x - hx, e.z - hz);
          const segY = Math.abs(e.y - h.y);
          if (dist < (h.type === 'hammer' ? 1.55 : h.r * 0.45) && segY < 1.35) {
            const nx = (e.x - h.x) / (Math.hypot(e.x - h.x, e.z - h.z) || 1);
            const nz = (e.z - h.z) / (Math.hypot(e.x - h.x, e.z - h.z) || 1);
            e.vx = nx * 14; e.vz = nz * 14; e.vy = 7.5; e.stun = 0.4;
            if (e.isPlayer) sfx.bonk();
          }
        } else if (h.type === 'pendulum' || h.type === 'boulder') {
          if (Math.hypot(e.x - h.x, e.y - h.y, e.z - h.z) < 1.75) {
            e.vx = (e.x - h.x) * 8; e.vy = 8; e.vz = 6; e.stun = 0.45;
            if (e.isPlayer) sfx.bonk();
          }
        } else if (h.type === 'gate') {
          if (Math.abs(e.x - h.x) < h.w * 0.5 + 0.5 && Math.abs(e.z - h.z) < 0.9 && Math.abs(e.y - h.y) < h.h) {
            e.vz = 9; e.vy = 4; if (e.isPlayer) sfx.bonk();
          }
        } else if (h.type === 'laser' && Math.sin(h.phase) > 0.25) {
          if (Math.abs(e.z - h.z) < 0.6 && Math.abs(e.x - h.x) < h.w * 0.5 && e.y < h.y + 0.9) {
            e.vy = 9; e.vz = 8; e.stun = 0.35; if (e.isPlayer) sfx.bonk();
          }
        }
      }

      // Coins & Item Pickups
      for (const c of lv.coins) {
        if (!c.got && Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z) < 1.4) {
          c.got = true; e.score += 10;
          if (e.isPlayer) { this.score += 10; this.profile.coins += 5; sfx.coin(); }
        }
      }
      for (const pk of lv.pickups) {
        if (pk.active && Math.hypot(e.x - pk.x, e.y - pk.y, e.z - pk.z) < 1.45) {
          pk.active = false; pk.respawn = 6.0;
          if (!e.item) { e.item = pk.item; if (e.isPlayer) { sfx.coin(); this._updateItemUI(); } }
        }
      }

      // Fall off void!
      if (e.y < -10) {
        if (mode === 'survival') {
          e.eliminated = true;
          if (e.isPlayer) this._endRound(false, 'TERELIMINASI! 😢', 'Kamu terjatuh ke luar arena.', 15);
        } else {
          e.x = e.cp[0]; e.y = e.cp[1] + 2; e.z = e.cp[2]; e.vx = e.vy = e.vz = 0;
        }
      }
    }

    // Eggy-to-Eggy bouncy collisions!
    for (let i = 0; i < this.entities.length; i++) {
      for (let j = i + 1; j < this.entities.length; j++) {
        const a = this.entities[i], b = this.entities[j];
        if (a.finished || b.finished || a.eliminated || b.eliminated) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d < 1.25 && d > 0.001 && Math.abs(a.y - b.y) < 1.3) {
          const nx = dx / d, nz = dz / d, push = (1.25 - d) * 0.5;
          a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
          if (a.rollTimer > 0) { b.vx += nx * 13; b.vz += nz * 13; b.vy = 5; }
          if (b.rollTimer > 0) { a.vx -= nx * 13; a.vz -= nz * 13; a.vy = 5; }
        }
      }
    }

    // Update bowling balls & bombs
    for (let i = this.bowlings.length - 1; i >= 0; i--) {
      const b = this.bowlings[i]; b.life -= dt; b.x += b.vx * dt; b.z += b.vz * dt;
      for (const e of this.entities) {
        if (e !== b.owner && Math.hypot(e.x - b.x, e.z - b.z) < 1.3) { e.vx += b.vx * 0.9; e.vy = 8; e.vz += b.vz * 0.9; }
      }
      if (b.life <= 0) this.bowlings.splice(i, 1);
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const bm = this.bombs[i]; bm.fuse -= dt;
      if (bm.fuse <= 0) {
        sfx.boom(); this._burst(bm.x, bm.y + 0.5, bm.z, [1, 0.45, 0.1], 20);
        for (const e of this.entities) {
          const d = Math.hypot(e.x - bm.x, e.z - bm.z);
          if (d < 4.5) { e.vx += (e.x - bm.x) * 4; e.vz += (e.z - bm.z) * 4; e.vy = 11; }
        }
        this.bombs.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i]; pt.life -= dt; pt.vy -= 18 * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // HUD & Round Win Conditions
    if (this.screen === 'play' && mode !== 'island' && !this.ended) {
      this.elapsed += dt;
      this.timer = Math.max(0, this.timer - dt);
      const mm = String(Math.floor(this.timer / 60)).padStart(2, '0');
      const ss = String(Math.floor(this.timer % 60)).padStart(2, '0');
      document.getElementById('hud-timer').textContent = `${mm}:${ss}`;
      if (mode === 'race') {
        document.getElementById('hud-qual').textContent = `${this.qualified}/${this.qualLimit}`;
        const pct = M.clamp((this.player.z - lv.spawn[2]) / Math.min(-1, lv.finishZ - lv.spawn[2]), 0, 1);
        document.getElementById('hud-progress').style.width = `${Math.round(pct * 100)}%`;
        if (this.qualified >= this.qualLimit && !this.player.finished) this._endRound(false, 'WAKTU HABIS / PENUH!', 'Kuota lolos sudah penuh.', 10);
      } else if (mode === 'survival') {
        const alive = this.entities.filter(x => !x.eliminated).length;
        document.getElementById('hud-qual').textContent = `${alive}`;
        if (alive <= 1 && !this.player.eliminated) this._endRound(true, 'SURVIVOR TERAKHIR! 🏆', 'Kamu bertahan sampai akhir!', 65);
        else if (this.timer <= 0 && !this.player.eliminated) this._endRound(true, 'SELAMAT! 🎉', 'Waktu habis & kamu masih hidup!', 55);
      } else if (mode === 'score') {
        document.getElementById('hud-qual').textContent = `${this.score}`;
        if (this.timer <= 0) this._endRound(true, 'SELESAI! 🪙', `Total skor kamu: ${this.score} poin`, Math.max(20, this.score));
      }
      if (this.timer <= 0 && mode === 'race' && !this.player.finished) this._endRound(false, 'WAKTU HABIS!', 'Coba lagi agar lebih cepat!', 10);

      // Update Roll cooldown UI
      document.getElementById('roll-cd').style.transform = `scaleY(${M.clamp(this.player.rollCD / 4.2, 0, 1)})`;
    }
  }

  _render() {
    const gl = this.gl;
    const w = this.canvas.width, h = this.canvas.height;
    const lv = this.level;
    const th = lv.stage.theme;
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Sky gradient pass
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.skyProg.p);
    gl.uniform3fv(this.skyProg.u.uSkyTop, th.skyTop);
    gl.uniform3fv(this.skyProg.u.uSkyBot, th.skyBot);
    gl.bindVertexArray(this.fsVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Camera setup
    let target = [0, 1.5, 0], eye = [0, 9, 16];
    if (this.screen === 'menu') {
      const a = this.time * 0.22;
      eye = [Math.sin(a) * 20, 10.5, Math.cos(a) * 20];
      target = [0, 2.0, -2];
    } else if (this.screen === 'workshop') {
      eye = [Math.sin(this.camYaw) * this.camDist, 14 + Math.sin(this.camPitch) * 10, Math.cos(this.camYaw) * this.camDist - 10];
      target = [0, 0, -10];
    } else if (this.player) {
      target = [this.player.x, this.player.y + 1.1, this.player.z];
      const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
      eye = [
        target[0] + Math.sin(this.camYaw) * cp * this.camDist,
        target[1] + sp * this.camDist,
        target[2] + Math.cos(this.camYaw) * cp * this.camDist
      ];
    }

    const proj = M.mat4Perspective(52 * Math.PI / 180, w / Math.max(h, 1), 0.3, 180);
    const view = M.mat4LookAt(eye, target, [0, 1, 0]);
    const vp = M.mat4Mul(proj, view);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const tp = this.toyProg;
    gl.useProgram(tp.p);
    gl.uniformMatrix4fv(tp.u.uViewProj, false, vp);
    gl.uniform3fv(tp.u.uFogCol, th.skyBot);
    gl.uniform3fv(tp.u.uCamPos, eye);

    const draw = (mesh, px, py, pz, rx, ry, rz, sx, sy, sz, hex, gloss = 0.4, em = [0,0,0], alpha = 1, checker = 0) => {
      gl.uniformMatrix4fv(tp.u.uModel, false, M.mat4TRS(px, py, pz, rx, ry, rz, sx, sy, sz));
      gl.uniform3fv(tp.u.uColor, Array.isArray(hex) ? hex : M.hexRgb(hex));
      gl.uniform3fv(tp.u.uEmissive, em);
      gl.uniform1f(tp.u.uAlpha, alpha);
      gl.uniform1f(tp.u.uGloss, gloss);
      gl.uniform1f(tp.u.uChecker, checker);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };

    // Platforms
    for (const p of lv.plats) {
      if (p.fallen) continue;
      const shakeX = p.fallTimer >= 0 ? Math.sin(this.time * 55) * 0.14 : 0;
      const mesh = p.type === 'hex' ? this.meshes.hex : (p.type === 'turntable' ? this.meshes.cyl : this.meshes.box);
      const col = p.fallTimer >= 0 ? '#ef4444' : p.color;
      draw(mesh, p.x + shakeX, p.y, p.z, 0, p.type === 'turntable' ? this.time * 1.15 : 0, 0, p.w, p.h, p.d, col, p.type === 'ice' ? 0.9 : 0.35, [0,0,0], 1, p.checker ? 1 : 0);
      if (p.type === 'bounce') draw(this.meshes.torus, p.x, p.y + p.h * 0.5 + 0.08, p.z, Math.PI / 2, 0, 0, p.w * 0.46, 0.3, p.d * 0.46, '#ffffff', 0.5);
    }

    // Floor Piano keys
    for (const k of lv.pianoKeys) {
      draw(this.meshes.box, k.x, k.y - k.press * 0.14, k.z, 0, 0, 0, k.w, k.h, k.d, k.col, 0.65, k.press > 0.1 ? M.hexRgb(k.col).map(v => v * 0.5) : [0,0,0]);
    }

    // Props (Finish arches, Ferris wheel, floating Crown)
    for (const pr of lv.props) {
      if (pr.type === 'arch') {
        draw(this.meshes.cyl, pr.x - 5.5, pr.y + 3, pr.z, 0, 0, 0, 0.9, 6, 0.9, pr.col, 0.5);
        draw(this.meshes.cyl, pr.x + 5.5, pr.y + 3, pr.z, 0, 0, 0, 0.9, 6, 0.9, pr.col, 0.5);
        draw(this.meshes.box, pr.x, pr.y + 6.2, pr.z, 0, 0, 0, 12.2, 1.4, 1.1, '#ffffff', 0.6);
      } else if (pr.type === 'crown') {
        draw(this.meshes.torus, pr.x, pr.y + Math.sin(this.time * 3) * 0.3, pr.z, 0, this.time * 2, 0, 1.2, 1.2, 1.2, '#facc15', 0.9, [0.4, 0.3, 0]);
      } else if (pr.type === 'ferris') {
        draw(this.meshes.torus, pr.x, pr.y, pr.z, Math.PI / 2, 0, this.time * 0.25, pr.r, pr.r, 0.6, '#ffffff', 0.6);
        for (let i = 0; i < 8; i++) {
          const a = this.time * 0.25 + (i / 8) * 6.283;
          draw(this.meshes.box, pr.x + Math.cos(a) * pr.r * 0.78, pr.y + Math.sin(a) * pr.r * 0.78, pr.z, 0, 0, 0, 1.4, 1.4, 1.4, EGGY_COLORS[i % EGGY_COLORS.length], 0.7);
        }
      }
    }

    // Hazards
    for (const hz of lv.hazards) {
      if (hz.type === 'hammer') {
        const hx = hz.x + Math.cos(hz.phase) * hz.r * 0.6, hzz = hz.z + Math.sin(hz.phase) * hz.r * 0.6;
        draw(this.meshes.cyl, hz.x, hz.y, hz.z, 0, 0, 0, 0.85, 3.2, 0.85, '#334155', 0.4);
        draw(this.meshes.box, hx, hz.y + 0.3, hzz, 0, -hz.phase, 0, 2.2, 1.3, 1.3, hz.color, 0.6);
      } else if (hz.type === 'sweeper') {
        draw(this.meshes.cyl, hz.x, hz.y - 0.1, hz.z, 0, 0, 0, 1.0, 1.4, 1.0, '#1e293b', 0.5);
        draw(this.meshes.box, hz.x, hz.y, hz.z, 0, -hz.phase, 0, hz.r * 2, 0.55, 0.55, hz.color, 0.65);
      } else if (hz.type === 'pendulum') {
        draw(this.meshes.sphere, hz.x, hz.y, hz.z, 0, 0, 0, 1.25, 1.25, 1.25, hz.color, 0.8);
      } else if (hz.type === 'boulder') {
        draw(this.meshes.sphere, hz.x, hz.y, hz.z, this.time * 5, 0, 0, hz.r, hz.r, hz.r, '#78716c', 0.25);
      } else if (hz.type === 'gate') {
        draw(this.meshes.box, hz.x, hz.y, hz.z, 0, 0, 0, hz.w, hz.h, 0.9, hz.color, 0.5);
      } else if (hz.type === 'laser' && Math.sin(hz.phase) > 0.25) {
        draw(this.meshes.box, hz.x, hz.y, hz.z, 0, 0, 0, hz.w, 0.35, 0.35, '#ff1744', 0.9, [0.9, 0.05, 0.15]);
      }
    }

    // Coins & Pickups
    for (const c of lv.coins) if (!c.got) draw(this.meshes.cyl, c.x, c.y + Math.sin(this.time * 4 + c.x) * 0.16, c.z, Math.PI / 2, this.time * 3, 0, 0.9, 0.22, 0.9, '#facc15', 0.9, [0.3, 0.22, 0]);
    for (const pk of lv.pickups) if (pk.active) draw(this.meshes.box, pk.x, pk.y + Math.sin(this.time * 3.5) * 0.2, pk.z, this.time, this.time * 1.5, 0, 0.95, 0.95, 0.95, '#ff5d8f', 0.8, [0.25, 0.08, 0.16]);

    // Soccer ball, bowling balls, bombs
    if (lv.soccer) draw(this.meshes.sphere, lv.soccer.x, lv.soccer.y, lv.soccer.z, this.time, this.time * 0.8, 0, lv.soccer.r, lv.soccer.r, lv.soccer.r, '#ffffff', 0.7);
    for (const b of this.bowlings) draw(this.meshes.sphere, b.x, b.y, b.z, 0, 0, 0, 0.75, 0.75, 0.75, '#1e293b', 0.95);
    for (const bm of this.bombs) draw(this.meshes.sphere, bm.x, bm.y, bm.z, 0, 0, 0, 0.55, 0.55, 0.55, Math.sin(this.time * 18) > 0 ? '#ef4444' : '#1c1917', 0.7);

    // Eggies! (Body + eyes + cheeks + hats + grounded drop shadow)
    for (const e of this.entities) {
      if (e.finished || e.eliminated) continue;
      // Grounded drop shadow projected onto the highest platform directly underneath
      let shY = -Infinity;
      for (const p of lv.plats) {
        if (p.fallen) continue;
        const top = p.y + p.h * 0.5;
        if (top > e.y + 0.15) continue;
        const inside = (p.type === 'turntable' || p.type === 'hex')
          ? Math.hypot(e.x - p.x, e.z - p.z) <= p.w * 0.52
          : Math.abs(e.x - p.x) <= p.w * 0.5 + 0.08 && Math.abs(e.z - p.z) <= p.d * 0.5 + 0.08;
        if (inside && top > shY) shY = top;
      }
      if (shY > -Infinity) {
        const drop = Math.max(0, e.y - e.radius - shY);
        if (drop < 12) {
          const shS = Math.max(0.45, 1.15 - drop * 0.06);
          const shA = Math.max(0.08, 0.28 - drop * 0.02);
          draw(this.meshes.cyl, e.x, shY + 0.03, e.z, 0, 0, 0, shS, 0.02, shS, '#0f172a', 0, [0,0,0], shA);
        }
      }
      const sy = e.squash * (e.rollTimer > 0 ? 0.95 : 1);
      const sx = (e.rollTimer > 0 ? 1.05 : 1) / Math.sqrt(sy);
      const rx = e.rollTimer > 0 ? e.rollSpin : 0;
      // Glossy Eggy body
      draw(this.meshes.egg, e.x, e.y + 0.05, e.z, rx, e.rotY, 0, 0.62 * sx, 0.62 * sy, 0.62 * sx, e.color, 0.78);
      // Cute face eyes (forward = +sin(rotY), +cos(rotY))
      const fx = Math.sin(e.rotY), fz = Math.cos(e.rotY), rxx = Math.cos(e.rotY), rzz = -Math.sin(e.rotY);
      if (e.rollTimer <= 0) {
        draw(this.meshes.sphere, e.x + fx * 0.52 + rxx * 0.17, e.y + 0.18, e.z + fz * 0.52 + rzz * 0.17, 0, 0, 0, 0.085, 0.1, 0.06, '#1c1917', 0.9);
        draw(this.meshes.sphere, e.x + fx * 0.52 - rxx * 0.17, e.y + 0.18, e.z + fz * 0.52 - rzz * 0.17, 0, 0, 0, 0.085, 0.1, 0.06, '#1c1917', 0.9);
        // Rosy cheeks
        draw(this.meshes.sphere, e.x + fx * 0.48 + rxx * 0.29, e.y + 0.04, e.z + fz * 0.48 + rzz * 0.29, 0, 0, 0, 0.09, 0.06, 0.04, '#fb7185', 0.3);
        draw(this.meshes.sphere, e.x + fx * 0.48 - rxx * 0.29, e.y + 0.04, e.z + fz * 0.48 - rzz * 0.29, 0, 0, 0, 0.09, 0.06, 0.04, '#fb7185', 0.3);
        // Hats!
        const hy = e.y + 0.72 * sy;
        if (e.hat === 'crown') draw(this.meshes.torus, e.x, hy, e.z, 0, this.time * 2, 0, 0.36, 0.45, 0.36, '#facc15', 0.9);
        else if (e.hat === 'sprout') draw(this.meshes.cone, e.x, hy + 0.16, e.z, 0, 0, 0, 0.25, 0.42, 0.25, '#4ade80', 0.5);
        else if (e.hat === 'halo') draw(this.meshes.torus, e.x, hy + 0.16, e.z, 0, 0, 0, 0.42, 0.22, 0.42, '#fef08a', 0.9, [0.45,0.4,0.1]);
        else if (e.hat === 'wizard') draw(this.meshes.cone, e.x, hy + 0.28, e.z, 0, 0, 0, 0.55, 0.75, 0.55, '#8b5cf6', 0.5);
        else if (e.hat === 'cat') {
          draw(this.meshes.cone, e.x + rxx * 0.26, hy + 0.04, e.z + rzz * 0.26, 0, 0, 0, 0.22, 0.32, 0.22, '#f472b6', 0.4);
          draw(this.meshes.cone, e.x - rxx * 0.26, hy + 0.04, e.z - rzz * 0.26, 0, 0, 0, 0.22, 0.32, 0.22, '#f472b6', 0.4);
        } else if (e.hat === 'viking') {
          draw(this.meshes.cyl, e.x, hy - 0.04, e.z, 0, 0, 0, 0.72, 0.18, 0.72, '#94a3b8', 0.75);
          draw(this.meshes.cone, e.x + rxx * 0.44, hy + 0.12, e.z + rzz * 0.44, 0, e.rotY, -0.75, 0.18, 0.4, 0.18, '#fef3c7', 0.55);
          draw(this.meshes.cone, e.x - rxx * 0.44, hy + 0.12, e.z - rzz * 0.44, 0, e.rotY, 0.75, 0.18, 0.4, 0.18, '#fef3c7', 0.55);
        } else if (e.hat === 'prop') {
          draw(this.meshes.cyl, e.x, hy - 0.02, e.z, 0, 0, 0, 0.58, 0.16, 0.58, '#ef4444', 0.65);
          draw(this.meshes.cyl, e.x, hy + 0.14, e.z, 0, 0, 0, 0.08, 0.2, 0.08, '#facc15', 0.8);
          draw(this.meshes.box, e.x, hy + 0.24, e.z, 0, this.time * 14, 0, 0.78, 0.04, 0.12, '#38bdf8', 0.85);
          draw(this.meshes.box, e.x, hy + 0.24, e.z, 0, this.time * 14 + Math.PI * 0.5, 0, 0.78, 0.04, 0.12, '#facc15', 0.85);
        }
      }
    }

    // Particles
    for (const pt of this.particles) {
      draw(this.meshes.sphere, pt.x, pt.y, pt.z, 0, 0, 0, pt.s, pt.s, pt.s, pt.col, 0.4, [0.2,0.2,0.2]);
    }
  }

  /* ── 7. UI: 900+ STAGE BROWSER, WARDROBE, WORKSHOP & INPUT ──────────── */
  _initUI() {
    this._saveProfile();
    // Populate theme dropdown
    const tSel = document.getElementById('stage-theme');
    THEMES.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; tSel.appendChild(o); });

    // Workshop palette
    const pal = [
      { kind: 'plat', ico: '⬜', lbl: 'Lantai' },
      { kind: 'bounce', ico: '🎪', lbl: 'Trampolin' },
      { kind: 'hammer', ico: '🔨', lbl: 'Palu' },
      { kind: 'sweeper', ico: '🚧', lbl: 'Sweeper' },
      { kind: 'moving', ico: '↔️', lbl: 'Gerak' },
      { kind: 'ice', ico: '🧊', lbl: 'Es' },
      { kind: 'speed', ico: '⚡', lbl: 'Boost' },
      { kind: 'finish', ico: '🏁', lbl: 'Finish' },
      { kind: 'erase', ico: '🗑️', lbl: 'Hapus' }
    ];
    const palEl = document.getElementById('ws-palette');
    palEl.innerHTML = pal.map(x => `<button class="ws-item ${x.kind === this.wsTool ? 'active' : ''}" data-wt="${x.kind}"><span>${x.ico}</span>${x.lbl}</button>`).join('');
    palEl.querySelectorAll('.ws-item').forEach(b => b.onclick = () => {
      this.wsTool = b.dataset.wt;
      palEl.querySelectorAll('.ws-item').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
    });

    // Wardrobe options
    const colBox = document.getElementById('wd-colors');
    colBox.innerHTML = EGGY_COLORS.map(c => `<button class="wd-swatch ${c === this.profile.color ? 'active' : ''}" data-c="${c}" style="background:${c};"></button>`).join('');
    colBox.querySelectorAll('.wd-swatch').forEach(b => b.onclick = () => {
      this.profile.color = b.dataset.c;
      colBox.querySelectorAll('.wd-swatch').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); this._saveProfile(); this._drawWardrobePreview();
      if (this.player) this.player.color = this.profile.color;
    });
    const fBox = document.getElementById('wd-faces');
    fBox.innerHTML = EGGY_FACES.map(f => `<button class="wd-chip ${f.id === this.profile.face ? 'active' : ''}" data-f="${f.id}">${f.name}</button>`).join('');
    fBox.querySelectorAll('.wd-chip').forEach(b => b.onclick = () => {
      this.profile.face = b.dataset.f;
      fBox.querySelectorAll('.wd-chip').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); this._saveProfile(); this._drawWardrobePreview();
    });
    const hBox = document.getElementById('wd-hats');
    hBox.innerHTML = EGGY_HATS.map(h => `<button class="wd-chip ${h.id === this.profile.hat ? 'active' : ''}" data-h="${h.id}">${h.name}</button>`).join('');
    hBox.querySelectorAll('.wd-chip').forEach(b => b.onclick = () => {
      this.profile.hat = b.dataset.h;
      hBox.querySelectorAll('.wd-chip').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); this._saveProfile(); this._drawWardrobePreview();
      if (this.player) this.player.hat = this.profile.hat;
    });
    this._drawWardrobePreview();
    this._renderStages();
  }

  _drawWardrobePreview() {
    const cv = document.getElementById('wardrobe-canvas'), ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 200, 200);
    // Cute 2D showcase of chosen Eggy
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(100, 166, 44, 10, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = this.profile.color; ctx.strokeStyle = '#292524'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(100, 112, 48, 56, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(82, 82, 12, 18, 0.4, 0, 6.28); ctx.fill();
    // Eyes, expression & cheeks
    const face = this.profile.face || 'happy';
    ctx.fillStyle = '#292524';
    ctx.strokeStyle = '#292524';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    if (face === 'cool') {
      ctx.fillRect(68, 96, 26, 15);
      ctx.fillRect(106, 96, 26, 15);
      ctx.fillRect(94, 101, 12, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(72, 99, 6, 4);
      ctx.fillRect(110, 99, 6, 4);
      ctx.fillStyle = '#292524';
      ctx.beginPath(); ctx.arc(100, 118, 10, 0.2, Math.PI - 0.2); ctx.stroke();
    } else if (face === 'wink') {
      ctx.beginPath(); ctx.arc(82, 106, 6, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(118, 108, 7, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(100, 116, 12, 0.15, Math.PI - 0.15); ctx.stroke();
    } else if (face === 'angry') {
      ctx.beginPath(); ctx.arc(82, 108, 6, 0, 6.28); ctx.arc(118, 108, 6, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.moveTo(72, 93); ctx.lineTo(92, 101); ctx.moveTo(128, 93); ctx.lineTo(108, 101); ctx.stroke();
      ctx.beginPath(); ctx.arc(100, 132, 10, Math.PI + 0.35, -0.35); ctx.stroke();
    } else if (face === 'derp') {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(82, 105, 8, 0, 6.28); ctx.arc(118, 107, 8, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#292524';
      ctx.beginPath(); ctx.arc(85, 102, 4, 0, 6.28); ctx.arc(114, 110, 4, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(102, 128, 6, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.moveTo(88, 124); ctx.lineTo(112, 124); ctx.stroke();
    } else if (face === 'sleepy') {
      ctx.beginPath(); ctx.arc(82, 105, 7, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(118, 105, 7, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(100, 124, 5, 0, 6.28); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(82, 106, 6, 0, 6.28); ctx.arc(118, 106, 6, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(100, 116, 12, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.fillStyle = '#fb7185'; ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.ellipse(68, 118, 9, 5, 0, 0, 6.28); ctx.ellipse(132, 118, 9, 5, 0, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    // Hat preview (custom vector for viking/prop to match 3D models)
    if (this.profile.hat === 'viking') {
      ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#292524'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(64, 58); ctx.quadraticCurveTo(46, 44, 52, 24); ctx.quadraticCurveTo(64, 38, 72, 48); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(136, 58); ctx.quadraticCurveTo(154, 44, 148, 24); ctx.quadraticCurveTo(136, 38, 128, 48); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.arc(100, 62, 34, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(64, 56, 72, 10); ctx.strokeRect(64, 56, 72, 10);
    } else if (this.profile.hat === 'prop') {
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#292524'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(100, 60, 26, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.fillRect(96, 26, 8, 12); ctx.strokeRect(96, 26, 8, 12);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(66, 22, 68, 7); ctx.strokeRect(66, 22, 68, 7);
    } else {
      const map = { crown:'👑', sprout:'🌱', halo:'😇', cat:'🐱', wizard:'🧙' };
      if (map[this.profile.hat]) { ctx.font = '38px serif'; ctx.textAlign = 'center'; ctx.fillText(map[this.profile.hat], 100, 56); }
    }
  }

  _renderStages() {
    const f = this.stFilter;
    const q = f.q.trim().toLowerCase().replace('#', '');
    const filtered = STAGE_CATALOG.filter(s =>
      (f.mode === 'all' || s.mode === f.mode) &&
      (f.theme === 'all' || s.themeId === f.theme) &&
      (!q || s.code.includes(q) || s.name.toLowerCase().includes(q) || String(s.id) === q)
    );
    const perPage = 30;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    f.page = M.clamp(f.page, 0, totalPages - 1);
    const slice = filtered.slice(f.page * perPage, (f.page + 1) * perPage);
    document.getElementById('stage-count-lbl').textContent = `Menampilkan ${filtered.length} dari 900 tantangan unik`;
    document.getElementById('stage-page-lbl').textContent = `Hal ${f.page + 1}/${totalPages}`;
    const grid = document.getElementById('stage-grid');
    grid.innerHTML = slice.map(s => {
      const mLbl = s.mode === 'race' ? 'Balap' : s.mode === 'survival' ? 'Survival' : 'Skor';
      return `<button class="st-card" data-sid="${s.id}">
        <div class="st-top"><span class="st-num">${s.code}</span><span class="st-mode ${s.mode}">${mLbl}</span></div>
        <div class="st-name">${s.name}</div>
        <div class="st-meta">${s.theme.name}</div>
        <div class="st-diff">${'⭐'.repeat(s.diff)}</div>
      </button>`;
    }).join('');
    grid.querySelectorAll('.st-card').forEach(b => b.onclick = () => {
      const st = STAGE_CATALOG.find(x => x.id === +b.dataset.sid);
      if (st) { document.getElementById('modal-stages').close(); this.startStage(st, false); }
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());

    // Menu buttons
    document.getElementById('btn-play-classic').onclick = () => this.startClassic();
    document.getElementById('btn-open-stages').onclick = () => { this._renderStages(); document.getElementById('modal-stages').showModal(); };
    document.getElementById('btn-play-island').onclick = () => { sfx.unlock(); this._enterIsland(false); };
    document.getElementById('btn-open-workshop').onclick = () => this.enterWorkshop();
    document.getElementById('btn-open-wardrobe').onclick = () => { this._drawWardrobePreview(); document.getElementById('modal-wardrobe').showModal(); };
    document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => document.getElementById(b.dataset.close).close());

    // Stage browser filters
    document.querySelectorAll('#stage-mode-tabs .ftab').forEach(b => b.onclick = () => {
      this.stFilter.mode = b.dataset.smode; this.stFilter.page = 0;
      document.querySelectorAll('#stage-mode-tabs .ftab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); this._renderStages();
    });
    document.getElementById('stage-search').oninput = e => { this.stFilter.q = e.target.value; this.stFilter.page = 0; this._renderStages(); };
    document.getElementById('stage-theme').onchange = e => { this.stFilter.theme = e.target.value; this.stFilter.page = 0; this._renderStages(); };
    document.getElementById('stage-prev').onclick = () => { this.stFilter.page--; this._renderStages(); };
    document.getElementById('stage-next').onclick = () => { this.stFilter.page++; this._renderStages(); };

    // HUD buttons
    const toggleMute = () => {
      sfx.muted = !sfx.muted;
      const ico = sfx.muted ? '🔇' : '🔊';
      document.getElementById('btn-menu-sound').textContent = ico;
      document.getElementById('btn-hud-sound').textContent = ico;
    };
    document.getElementById('btn-menu-sound').onclick = toggleMute;
    document.getElementById('btn-hud-sound').onclick = toggleMute;
    document.getElementById('btn-hud-respawn').onclick = () => { if (this.player) { this.player.x = this.player.cp[0]; this.player.y = this.player.cp[1] + 2; this.player.z = this.player.cp[2]; this.player.vx = this.player.vy = this.player.vz = 0; } };
    document.getElementById('btn-hud-menu').onclick = () => this._enterIsland(true);
    document.getElementById('res-menu').onclick = () => { document.getElementById('modal-result').close(); this._enterIsland(true); };

    // Island quick warp buttons
    document.getElementById('btn-island-piano').onclick = () => { if (this.player) { this.player.x = 0; this.player.y = 2; this.player.z = -3; sfx.note(2); } };
    document.getElementById('btn-island-ball').onclick = () => { if (this.player) { this.player.x = 0; this.player.y = 2; this.player.z = 3.2; sfx.bonk(); } };
    document.getElementById('btn-island-jump').onclick = () => { if (this.player) { this.player.x = 8; this.player.y = 2; this.player.z = 6; } };
    document.getElementById('btn-island-party').onclick = () => this.startClassic();

    // Workshop buttons
    document.getElementById('ws-save').onclick = () => { try { localStorage.setItem('eggy_workshop', JSON.stringify(this.customObjs)); } catch (_) {} alert('Map tersimpan!'); };
    document.getElementById('ws-clear').onclick = () => { this.customObjs = [{ kind: 'finish', x: 0, y: 0.8, z: -28 }]; this.enterWorkshop(); };
    document.getElementById('ws-test').onclick = () => this.startStage({ id: 999, code: 'WS', name: 'Map Buatanmu', mode: 'workshop', theme: THEMES[0], diff: 2, seed: 1, customObjs: this.customObjs }, false);
    document.getElementById('ws-exit').onclick = () => this._enterIsland(true);

    // Action Buttons (Touch & Mouse)
    const bindAct = (id, fn) => {
      const el = document.getElementById(id);
      el.addEventListener('pointerdown', e => { e.preventDefault(); sfx.unlock(); el.classList.add('pressed'); if (this.player && this.screen === 'play') fn(this.player); });
      el.addEventListener('pointerup', () => el.classList.remove('pressed'));
      el.addEventListener('pointercancel', () => el.classList.remove('pressed'));
    };
    bindAct('btn-jump', p => this._doJump(p));
    bindAct('btn-roll', p => this._doRoll(p));
    bindAct('btn-dive', p => this._doDive(p));
    bindAct('btn-item', p => this._useItem(p));

    // Virtual Joystick
    const jz = document.getElementById('joystick-zone'), knob = document.getElementById('joystick-knob');
    const setKnob = (cx, cy) => {
      const dx = cx - this.joy.ox, dy = cy - this.joy.oy, d = Math.hypot(dx, dy), max = 38;
      const cl = Math.min(d, max), nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : 0;
      knob.style.transform = `translate(${nx * cl}px, ${ny * cl}px)`;
      this.joy.x = nx * (cl / max); this.joy.y = ny * (cl / max);
    };
    jz.addEventListener('pointerdown', e => {
      e.preventDefault(); sfx.unlock(); jz.setPointerCapture(e.pointerId);
      const r = jz.getBoundingClientRect();
      this.joy.active = true; this.joy.id = e.pointerId;
      this.joy.ox = r.left + r.width / 2; this.joy.oy = r.top + r.height / 2;
      setKnob(e.clientX, e.clientY);
    });
    jz.addEventListener('pointermove', e => { if (this.joy.active && e.pointerId === this.joy.id) setKnob(e.clientX, e.clientY); });
    const endJoy = e => { if (this.joy.id === e.pointerId) { this.joy.active = false; this.joy.x = 0; this.joy.y = 0; knob.style.transform = 'translate(0,0)'; } };
    jz.addEventListener('pointerup', endJoy); jz.addEventListener('pointercancel', endJoy);

    // Canvas drag camera + Workshop click placement
    this.canvas.addEventListener('pointerdown', e => {
      sfx.unlock();
      if (this.screen === 'workshop' && e.button === 0 && !e.shiftKey) {
        const rect = this.canvas.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const gz = Math.round(-10 - ((e.clientY - rect.top) / rect.height - 0.5) * 34);
        const gx = Math.round(nx * 14);
        if (this.wsTool === 'erase') {
          this.customObjs = this.customObjs.filter(o => Math.hypot(o.x - gx, o.z - gz) > 3.5);
        } else {
          this.customObjs.push({ kind: this.wsTool, x: gx, y: 0.2, z: gz });
        }
        this.enterWorkshop();
        return;
      }
      this.dragCam = { active: true, id: e.pointerId, lx: e.clientX, ly: e.clientY };
    });
    this.canvas.addEventListener('pointermove', e => {
      if (!this.dragCam.active || e.pointerId !== this.dragCam.id) return;
      this.camYaw -= (e.clientX - this.dragCam.lx) * 0.007;
      this.camPitch = M.clamp(this.camPitch + (e.clientY - this.dragCam.ly) * 0.005, 0.2, 1.15);
      this.dragCam.lx = e.clientX; this.dragCam.ly = e.clientY;
    });
    const endCam = () => { this.dragCam.active = false; };
    this.canvas.addEventListener('pointerup', endCam); this.canvas.addEventListener('pointercancel', endCam);

    // Keyboard
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (this.screen === 'play' && this.player) {
        if (k === ' ') { e.preventDefault(); this._doJump(this.player); }
        else if (k === 'shift') this._doRoll(this.player);
        else if (k === 'e' || k === 'f') this._doDive(this.player);
        else if (k === 'q') this._useItem(this.player);
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
  }

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this._last) / 1000));
    this._last = now;
    this._update(dt);
    this._render();
    requestAnimationFrame(t => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__EGGY_PARTY__ = new EggyPartyApp();
});
