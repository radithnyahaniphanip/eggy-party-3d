/* =========================================================================
   EGGY PARTY 3D — Complete Stylized WebGL2 Overhaul
   Zero dependencies · Beveled toy meshes · 7 procedural shader patterns
   Multi-part animated 3D Eggies · 8 Full 3D Costumes · Blind Box Gacha
   900+ deterministic stages · Eggy Island · Workshop · Grab · Emotes · Podium
   ========================================================================= */
'use strict';

/* ── 1. MATH & SEEDED PRNG ──────────────────────────────────────────────── */
const M = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp: (a, b, t) => a + (b - a) * t,
  angleLerp(a, b, t) {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  },
  mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  hexRgb(hex) {
    if (Array.isArray(hex)) return hex;
    const n = parseInt(hex.replace('#', ''), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  },
  mat4: {
    persp(fov, asp, near, far) {
      const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
      const m = new Float32Array(16);
      m[0] = f / asp; m[5] = f; m[10] = (far + near) * nf; m[11] = -1; m[14] = 2 * far * near * nf;
      return m;
    },
    lookAt(e, c, u) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
      let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
      l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      const m = new Float32Array(16);
      m[0] = xx; m[1] = yx; m[2] = zx;
      m[4] = xy; m[5] = yy; m[6] = zy;
      m[8] = xz; m[9] = yz; m[10] = zz;
      m[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
      m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
      m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
      m[15] = 1;
      return m;
    },
    mul(a, b) {
      const out = new Float32Array(16);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        out[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
      }
      return out;
    },
    trs(x, y, z, rx, ry, rz, sx, sy, sz) {
      const cx = Math.cos(rx), sxr = Math.sin(rx);
      const cy = Math.cos(ry), syr = Math.sin(ry);
      const cz = Math.cos(rz), szr = Math.sin(rz);
      const m = new Float32Array(16);
      m[0] = cy * cz * sx;
      m[1] = (cx * szr + sxr * syr * cz) * sx;
      m[2] = (sxr * szr - cx * syr * cz) * sx;
      m[4] = -cy * szr * sy;
      m[5] = (cx * cz - sxr * syr * szr) * sy;
      m[6] = (sxr * cz + cx * syr * szr) * sy;
      m[8] = syr * sz;
      m[9] = -sxr * cy * sz;
      m[10] = cx * cy * sz;
      m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
      return m;
    }
  }
};

/* ── 2. PROCEDURAL WEB AUDIO SFX ────────────────────────────────────────── */
class EggyAudio {
  constructor() { this.ctx = null; this.muted = false; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); } catch (_) {}
  }
  _tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  jump() { this._tone(310, 680, 0.16, 'sine', 0.12); }
  roll() { this._tone(210, 560, 0.24, 'triangle', 0.12); }
  dive() { this._tone(440, 180, 0.2, 'sawtooth', 0.07); }
  bounce() { this._tone(210, 920, 0.26, 'sine', 0.15); }
  bonk() { this._tone(240, 72, 0.18, 'square', 0.09); }
  coin() { this._tone(880, 1380, 0.12, 'sine', 0.09); }
  boom() { this._tone(150, 32, 0.36, 'sawtooth', 0.14); }
  slap() { this._tone(540, 110, 0.13, 'triangle', 0.13); }
  grab() { this._tone(360, 580, 0.11, 'sine', 0.11); }
  throwEgg() { this._tone(480, 980, 0.18, 'triangle', 0.12); }
  doorBreak() { this._tone(260, 65, 0.22, 'sawtooth', 0.11); this._tone(680, 220, 0.14, 'square', 0.06, 0.02); }
  emote() { this._tone(520, 760, 0.12, 'sine', 0.09); this._tone(780, 980, 0.14, 'sine', 0.08, 0.09); }
  countdown(isGo) {
    if (isGo) { this._tone(587.3, 880, 0.26, 'triangle', 0.14); this._tone(1174.6, 1174.6, 0.24, 'sine', 0.08, 0.04); }
    else this._tone(440, 440, 0.14, 'triangle', 0.11);
  }
  gachaSpin() {
    for (let i = 0; i < 6; i++) this._tone(360 + i * 70, 420 + i * 80, 0.09, 'triangle', 0.08, i * 0.12);
  }
  gachaWin() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this._tone(f, f * 1.02, 0.26, 'triangle', 0.12, i * 0.075));
  }
  note(idx) {
    const scale = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25];
    this._tone(scale[idx % scale.length], scale[idx % scale.length] * 1.008, 0.36, 'triangle', 0.14);
  }
  fanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, f * 1.015, 0.28, 'triangle', 0.13, i * 0.09));
  }
}
const sfx = new EggyAudio();

/* ── 3. BALANCED PASTEL THEMES, 8 3D OUTFITS, WARDROBE, ITEMS, 900 STAGES ─ */
const THEMES = [
  { id: 'candy',  name: 'Candy Land',    skyTop: [0.30, 0.72, 1.00], skyBot: [1.00, 0.84, 0.90], plat: '#ffd6e5', plat2: '#fff0f5', trim: '#ff4d8d', haz: '#ff2e63', acc: '#ffd43b' },
  { id: 'sky',    name: 'Sky Cloud',     skyTop: [0.18, 0.58, 0.98], skyBot: [0.82, 0.95, 1.00], plat: '#cfe7ff', plat2: '#fef3c7', trim: '#0ea5e9', haz: '#f97316', acc: '#facc15' },
  { id: 'toy',    name: 'Toy Box',       skyTop: [0.34, 0.76, 0.98], skyBot: [1.00, 0.93, 0.72], plat: '#fef08a', plat2: '#fed7aa', trim: '#3b82f6', haz: '#ef4444', acc: '#a855f7' },
  { id: 'mint',   name: 'Mint Garden',   skyTop: [0.20, 0.74, 0.78], skyBot: [0.85, 0.99, 0.90], plat: '#b8f2e6', plat2: '#fef9c3', trim: '#10b981', haz: '#f43f5e', acc: '#fb923c' },
  { id: 'sunset', name: 'Sunset Bay',    skyTop: [0.42, 0.30, 0.78], skyBot: [1.00, 0.68, 0.52], plat: '#ffdcb8', plat2: '#fde68a', trim: '#f97316', haz: '#e11d48', acc: '#38bdf8' },
  { id: 'neon',   name: 'Neon Cyber',    skyTop: [0.06, 0.08, 0.22], skyBot: [0.28, 0.14, 0.48], plat: '#273252', plat2: '#334166', trim: '#22d3ee', haz: '#f43f5e', acc: '#a3e635' },
  { id: 'ice',    name: 'Ice Palace',    skyTop: [0.22, 0.56, 0.90], skyBot: [0.84, 0.96, 1.00], plat: '#bae6fd', plat2: '#dbeafe', trim: '#0284c7', haz: '#ec4899', acc: '#fde047' },
  { id: 'space',  name: 'Space Station', skyTop: [0.04, 0.06, 0.18], skyBot: [0.18, 0.22, 0.50], plat: '#475569', plat2: '#64748b', trim: '#818cf8', haz: '#f59e0b', acc: '#38bdf8' }
];

const EGGY_OUTFITS = [
  { id: 'classic', name: 'Eggy Klasik', ico: '🥚', col: '#ffcf33', shorts: '#ff5d8f', rarity: 'Umum', unlocked: true },
  { id: 'bear',    name: 'Beruang',     ico: '🐻', col: '#d99b66', shorts: '#fef3c7', rarity: 'Umum', unlocked: true },
  { id: 'bunny',   name: 'Kelinci',     ico: '🐰', col: '#fce7f3', shorts: '#f472b6', rarity: 'Umum', unlocked: true },
  { id: 'frog',    name: 'Katak',       ico: '🐸', col: '#4ade80', shorts: '#fef08a', rarity: 'Langka', unlocked: false },
  { id: 'shark',   name: 'Hiu',         ico: '🦈', col: '#38bdf8', shorts: '#e0f2fe', rarity: 'Langka', unlocked: false },
  { id: 'astro',   name: 'Astronaut',   ico: '🧑‍🚀', col: '#f1f5f9', shorts: '#3b82f6', rarity: 'Epik', unlocked: false },
  { id: 'king',    name: 'Raja',        ico: '🤴', col: '#fde047', shorts: '#e11d48', rarity: 'Legenda', unlocked: false },
  { id: 'ninja',   name: 'Ninja',       ico: '🥷', col: '#334155', shorts: '#ef4444', rarity: 'Epik', unlocked: false }
];

const EGGY_COLORS = ['#ffcf33', '#ff5d8f', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c', '#f87171', '#f1f5f9', '#2dd4bf', '#d99b66'];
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

const STAGE_CATALOG = [];
for (let i = 1; i <= 900; i++) {
  const rng = M.mulberry32(i * 2654435761);
  const mode = i <= 450 ? 'race' : i <= 700 ? 'survival' : 'score';
  const theme = THEMES[(i - 1) % THEMES.length];
  const adj = STAGE_ADJ[Math.floor(rng() * STAGE_ADJ.length)];
  const nouns = STAGE_NOUN[mode];
  const noun = nouns[Math.floor(rng() * nouns.length)];
  const diff = M.clamp(1 + Math.floor(((i - 1) % 100) / 20), 1, 5);
  STAGE_CATALOG.push({ id: i, code: '#' + String(i).padStart(3, '0'), name: `${adj} ${noun}`, mode, themeId: theme.id, theme, diff, seed: i * 97 + 13 });
}

/* ── 4. UPGRADED WEBGL2 SHADERS (7 PROCEDURAL PATTERNS + ACES TONEMAP) ── */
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
uniform float uTime;
out vec4 outColor;
void main(){
  float t = smoothstep(0.0, 0.95, vUv.y);
  vec3 c = mix(uSkyBot, uSkyTop, t);
  // Glowing warm cartoon sun
  vec2 sp = vec2(0.78, 0.78);
  float sd = length((vUv - sp) * vec2(1.4, 1.0));
  c += vec3(1.0, 0.94, 0.68) * smoothstep(0.28, 0.0, sd) * 0.42;
  c = mix(c, vec3(1.0, 0.98, 0.85), smoothstep(0.068, 0.048, sd));
  // Soft layered pastel clouds band near horizon
  float w1 = sin(vUv.x * 9.0 + uTime * 0.04) * 0.045 + sin(vUv.x * 21.0 - 0.8) * 0.02;
  float cl1 = smoothstep(0.10 + w1, 0.24 + w1, vUv.y) * (1.0 - smoothstep(0.30 + w1, 0.48 + w1, vUv.y));
  c = mix(c, vec3(1.0, 0.98, 0.99), cl1 * 0.22);
  float w2 = sin(vUv.x * 13.0 - uTime * 0.025 + 2.0) * 0.03;
  float cl2 = (1.0 - smoothstep(0.02 + w2, 0.14 + w2, vUv.y));
  c = mix(c, mix(uSkyBot, vec3(1.0), 0.55), cl2 * 0.32);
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
uniform vec3 uColor2;
uniform vec3 uEmissive;
uniform vec3 uFogCol;
uniform vec3 uCamPos;
uniform float uAlpha;
uniform float uGloss;
uniform float uPattern;
uniform float uTime;
uniform float uScale;
out vec4 outColor;
void main(){
  vec3 N = vNorm / max(length(vNorm), 1e-5);
  vec3 V = (uCamPos - vWorld) / max(length(uCamPos - vWorld), 1e-5);
  vec3 L = normalize(vec3(0.45, 0.85, 0.50));
  float ndl = max(dot(N, L), 0.0);
  float wrap = dot(N, L) * 0.5 + 0.5;
  float hemi = 0.5 + 0.5 * N.y;

  vec3 base = uColor;
  vec3 emit = uEmissive;
  float p = floor(uPattern + 0.5);

  if (p > 0.5 && p < 1.5) {
    // Pattern 1: Rounded bordered pastel track tiles (signature Eggy plastic look!)
    vec2 uv = vWorld.xz * (0.48 * max(uScale, 0.2));
    vec2 cell = floor(uv);
    vec2 f = fract(uv) - 0.5;
    float edge = max(abs(f.x), abs(f.y));
    float chk = mod(cell.x + cell.y, 2.0);
    vec3 tc = mix(uColor, uColor2, chk * 0.72);
    float border = smoothstep(0.40, 0.48, edge);
    base = mix(tc, tc * 0.82, border * (0.35 + 0.45 * step(0.45, N.y)));
    if (N.y < 0.45) {
      // Subtle vertical bevel band on sides of platforms
      float sy = smoothstep(-0.42, 0.42, vLocal.y);
      base = mix(uColor * 0.76, uColor2, sy * 0.65);
    }
  } else if (p > 1.5 && p < 2.5) {
    // Pattern 2: Animated scrolling glowing chevron arrows (speed & conveyor!)
    float dir = uScale;
    float ch = fract(vWorld.z * 0.35 - uTime * dir * 1.45 - abs(vWorld.x) * 0.28);
    float mask = smoothstep(0.18, 0.25, ch) * (1.0 - smoothstep(0.55, 0.62, ch));
    if (N.y > 0.5) {
      base = mix(uColor * 0.82, uColor2, mask);
      emit += uColor2 * mask * 0.22;
    }
  } else if (p > 2.5 && p < 3.5) {
    // Pattern 3: Diagonal candy / warning stripes
    float s = fract((vWorld.x + vWorld.y + vWorld.z) * 0.75 * max(uScale, 0.2));
    float m = step(0.5, s);
    base = mix(uColor, uColor2, m);
  } else if (p > 3.5 && p < 4.5) {
    // Pattern 4: Crisp racing checkers (Start / Finish!)
    if (N.y > 0.45) {
      float cx = floor(vWorld.x * 0.9) + floor(vWorld.z * 0.9);
      base = mix(uColor, uColor2, mod(cx, 2.0));
    }
  } else if (p > 4.5 && p < 5.5) {
    // Pattern 5: Bullseye rings / radial pie slices (Trampoline & Turntable!)
    if (N.y > 0.45) {
      float rad = length(vLocal.xz);
      if (uScale < 0.0) {
        // Radial pie slices
        float ang = atan(vLocal.z, vLocal.x) + 3.14159;
        float sl = mod(floor(ang / 0.7854), 2.0);
        base = mix(uColor, uColor2, sl);
      } else {
        // Bullseye rings
        float ring = step(0.5, fract(rad * 4.2));
        base = mix(uColor, uColor2, ring);
      }
    }
  } else if (p > 5.5 && p < 6.5) {
    // Pattern 6: Hex tile soft inner glow bevel
    float d = length(vLocal.xz);
    float rim = smoothstep(0.32, 0.46, d);
    base = mix(uColor, uColor2, rim * 0.75);
  }

  vec3 H = (L + V) / max(length(L + V), 1e-5);
  float spec = pow(max(dot(N, H), 0.0), mix(16.0, 62.0, uGloss)) * (0.14 + 0.44 * uGloss);
  float rimL = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.22;

  // Bright cheerful stylized Eggy Party lighting (keeps yellow sunny & pastel!)
  vec3 diff = mix(vec3(0.68, 0.66, 0.74), vec3(1.12, 1.08, 1.00), wrap * 0.74 + ndl * 0.26);
  vec3 col = base * (diff * (0.76 + 0.20 * hemi)) + vec3(1.0, 0.99, 0.96) * (spec + rimL) + emit;

  // Soft shoulder roll-off prevents pure white blowout while keeping colors bright & juicy!
  col = col / (1.0 + max(col - vec3(0.75), vec3(0.0)) * 0.65);
  col = clamp(col, 0.0, 1.0);

  float dist = length(uCamPos - vWorld);
  float fog = smoothstep(46.0, 128.0, dist);
  col = mix(col, uFogCol, fog);
  outColor = vec4(col, uAlpha);
}`
};

function mkProg(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('Shader error:', gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('Link error:', gl.getProgramInfoLog(p));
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
  // Beveled rounded toy box (super chunky & cute!)
  const rbox = (segs = 4, r = 0.12) => {
    const core = 0.5 - r;
    const faces = [
      { ax: [1,0,0], ay: [0,1,0], az: [0,0,1] },
      { ax: [-1,0,0], ay: [0,1,0], az: [0,0,-1] },
      { ax: [0,0,-1], ay: [0,1,0], az: [1,0,0] },
      { ax: [0,0,1], ay: [0,1,0], az: [-1,0,0] },
      { ax: [1,0,0], ay: [0,0,-1], az: [0,1,0] },
      { ax: [1,0,0], ay: [0,0,1], az: [0,-1,0] }
    ];
    const p = [], n = [], idx = [];
    faces.forEach(f => {
      const base = p.length / 3;
      for (let iy = 0; iy <= segs; iy++) {
        const v = (iy / segs) - 0.5;
        for (let ix = 0; ix <= segs; ix++) {
          const u = (ix / segs) - 0.5;
          const vx = f.ax[0] * u + f.ay[0] * v + f.az[0] * 0.5;
          const vy = f.ax[1] * u + f.ay[1] * v + f.az[1] * 0.5;
          const vz = f.ax[2] * u + f.ay[2] * v + f.az[2] * 0.5;
          const cx = M.clamp(vx, -core, core), cy = M.clamp(vy, -core, core), cz = M.clamp(vz, -core, core);
          let dx = vx - cx, dy = vy - cy, dz = vz - cz;
          const dl = Math.hypot(dx, dy, dz) || 1;
          dx /= dl; dy /= dl; dz /= dl;
          p.push(cx + dx * r, cy + dy * r, cz + dz * r);
          n.push(dx, dy, dz);
        }
      }
      for (let iy = 0; iy < segs; iy++) for (let ix = 0; ix < segs; ix++) {
        const a = base + iy * (segs + 1) + ix, b = a + segs + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    });
    return uploadMesh(gl, p, n, idx);
  };

  // Sharp box for clean trims/flat floors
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

  // Sphere, smooth plump Eggy body & fitted lower shorts shell (outward CCW normals)
  const sphere = (lat = 16, lon = 22, egg = false, shortsOnly = false) => {
    const p = [], n = [], idx = [];
    const thStart = shortsOnly ? Math.PI * 0.62 : 0;
    const thEnd = Math.PI;
    for (let y = 0; y <= lat; y++) {
      const th = thStart + (y / lat) * (thEnd - thStart);
      const st = Math.sin(th), ct = Math.cos(th);
      for (let x = 0; x <= lon; x++) {
        const ph = (x / lon) * Math.PI * 2;
        const sx = st * Math.cos(ph), sy = ct, sz = st * Math.sin(ph);
        let rad = 1.0, hScale = 1.0;
        if (egg) {
          // Smooth plump iconic Eggy Party egg silhouette (no pointy teardrop!)
          rad = sy >= 0 ? (1.0 - 0.08 * Math.pow(sy, 1.55)) : (1.0 + 0.025 * Math.sin(-sy * Math.PI * 0.7));
          hScale = 1.04;
          if (shortsOnly) { rad *= 1.048; hScale *= 1.02; }
        }
        p.push(sx * rad, sy * hScale, sz * rad);
        const nx = sx / rad, ny = sy / hScale, nz = sz / rad;
        const nl = Math.hypot(nx, ny, nz) || 1;
        n.push(nx / nl, ny / nl, nz / nl);
      }
    }
    for (let y = 0; y < lat; y++) for (let x = 0; x < lon; x++) {
      const a = y * (lon + 1) + x, b = a + lon + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    return uploadMesh(gl, p, n, idx);
  };

  // Smooth capsule (for cute stubby Eggy arms & legs!)
  const capsule = (r = 0.5, h = 1.0, lat = 6, lon = 12) => {
    const p = [], n = [], idx = [];
    const half = h * 0.5;
    for (let y = 0; y <= lat * 2 + 1; y++) {
      const top = y <= lat;
      const th = top ? (y / lat) * (Math.PI * 0.5) : ((y - 1 - lat) / lat) * (Math.PI * 0.5) + Math.PI * 0.5;
      const st = Math.sin(th), ct = Math.cos(th);
      const oy = top ? half : -half;
      for (let x = 0; x <= lon; x++) {
        const ph = (x / lon) * Math.PI * 2;
        const sx = st * Math.cos(ph), sy = ct, sz = st * Math.sin(ph);
        p.push(sx * r, sy * r + oy, sz * r);
        n.push(sx, sy, sz);
      }
    }
    const rows = lat * 2 + 1;
    for (let y = 0; y < rows; y++) for (let x = 0; x < lon; x++) {
      const a = y * (lon + 1) + x, b = a + lon + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    return uploadMesh(gl, p, n, idx);
  };

  const cyl = (seg = 14, rTop = 0.5, rBot = 0.5) => {
    const p = [], n = [], idx = [];
    for (let y = 0; y <= 1; y++) {
      const py = y - 0.5, r = y === 0 ? rBot : rTop;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        p.push(ca * r, py, sa * r); n.push(ca, 0, sa);
      }
    }
    for (let i = 0; i < seg; i++) { const a = i, b = i + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const bc = p.length / 3; p.push(0, -0.5, 0); n.push(0, -1, 0);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * rBot, -0.5, Math.sin(a) * rBot); n.push(0, -1, 0); }
    for (let i = 0; i < seg; i++) idx.push(bc, bc + 1 + i, bc + 2 + i);
    const tc = p.length / 3; p.push(0, 0.5, 0); n.push(0, 1, 0);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * rTop, 0.5, Math.sin(a) * rTop); n.push(0, 1, 0); }
    for (let i = 0; i < seg; i++) idx.push(tc, tc + 2 + i, tc + 1 + i);
    return uploadMesh(gl, p, n, idx);
  };

  const torus = (R = 0.72, r = 0.14, sR = 22, sr = 10) => {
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
      const a = i * (sr + 1) + j, b = a + sr + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return uploadMesh(gl, p, n, idx);
  };

  // 6-pointed royal jagged crown mesh!
  const crown = () => {
    const p = [], n = [], idx = [];
    const pts = 12, rOut = 0.52, rIn = 0.42;
    const addTri = (a, b, c) => {
      const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
      const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
      let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const base = p.length / 3;
      p.push(...a, ...b, ...c); n.push(nx,ny,nz, nx,ny,nz, nx,ny,nz);
      idx.push(base, base+1, base+2);
    };
    for (let i = 0; i < pts; i++) {
      const a0 = (i / pts) * Math.PI * 2, a1 = ((i + 1) / pts) * Math.PI * 2;
      const h0 = i % 2 === 0 ? 0.55 : 0.22;
      const h1 = (i + 1) % 2 === 0 ? 0.55 : 0.22;
      const b0 = [Math.cos(a0)*rOut, 0, Math.sin(a0)*rOut];
      const b1 = [Math.cos(a1)*rOut, 0, Math.sin(a1)*rOut];
      const t0 = [Math.cos(a0)*rOut*1.08, h0, Math.sin(a0)*rOut*1.08];
      const t1 = [Math.cos(a1)*rOut*1.08, h1, Math.sin(a1)*rOut*1.08];
      const ib0 = [Math.cos(a0)*rIn, 0, Math.sin(a0)*rIn];
      const ib1 = [Math.cos(a1)*rIn, 0, Math.sin(a1)*rIn];
      const it0 = [Math.cos(a0)*rIn*1.06, h0, Math.sin(a0)*rIn*1.06];
      const it1 = [Math.cos(a1)*rIn*1.06, h1, Math.sin(a1)*rIn*1.06];
      addTri(b0, t0, b1); addTri(b1, t0, t1);
      addTri(ib1, it0, ib0); addTri(it1, it0, ib1);
      addTri(t0, it0, t1); addTri(t1, it0, it1);
      addTri(b0, b1, ib0); addTri(b1, ib1, ib0);
    }
    return uploadMesh(gl, p, n, idx);
  };

  // Faceted 5-point 3D star!
  const star = () => {
    const p = [], n = [], idx = [];
    const addTri = (a, b, c) => {
      const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
      const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
      let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const base = p.length / 3;
      p.push(...a, ...b, ...c); n.push(nx,ny,nz, nx,ny,nz, nx,ny,nz);
      idx.push(base, base+1, base+2);
    };
    const cf = [0, 0, 0.24], cb = [0, 0, -0.24];
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
      const a1 = ((i + 1) / 10) * Math.PI * 2 - Math.PI * 0.5;
      const r0 = i % 2 === 0 ? 0.65 : 0.28;
      const r1 = (i + 1) % 2 === 0 ? 0.65 : 0.28;
      const v0 = [Math.cos(a0)*r0, -Math.sin(a0)*r0, 0];
      const v1 = [Math.cos(a1)*r1, -Math.sin(a1)*r1, 0];
      addTri(cf, v1, v0);
      addTri(cb, v0, v1);
    }
    return uploadMesh(gl, p, n, idx);
  };

  return {
    rbox: rbox(4, 0.11),
    box: box(),
    sphere: sphere(14, 20, false),
    egg: sphere(18, 24, true),
    shorts: sphere(10, 24, true, true),
    capsule: capsule(0.5, 0.9, 6, 12),
    cyl: cyl(16, 0.5, 0.5),
    cone: cyl(14, 0.02, 0.5),
    hex: cyl(6, 0.5, 0.5),
    torus: torus(0.75, 0.14),
    crown: crown(),
    star: star()
  };
}

/* ── 5. RICH WORLD BUILDER (900+ STAGES, SCENERY, WAYPOINTS, DOORS, FANS) ─ */
function buildLevel(stage) {
  const rng = M.mulberry32(stage.seed);
  const th = stage.theme;
  const plats = [];
  const hazards = [];
  const doors = [];
  const coins = [];
  const pickups = [];
  const pianoKeys = [];
  const props = [];
  const scenery = [];
  const waypoints = [];
  let finishZ = 0;
  let spawn = [0, 1.5, 0];
  let soccer = null;

  const addPlat = (x, y, z, w, h, d, type = 'static', extra = {}) => {
    plats.push({
      x, y, z, w, h, d, type,
      color: extra.color || th.plat,
      color2: extra.color2 || th.plat2 || th.plat,
      trim: extra.trim || th.trim,
      baseX: x, baseY: y, baseZ: z,
      phase: extra.phase ?? rng() * 6.28,
      amp: extra.amp ?? 0,
      speed: extra.speed ?? 1.2,
      dir: extra.dir ?? 1,
      fallTimer: -1,
      fallen: false,
      pat: extra.pat ?? (type === 'static' || type === 'checkpoint' ? 1 : type === 'finish' ? 4 : type === 'speed' || type === 'conveyor' ? 2 : type === 'bounce' || type === 'turntable' ? 5 : type === 'hex' ? 6 : 1),
      bumpers: extra.bumpers ?? false
    });
  };
  const addHaz = (type, x, y, z, extra = {}) => {
    hazards.push({
      type, x, y, z,
      r: extra.r ?? 4.0,
      speed: (extra.speed ?? 1.8) * (rng() < 0.5 ? 1 : -1),
      phase: extra.phase ?? rng() * 6.28,
      color: extra.color || th.haz,
      amp: extra.amp ?? 3.5,
      w: extra.w ?? 2.2,
      h: extra.h ?? 2.0,
      dir: extra.dir ?? (rng() < 0.5 ? 1 : -1),
      bx: x, by: y, bz: z
    });
  };
  const addPickup = (x, y, z) => {
    const it = ITEMS[Math.floor(rng() * ITEMS.length)];
    pickups.push({ x, y, z, item: it.id, ico: it.ico, active: true, respawn: 0 });
  };
  const addSceneryAround = (minZ, maxZ, count = 14) => {
    const balCols = ['#ff5d8f', '#ffd43b', '#38bdf8', '#a78bfa', '#4ade80', '#fb923c'];
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (16 + rng() * 24);
      const y = (rng() - 0.15) * 14 + 3;
      const z = maxZ - rng() * (maxZ - minZ);
      if (rng() < 0.62) scenery.push({ type: 'cloud', x, y, z, s: 1.4 + rng() * 1.6, ph: rng() * 6.28 });
      else scenery.push({ type: 'balloon', x, y: y + 3, z, s: 1.1 + rng() * 0.7, col: balCols[i % balCols.length], ph: rng() * 6.28 });
    }
  };

  if (stage.mode === 'island') {
    // ── EGGY ISLAND PLAZA (Bright pastel town square!) ──
    addPlat(0, -1.2, 0, 36, 2.4, 36, 'static', { color: '#7dd3fc', color2: '#bae6fd', pat: 1, bumpers: true, trim: '#fbbf24' });
    addPlat(0, 0.15, 0, 26, 0.5, 26, 'static', { color: '#fef3c7', color2: '#fde68a', pat: 1 });
    // Center sunny hero podium where your Eggy poses on the Main Menu!
    addPlat(0, 0.48, 10.5, 5.2, 0.5, 5.2, 'turntable', { color: '#ffcf33', color2: '#fff0b3', pat: 5, trim: '#ff5d8f' });
    // Interactive Floor Piano (8 glowing musical tiles!)
    const pCols = ['#ef4444','#f97316','#facc15','#22c55e','#06b6d4','#3b82f6','#8b5cf6','#ec4899'];
    for (let i = 0; i < 8; i++) {
      pianoKeys.push({ x: -7 + i * 2, y: 0.48, z: -6.5, w: 1.72, h: 0.24, d: 4.4, col: pCols[i], note: i, press: 0 });
    }
    // Giant Bullseye Trampolines
    addPlat(9.5, 0.5, 5.5, 5.0, 0.65, 5.0, 'bounce', { color: '#ff4d8d', color2: '#fff0f5', pat: 5 });
    addPlat(-9.5, 0.5, 5.5, 5.0, 0.65, 5.0, 'bounce', { color: '#0ea5e9', color2: '#e0f2fe', pat: 5 });
    // Spinning Carousel Turntable
    addPlat(0, 0.45, 2.5, 6.4, 0.48, 6.4, 'turntable', { color: '#fde047', color2: '#fda4af', pat: 5 });
    addHaz('sweeper', 0, 0.95, 2.5, { r: 2.9, speed: 0.95, color: '#ff4d8d' });
    // Giant Blind Box Gacha Machine Landmark!
    props.push({ type: 'gacha', x: -10, y: 0.4, z: -4.5 });
    // Ferris wheel & Rainbow Arch (framed cleanly inside Main Menu viewport!)
    props.push({ type: 'ferris', x: 0, y: 7.4, z: -18.5, r: 5.8 });
    props.push({ type: 'arch', x: 0, y: 0.4, z: -12.5, col: '#ff5d8f' });
    soccer = { x: 6.8, y: 1.5, z: 1.8, vx: 0, vy: 0, vz: 0, r: 0.92 };
    for (let i = 0; i < 8; i++) coins.push({ x: Math.cos(i * 0.785) * 9.5, y: 1.4, z: Math.sin(i * 0.785) * 9.5 - 1, got: false });
    addSceneryAround(-28, 22, 14);
    finishZ = -999;
    spawn = [0, 1.5, 10.5];
  } else if (stage.mode === 'workshop') {
    addPlat(0, -1, 4, 15, 2, 11, 'static', { color: '#fef08a', color2: '#fde68a', bumpers: true });
    (stage.customObjs || []).forEach(o => {
      if (o.kind === 'plat') addPlat(o.x, o.y, o.z, 5.5, 1.0, 5.5, 'static', { color: '#cfe7ff', color2: '#fef3c7', bumpers: true });
      else if (o.kind === 'bounce') addPlat(o.x, o.y, o.z, 4.2, 0.7, 4.2, 'bounce', { color: '#ff4d8d', color2: '#fff0f5' });
      else if (o.kind === 'ice') addPlat(o.x, o.y, o.z, 6, 0.8, 6, 'ice', { color: '#bae6fd', color2: '#dbeafe' });
      else if (o.kind === 'speed') addPlat(o.x, o.y, o.z, 4.5, 0.6, 6.5, 'speed', { color: '#22c55e', color2: '#fef08a' });
      else if (o.kind === 'moving') addPlat(o.x, o.y, o.z, 5, 0.9, 5, 'moving', { color: '#fde047', color2: '#fed7aa', amp: 4.5, speed: 1.5 });
      else if (o.kind === 'hammer') { addPlat(o.x, o.y - 0.5, o.z, 6, 1, 6, 'static', { bumpers: true }); addHaz('hammer', o.x, o.y + 1.5, o.z, { r: 3.4, speed: 2.0 }); }
      else if (o.kind === 'sweeper') { addPlat(o.x, o.y - 0.5, o.z, 7, 1, 7, 'static', { bumpers: true }); addHaz('sweeper', o.x, o.y + 0.7, o.z, { r: 3.6, speed: 1.9 }); }
      else if (o.kind === 'finish') { addPlat(o.x, o.y - 0.5, o.z, 10, 1.5, 6, 'finish', { color: '#fef9c3', color2: '#292524' }); finishZ = o.z; props.push({ type: 'arch', x: o.x, y: o.y, z: o.z, col: '#ff4d8d' }); }
    });
    if (finishZ === 0) { finishZ = -28; addPlat(0, -1, -28, 12, 2, 7, 'finish', { color: '#fef9c3', color2: '#292524' }); props.push({ type: 'arch', x: 0, y: 0, z: -28, col: '#ff4d8d' }); }
    addSceneryAround(-40, 12, 10);
    spawn = [0, 1.5, 5.5];
  } else if (stage.mode === 'race') {
    // ── RACE PARTY: Compact colorful Start -> 4..7 varied modules -> Finish! ──
    addPlat(0, -1, 0, 14, 2, 7.5, 'static', { color: th.plat, color2: th.plat2, bumpers: true, pat: 1 });
    // Starting checkered strip & animated barrier!
    addPlat(0, 0.03, -2.5, 13.4, 0.08, 1.6, 'decor', { color: '#fffdf7', color2: '#292524', pat: 4 });
    props.push({ type: 'arch', x: 0, y: 0, z: -3.2, col: th.trim });
    props.push({ type: 'barrier', x: 0, y: 1.0, z: -3.2, w: 12.6 });

    let z = -3.75, y = 0;
    waypoints.push({ x: 0, z: -2, jump: false });
    const segCount = 4 + Math.min(3, Math.floor(stage.diff * 0.65));
    const speedMul = 0.85 + stage.diff * 0.22;
    const pool = ['hammer', 'sweeper', 'conveyor', 'moving', 'bounce', 'turntable', 'ice', 'speed', 'pendulum', 'gate', 'laser', 'boulder', 'beam', 'hex_bridge', 'doors', 'fan'];

    for (let s = 0; s < segCount; s++) {
      const pick = s === 0 && stage.id % 2 === 0 ? 'doors' : pool[Math.floor(rng() * pool.length)];
      if (pick === 'hammer') {
        addPlat(0, y - 1, z - 8, 12.4, 2, 16, 'static', { bumpers: true });
        addHaz('hammer', -2.8, y + 1.35, z - 5, { r: 3.4, speed: 2.0 * speedMul });
        addHaz('hammer', 2.8, y + 1.35, z - 11, { r: 3.4, speed: 2.2 * speedMul });
        addPickup(0, y + 1.25, z - 8);
        waypoints.push({ x: 1.8, z: z - 5, jump: false }, { x: -1.8, z: z - 11, jump: false });
        z -= 16;
      } else if (pick === 'sweeper') {
        addPlat(0, y - 1, z - 7, 13.4, 2, 14, 'static', { bumpers: true });
        addHaz('sweeper', 0, y + 0.55, z - 7, { r: 5.2, speed: 1.9 * speedMul });
        coins.push({ x: -3.5, y: y + 1.25, z: z - 7, got: false }, { x: 3.5, y: y + 1.25, z: z - 7, got: false });
        waypoints.push({ x: 0, z: z - 7, jump: true });
        z -= 14;
      } else if (pick === 'conveyor') {
        const dir = rng() < 0.5 ? 1 : -1;
        addPlat(0, y - 1, z - 8, 10.6, 2, 16, 'conveyor', { color: '#334155', color2: '#38bdf8', dir, pat: 2, bumpers: true });
        addHaz('hammer', 0, y + 1.35, z - 8, { r: 3.7, speed: 2.0 * speedMul });
        waypoints.push({ x: 2.4, z: z - 8, jump: false });
        z -= 16;
      } else if (pick === 'moving') {
        addPlat(0, y - 1, z - 4.6, 6.2, 1.4, 5.8, 'moving', { color: th.acc, color2: th.plat2, amp: 3.6, speed: 1.3 * speedMul, pat: 1 });
        addPlat(0, y - 1, z - 11.4, 6.2, 1.4, 5.8, 'moving', { color: th.trim, color2: th.plat2, amp: 3.6, speed: 1.5 * speedMul, phase: 2.1, pat: 1 });
        waypoints.push({ x: 0, z: z - 4.6, jump: true }, { x: 0, z: z - 11.4, jump: true });
        z -= 15;
      } else if (pick === 'bounce') {
        addPlat(0, y - 1, z - 3.5, 11, 2, 7, 'static', { bumpers: true });
        addPlat(0, y + 0.12, z - 3.5, 4.6, 0.55, 4.6, 'bounce', { color: '#ff4d8d', color2: '#fff0f5', pat: 5 });
        y += 2.6;
        addPlat(0, y - 1, z - 13, 12.6, 2, 8.4, 'static', { bumpers: true });
        coins.push({ x: 0, y: y + 1.7, z: z - 8.5, got: false });
        waypoints.push({ x: 0, z: z - 3.5, jump: false }, { x: 0, z: z - 13, jump: false });
        z -= 17;
      } else if (pick === 'turntable') {
        addPlat(0, y - 0.8, z - 7, 11.6, 1.6, 11.6, 'turntable', { color: th.acc, color2: th.trim, pat: 5 });
        coins.push({ x: 0, y: y + 1.25, z: z - 7, got: false });
        waypoints.push({ x: 0, z: z - 7, jump: false });
        z -= 14;
      } else if (pick === 'ice') {
        addPlat(0, y - 1, z - 8, 11.4, 2, 16, 'ice', { color: '#7dd3fc', color2: '#e0f2fe', bumpers: true, pat: 1 });
        addHaz('pendulum', 0, y + 5.2, z - 8, { amp: 4.2, speed: 2.0 * speedMul });
        waypoints.push({ x: -2.0, z: z - 8, jump: false });
        z -= 16;
      } else if (pick === 'speed') {
        addPlat(0, y - 1, z - 8, 10.6, 2, 16, 'speed', { color: '#16a34a', color2: '#fef08a', pat: 2, bumpers: true });
        addPickup(-2.5, y + 1.25, z - 6);
        addPickup(2.5, y + 1.25, z - 6);
        waypoints.push({ x: 0, z: z - 8, jump: false });
        z -= 16;
      } else if (pick === 'pendulum') {
        addPlat(0, y - 1, z - 7, 10.8, 2, 14, 'static', { bumpers: true });
        addHaz('pendulum', 0, y + 5.2, z - 4, { amp: 4.0, speed: 1.9 * speedMul });
        addHaz('pendulum', 0, y + 5.2, z - 10, { amp: 4.0, speed: 2.2 * speedMul, phase: 1.5 });
        waypoints.push({ x: 0, z: z - 7, jump: false });
        z -= 14;
      } else if (pick === 'gate') {
        addPlat(0, y - 1, z - 7, 12.4, 2, 14, 'static', { bumpers: true });
        addHaz('gate', -3.2, y + 1.3, z - 7, { w: 4.2, h: 2.4, amp: 2.6, speed: 1.8 * speedMul });
        addHaz('gate', 3.2, y + 1.3, z - 7, { w: 4.2, h: 2.4, amp: 2.6, speed: 1.8 * speedMul, phase: 3.14 });
        waypoints.push({ x: 0, z: z - 7, jump: false });
        z -= 14;
      } else if (pick === 'laser') {
        addPlat(0, y - 1, z - 7, 11.4, 2, 14, 'static', { bumpers: true });
        addHaz('laser', 0, y + 0.7, z - 5, { w: 10.5, speed: 1.5 * speedMul });
        addHaz('laser', 0, y + 0.7, z - 9, { w: 10.5, speed: 1.7 * speedMul, phase: 2.0 });
        waypoints.push({ x: 0, z: z - 5, jump: true }, { x: 0, z: z - 9, jump: true });
        z -= 14;
      } else if (pick === 'boulder') {
        addPlat(0, y - 1, z - 8, 12.4, 2, 16, 'static', { bumpers: true });
        addHaz('boulder', -3.2, y + 1.0, z - 14, { r: 1.25, speed: 7.0 * speedMul, amp: 14 });
        addHaz('boulder', 3.2, y + 1.0, z - 14, { r: 1.25, speed: 6.2 * speedMul, amp: 14, phase: 1.8 });
        waypoints.push({ x: 0, z: z - 8, jump: true });
        z -= 16;
      } else if (pick === 'beam') {
        addPlat(0, y - 1, z - 7, 3.2, 1.8, 14, 'static', { color: th.trim, color2: th.plat2, pat: 1 });
        addPlat(-4.5, y - 1, z - 7, 2.5, 1.8, 12, 'static', { color: th.acc, color2: th.plat2, pat: 1 });
        addPlat(4.5, y - 1, z - 7, 2.5, 1.8, 12, 'static', { color: th.acc, color2: th.plat2, pat: 1 });
        coins.push({ x: 0, y: y + 1.25, z: z - 7, got: false });
        waypoints.push({ x: 0, z: z - 7, jump: false });
        z -= 14;
      } else if (pick === 'doors') {
        // DOOR DASH! 3 chunky colorful doors (2 breakable, 1 solid!)
        addPlat(0, y - 1, z - 6.5, 12.4, 2, 13, 'static', { bumpers: true });
        const solidIdx = Math.floor(rng() * 3);
        const cols = ['#ff5d8f', '#38bdf8', '#facc15'];
        for (let d = 0; d < 3; d++) {
          doors.push({ x: (d - 1) * 3.8, y: y + 1.55, z: z - 6.5, w: 3.1, h: 3.0, d: 0.45, breakable: d !== solidIdx, broken: false, color: cols[d] });
        }
        const safeX = (((solidIdx + 1) % 3) - 1) * 3.8;
        waypoints.push({ x: safeX, z: z - 6.5, jump: false });
        z -= 13;
      } else if (pick === 'fan') {
        // WIND FAN pushing Eggies sideways!
        addPlat(0, y - 1, z - 7, 12.2, 2, 14, 'static', { color: '#e0f2fe', color2: '#fef3c7', bumpers: false });
        addHaz('fan', -6.8, y + 1.7, z - 7, { dir: 1, r: 2.3, speed: 6.5 });
        addPickup(0, y + 1.25, z - 7);
        waypoints.push({ x: -1.8, z: z - 7, jump: false });
        z -= 14;
      } else {
        // Hex bridge
        const hCols = ['#ffcf33','#ff5d8f','#22d3ee','#4ade80'];
        for (let r = 0; r < 4; r++) {
          for (let c = -1; c <= 1; c++) {
            addPlat(c * 3.4 + (r % 2) * 1.1, y - 0.5, z - 2.6 - r * 3.0, 3.0, 0.85, 3.0, 'hex', { color: hCols[(r + c + 4) % 4], color2: '#fffdf7', pat: 6 });
          }
        }
        waypoints.push({ x: 0, z: z - 7, jump: true });
        z -= 14;
      }
      // Breather / checkpoint pad
      addPlat(0, y - 1, z - 2.5, 12, 2, 5, 'checkpoint', { color: th.plat, color2: '#bbf7d0', trim: '#22c55e', bumpers: true, pat: 1 });
      waypoints.push({ x: 0, z: z - 2.5, jump: false });
      z -= 5;
    }
    finishZ = z - 5;
    addPlat(0, y - 1, finishZ, 16, 2, 10, 'finish', { color: '#fef9c3', color2: '#292524', pat: 4 });
    props.push({ type: 'arch', x: 0, y, z: finishZ, col: th.trim });
    props.push({ type: 'crown', x: 0, y: y + 3.4, z: finishZ });
    waypoints.push({ x: 0, z: finishZ, jump: false });
    addSceneryAround(finishZ - 20, 18, 16);
    spawn = [0, 1.4, 0.8];
  } else if (stage.mode === 'survival') {
    const variant = stage.id % 3;
    const sp = 0.9 + stage.diff * 0.25;
    if (variant === 0) {
      const colors = ['#ff5d8f', '#ffcf33', '#22d3ee'];
      for (let layer = 0; layer < 2; layer++) {
        const ly = -layer * 5.2;
        for (let q = -3; q <= 3; q++) {
          for (let r = -3; r <= 3; r++) {
            const x = q * 3.0 + (r & 1 ? 1.5 : 0);
            const z = r * 2.65;
            if (Math.hypot(x, z) > 10.6) continue;
            addPlat(x, ly - 0.5, z, 2.75, 0.72, 2.75, 'hex', { color: colors[(layer + Math.abs(q + r)) % 3], color2: '#fffdf7', pat: 6 });
          }
        }
      }
      spawn = [0, 1.4, 0];
    } else if (variant === 1) {
      addPlat(0, -1, 0, 19.5, 2, 19.5, 'turntable', { color: th.plat, color2: th.acc, pat: 5 });
      addHaz('sweeper', 0, 0.65, 0, { r: 8.8, speed: 1.5 * sp });
      addHaz('sweeper', 0, 0.65, 0, { r: 8.8, speed: 1.5 * sp, phase: 3.14 });
      addPickup(4.5, 1.25, 0); addPickup(-4.5, 1.25, 0);
      spawn = [0, 1.5, 5];
    } else {
      addPlat(0, -1, 0, 18.5, 2, 18.5, 'static', { bumpers: true, pat: 1 });
      addHaz('hammer', 0, 1.4, 0, { r: 6.5, speed: 1.7 * sp });
      addHaz('laser', 0, 0.65, -4.5, { w: 15, speed: 1.4 * sp });
      addHaz('laser', 0, 0.65, 4.5, { w: 15, speed: 1.4 * sp, phase: 1.8 });
      addPickup(0, 1.25, 6); addPickup(0, 1.25, -6);
      spawn = [0, 1.5, 6];
    }
    addSceneryAround(-26, 26, 12);
    finishZ = -999;
  } else {
    addPlat(0, -1, 0, 26, 2, 26, 'static', { bumpers: true, pat: 1 });
    addPlat(0, 0.12, 0, 6.2, 0.65, 6.2, 'bounce', { color: '#ff4d8d', color2: '#fff0f5', pat: 5 });
    addHaz('sweeper', 0, 0.75, 0, { r: 10.5, speed: 1.4 + stage.diff * 0.22 });
    addHaz('hammer', -7, 1.5, -7, { r: 3.5, speed: 1.8 });
    addHaz('hammer', 7, 1.5, 7, { r: 3.5, speed: -1.8 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283;
      const rad = 4 + (i % 3) * 3.5;
      coins.push({ x: Math.cos(a) * rad, y: 1.25 + (i % 2) * 0.8, z: Math.sin(a) * rad, got: false });
    }
    addPickup(-8, 1.25, 0); addPickup(8, 1.25, 0); addPickup(0, 1.25, -8); addPickup(0, 1.25, 8);
    addSceneryAround(-28, 28, 12);
    finishZ = -999;
    spawn = [0, 1.5, 9];
  }

  return { stage, plats, hazards, doors, coins, pickups, pianoKeys, props, scenery, waypoints, finishZ, spawn, soccer };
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

    // Saved player profile (includes outfits & unlocked blind-box collection!)
    this.profile = {
      outfit: 'classic',
      color: '#ffcf33',
      face: 'happy',
      hat: 'none',
      coins: 250,
      wins: 0,
      unlockedOutfits: ['classic', 'bear', 'bunny']
    };
    try {
      const saved = JSON.parse(localStorage.getItem('eggy_profile') || '{}');
      Object.assign(this.profile, saved);
      if (!Array.isArray(this.profile.unlockedOutfits)) this.profile.unlockedOutfits = ['classic', 'bear', 'bunny'];
    } catch (_) {}

    this.customObjs = [
      { kind: 'plat', x: 0, y: 0, z: -6 },
      { kind: 'bounce', x: 0, y: 0.4, z: -13 },
      { kind: 'hammer', x: 0, y: 0.8, z: -20 },
      { kind: 'finish', x: 0, y: 0.8, z: -28 }
    ];
    try { const s = localStorage.getItem('eggy_workshop'); if (s) this.customObjs = JSON.parse(s); } catch (_) {}

    // Game state
    this.screen = 'menu'; // 'menu' | 'play' | 'workshop' | 'podium'
    this.classicRound = 0;
    this.level = null;
    this.entities = [];
    this.player = null;
    this.podiumWinners = [];
    this.bombs = [];
    this.bowlings = [];
    this.particles = [];
    this.confetti = [];
    this.timer = 90;
    this.elapsed = 0;
    this.countdown = 0;
    this.lastCountStep = -1;
    this.barrierDrop = 0;
    this.qualified = 0;
    this.qualLimit = 10;
    this.score = 0;
    this.time = 0;
    this.ended = false;
    this.gachaSpinning = false;

    // Camera
    this.camYaw = 0;
    this.camPitch = 0.42;
    this.camDist = 9.6;
    this.menuSpin = 0.18;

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
    this._enterIsland(true);
    this._last = performance.now();
    requestAnimationFrame(t => this._loop(t));
  }

  _saveProfile() {
    try { localStorage.setItem('eggy_profile', JSON.stringify(this.profile)); } catch (_) {}
    const cEl = document.getElementById('stat-coins');
    const wEl = document.getElementById('stat-wins');
    const gcEl = document.getElementById('gacha-coins');
    const gpEl = document.getElementById('gacha-progress');
    if (cEl) cEl.textContent = this.profile.coins;
    if (wEl) wEl.textContent = this.profile.wins;
    if (gcEl) gcEl.textContent = this.profile.coins;
    if (gpEl) gpEl.textContent = `Koleksi: ${this.profile.unlockedOutfits.length}/${EGGY_OUTFITS.length} Kostum`;
  }

  _resize() {
    const dpr = Math.min(2.0, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
    this.canvas.height = Math.max(240, Math.floor(window.innerHeight * dpr));
    this.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    if (this.screen === 'play') this.camDist = this.aspect < 0.8 ? 11.4 : 9.6;
  }

  _banner(txt, dur = 1.4, bigNum = false) {
    const el = document.getElementById('center-banner');
    el.textContent = txt;
    el.classList.toggle('big-num', !!bigNum);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this._banT);
    this._banT = setTimeout(() => el.classList.remove('show'), dur * 1000);
  }

  _outfitDef(id) {
    return EGGY_OUTFITS.find(o => o.id === id) || EGGY_OUTFITS[0];
  }

  _spawnEntities(count = 16, menuShowcase = false) {
    this.entities = [];
    const sp = this.level.spawn;
    const mkEgg = (isPlayer, i) => {
      const botOutfit = EGGY_OUTFITS[(i * 3 + 1) % EGGY_OUTFITS.length];
      const botCol = isPlayer ? this.profile.color : EGGY_COLORS[(i * 3 + 2) % EGGY_COLORS.length];
      const row = Math.floor(i / 4);
      const col = i % 4;
      const side = i % 2 === 0 ? -1 : 1;
      const ringIdx = Math.floor((i - 1) / 2);
      const sx = menuShowcase && isPlayer ? sp[0] : menuShowcase ? side * (4.2 + ringIdx * 1.9) : sp[0] + (col - 1.5) * 2.55;
      const sz = menuShowcase && isPlayer ? sp[2] : menuShowcase ? (0.5 - ringIdx * 2.3) : sp[2] + row * 1.95;
      return {
        isPlayer,
        name: isPlayer ? 'Kamu' : BOT_NAMES[i % BOT_NAMES.length],
        x: sx, y: sp[1] + 0.35, z: sz,
        vx: 0, vy: 0, vz: 0,
        rotY: menuShowcase && isPlayer ? 0 : Math.PI,
        radius: 0.62,
        outfit: isPlayer ? this.profile.outfit : botOutfit.id,
        color: botCol,
        face: isPlayer ? this.profile.face : EGGY_FACES[i % EGGY_FACES.length].id,
        hat: isPlayer ? this.profile.hat : (i % 3 === 0 ? EGGY_HATS[(i % (EGGY_HATS.length - 1)) + 1].id : 'none'),
        grounded: false,
        rollTimer: 0, rollCD: 0,
        diveTimer: 0, diveCD: 0,
        item: null,
        finished: false,
        eliminated: false,
        score: 0,
        cp: [sp[0], sp[1] + 0.6, sp[2]],
        aiStrafe: (Math.random() - 0.5) * 2.8,
        aiTimer: Math.random() * 1.6,
        wpIdx: 0,
        squash: 1,
        rollSpin: 0,
        stun: 0,
        walkPhase: Math.random() * 6.28,
        blinkTimer: 1.5 + Math.random() * 3.0,
        blinking: 0,
        emote: null,
        emoteTimer: 0,
        carrying: null,
        carriedBy: null,
        carryTimer: 0
      };
    };
    this.player = mkEgg(true, 0);
    this.entities.push(this.player);
    for (let i = 1; i < count; i++) this.entities.push(mkEgg(false, i));
  }

  _enterIsland(isMenuBg = false) {
    const stage = { id: 0, code: 'HUB', name: 'Eggy Island', mode: 'island', theme: THEMES[1], diff: 1, seed: 777 };
    this.level = buildLevel(stage);
    this._spawnEntities(isMenuBg ? 9 : 12, isMenuBg);
    this.bombs = []; this.bowlings = []; this.particles = []; this.confetti = [];
    this.ended = false; this.classicRound = 0; this.countdown = 0; this.barrierDrop = 0;
    this.screen = isMenuBg ? 'menu' : 'play';
    document.getElementById('menu-overlay').style.display = isMenuBg ? 'flex' : 'none';
    document.getElementById('hud').style.display = isMenuBg ? 'none' : 'block';
    document.getElementById('podium-overlay').style.display = 'none';
    document.getElementById('workshop-hud').style.display = 'none';
    document.getElementById('island-bar').style.display = isMenuBg ? 'none' : 'flex';
    document.getElementById('emote-bar').style.display = 'none';
    document.getElementById('hud-qual-wrap').style.display = 'none';
    document.getElementById('hud-rank-wrap').style.display = 'none';
    document.getElementById('hud-progress-wrap').style.display = 'none';
    document.getElementById('hud-round').textContent = 'Lobby Santai';
    document.getElementById('hud-stage').textContent = 'Eggy Island';
    document.getElementById('hud-timer').textContent = '∞';
    this.camYaw = 0;
    this.camPitch = isMenuBg ? 0.16 : 0.42;
    this.camDist = isMenuBg ? 5.1 : (this.aspect < 0.8 ? 11.4 : 9.6);
    if (isMenuBg && this.player) {
      this.player.emote = 'wave';
      this.player.emoteTimer = 999;
    }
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
    this._spawnEntities(botCount, false);
    this.bombs = []; this.bowlings = []; this.particles = []; this.confetti = [];
    this.timer = stage.mode === 'race' ? 95 : 60;
    this.elapsed = 0;
    this.countdown = 2.4;
    this.lastCountStep = 4;
    this.barrierDrop = 0;
    this.qualified = 0;
    this.qualLimit = this.classicRound === 3 ? 1 : Math.max(1, Math.floor(botCount * 0.62));
    this.score = 0;
    this.ended = false;
    this.camYaw = 0; this.camPitch = 0.42;
    this.camDist = this.aspect < 0.8 ? 11.4 : 9.6;
    this.screen = 'play';
    document.getElementById('menu-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    document.getElementById('podium-overlay').style.display = 'none';
    document.getElementById('workshop-hud').style.display = 'none';
    document.getElementById('island-bar').style.display = 'none';
    document.getElementById('emote-bar').style.display = 'none';
    document.getElementById('hud-qual-wrap').style.display = 'inline-flex';
    document.getElementById('hud-rank-wrap').style.display = stage.mode === 'race' ? 'inline-flex' : 'none';
    document.getElementById('hud-progress-wrap').style.display = stage.mode === 'race' ? 'block' : 'none';
    document.getElementById('hud-round').textContent = this.classicRound ? `Ronde ${this.classicRound}/3` : stage.mode.toUpperCase();
    document.getElementById('hud-stage').textContent = `${stage.code} ${stage.name}`;
    document.getElementById('hud-qual-lbl').textContent = stage.mode === 'score' ? 'Skor' : (stage.mode === 'survival' ? 'Tersisa' : 'Lolos');
    this._updateItemUI();
  }

  enterWorkshop() {
    sfx.unlock();
    this.screen = 'workshop';
    this.level = buildLevel({ id: 999, code: 'WS', name: 'Custom Map', mode: 'workshop', theme: THEMES[1], diff: 2, seed: 1, customObjs: this.customObjs });
    this.entities = [];
    this.camYaw = 0.45; this.camPitch = 0.66; this.camDist = 25;
    document.getElementById('menu-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'none';
    document.getElementById('podium-overlay').style.display = 'none';
    document.getElementById('workshop-hud').style.display = 'block';
    document.getElementById('ws-count').textContent = `${this.customObjs.length} objek`;
  }

  _enterPodium(title, sub, coins) {
    this.ended = true;
    this.profile.coins += coins;
    if (this.classicRound === 3) this.profile.wins += 1;
    this._saveProfile();
    sfx.fanfare();
    this.screen = 'podium';
    // Build top 3 dancers on podium pedestals!
    const others = this.entities.filter(e => !e.isPlayer);
    this.podiumWinners = [
      { ...this.player, x: 0, y: 2.35, z: 0, rotY: 0, emote: 'cheer', emoteTimer: 999, rollTimer: 0, carriedBy: null, carrying: null, stun: 0 },
      { ...(others[0] || this.player), x: -2.6, y: 1.65, z: 0.4, rotY: 0.25, emote: 'dance', emoteTimer: 999, rollTimer: 0, carriedBy: null, carrying: null, stun: 0 },
      { ...(others[1] || this.player), x: 2.6, y: 1.25, z: 0.4, rotY: -0.25, emote: 'wave', emoteTimer: 999, rollTimer: 0, carriedBy: null, carrying: null, stun: 0 }
    ];
    this.confetti = [];
    const cCols = ['#ff5d8f', '#ffcf33', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c'];
    for (let i = 0; i < 65; i++) {
      this.confetti.push({
        x: (Math.random() - 0.5) * 12, y: 2 + Math.random() * 8, z: (Math.random() - 0.5) * 6,
        vy: -1.5 - Math.random() * 2.0, vx: (Math.random() - 0.5) * 1.2,
        rot: Math.random() * 6.28, col: cCols[i % cCols.length], s: 0.12 + Math.random() * 0.1
      });
    }
    document.getElementById('hud').style.display = 'none';
    document.getElementById('podium-overlay').style.display = 'flex';
    document.getElementById('pod-title').textContent = title;
    document.getElementById('pod-sub').textContent = sub;
    document.getElementById('pod-coins').textContent = `+${coins} 🪙`;
    const pb = document.getElementById('pod-primary');
    if (this.classicRound > 0 && this.classicRound < 3) {
      pb.textContent = `Ronde ${this.classicRound + 1}/3 →`;
      pb.onclick = () => { this.classicRound++; this._startClassicRound(); };
    } else if (this.level.stage.mode === 'workshop') {
      pb.textContent = 'Kembali ke Workshop';
      pb.onclick = () => this.enterWorkshop();
    } else {
      pb.textContent = 'Main Lagi ↻';
      pb.onclick = () => { if (this.classicRound) this.startClassic(); else this.startStage(this.level.stage); };
    }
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
    if (this.countdown > 0 || e.carriedBy) return;
    if (e.grounded) {
      e.vy = 11.4; e.grounded = false; e.squash = 1.3;
      if (e.isPlayer) sfx.jump();
    }
  }
  _doRoll(e) {
    if (this.countdown > 0 || e.rollCD > 0 || e.carriedBy) return;
    e.rollTimer = 2.0; e.rollCD = 4.2; e.emote = null;
    if (e.isPlayer) sfx.roll();
  }
  _doDive(e) {
    if (this.countdown > 0 || e.diveCD > 0 || e.carriedBy) return;
    e.diveTimer = 0.35; e.diveCD = 1.4; e.emote = null;
    const fx = Math.sin(e.rotY), fz = Math.cos(e.rotY);
    e.vx += fx * 11; e.vz += fz * 11; e.vy = Math.max(e.vy, 4.2); e.grounded = false;
    if (e.isPlayer) sfx.dive();
  }
  _doGrab(e) {
    if (this.countdown > 0 || e.carriedBy) return;
    if (e.carrying) {
      const t = e.carrying;
      e.carrying = null; t.carriedBy = null;
      const fx = Math.sin(e.rotY), fz = Math.cos(e.rotY);
      t.vx = fx * 15; t.vz = fz * 15; t.vy = 7.8; t.stun = 0.65; t.grounded = false;
      if (e.isPlayer) { sfx.throwEgg(); this._banner('LEMPAR! 💥', 0.8); }
      return;
    }
    let best = null, bestD = 2.65;
    for (const o of this.entities) {
      if (o === e || o.finished || o.eliminated || o.carriedBy) continue;
      const d = Math.hypot(o.x - e.x, o.z - e.z);
      if (d < bestD && Math.abs(o.y - e.y) < 1.6) { bestD = d; best = o; }
    }
    if (best) {
      e.carrying = best; e.carryTimer = 2.6; best.carriedBy = e; best.stun = 0.2;
      if (e.isPlayer) { sfx.grab(); this._banner('TERANGKAT! Tekan G lempar', 1.0); }
    }
  }
  _doEmote(kind) {
    if (!this.player || this.countdown > 0 || this.player.carriedBy) return;
    this.player.emote = kind;
    this.player.emoteTimer = 2.8;
    sfx.emote();
    document.getElementById('emote-bar').style.display = 'none';
  }
  _useItem(e) {
    if (this.countdown > 0 || !e.item || e.carriedBy) return;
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
        if (d < 3.8) {
          const nx = (o.x - e.x) / (d || 1), nz = (o.z - e.z) / (d || 1);
          o.vx += nx * 16; o.vz += nz * 16; o.vy = 7; o.stun = 0.6;
        }
      }
      this._burst(e.x + fx, e.y + 0.5, e.z + fz, '#fde047', 12);
    } else if (it === 'bowling') {
      this.bowlings.push({ x: e.x + fx * 1.1, y: e.y + 0.5, z: e.z + fz * 1.1, vx: fx * 18, vz: fz * 18, life: 4.0, owner: e });
      if (e.isPlayer) sfx.roll();
    } else if (it === 'bomb') {
      this.bombs.push({ x: e.x, y: e.y + 0.3, z: e.z, fuse: 2.0 });
      if (e.isPlayer) sfx.bonk();
    }
  }

  _burst(x, y, z, col, count = 10) {
    const rgb = M.hexRgb(col);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 9, vy: 2.5 + Math.random() * 6.5, vz: (Math.random() - 0.5) * 9,
        col: rgb, life: 0.45 + Math.random() * 0.38, maxLife: 0.85, s: 0.14 + Math.random() * 0.16
      });
    }
  }

  _spinGacha() {
    if (this.gachaSpinning) return;
    if (this.profile.coins < 80) {
      document.getElementById('gacha-result').textContent = 'Koin kurang! Main Classic Party untuk dapat koin 🪙';
      return;
    }
    sfx.unlock(); sfx.gachaSpin();
    this.gachaSpinning = true;
    this.profile.coins -= 80;
    this._saveProfile();
    const cap = document.getElementById('gacha-capsule');
    const res = document.getElementById('gacha-result');
    const btn = document.getElementById('btn-spin-gacha');
    btn.disabled = true;
    cap.classList.remove('popped');
    cap.classList.add('shaking');
    res.textContent = 'Membuka Kotak Misteri... ✨';

    setTimeout(() => {
      cap.classList.remove('shaking');
      cap.classList.add('popped');
      sfx.gachaWin();
      const locked = EGGY_OUTFITS.filter(o => !this.profile.unlockedOutfits.includes(o.id));
      if (locked.length > 0) {
        const won = locked[Math.floor(Math.random() * locked.length)];
        this.profile.unlockedOutfits.push(won.id);
        this.profile.outfit = won.id;
        this.profile.color = won.col;
        if (this.player) { this.player.outfit = won.id; this.player.color = won.col; }
        res.textContent = `SELAMAT! Dapat ${won.ico} ${won.name} (${won.rarity})!`;
      } else {
        this.profile.coins += 50;
        const h = EGGY_HATS[1 + Math.floor(Math.random() * (EGGY_HATS.length - 1))];
        this.profile.hat = h.id;
        if (this.player) this.player.hat = h.id;
        res.textContent = `Semua kostum terkumpul! Bonus +50🪙 & topi ${h.name}!`;
      }
      this._saveProfile();
      this._refreshWardrobe();
      this._drawWardrobePreview();
      btn.disabled = false;
      this.gachaSpinning = false;
    }, 850);
  }

  _endRound(win, title, sub, coins) {
    if (this.ended) return;
    if (win) { this._enterPodium(title, sub, coins); return; }
    this.ended = true;
    this.profile.coins += coins;
    this._saveProfile();
    document.getElementById('res-emoji').textContent = '😢';
    document.getElementById('res-title').textContent = title;
    document.getElementById('res-sub').textContent = sub;
    const mm = String(Math.floor(this.elapsed / 60)).padStart(2, '0');
    const ss = String(Math.floor(this.elapsed % 60)).padStart(2, '0');
    document.getElementById('res-time').textContent = `${mm}:${ss}`;
    document.getElementById('res-coins').textContent = `+${coins} 🪙`;
    const pb = document.getElementById('res-primary');
    pb.textContent = 'Main Lagi ↻';
    pb.onclick = () => {
      document.getElementById('modal-result').close();
      if (this.classicRound) this.startClassic();
      else this.startStage(this.level.stage);
    };
    document.getElementById('modal-result').showModal();
  }

  _update(dt) {
    this.time += dt;
    const lv = this.level;
    if (!lv) return;

    // Podium celebration confetti
    if (this.screen === 'podium') {
      for (const e of this.podiumWinners) { e.emoteTimer = 999; e.walkPhase += dt * 7; e.blinkTimer -= dt; if (e.blinkTimer <= 0) { e.blinking = 0.14; e.blinkTimer = 2 + Math.random() * 2.5; } e.blinking = Math.max(0, e.blinking - dt); }
      for (const c of this.confetti) {
        c.y += c.vy * dt; c.x += Math.sin(this.time * 2 + c.rot) * dt; c.rot += dt * 4;
        if (c.y < -1) { c.y = 9.5; c.x = (Math.random() - 0.5) * 12; }
      }
      return;
    }

    // Moving platforms & hazards
    for (const p of lv.plats) {
      if (p.type === 'moving') p.x = p.baseX + Math.sin(this.time * p.speed + p.phase) * p.amp;
      else if (p.type === 'hex' && p.fallTimer >= 0 && !p.fallen) {
        p.fallTimer -= dt;
        if (p.fallTimer <= 0) { p.fallen = true; p.y -= 30; }
      }
    }
    for (const h of lv.hazards) {
      if (h.type === 'hammer' || h.type === 'sweeper' || h.type === 'fan') h.phase += h.speed * dt;
      else if (h.type === 'pendulum') {
        h.phase += h.speed * dt;
        h.x = h.bx + Math.sin(h.phase) * h.amp;
        h.y = h.by - Math.cos(Math.sin(h.phase) * 0.7) * 3.8;
      } else if (h.type === 'gate') h.x = h.bx + Math.sin(this.time * h.speed + h.phase) * h.amp;
      else if (h.type === 'boulder') { h.phase += dt * h.speed * 0.35; h.z = h.bz + ((h.phase * 4) % h.amp); }
      else if (h.type === 'laser') h.phase += dt * h.speed;
    }
    for (const pk of lv.pickups) { if (!pk.active) { pk.respawn -= dt; if (pk.respawn <= 0) pk.active = true; } }
    for (const k of lv.pianoKeys) { k.press = Math.max(0, k.press - dt * 4); }

    if (this.screen === 'workshop') return;

    // 3-2-1-GO! countdown barrier
    if (this.screen === 'play' && this.countdown > 0) {
      this.countdown -= dt;
      const step = Math.ceil(this.countdown / 0.8);
      if (step !== this.lastCountStep && step >= 1 && step <= 3) {
        this.lastCountStep = step;
        sfx.countdown(false);
        this._banner(String(step), 0.72, true);
      }
      if (this.countdown <= 0) {
        this.countdown = 0;
        sfx.countdown(true);
        this._banner('MULAI! 🎉', 0.9, false);
      }
    } else {
      this.barrierDrop = Math.min(1, this.barrierDrop + dt * 2.5);
    }

    // Soccer ball on Eggy Island
    if (lv.soccer) {
      const b = lv.soccer;
      b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.vx *= Math.pow(0.4, dt); b.vz *= Math.pow(0.4, dt);
      if (b.y < 1.35) { b.y = 1.35; if (b.vy < -1) b.vy *= -0.65; else b.vy = 0; }
      if (Math.hypot(b.x, b.z) > 12) { const d = Math.hypot(b.x, b.z); b.x *= 12 / d; b.z *= 12 / d; b.vx *= -0.6; b.vz *= -0.6; }
    }

    // Menu Showcase Eggy (idle wave & blink!)
    if (this.screen === 'menu' && this.player) {
      this.player.rotY = M.angleLerp(this.player.rotY, this.menuSpin, dt * 8);
      this.player.emote = 'wave';
      this.player.emoteTimer = 999;
    }

    const mode = lv.stage.mode;
    for (const e of this.entities) {
      if (e.finished || e.eliminated) continue;
      e.rollCD = Math.max(0, e.rollCD - dt);
      e.diveCD = Math.max(0, e.diveCD - dt);
      e.rollTimer = Math.max(0, e.rollTimer - dt);
      e.diveTimer = Math.max(0, e.diveTimer - dt);
      e.stun = Math.max(0, e.stun - dt);
      e.squash = M.lerp(e.squash, 1, Math.min(1, dt * 12));
      e.blinkTimer -= dt;
      if (e.blinkTimer <= 0) { e.blinking = 0.14; e.blinkTimer = 2.0 + Math.random() * 3.2; }
      e.blinking = Math.max(0, e.blinking - dt);
      if (e.emoteTimer > 0 && !(this.screen === 'menu' && e.isPlayer)) {
        e.emoteTimer -= dt; if (e.emoteTimer <= 0) e.emote = null;
      }

      // If carried on another Eggy's head
      if (e.carriedBy) {
        e.x = e.carriedBy.x; e.y = e.carriedBy.y + 1.55; e.z = e.carriedBy.z;
        e.vx = 0; e.vy = 0; e.vz = 0;
        continue;
      }
      if (e.carrying) {
        e.carryTimer -= dt;
        if (e.carryTimer <= 0) this._doGrab(e);
      }

      // Menu hero stays politely on hero podium
      if (this.screen === 'menu' && e.isPlayer) {
        e.x = lv.spawn[0]; e.y = 1.38; e.z = lv.spawn[2]; e.grounded = true;
        continue;
      }

      let mx = 0, mz = 0;
      if (this.countdown > 0) {
        // Excited ready-bounce behind start barrier
        mx = 0; mz = 0;
      } else if (e.isPlayer && this.screen === 'play' && !this.ended) {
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
        if (l > 0.15) e.emote = null;
      } else {
        // Smarter Waypoint-Following AI Brain
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) { e.aiTimer = 0.9 + Math.random() * 1.2; e.aiStrafe = (Math.random() - 0.5) * 3.0; }
        if (mode === 'race' || mode === 'workshop') {
          let tx = e.aiStrafe, tz = e.z - 6, jumpHint = false;
          if (lv.waypoints.length > 0) {
            while (e.wpIdx < lv.waypoints.length - 1 && e.z < lv.waypoints[e.wpIdx].z + 1.5) e.wpIdx++;
            const wp = lv.waypoints[e.wpIdx];
            tx = wp.x + e.aiStrafe * 0.65;
            tz = wp.z;
            jumpHint = wp.jump;
          }
          const d = Math.hypot(tx - e.x, tz - e.z) || 1;
          mx = (tx - e.x) / d;
          mz = Math.min(-0.35, (tz - e.z) / d);
          if (Math.random() < 0.008) this._doRoll(e);
          if ((jumpHint && Math.random() < 0.045) || Math.random() < 0.012) this._doJump(e);
        } else if (mode === 'survival') {
          let tx = Math.sin(this.time * 0.7 + e.x) * 4, tz = Math.cos(this.time * 0.7 + e.z) * 4;
          if (Math.hypot(e.x, e.z) > 7.2) { tx = 0; tz = 0; }
          mx = M.clamp((tx - e.x) * 0.5, -1, 1);
          mz = M.clamp((tz - e.z) * 0.5, -1, 1);
          if (Math.random() < 0.02) this._doJump(e);
        } else if (mode === 'score') {
          const nc = lv.coins.find(c => !c.got);
          if (nc) { const d = Math.hypot(nc.x - e.x, nc.z - e.z) || 1; mx = (nc.x - e.x) / d; mz = (nc.z - e.z) / d; }
        } else {
          // Island strolling (stay away from front hero podium in menu bg!)
          mx = Math.sin(this.time * 0.55 + e.aiStrafe) * 0.6;
          mz = Math.cos(this.time * 0.5 + e.aiStrafe) * 0.6;
          if (this.screen === 'menu' && e.z > 5.5) mz = -0.7;
        }
        if (e.item && Math.random() < 0.01) this._useItem(e);
      }

      const maxSp = e.rollTimer > 0 ? 13.8 : (e.carrying ? 6.6 : 8.2);
      if (e.stun <= 0) {
        const accel = e.grounded ? (e._onIce ? 8 : 34) : 14;
        e.vx = M.lerp(e.vx, mx * maxSp, Math.min(1, dt * accel * 0.2));
        e.vz = M.lerp(e.vz, mz * maxSp, Math.min(1, dt * accel * 0.2));
        if (Math.hypot(mx, mz) > 0.12) e.rotY = M.angleLerp(e.rotY, Math.atan2(mx, mz), Math.min(1, dt * 11));
      }
      if (e.rollTimer > 0) e.rollSpin += dt * 15; else e.rollSpin = 0;
      const spd = Math.hypot(e.vx, e.vz);
      e.walkPhase += dt * (spd > 0.4 ? spd * 1.9 : 2.5);

      // Gravity & integrate
      e.vy -= 26 * dt;
      e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
      e.grounded = false; e._onIce = false;

      // Platform collisions
      for (const p of lv.plats) {
        if (p.fallen || p.type === 'decor') continue;
        if (Math.abs(e.x - p.x) < p.w * 0.5 + 0.32 && Math.abs(e.z - p.z) < p.d * 0.5 + 0.32) {
          const top = p.y + p.h * 0.5;
          if (e.y - e.radius <= top + 0.24 && e.y - e.radius >= top - 0.9 && e.vy <= 0.6) {
            e.y = top + e.radius; e.vy = 0; e.grounded = true;
            if (p.type === 'bounce') { e.vy = 17.5; e.grounded = false; e.squash = 1.4; if (e.isPlayer) sfx.bounce(); this._burst(e.x, top, e.z, '#ff5d8f', 8); }
            else if (p.type === 'ice') e._onIce = true;
            else if (p.type === 'conveyor') e.vz += p.dir * 8.5 * dt;
            else if (p.type === 'speed') e.vz -= 18 * dt;
            else if (p.type === 'turntable' && !(this.screen === 'menu' && e.isPlayer)) {
              const a = 1.05 * dt, dx = e.x - p.x, dz = e.z - p.z;
              e.x = p.x + dx * Math.cos(a) - dz * Math.sin(a);
              e.z = p.z + dx * Math.sin(a) + dz * Math.cos(a);
            } else if (p.type === 'hex' && p.fallTimer < 0) {
              p.fallTimer = 0.55;
            } else if (p.type === 'checkpoint') {
              e.cp = [p.x, top + 0.9, p.z];
            } else if (p.type === 'finish' && !e.finished && (mode === 'race' || mode === 'workshop')) {
              e.finished = true; this.qualified++;
              this._burst(e.x, e.y + 1, e.z, '#fde047', 18);
              if (e.isPlayer) {
                this._endRound(true, this.qualified === 1 ? 'JUARA #1! 🏆' : 'LOLOS! 🎉', `Kamu finis di posisi #${this.qualified}!`, 45 + Math.max(0, (10 - this.qualified) * 10));
              }
            }
          }
        }
      }

      // Door Dash collisions!
      for (const dr of lv.doors) {
        if (dr.broken) continue;
        if (Math.abs(e.x - dr.x) < dr.w * 0.5 + e.radius * 0.6 && Math.abs(e.z - dr.z) < dr.d * 0.5 + e.radius * 0.7 && Math.abs(e.y - dr.y) < dr.h * 0.6) {
          if (dr.breakable) {
            dr.broken = true;
            this._burst(dr.x, dr.y, dr.z, dr.color, 16);
            if (e.isPlayer) sfx.doorBreak();
          } else {
            e.z = dr.z + dr.d * 0.5 + e.radius + 0.15;
            e.vz = 8; e.vy = 3.5; e.stun = 0.25;
            if (e.isPlayer) sfx.bonk();
          }
        }
      }

      // Floor Piano & soccer ball on Eggy Island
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
          const d = Math.hypot(e.x - hx, e.z - hz);
          if (d < 1.15 && Math.abs(e.y - h.y) < 1.35) {
            const nx = (e.x - hx) / (d || 1), nz = (e.z - hz) / (d || 1);
            e.vx += nx * 15; e.vz += nz * 15; e.vy = 6.5; e.stun = 0.38; e.squash = 0.65;
            if (e.isPlayer) sfx.bonk();
            this._burst(e.x, e.y, e.z, '#ffcf33', 6);
          }
        } else if (h.type === 'fan') {
          // Wind blast pushes Eggy sideways across the platform
          if (Math.abs(e.z - h.z) < 5.5 && Math.abs(e.y - h.y) < 3.0 && e.x > h.x && e.x < h.x + 15) {
            e.vx += h.dir * 13.5 * dt;
          }
        } else if (h.type === 'pendulum' || h.type === 'boulder') {
          const d = Math.hypot(e.x - h.x, e.z - h.z);
          if (d < (h.r || 1.3) + 0.45 && Math.abs(e.y - h.y) < 1.55) {
            const nx = (e.x - h.x) / (d || 1), nz = (e.z - h.z) / (d || 1);
            e.vx += nx * 16; e.vz += nz * 16; e.vy = 6; e.stun = 0.4;
            if (e.isPlayer) sfx.bonk();
          }
        } else if (h.type === 'gate') {
          if (Math.abs(e.x - h.x) < h.w * 0.5 + 0.35 && Math.abs(e.z - h.z) < 0.8 && Math.abs(e.y - h.y) < h.h * 0.5) {
            e.z = h.z + (e.z > h.z ? 1.1 : -1.1); e.vz *= -0.5;
            if (e.isPlayer) sfx.bonk();
          }
        } else if (h.type === 'laser') {
          const lx = h.x + Math.sin(h.phase) * 2.5;
          if (Math.abs(e.z - (h.z + Math.sin(h.phase) * 1.4)) < 0.45 && Math.abs(e.x - lx) < h.w * 0.5 && Math.abs(e.y - h.y) < 0.65) {
            e.vy = 7.5; e.vz += 10; e.stun = 0.35;
            if (e.isPlayer) sfx.bonk();
          }
        }
      }

      // Coins & pickups
      for (const c of lv.coins) {
        if (!c.got && Math.hypot(e.x - c.x, e.z - c.z) < 1.15 && Math.abs(e.y - c.y) < 1.3) {
          c.got = true; e.score += 10;
          if (e.isPlayer) { this.score += 10; this.profile.coins += 5; sfx.coin(); }
          this._burst(c.x, c.y, c.z, '#fde047', 6);
        }
      }
      for (const pk of lv.pickups) {
        if (pk.active && Math.hypot(e.x - pk.x, e.z - pk.z) < 1.2 && Math.abs(e.y - pk.y) < 1.3) {
          pk.active = false; pk.respawn = 5.0; e.item = pk.item;
          if (e.isPlayer) { sfx.coin(); this._updateItemUI(); }
        }
      }

      // Fall off map
      if (e.y < -12) {
        if (mode === 'survival') {
          e.eliminated = true;
          if (e.isPlayer && this.screen === 'play') this._endRound(false, 'TERELIMINASI! 😢', 'Kamu jatuh dari arena Survival.', 15);
        } else {
          e.x = e.cp[0]; e.y = e.cp[1] + 1.2; e.z = e.cp[2]; e.vx = 0; e.vy = 0; e.vz = 0;
          if (e.isPlayer) sfx.bonk();
        }
      }
    }

    // Eggy-to-Eggy collisions
    for (let i = 0; i < this.entities.length; i++) {
      for (let j = i + 1; j < this.entities.length; j++) {
        const a = this.entities[i], b = this.entities[j];
        if (a.finished || b.finished || a.eliminated || b.eliminated || a.carriedBy || b.carriedBy) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 1.18 && Math.abs(a.y - b.y) < 1.0) {
          const nx = dx / d, nz = dz / d, ov = (1.18 - d) * 0.5;
          a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov;
          const kb = a.rollTimer > 0 ? 11 : b.rollTimer > 0 ? -11 : 0;
          if (kb > 0) { b.vx += nx * kb; b.vz += nz * kb; b.vy = 5.5; b.stun = 0.35; }
          if (kb < 0) { a.vx += nx * kb; a.vz += nz * kb; a.vy = 5.5; a.stun = 0.35; }
        }
      }
    }

    // Bombs & Bowling balls
    for (let i = this.bowlings.length - 1; i >= 0; i--) {
      const b = this.bowlings[i]; b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      for (const e of this.entities) {
        if (e !== b.owner && Math.hypot(e.x - b.x, e.z - b.z) < 1.2) { e.vx += b.vx * 0.9; e.vz += b.vz * 0.9; e.vy = 6.5; e.stun = 0.5; }
      }
      if (b.life <= 0) this.bowlings.splice(i, 1);
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const bm = this.bombs[i]; bm.fuse -= dt;
      if (bm.fuse <= 0) {
        sfx.boom(); this._burst(bm.x, bm.y, bm.z, '#f97316', 18);
        for (const e of this.entities) {
          const d = Math.hypot(e.x - bm.x, e.z - bm.z);
          if (d < 4.5) { e.vx += ((e.x - bm.x) / (d || 1)) * 18; e.vz += ((e.z - bm.z) / (d || 1)) * 18; e.vy = 8.5; e.stun = 0.6; }
        }
        this.bombs.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // HUD & win checks
    if (this.screen === 'play' && !this.ended && mode !== 'island') {
      if (this.countdown <= 0) { this.elapsed += dt; this.timer = Math.max(0, this.timer - dt); }
      const mm = String(Math.floor(this.timer / 60)).padStart(2, '0');
      const ss = String(Math.floor(this.timer % 60)).padStart(2, '0');
      document.getElementById('hud-timer').textContent = `${mm}:${ss}`;
      if (mode === 'race' || mode === 'workshop') {
        document.getElementById('hud-qual').textContent = `${this.qualified}/${this.qualLimit}`;
        const pct = M.clamp((this.player.z - lv.spawn[2]) / Math.min(-1, lv.finishZ - lv.spawn[2]), 0, 1);
        document.getElementById('hud-progress').style.width = `${(pct * 100).toFixed(0)}%`;
        // Live rank among active racers
        const rank = 1 + this.entities.filter(e => !e.isPlayer && (e.finished || e.z < this.player.z)).length;
        document.getElementById('hud-rank').textContent = `#${rank}/${this.entities.length}`;
        if (this.qualified >= this.qualLimit && !this.player.finished) this._endRound(false, 'WAKTU HABIS', 'Kuota lolos sudah penuh.', 20);
        if (this.timer <= 0 && !this.player.finished) this._endRound(false, 'WAKTU HABIS', 'Terlambat mencapai garis finis!', 15);
      } else if (mode === 'survival') {
        const alive = this.entities.filter(e => !e.eliminated).length;
        document.getElementById('hud-qual').textContent = `${alive}`;
        if ((alive <= 1 || this.timer <= 0) && !this.player.eliminated) this._endRound(true, 'SURVIVOR! 🏆', `Kamu bertahan hingga akhir (${alive} tersisa)!`, 75);
      } else if (mode === 'score') {
        document.getElementById('hud-qual').textContent = `${this.score}`;
        if (this.timer <= 0) this._endRound(true, 'SELESAI! 🌟', `Skor akhir kamu: ${this.score} poin!`, 40 + Math.floor(this.score * 0.5));
      }
      const cdEl = document.getElementById('roll-cd');
      if (cdEl) cdEl.style.opacity = this.player.rollCD > 0 ? Math.min(0.85, this.player.rollCD / 4.2) : 0;
    }
  }

  /* ── 7. ADORABLE MULTI-PART ANIMATED 3D EGGY RENDERER ─────────────────── */
  _drawEggy(draw, e, lv, isShowcase = false) {
    // 1) Grounded projected drop shadow (only on solid platforms underneath!)
    if (!isShowcase && lv) {
      let shY = -Infinity;
      for (const p of lv.plats) {
        if (p.fallen || p.type === 'decor') continue;
        const top = p.y + p.h * 0.5;
        if (top > e.y + 0.15) continue;
        const inside = (p.type === 'turntable' || p.type === 'hex')
          ? Math.hypot(e.x - p.x, e.z - p.z) <= p.w * 0.54
          : Math.abs(e.x - p.x) <= p.w * 0.5 + 0.08 && Math.abs(e.z - p.z) <= p.d * 0.5 + 0.08;
        if (inside && top > shY) shY = top;
      }
      if (shY > -Infinity) {
        const drop = Math.max(0, e.y - e.radius - shY);
        if (drop < 12) {
          const shS = Math.max(0.45, 1.2 - drop * 0.06);
          const shA = Math.max(0.08, 0.30 - drop * 0.02);
          draw(this.meshes.cyl, e.x, shY + 0.03, e.z, 0, 0, 0, shS, 0.02, shS, '#1e293b', 0, [0,0,0], shA);
        }
      }
    }

    const outfit = this._outfitDef(e.outfit);
    const fx = Math.sin(e.rotY), fz = Math.cos(e.rotY);
    const rx = Math.cos(e.rotY), rz = -Math.sin(e.rotY);
    const spd = Math.hypot(e.vx || 0, e.vz || 0);
    const runRatio = isShowcase ? 0 : M.clamp(spd / 7.5, 0, 1);
    const bob = e.rollTimer > 0 ? 0 : (Math.abs(Math.sin(e.walkPhase)) * 0.09 * runRatio + (e.emote === 'dance' ? Math.abs(Math.sin(this.time * 9)) * 0.18 : 0) + (e.emote === 'cheer' ? Math.abs(Math.sin(this.time * 10)) * 0.25 : 0) + Math.sin(this.time * 3.2) * 0.025);
    const sy = e.squash * (e.rollTimer > 0 ? 0.94 : 1);
    const sx = (e.rollTimer > 0 ? 1.06 : 1) / Math.sqrt(sy);
    const cy = e.y + 0.06 + bob;

    // 2) Rolling Eggy ball + glowing energy aura ring!
    if (e.rollTimer > 0) {
      draw(this.meshes.sphere, e.x, cy, e.z, e.rollSpin, e.rotY, 0, 0.66, 0.66, 0.66, e.color, 0.85);
      draw(this.meshes.torus, e.x, cy, e.z, 1.15, e.rollSpin * 0.7, 0.4, 0.98, 0.98, 0.98, '#fef08a', 0.9, [0.55, 0.45, 0.1], 0.82);
      return;
    }

    const lean = runRatio * 0.14;
    const armSwing = Math.sin(e.walkPhase) * 0.7 * runRatio;
    const legSwing = Math.sin(e.walkPhase) * 0.8 * runRatio;

    // 3) Glossy smooth plump Eggy body + perfectly fitted curved shorts shell (zero clipping!)
    draw(this.meshes.egg, e.x, cy + 0.04, e.z, lean, e.rotY, 0, 0.62 * sx, 0.62 * sy, 0.62 * sx, e.color, 0.78);
    draw(this.meshes.shorts, e.x, cy + 0.04, e.z, lean, e.rotY, 0, 0.62 * sx, 0.62 * sy, 0.62 * sx, outfit.shorts, 0.48);

    // 4) Stubby animated arms & legs!
    const lArmUp = e.carrying ? -1.45 : e.emote === 'wave' ? -2.2 + Math.sin(this.time * 11) * 0.45 : e.emote === 'cheer' ? -2.0 + Math.sin(this.time * 12) * 0.25 : e.emote === 'dance' ? -0.8 + Math.sin(this.time * 9) * 0.9 : 0.35 + armSwing;
    const rArmUp = e.carrying ? -1.45 : e.emote === 'cheer' ? -2.0 - Math.sin(this.time * 12) * 0.25 : e.emote === 'dance' ? -0.8 - Math.sin(this.time * 9) * 0.9 : 0.35 - armSwing;
    const armColor = e.color;
    // Left arm (viewer's right when facing camera)
    const lx = e.x + rx * 0.59 * sx, lz = e.z + rz * 0.59 * sx;
    const rxp = e.x - rx * 0.59 * sx, rzp = e.z - rz * 0.59 * sx;
    draw(this.meshes.capsule, lx + fx * (e.carrying ? 0.22 : 0), cy + 0.06 + (lArmUp < -0.5 ? 0.22 : -0.05), lz + fz * (e.carrying ? 0.22 : 0), e.carrying ? -1.2 : 0, e.rotY, lArmUp, 0.21, 0.25, 0.21, armColor, 0.72);
    draw(this.meshes.capsule, rxp + fx * (e.carrying ? 0.22 : 0), cy + 0.06 + (rArmUp < -0.5 ? 0.22 : -0.05), rzp + fz * (e.carrying ? 0.22 : 0), e.carrying ? -1.2 : 0, e.rotY, -rArmUp, 0.21, 0.25, 0.21, armColor, 0.72);

    // 2 cute stubby feet/legs
    const footCol = '#fffdf7';
    draw(this.meshes.capsule, e.x + rx * 0.23 + fx * legSwing * 0.22, cy - 0.53, e.z + rz * 0.23 + fz * legSwing * 0.22, legSwing, e.rotY, 0, 0.23, 0.21, 0.29, footCol, 0.55);
    draw(this.meshes.capsule, e.x - rx * 0.23 - fx * legSwing * 0.22, cy - 0.53, e.z - rz * 0.23 - fz * legSwing * 0.22, -legSwing, e.rotY, 0, 0.23, 0.21, 0.29, footCol, 0.55);

    // 5) Cute Kawaii Face (cleanly forward on plump egg surface with visible smile!)
    const fBaseX = e.x + fx * 0.59 * sx, fBaseZ = e.z + fz * 0.59 * sx;
    const eyeY = cy + 0.17 * sy;
    const eyeH = e.blinking > 0 ? 0.025 : 0.105;
    if (e.face === 'cool') {
      draw(this.meshes.rbox, fBaseX + rx * 0.17, eyeY, fBaseZ + rz * 0.17, 0, e.rotY, 0, 0.24, 0.14, 0.06, '#0f172a', 0.92);
      draw(this.meshes.rbox, fBaseX - rx * 0.17, eyeY, fBaseZ - rz * 0.17, 0, e.rotY, 0, 0.24, 0.14, 0.06, '#0f172a', 0.92);
      draw(this.meshes.box, fBaseX, eyeY + 0.02, fBaseZ, 0, e.rotY, 0, 0.16, 0.04, 0.05, '#0f172a', 0.9);
    } else {
      const rEyeH = e.face === 'wink' ? 0.025 : (e.face === 'sleepy' ? 0.032 : eyeH);
      const lEyeH = e.face === 'sleepy' ? 0.032 : eyeH;
      draw(this.meshes.sphere, fBaseX + rx * 0.17, eyeY, fBaseZ + rz * 0.17, 0, e.rotY, 0, 0.078, lEyeH, 0.048, '#1c1917', 0.95);
      draw(this.meshes.sphere, fBaseX - rx * 0.17, eyeY, fBaseZ - rz * 0.17, 0, e.rotY, 0, 0.078, rEyeH, 0.048, '#1c1917', 0.95);
      // White sparkle catchlights!
      if (e.blinking <= 0 && e.face !== 'sleepy') {
        draw(this.meshes.sphere, fBaseX + rx * 0.19 + fx * 0.032, eyeY + 0.035, fBaseZ + rz * 0.19 + fz * 0.032, 0, 0, 0, 0.029, 0.029, 0.029, '#ffffff', 1.0, [0.4,0.4,0.4]);
        if (e.face !== 'wink') draw(this.meshes.sphere, fBaseX - rx * 0.15 + fx * 0.032, eyeY + 0.035, fBaseZ - rz * 0.15 + fz * 0.032, 0, 0, 0, 0.029, 0.029, 0.029, '#ffffff', 1.0, [0.4,0.4,0.4]);
      }
      if (e.face === 'angry') {
        draw(this.meshes.box, fBaseX + rx * 0.17 + fx * 0.02, eyeY + 0.12, fBaseZ + rz * 0.17 + fz * 0.02, 0, e.rotY, -0.35, 0.18, 0.035, 0.04, '#1c1917', 0.5);
        draw(this.meshes.box, fBaseX - rx * 0.17 + fx * 0.02, eyeY + 0.12, fBaseZ - rz * 0.17 + fz * 0.02, 0, e.rotY, 0.35, 0.18, 0.035, 0.04, '#1c1917', 0.5);
      }
    }
    // Rosy cheeks + cute visible U-smile / tongue!
    draw(this.meshes.sphere, fBaseX + rx * 0.29 - fx * 0.03, cy + 0.06, fBaseZ + rz * 0.29 - fz * 0.03, 0, 0, 0, 0.09, 0.056, 0.04, '#fb7185', 0.3);
    draw(this.meshes.sphere, fBaseX - rx * 0.29 - fx * 0.03, cy + 0.06, fBaseZ - rz * 0.29 - fz * 0.03, 0, 0, 0, 0.09, 0.056, 0.04, '#fb7185', 0.3);
    if (e.face === 'derp') {
      draw(this.meshes.sphere, fBaseX + fx * 0.04, cy + 0.05, fBaseZ + fz * 0.04, 0, 0, 0, 0.055, 0.068, 0.045, '#fb7185', 0.6);
    } else if (e.face === 'angry') {
      draw(this.meshes.box, fBaseX + fx * 0.04, cy + 0.06, fBaseZ + fz * 0.04, 0, e.rotY, 0, 0.12, 0.03, 0.035, '#292524', 0.4);
    } else {
      // Cute happy V/U smile built from two tilted dark micro-bars right in front of face
      draw(this.meshes.capsule, fBaseX + rx * 0.04 + fx * 0.045, cy + 0.065, fBaseZ + rz * 0.04 + fz * 0.045, 0, e.rotY, -0.55, 0.028, 0.055, 0.028, '#292524', 0.4);
      draw(this.meshes.capsule, fBaseX - rx * 0.04 + fx * 0.045, cy + 0.065, fBaseZ - rz * 0.04 + fz * 0.045, 0, e.rotY, 0.55, 0.028, 0.055, 0.028, '#292524', 0.4);
    }

    // 6) Signature 3D Outfit Details (so front & back look adorable!)
    const hy = cy + 0.64 * sy;
    const bx = e.x - fx * 0.58 * sx, bz = e.z - fz * 0.58 * sx;
    if (e.outfit === 'classic') {
      // Cute red backpack with golden buckle on back + tiny tilted Eggy hair tuft!
      draw(this.meshes.rbox, bx, cy + 0.08, bz, lean, e.rotY, 0, 0.46, 0.50, 0.28, '#ef4444', 0.6);
      draw(this.meshes.rbox, bx - fx * 0.14, cy + 0.12, bz - fz * 0.14, lean, e.rotY, 0, 0.18, 0.14, 0.08, '#fde047', 0.85);
      draw(this.meshes.capsule, e.x + rx * 0.04, hy + 0.06, e.z + rz * 0.04, 0.25, e.rotY, -0.55, 0.08, 0.10, 0.08, '#fde047', 0.78);
    } else if (e.outfit === 'bear') {
      draw(this.meshes.sphere, e.x + rx * 0.34, hy + 0.02, e.z + rz * 0.34, 0, 0, 0, 0.19, 0.19, 0.14, '#b45309', 0.4);
      draw(this.meshes.sphere, e.x - rx * 0.34, hy + 0.02, e.z - rz * 0.34, 0, 0, 0, 0.19, 0.19, 0.14, '#b45309', 0.4);
      draw(this.meshes.sphere, bx, cy - 0.12, bz, 0, 0, 0, 0.16, 0.16, 0.16, '#fef3c7', 0.35);
    } else if (e.outfit === 'bunny') {
      draw(this.meshes.capsule, e.x + rx * 0.22, hy + 0.28, e.z + rz * 0.22, 0.12, e.rotY, -0.15, 0.16, 0.42, 0.12, '#fce7f3', 0.4);
      draw(this.meshes.capsule, e.x - rx * 0.22, hy + 0.28, e.z - rz * 0.22, 0.12, e.rotY, 0.15, 0.16, 0.42, 0.12, '#fce7f3', 0.4);
      draw(this.meshes.sphere, bx, cy - 0.12, bz, 0, 0, 0, 0.19, 0.19, 0.19, '#fffdf7', 0.3);
    } else if (e.outfit === 'frog') {
      draw(this.meshes.sphere, e.x + rx * 0.26, hy + 0.04, e.z + rz * 0.26, 0, 0, 0, 0.17, 0.17, 0.17, '#ffffff', 0.75);
      draw(this.meshes.sphere, e.x - rx * 0.26, hy + 0.04, e.z - rz * 0.26, 0, 0, 0, 0.17, 0.17, 0.17, '#ffffff', 0.75);
      draw(this.meshes.sphere, e.x + rx * 0.26 + fx * 0.12, hy + 0.05, e.z + rz * 0.26 + fz * 0.12, 0, 0, 0, 0.07, 0.07, 0.07, '#1c1917', 0.9);
      draw(this.meshes.sphere, e.x - rx * 0.26 + fx * 0.12, hy + 0.05, e.z - rz * 0.26 + fz * 0.12, 0, 0, 0, 0.07, 0.07, 0.07, '#1c1917', 0.9);
      draw(this.meshes.rbox, bx, cy + 0.06, bz, 0, e.rotY, 0, 0.44, 0.42, 0.22, '#16a34a', 0.5);
    } else if (e.outfit === 'shark') {
      draw(this.meshes.cone, bx, cy + 0.22, bz, -0.55, e.rotY, 0, 0.20, 0.55, 0.38, '#0284c7', 0.6);
      draw(this.meshes.cone, e.x, hy + 0.14, e.z, -0.35, e.rotY, 0, 0.18, 0.38, 0.32, '#0284c7', 0.6);
    } else if (e.outfit === 'astro') {
      draw(this.meshes.rbox, fBaseX, eyeY + 0.02, fBaseZ, 0, e.rotY, 0, 0.66, 0.28, 0.12, '#38bdf8', 0.95, [0.1,0.2,0.3], 0.72);
      draw(this.meshes.rbox, bx, cy + 0.10, bz, 0, e.rotY, 0, 0.54, 0.54, 0.30, '#cbd5e1', 0.75);
      draw(this.meshes.cyl, bx + rx * 0.16, cy - 0.16, bz + rz * 0.16, 0, 0, 0, 0.14, 0.28, 0.14, '#38bdf8', 0.9, [0.1,0.5,0.8]);
      draw(this.meshes.cyl, bx - rx * 0.16, cy - 0.16, bz - rz * 0.16, 0, 0, 0, 0.14, 0.28, 0.14, '#38bdf8', 0.9, [0.1,0.5,0.8]);
    } else if (e.outfit === 'king') {
      draw(this.meshes.rbox, bx, cy - 0.06, bz, 0.22, e.rotY, 0, 0.72, 0.85, 0.08, '#e11d48', 0.35);
      draw(this.meshes.crown, e.x, hy - 0.04, e.z, 0, this.time * 1.4, 0, 0.56, 0.58, 0.56, '#facc15', 0.95);
    } else if (e.outfit === 'ninja') {
      draw(this.meshes.torus, e.x, cy + 0.36, e.z, 0, e.rotY, 0, 0.64, 0.42, 0.62, '#ef4444', 0.5);
      draw(this.meshes.box, bx, cy + 0.12, bz, 0, e.rotY, 0.65, 0.95, 0.08, 0.08, '#cbd5e1', 0.9);
      draw(this.meshes.rbox, bx, cy + 0.12, bz, 0, e.rotY, 0.65, 0.14, 0.20, 0.14, '#facc15', 0.8);
    }

    // 7) Optional Equipped Hat
    if (e.hat === 'crown' && e.outfit !== 'king') draw(this.meshes.crown, e.x, hy - 0.02, e.z, 0, this.time * 1.8, 0, 0.52, 0.55, 0.52, '#facc15', 0.95);
    else if (e.hat === 'sprout') { draw(this.meshes.cyl, e.x, hy + 0.08, e.z, 0, 0, 0, 0.06, 0.22, 0.06, '#16a34a', 0.5); draw(this.meshes.sphere, e.x + 0.12, hy + 0.18, e.z, 0, 0, -0.5, 0.14, 0.07, 0.09, '#4ade80', 0.5); draw(this.meshes.sphere, e.x - 0.12, hy + 0.18, e.z, 0, 0, 0.5, 0.14, 0.07, 0.09, '#4ade80', 0.5); }
    else if (e.hat === 'halo') draw(this.meshes.torus, e.x, hy + 0.18, e.z, 0, 0, 0, 0.44, 0.22, 0.44, '#fef08a', 0.95, [0.45,0.4,0.1]);
    else if (e.hat === 'wizard') { draw(this.meshes.cyl, e.x, hy + 0.02, e.z, 0, 0, 0, 0.92, 0.07, 0.92, '#7c3aed', 0.5); draw(this.meshes.cone, e.x, hy + 0.30, e.z, 0, 0, 0, 0.56, 0.68, 0.56, '#8b5cf6', 0.5); }
    else if (e.hat === 'cat') {
      draw(this.meshes.cone, e.x + rx * 0.26, hy + 0.05, e.z + rz * 0.26, 0, e.rotY, 0, 0.22, 0.32, 0.22, '#f472b6', 0.45);
      draw(this.meshes.cone, e.x - rx * 0.26, hy + 0.05, e.z - rz * 0.26, 0, e.rotY, 0, 0.22, 0.32, 0.22, '#f472b6', 0.45);
    } else if (e.hat === 'viking') {
      draw(this.meshes.cyl, e.x, hy - 0.02, e.z, 0, 0, 0, 0.72, 0.18, 0.72, '#94a3b8', 0.75);
      draw(this.meshes.cone, e.x + rx * 0.44, hy + 0.14, e.z + rz * 0.44, 0, e.rotY, -0.75, 0.18, 0.40, 0.18, '#fef3c7', 0.55);
      draw(this.meshes.cone, e.x - rx * 0.44, hy + 0.14, e.z - rz * 0.44, 0, e.rotY, 0.75, 0.18, 0.40, 0.18, '#fef3c7', 0.55);
    } else if (e.hat === 'prop') {
      draw(this.meshes.cyl, e.x, hy, e.z, 0, 0, 0, 0.58, 0.16, 0.58, '#ef4444', 0.65);
      draw(this.meshes.cyl, e.x, hy + 0.14, e.z, 0, 0, 0, 0.08, 0.2, 0.08, '#facc15', 0.8);
      draw(this.meshes.box, e.x, hy + 0.25, e.z, 0, this.time * 15, 0, 0.82, 0.04, 0.13, '#38bdf8', 0.85);
      draw(this.meshes.box, e.x, hy + 0.25, e.z, 0, this.time * 15 + 1.57, 0, 0.82, 0.04, 0.13, '#facc15', 0.85);
    }
  }

  /* ── 8. FULL SCENE RENDER ─────────────────────────────────────────────── */
  _render() {
    const gl = this.gl;
    const lv = this.level;
    if (!lv) return;
    const th = lv.stage.theme;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // 1) Sunny sky gradient + glowing sun + horizon clouds
    gl.depthMask(false);
    gl.useProgram(this.skyProg.p);
    gl.uniform3fv(this.skyProg.u.uSkyTop, th.skyTop);
    gl.uniform3fv(this.skyProg.u.uSkyBot, th.skyBot);
    gl.uniform1f(this.skyProg.u.uTime, this.time);
    gl.bindVertexArray(this.fsVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);

    // Camera framing
    let camPos, target;
    if (this.screen === 'menu' && this.player) {
      target = [this.player.x, this.player.y + 0.18, this.player.z];
      camPos = [target[0], target[1] + 0.72, target[2] + this.camDist];
    } else if (this.screen === 'podium') {
      target = [0, 2.0, 0];
      camPos = [Math.sin(this.time * 0.35) * 1.6, 3.2, 8.8];
    } else if (this.screen === 'workshop') {
      target = [0, 0, -10];
      camPos = [Math.sin(this.camYaw) * this.camDist, 15, -10 + Math.cos(this.camYaw) * this.camDist];
    } else {
      target = [this.player.x, this.player.y + 0.85, this.player.z - 2.0];
      camPos = [
        target[0] + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist,
        target[1] + Math.sin(this.camPitch) * this.camDist + 1.4,
        target[2] + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist
      ];
    }
    const view = M.mat4.lookAt(camPos, target, [0, 1, 0]);
    const proj = M.mat4.persp(this.screen === 'menu' ? 0.68 : 0.90, this.aspect || 1.6, 0.2, 180);
    const vp = M.mat4.mul(proj, view);

    gl.useProgram(this.toyProg.p);
    gl.uniformMatrix4fv(this.toyProg.u.uViewProj, false, vp);
    gl.uniform3fv(this.toyProg.u.uFogCol, th.skyBot);
    gl.uniform3fv(this.toyProg.u.uCamPos, camPos);
    gl.uniform1f(this.toyProg.u.uTime, this.time);

    const draw = (mesh, x, y, z, rx, ry, rz, sx, sy, sz, col, gloss = 0.32, em = [0,0,0], alpha = 1, col2 = null, pat = 0, scale = 1) => {
      gl.uniformMatrix4fv(this.toyProg.u.uModel, false, M.mat4.trs(x, y, z, rx, ry, rz, sx, sy, sz));
      gl.uniform3fv(this.toyProg.u.uColor, M.hexRgb(col));
      gl.uniform3fv(this.toyProg.u.uColor2, col2 ? M.hexRgb(col2) : M.hexRgb(col));
      gl.uniform3fv(this.toyProg.u.uEmissive, em);
      gl.uniform1f(this.toyProg.u.uGloss, gloss);
      gl.uniform1f(this.toyProg.u.uAlpha, alpha);
      gl.uniform1f(this.toyProg.u.uPattern, pat);
      gl.uniform1f(this.toyProg.u.uScale, scale);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };

    // Podium 3D celebration scene!
    if (this.screen === 'podium') {
      draw(this.meshes.cyl, 0, -0.5, 0, 0, 0, 0, 12, 1.0, 9, '#fef3c7', 0.4, [0,0,0], 1, '#fde68a', 5, -1);
      draw(this.meshes.rbox, 0, 0.85, 0, 0, 0, 0, 2.5, 1.7, 2.5, '#facc15', 0.85, [0.12,0.08,0]);
      draw(this.meshes.rbox, -2.6, 0.50, 0.4, 0, 0, 0, 2.3, 1.0, 2.3, '#cbd5e1', 0.78);
      draw(this.meshes.rbox, 2.6, 0.30, 0.4, 0, 0, 0, 2.3, 0.6, 2.3, '#fb923c', 0.65);
      draw(this.meshes.crown, 0, 3.6 + Math.sin(this.time * 2.5) * 0.16, 0, 0, this.time * 1.4, 0, 1.0, 1.0, 1.0, '#facc15', 0.95, [0.22,0.16,0.02]);
      for (const e of this.podiumWinners) this._drawEggy(draw, e, null, true);
      for (const c of this.confetti) draw(this.meshes.box, c.x, c.y, c.z, c.rot, c.rot * 0.7, 0, c.s, c.s * 1.8, 0.04, c.col, 0.6);
      return;
    }

    // Floating decorative sky clouds & hot-air balloons!
    for (const sc of lv.scenery) {
      if (sc.type === 'cloud') {
        const y = sc.y + Math.sin(this.time * 0.45 + sc.ph) * 0.4;
        const s = sc.s;
        draw(this.meshes.sphere, sc.x, y, sc.z, 0, 0, 0, s * 1.3, s * 0.8, s * 0.9, '#fffdf9', 0.1);
        draw(this.meshes.sphere, sc.x - s * 1.05, y - s * 0.18, sc.z, 0, 0, 0, s * 0.9, s * 0.65, s * 0.75, '#fffdf9', 0.1);
        draw(this.meshes.sphere, sc.x + s * 1.05, y - s * 0.16, sc.z, 0, 0, 0, s * 0.95, s * 0.68, s * 0.78, '#fffdf9', 0.1);
      } else if (sc.type === 'balloon') {
        const y = sc.y + Math.sin(this.time * 0.6 + sc.ph) * 0.9;
        draw(this.meshes.sphere, sc.x, y, sc.z, 0, 0, 0, sc.s * 1.4, sc.s * 1.65, sc.s * 1.4, sc.col, 0.45, [0,0,0], 1, '#fffdf7', 3, 0.45);
        draw(this.meshes.rbox, sc.x, y - sc.s * 2.25, sc.z, 0, 0, 0, sc.s * 0.65, sc.s * 0.55, sc.s * 0.65, '#b45309', 0.25);
      }
    }

    // Platforms (beveled rounded boxes + colorful trims + signature patterns!)
    for (const p of lv.plats) {
      if (p.fallen) continue;
      if (p.type === 'hex') {
        draw(this.meshes.hex, p.x, p.y, p.z, 0, 0, 0, p.w, p.h, p.d, p.fallTimer >= 0 ? '#ef4444' : p.color, 0.45, p.fallTimer >= 0 ? [0.25,0,0] : [0,0,0], 1, p.color2, 6, 1);
      } else if (p.type === 'turntable') {
        draw(this.meshes.cyl, p.x, p.y, p.z, 0, this.time * 1.05, 0, p.w, p.h, p.d, p.color, 0.45, [0,0,0], 1, p.color2, 5, -1);
      } else if (p.type === 'bounce') {
        draw(this.meshes.cyl, p.x, p.y, p.z, 0, 0, 0, p.w, p.h, p.d, p.color, 0.65, [0.15,0.02,0.08], 1, p.color2, 5, 1);
      } else if (p.type === 'speed' || p.type === 'conveyor') {
        draw(this.meshes.rbox, p.x, p.y, p.z, 0, 0, 0, p.w, p.h, p.d, p.color, 0.5, [0,0,0], 1, p.color2, 2, p.type === 'speed' ? 1.0 : -p.dir);
      } else if (p.type === 'finish' || p.type === 'decor') {
        draw(this.meshes.box, p.x, p.y, p.z, 0, 0, 0, p.w, p.h, p.d, p.color, 0.4, [0,0,0], 1, p.color2, 4, 1);
      } else {
        draw(this.meshes.rbox, p.x, p.y, p.z, 0, 0, 0, p.w, p.h, p.d, p.color, 0.35, [0,0,0], 1, p.color2, p.pat, 1);
      }
      // Chunky pastel side bumper rails!
      if (p.bumpers) {
        const railY = p.y + p.h * 0.5 + 0.16;
        draw(this.meshes.capsule, p.x - p.w * 0.49, railY, p.z, Math.PI * 0.5, 0, 0, 0.34, p.d * 0.94, 0.34, p.trim, 0.55);
        draw(this.meshes.capsule, p.x + p.w * 0.49, railY, p.z, Math.PI * 0.5, 0, 0, 0.34, p.d * 0.94, 0.34, p.trim, 0.55);
      }
    }

    // Floor Piano keys
    for (const k of lv.pianoKeys) {
      draw(this.meshes.rbox, k.x, k.y - k.press * 0.12, k.z, 0, 0, 0, k.w, k.h, k.d, k.col, 0.68, k.press > 0.1 ? M.hexRgb(k.col).map(v => v * 0.5) : [0,0,0]);
    }

    // Door Dash doors
    for (const dr of lv.doors) {
      if (dr.broken) continue;
      draw(this.meshes.rbox, dr.x, dr.y, dr.z, 0, 0, 0, dr.w, dr.h, dr.d, dr.color, 0.55, [0,0,0], 1, '#fffdf7', 1, 1.2);
      draw(this.meshes.rbox, dr.x, dr.y + 0.3, dr.z + 0.24, 0, 0, 0, dr.w * 0.65, dr.h * 0.35, 0.1, '#fef9c3', 0.6);
      draw(this.meshes.sphere, dr.x + 0.9, dr.y - 0.1, dr.z + 0.28, 0, 0, 0, 0.16, 0.16, 0.16, '#facc15', 0.9);
    }

    // Landmarks & animated props
    for (const pr of lv.props) {
      if (pr.type === 'arch') {
        draw(this.meshes.capsule, pr.x - 5.9, pr.y + 2.8, pr.z, 0, 0, 0, 0.85, 5.2, 0.85, pr.col, 0.55);
        draw(this.meshes.capsule, pr.x + 5.9, pr.y + 2.8, pr.z, 0, 0, 0, 0.85, 5.2, 0.85, pr.col, 0.55);
        draw(this.meshes.rbox, pr.x, pr.y + 5.6, pr.z, 0, 0, 0, 13.0, 1.15, 1.15, '#ffcf33', 0.72, [0,0,0], 1, '#ff5d8f', 3, 0.9);
      } else if (pr.type === 'barrier') {
        const by = pr.y - this.barrierDrop * 2.5;
        if (by > -1.4) draw(this.meshes.rbox, pr.x, by, pr.z, 0, 0, 0, pr.w, 1.35, 0.36, '#ef4444', 0.6, [0,0,0], 1, '#fffdf7', 3, 1.2);
      } else if (pr.type === 'crown') {
        draw(this.meshes.crown, pr.x, pr.y + Math.sin(this.time * 2.2) * 0.28, pr.z, 0, this.time * 1.4, 0, 1.8, 1.9, 1.8, '#facc15', 0.95, [0.22,0.16,0.02]);
      } else if (pr.type === 'gacha') {
        // Giant Blind Box Gacha Machine Landmark on Eggy Island!
        draw(this.meshes.rbox, pr.x, pr.y + 1.4, pr.z, 0, 0, 0, 3.0, 2.8, 3.0, '#ff5d8f', 0.65);
        draw(this.meshes.rbox, pr.x, pr.y + 0.9, pr.z + 1.42, 0, 0, 0, 1.1, 0.9, 0.35, '#fef3c7', 0.7);
        const capCols = ['#facc15', '#4ade80', '#38bdf8', '#a78bfa', '#fb923c'];
        for (let i = 0; i < 5; i++) draw(this.meshes.sphere, pr.x + Math.cos(i * 1.26) * 0.78, pr.y + 3.25 + (i % 2) * 0.48, pr.z + Math.sin(i * 1.26) * 0.78, 0, 0, 0, 0.44, 0.44, 0.44, capCols[i], 0.85);
        gl.depthMask(false);
        draw(this.meshes.sphere, pr.x, pr.y + 3.85, pr.z, 0, 0, 0, 1.82, 1.82, 1.82, '#bae6fd', 0.98, [0.1,0.16,0.22], 0.36);
        gl.depthMask(true);
      } else if (pr.type === 'ferris') {
        const ws = pr.r * 1.12;
        draw(this.meshes.torus, pr.x, pr.y, pr.z, Math.PI * 0.5, 0, 0, ws, 0.72, ws, '#ffcf33', 0.7);
        draw(this.meshes.cyl, pr.x, pr.y, pr.z, Math.PI * 0.5, 0, 0, 1.3, 1.0, 1.3, '#f43f5e', 0.7);
        draw(this.meshes.cyl, pr.x - 1.9, pr.y - 3.6, pr.z, 0, 0, -0.36, 0.58, 8.0, 0.58, '#f43f5e', 0.45);
        draw(this.meshes.cyl, pr.x + 1.9, pr.y - 3.6, pr.z, 0, 0, 0.36, 0.58, 8.0, 0.58, '#f43f5e', 0.45);
        const gCols = ['#ff5d8f', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c', '#facc15'];
        for (let i = 0; i < 8; i++) {
          const a = i * 0.7854 + this.time * 0.24;
          const gx = pr.x + Math.cos(a) * pr.r * 0.84;
          const gy = pr.y + Math.sin(a) * pr.r * 0.84;
          draw(this.meshes.box, (pr.x + gx) * 0.5, (pr.y + gy) * 0.5, pr.z, 0, 0, a, pr.r * 0.84, 0.16, 0.16, '#fffdf7', 0.45);
          draw(this.meshes.rbox, gx, gy, pr.z, 0, 0, 0, 1.15, 0.95, 1.0, gCols[i % gCols.length], 0.65);
        }
      }
    }

    // Hazards (with candy warning stripes!)
    for (const h of lv.hazards) {
      if (h.type === 'hammer' || h.type === 'sweeper') {
        const hx = h.x + Math.cos(h.phase) * (h.r * 0.6), hz = h.z + Math.sin(h.phase) * (h.r * 0.6);
        draw(this.meshes.cyl, h.x, h.y, h.z, 0, 0, 0, 0.9, 1.35, 0.9, '#334155', 0.65);
        draw(this.meshes.capsule, (h.x + hx) * 0.5, h.y, (h.z + hz) * 0.5, Math.PI * 0.5, -h.phase + Math.PI * 0.5, 0, 0.42, h.r * 0.85, 0.42, '#facc15', 0.7, [0,0,0], 1, '#ff4d8d', 3, 1.2);
        if (h.type === 'hammer') draw(this.meshes.rbox, hx, h.y, hz, 0, -h.phase, 0, 1.45, 1.25, 2.25, h.color, 0.65, [0,0,0], 1, '#fffdf7', 3, 1.1);
      } else if (h.type === 'fan') {
        draw(this.meshes.cyl, h.x, h.y, h.z, 0, 0, Math.PI * 0.5, 3.8, 0.85, 3.8, '#334155', 0.6);
        for (let b = 0; b < 4; b++) draw(this.meshes.box, h.x + 0.55, h.y, h.z, h.phase + b * 1.57, 0, 0, 0.14, 3.2, 0.45, '#38bdf8', 0.8);
      } else if (h.type === 'pendulum') {
        draw(this.meshes.cyl, (h.bx + h.x) * 0.5, (h.by + h.y) * 0.5, h.z, 0, 0, Math.atan2(h.x - h.bx, h.by - h.y), 0.25, 4.4, 0.25, '#64748b', 0.6);
        draw(this.meshes.sphere, h.x, h.y, h.z, 0, 0, 0, 1.25, 1.25, 1.25, h.color, 0.8, [0,0,0], 1, '#fef08a', 3, 1.1);
      } else if (h.type === 'gate') {
        draw(this.meshes.rbox, h.x, h.y, h.z, 0, 0, 0, h.w, h.h, 0.85, h.color, 0.5, [0,0,0], 1, '#fffdf7', 3, 1.1);
      } else if (h.type === 'laser') {
        draw(this.meshes.capsule, h.x, h.y, h.z + Math.sin(h.phase) * 1.4, 0, 0, Math.PI * 0.5, 0.32, h.w, 0.32, '#f43f5e', 0.9, [0.85,0.08,0.22]);
      } else if (h.type === 'boulder') {
        draw(this.meshes.sphere, h.x, h.y, h.z, h.phase * 4, 0, 0, h.r, h.r, h.r, '#f97316', 0.55, [0,0,0], 1, '#fef08a', 3, 0.7);
      }
    }

    // Star Coins, Pickups, Beach/Soccer ball, Bowling, Bombs
    for (const c of lv.coins) if (!c.got) draw(this.meshes.star, c.x, c.y + Math.sin(this.time * 3 + c.x) * 0.14, c.z, 0, this.time * 2.8, 0, 0.78, 0.78, 0.78, '#facc15', 0.95, [0.24,0.16,0]);
    for (const pk of lv.pickups) if (pk.active) draw(this.meshes.rbox, pk.x, pk.y + Math.sin(this.time * 4) * 0.15, pk.z, this.time * 1.2, this.time * 2, 0, 0.92, 0.92, 0.92, '#22d3ee', 0.85, [0.05,0.32,0.45], 0.94);
    if (lv.soccer) draw(this.meshes.sphere, lv.soccer.x, lv.soccer.y, lv.soccer.z, 0, this.time * 0.8, 0, lv.soccer.r, lv.soccer.r, lv.soccer.r, '#fffdf7', 0.72, [0,0,0], 1, '#ff5d8f', 3, 0.85);
    for (const b of this.bowlings) draw(this.meshes.sphere, b.x, b.y, b.z, 0, 0, 0, 0.75, 0.75, 0.75, '#1e293b', 0.95);
    for (const bm of this.bombs) draw(this.meshes.sphere, bm.x, bm.y, bm.z, 0, 0, 0, 0.56, 0.56, 0.56, Math.sin(this.time * 18) > 0 ? '#ef4444' : '#1c1917', 0.7);

    // Draw all adorable multi-part Eggies!
    for (const e of this.entities) {
      if (e.finished || e.eliminated) continue;
      this._drawEggy(draw, e, lv, false);
    }

    // Burst particles
    for (const pt of this.particles) {
      draw(this.meshes.sphere, pt.x, pt.y, pt.z, 0, 0, 0, pt.s, pt.s, pt.s, pt.col, 0.45, [0.15,0.15,0.15]);
    }
  }

  /* ── 9. UI: 900+ STAGE BROWSER, WARDROBE, GACHA, WORKSHOP & INPUT ─────── */
  _initUI() {
    this._saveProfile();
    const tSel = document.getElementById('stage-theme');
    THEMES.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; tSel.appendChild(o); });

    const pal = [
      { kind: 'plat', ico: '⬜', lbl: 'Lantai' }, { kind: 'bounce', ico: '🎪', lbl: 'Trampolin' },
      { kind: 'hammer', ico: '🔨', lbl: 'Palu' }, { kind: 'sweeper', ico: '🚧', lbl: 'Sweeper' },
      { kind: 'moving', ico: '↔️', lbl: 'Gerak' }, { kind: 'ice', ico: '🧊', lbl: 'Es' },
      { kind: 'speed', ico: '⚡', lbl: 'Boost' }, { kind: 'finish', ico: '🏁', lbl: 'Finish' },
      { kind: 'erase', ico: '🗑️', lbl: 'Hapus' }
    ];
    const palEl = document.getElementById('ws-palette');
    palEl.innerHTML = pal.map(x => `<button class="ws-item ${x.kind === this.wsTool ? 'active' : ''}" data-wt="${x.kind}"><span>${x.ico}</span>${x.lbl}</button>`).join('');
    palEl.querySelectorAll('.ws-item').forEach(b => b.onclick = () => {
      this.wsTool = b.dataset.wt;
      palEl.querySelectorAll('.ws-item').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
    });

    this._refreshWardrobe();
    this._drawWardrobePreview();
    this._renderStages();
  }

  _refreshWardrobe() {
    const oBox = document.getElementById('wd-outfits');
    oBox.innerHTML = EGGY_OUTFITS.map(o => {
      const unlocked = this.profile.unlockedOutfits.includes(o.id);
      return `<button class="wd-chip ${o.id === this.profile.outfit ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-o="${o.id}">${unlocked ? o.ico : '🔒'} ${o.name}</button>`;
    }).join('');
    oBox.querySelectorAll('.wd-chip').forEach(b => b.onclick = () => {
      const id = b.dataset.o;
      if (!this.profile.unlockedOutfits.includes(id)) {
        document.getElementById('modal-wardrobe').close();
        document.getElementById('modal-gacha').showModal();
        return;
      }
      const def = this._outfitDef(id);
      this.profile.outfit = id; this.profile.color = def.col;
      if (this.player) { this.player.outfit = id; this.player.color = def.col; }
      this._saveProfile(); this._refreshWardrobe(); this._drawWardrobePreview();
    });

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
      if (this.player) this.player.face = this.profile.face;
    });

    const hBox = document.getElementById('wd-hats');
    hBox.innerHTML = EGGY_HATS.map(h => `<button class="wd-chip ${h.id === this.profile.hat ? 'active' : ''}" data-h="${h.id}">${h.name}</button>`).join('');
    hBox.querySelectorAll('.wd-chip').forEach(b => b.onclick = () => {
      this.profile.hat = b.dataset.h;
      hBox.querySelectorAll('.wd-chip').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); this._saveProfile(); this._drawWardrobePreview();
      if (this.player) this.player.hat = this.profile.hat;
    });
  }

  _drawWardrobePreview() {
    const cv = document.getElementById('wardrobe-canvas'), ctx = cv.getContext('2d');
    const outfit = this._outfitDef(this.profile.outfit);
    ctx.clearRect(0, 0, 220, 220);
    // Floor podium shadow
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(110, 188, 52, 12, 0, 0, 6.28); ctx.fill();
    // Outfit ears / back accent
    ctx.strokeStyle = '#292524'; ctx.lineWidth = 3.5;
    if (outfit.id === 'bear') {
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.arc(76, 68, 17, 0, 6.28); ctx.arc(144, 68, 17, 0, 6.28); ctx.fill(); ctx.stroke();
    } else if (outfit.id === 'bunny') {
      ctx.fillStyle = '#fce7f3';
      ctx.beginPath(); ctx.ellipse(84, 48, 13, 28, -0.15, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(136, 48, 13, 28, 0.15, 0, 6.28); ctx.fill(); ctx.stroke();
    } else if (outfit.id === 'frog') {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(82, 68, 15, 0, 6.28); ctx.arc(138, 68, 15, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.arc(82, 68, 6, 0, 6.28); ctx.arc(138, 68, 6, 0, 6.28); ctx.fill();
    } else if (outfit.id === 'shark') {
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.moveTo(96, 60); ctx.lineTo(112, 26); ctx.lineTo(126, 60); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Cute stubby arms & feet
    ctx.fillStyle = this.profile.color;
    ctx.beginPath(); ctx.ellipse(54, 126, 13, 18, 0.35, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(166, 126, 13, 18, -0.35, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath(); ctx.ellipse(88, 176, 16, 11, 0, 0, 6.28); ctx.ellipse(132, 176, 16, 11, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    // Chubby body
    ctx.fillStyle = this.profile.color;
    ctx.beginPath(); ctx.ellipse(110, 118, 52, 58, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    // Shorts band
    ctx.fillStyle = outfit.shorts;
    ctx.beginPath(); ctx.ellipse(110, 152, 46, 20, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Highlight shine
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath(); ctx.ellipse(88, 86, 13, 19, 0.4, 0, 6.28); ctx.fill();
    // Expression
    const face = this.profile.face || 'happy';
    ctx.fillStyle = '#292524'; ctx.lineCap = 'round';
    if (face === 'cool') {
      ctx.fillRect(76, 102, 28, 16); ctx.fillRect(116, 102, 28, 16); ctx.fillRect(104, 107, 12, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(80, 105, 7, 4); ctx.fillRect(120, 105, 7, 4);
      ctx.beginPath(); ctx.arc(110, 124, 10, 0.2, Math.PI - 0.2); ctx.stroke();
    } else if (face === 'wink') {
      ctx.beginPath(); ctx.arc(92, 110, 7, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(94, 107, 2.5, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(128, 112, 8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(110, 122, 12, 0.15, Math.PI - 0.15); ctx.stroke();
    } else if (face === 'angry') {
      ctx.beginPath(); ctx.arc(92, 112, 7, 0, 6.28); ctx.arc(128, 112, 7, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.moveTo(80, 97); ctx.lineTo(102, 105); ctx.moveTo(140, 97); ctx.lineTo(118, 105); ctx.stroke();
      ctx.beginPath(); ctx.arc(110, 136, 10, Math.PI + 0.35, -0.35); ctx.stroke();
    } else if (face === 'derp') {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(92, 108, 9, 0, 6.28); ctx.arc(128, 110, 9, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#292524'; ctx.beginPath(); ctx.arc(95, 105, 4, 0, 6.28); ctx.arc(124, 113, 4, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(112, 132, 6.5, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.moveTo(96, 128); ctx.lineTo(124, 128); ctx.stroke();
    } else if (face === 'sleepy') {
      ctx.beginPath(); ctx.arc(92, 110, 8, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(128, 110, 8, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(110, 128, 5, 0, 6.28); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(92, 110, 7, 0, 6.28); ctx.arc(128, 110, 7, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(94, 107, 2.6, 0, 6.28); ctx.arc(130, 107, 2.6, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(110, 122, 12, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.fillStyle = '#fb7185'; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.ellipse(76, 124, 10, 5.5, 0, 0, 6.28); ctx.ellipse(144, 124, 10, 5.5, 0, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    // Hat preview
    if (this.profile.hat === 'viking') {
      ctx.fillStyle = '#fef3c7'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(74, 62); ctx.quadraticCurveTo(54, 46, 62, 24); ctx.quadraticCurveTo(74, 40, 82, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(146, 62); ctx.quadraticCurveTo(166, 46, 158, 24); ctx.quadraticCurveTo(146, 40, 138, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(110, 66, 35, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#64748b'; ctx.fillRect(72, 60, 76, 10); ctx.strokeRect(72, 60, 76, 10);
    } else if (this.profile.hat === 'prop') {
      ctx.fillStyle = '#ef4444'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(110, 64, 28, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.fillRect(106, 28, 8, 12); ctx.strokeRect(106, 28, 8, 12);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(74, 24, 72, 7); ctx.strokeRect(74, 24, 72, 7);
    } else if (this.profile.hat === 'crown' || outfit.id === 'king') {
      ctx.fillStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(82, 62); ctx.lineTo(86, 34); ctx.lineTo(100, 48); ctx.lineTo(110, 28); ctx.lineTo(120, 48); ctx.lineTo(134, 34); ctx.lineTo(138, 62); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      const map = { sprout:'🌱', halo:'😇', cat:'🐱', wizard:'🧙' };
      if (map[this.profile.hat]) { ctx.font = '38px serif'; ctx.textAlign = 'center'; ctx.fillText(map[this.profile.hat], 110, 56); }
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
    document.getElementById('stage-prev').disabled = f.page <= 0;
    document.getElementById('stage-next').disabled = f.page >= totalPages - 1;
    const grid = document.getElementById('stage-grid');
    grid.innerHTML = slice.map(s => `
      <button class="st-card" data-sid="${s.id}">
        <div class="st-card-top"><span>${s.code}</span><span class="st-mode ${s.mode}">${s.mode === 'race' ? 'Balap' : s.mode === 'survival' ? 'Survival' : 'Skor'}</span></div>
        <div class="st-name">${s.name}</div>
        <div class="st-meta">${s.theme.name}</div>
        <div class="st-diff">${'⭐'.repeat(s.diff)}</div>
      </button>
    `).join('');
    grid.querySelectorAll('.st-card').forEach(b => b.onclick = () => {
      const st = STAGE_CATALOG.find(x => x.id === +b.dataset.sid);
      if (st) { document.getElementById('modal-stages').close(); this.startStage(st, false); }
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    const toggleSound = () => {
      sfx.muted = !sfx.muted;
      const ico = sfx.muted ? '🔇' : '🔊';
      document.getElementById('btn-menu-sound').textContent = ico;
      document.getElementById('btn-hud-sound').textContent = ico;
    };
    document.getElementById('btn-menu-sound').onclick = toggleSound;
    document.getElementById('btn-hud-sound').onclick = toggleSound;

    document.getElementById('btn-play-classic').onclick = () => this.startClassic();
    document.getElementById('btn-play-island').onclick = () => this._enterIsland(false);
    document.getElementById('btn-open-stages').onclick = () => { this._renderStages(); document.getElementById('modal-stages').showModal(); };
    document.getElementById('btn-open-wardrobe').onclick = () => { this._refreshWardrobe(); this._drawWardrobePreview(); document.getElementById('modal-wardrobe').showModal(); };
    document.getElementById('btn-open-gacha').onclick = () => { this._saveProfile(); document.getElementById('modal-gacha').showModal(); };
    document.getElementById('btn-spin-gacha').onclick = () => this._spinGacha();
    document.getElementById('btn-open-workshop').onclick = () => this.enterWorkshop();

    document.getElementById('btn-hud-menu').onclick = () => this._enterIsland(true);
    document.getElementById('btn-hud-respawn').onclick = () => {
      if (this.player) { this.player.x = this.player.cp[0]; this.player.y = this.player.cp[1] + 1; this.player.z = this.player.cp[2]; this.player.vx = 0; this.player.vy = 0; this.player.vz = 0; }
    };
    document.getElementById('pod-menu').onclick = () => this._enterIsland(true);
    document.getElementById('res-menu').onclick = () => { document.getElementById('modal-result').close(); this._enterIsland(true); };

    // Emote picker
    document.getElementById('btn-emote-toggle').onclick = () => {
      const bar = document.getElementById('emote-bar');
      bar.style.display = bar.style.display === 'none' ? 'flex' : 'none';
    };
    document.querySelectorAll('.emote-chip').forEach(b => b.onclick = () => this._doEmote(b.dataset.emote));

    // Island quick teleports
    document.getElementById('btn-island-piano').onclick = () => { this.player.x = 0; this.player.y = 1.6; this.player.z = -3.2; sfx.note(0); };
    document.getElementById('btn-island-ball').onclick = () => { if (this.level.soccer) { this.player.x = this.level.soccer.x; this.player.y = 2; this.player.z = this.level.soccer.z + 2; } };
    document.getElementById('btn-island-jump').onclick = () => { this.player.x = 9.5; this.player.y = 2.0; this.player.z = 5.5; };
    document.getElementById('btn-island-gacha').onclick = () => { this._saveProfile(); document.getElementById('modal-gacha').showModal(); };
    document.getElementById('btn-island-party').onclick = () => this.startClassic();

    // Workshop buttons
    document.getElementById('ws-exit').onclick = () => this._enterIsland(true);
    document.getElementById('ws-test').onclick = () => {
      this.startStage({ id: 999, code: 'WS', name: 'Map Buatanmu', mode: 'workshop', theme: THEMES[1], diff: 2, seed: 1, customObjs: this.customObjs }, false);
    };
    document.getElementById('ws-clear').onclick = () => { this.customObjs = [{ kind: 'finish', x: 0, y: 0.8, z: -28 }]; this.enterWorkshop(); };
    document.getElementById('ws-save').onclick = () => {
      try { localStorage.setItem('eggy_workshop', JSON.stringify(this.customObjs)); } catch (_) {}
      this._banner('MAP TERSIMPAN! 💾', 1.2);
    };

    // Modal close buttons & stage filters
    document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => document.getElementById(b.dataset.close).close());
    document.querySelectorAll('#stage-mode-tabs .ftab').forEach(b => b.onclick = () => {
      this.stFilter.mode = b.dataset.smode; this.stFilter.page = 0;
      document.querySelectorAll('#stage-mode-tabs .ftab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); this._renderStages();
    });
    document.getElementById('stage-search').oninput = e => { this.stFilter.q = e.target.value; this.stFilter.page = 0; this._renderStages(); };
    document.getElementById('stage-theme').onchange = e => { this.stFilter.theme = e.target.value; this.stFilter.page = 0; this._renderStages(); };
    document.getElementById('stage-prev').onclick = () => { this.stFilter.page--; this._renderStages(); };
    document.getElementById('stage-next').onclick = () => { this.stFilter.page++; this._renderStages(); };

    // Keyboard controls
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (this.screen === 'play' && this.player && !this.ended) {
        if (k === ' ') { e.preventDefault(); this._doJump(this.player); }
        else if (k === 'shift') this._doRoll(this.player);
        else if (k === 'e' || k === 'f') this._doDive(this.player);
        else if (k === 'g') this._doGrab(this.player);
        else if (k === 'q') this._useItem(this.player);
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });

    // Touch / Mouse action buttons
    const bindBtn = (id, fn) => {
      const el = document.getElementById(id);
      const fire = ev => { ev.preventDefault(); sfx.unlock(); if (this.player && !this.ended) fn(this.player); };
      el.addEventListener('pointerdown', fire);
    };
    bindBtn('btn-jump', e => this._doJump(e));
    bindBtn('btn-roll', e => this._doRoll(e));
    bindBtn('btn-dive', e => this._doDive(e));
    bindBtn('btn-grab', e => this._doGrab(e));
    bindBtn('btn-item', e => this._useItem(e));

    // Virtual Joystick
    const jZone = document.getElementById('joystick-zone'), knob = document.getElementById('joystick-knob');
    jZone.addEventListener('pointerdown', e => {
      e.preventDefault(); jZone.setPointerCapture(e.pointerId);
      const r = jZone.getBoundingClientRect();
      this.joy = { active: true, id: e.pointerId, ox: r.left + r.width / 2, oy: r.top + r.height / 2, x: 0, y: 0 };
    });
    jZone.addEventListener('pointermove', e => {
      if (!this.joy.active || e.pointerId !== this.joy.id) return;
      const dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy;
      const maxR = 38, d = Math.hypot(dx, dy) || 1, c = Math.min(d, maxR);
      this.joy.x = (dx / d) * (c / maxR); this.joy.y = (dy / d) * (c / maxR);
      knob.style.transform = `translate(${this.joy.x * maxR}px, ${this.joy.y * maxR}px)`;
    });
    const endJoy = () => { this.joy.active = false; this.joy.x = 0; this.joy.y = 0; knob.style.transform = 'translate(0,0)'; };
    jZone.addEventListener('pointerup', endJoy); jZone.addEventListener('pointercancel', endJoy);

    // Canvas drag camera / 360° menu hero spin / Workshop click-to-place
    this.canvas.addEventListener('pointerdown', e => {
      if (this.screen === 'workshop') {
        const rect = this.canvas.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width * 2 - 1;
        const ny = (e.clientY - rect.top) / rect.height * 2 - 1;
        const wx = Math.round(nx * 11 / 2) * 2;
        const wz = Math.round((-10 + ny * 22) / 2) * 2;
        if (this.wsTool === 'erase' || e.button === 2) {
          this.customObjs = this.customObjs.filter(o => Math.hypot(o.x - wx, o.z - wz) > 3.5);
        } else {
          this.customObjs.push({ kind: this.wsTool, x: wx, y: 0.4, z: wz });
        }
        this.enterWorkshop();
        return;
      }
      this.dragCam = { active: true, id: e.pointerId, lx: e.clientX, ly: e.clientY };
    });
    this.canvas.addEventListener('pointermove', e => {
      if (!this.dragCam.active || e.pointerId !== this.dragCam.id) return;
      const dx = e.clientX - this.dragCam.lx;
      if (this.screen === 'menu') this.menuSpin += dx * 0.012;
      else this.camYaw -= dx * 0.0065;
      this.dragCam.lx = e.clientX; this.dragCam.ly = e.clientY;
    });
    this.canvas.addEventListener('pointerup', () => { this.dragCam.active = false; });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this._last) / 1000));
    this._last = now;
    this._update(dt);
    this._render();
    requestAnimationFrame(t => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => { window.eggyApp = new EggyPartyApp(); });
