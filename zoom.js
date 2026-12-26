// Cosmic zoom. Scrolling falls into the object, and the next world grows out of its shadows. At rest nothing of it shows.
// Without this script, without WebGL, or with reduced motion, the same worlds simply follow each other down the page.
const root = document.documentElement, trip = document.querySelector('.trip'), stage = trip.querySelector('.stage'), cv = stage.querySelector('canvas'), knob = trip.querySelector('.motion');
const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
const reduced = matchMedia('(prefers-reduced-motion:reduce)'), wish = v => { try { return v === undefined ? localStorage.zoom : localStorage.zoom = v; } catch (e) { return v; } };
const worlds = [...trip.querySelectorAll('.world')], names = [...trip.querySelectorAll('.names a')], N = worlds.length - 1, K = 5;
let calm = !gl || reduced.matches && wish() !== 'on';
// data-at: where the subject stands, wide / narrow window; data-in: the point where the next world lies, wide then narrow
const say = worlds.map(w => w.querySelector('.say')), at = worlds.map(w => w.dataset.at.split(' ').map(Number)), into = worlds.map(w => w.dataset.in && w.dataset.in.split(' ').map(Number));
const pics = [], box = [], hole = [];
let W, H, D, sharp = 1, now = -1, due = 0, cur = -1, last = 0, slow = 0, idle = true, timer = 0, way = 1, raw = 0, held = null, U;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D T0, T1; uniform vec4 B0, B1; uniform vec2 R, F, E; uniform float D, has; uniform int S;
out vec4 o; const float K = ${K}.;
vec3 pic(sampler2D t, vec4 b, vec2 p, float zoom, float soft) { // the picture, mirrored past its edges
  vec2 u = (p - b.xy) / b.zw; u = 1. - abs(1. - mod(u, 2.));
  return textureLod(t, u, max(0., log2(float(textureSize(t, 0).x) / (b.z * zoom * D))) + soft).rgb;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mist(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 scene(vec2 p, float e) { // both worlds grow out of the same point F; the next one is far away, so it grows slowly while the object rushes past
  float z = pow(K, e), k = pow(1.35, e - 1.); vec2 a = F + (p - F) / z;
  float blur = 3. * smoothstep(.25, .85, e); vec3 near = vec3(0); // what is close goes out of focus: a few turned looks, so no blocks show
  if (blur == 0.) near = pic(T0, B0, a, z, 0.);
  else for (int j = 0, n = S > 1 ? 2 : 8; j < n; j++) { float t = (float(j) + hash(gl_FragCoord.xy + e * 97.)) * 2.39996; near += pic(T0, B0, a + vec2(cos(t), sin(t)) * sqrt((float(j) + .5) / float(n)) * 1.4 * (exp2(blur) - 1.) / z, z, blur * .55) / float(n); }
  float s = smoothstep(.12, .97, e); if (has == 0. || s == 0.) return near;
  vec2 d = p - F;
  float way = length(d) / length(max(F, R - F)), dark = dot(pic(T0, B0, a, z, 5.), vec3(.3, .6, .1));
  float open = s * 1.75 - way - .55 * (1. - s) * smoothstep(.02, .5, dark) - .4 * (mist(a / R.y * 9.) * .65 + mist(a / R.y * 23.) * .35); // the shadows open first
  vec2 b = F + d / k; vec3 far = pic(T1, B1, b, k, 0.), glow = pic(T1, B1, b, k, 6.);
  near += glow * (1. - near) * .4 * smoothstep(-.5, .1, open) * smoothstep(0., .3, s); // its light reaches the object first
  return mix(near, far, smoothstep(-.04, .34, open));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, R.y * D - gl_FragCoord.y) / D; float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 c = vec3(0);
  for (int j = 0; j < S; j++) c += scene(p, S == 1 ? E.y : mix(E.x, E.y, (float(j) + n) / float(S))); // the blur is the real fall between two frames
  o = vec4(c / float(S) + (n - .5) / 255., 1);
}`;

function start() {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1,0,1);}'], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { calm = true; return console.warn(gl.getProgramInfoLog(p) || 'zoom: no program'); }
  gl.useProgram(p); U = new Proxy({}, { get: (o, n) => n in o ? o[n] : o[n] = gl.getUniformLocation(p, n) });
  [0, 1].forEach(j => gl.uniform1i(U['T' + j], j));
}

function get(i) {
  if (i > N || pics[i]) return; pics[i] = {};
  fetch(stage.clientWidth < stage.clientHeight && worlds[i].dataset.tall || worlds[i].querySelector('img').src).then(r => r.blob()).then(b => createImageBitmap(b)).then(b => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    pics[i] = { t, w: b.width, h: b.height }; b.close(); place(i); last = 0; ask(); worlds.forEach((_, j) => get(j));
  }).catch(() => {});
}

function place(i) { // cover the window, keep the subject in view
  if (!pics[i] || !pics[i].t) return;
  const p = pics[i], s = Math.max(W / p.w, H / p.h), w = p.w * s, h = p.h * s, tall = W < H;
  const x = Math.min(0, Math.max(W - w, W * (tall ? .5 : .7) - at[i][tall ? 1 : 0] * w)), y = tall ? 0 : (H - h) / 2;
  box[i] = [x, y, w, h];
  if (!into[i]) return;
  const [u, v] = tall && into[i][2] ? into[i].slice(2) : into[i], m = Math.min(W, H) * .15, cx = Math.min(W - m, Math.max(m, x + u * w)), cy = Math.min(H - m, Math.max(m, y + v * h));
  hole[i] = [cx, cy]; // the one point that stands still while everything grows
}

const ease = (p, i) => { const q = Math.min(1, Math.max(0, (p - i - .05) / .9)); return q < .5 ? (2 * q) ** 1.7 / 2 : 1 - (2 - 2 * q) ** 1.7 / 2; }; // slow at each world, fast between

function target(p) { // a still picture is always one whole world: when the scrolling stops, the fall finishes by itself
  if (p !== raw) way = p > raw ? 1 : -1; raw = p;
  if (idle) return held = way > 0 ? Math.floor(p + .76) : Math.ceil(p - .76);
  if (held !== null && (way > 0 ? p < held : p > held)) return held; // the page catches up first, so nothing moves backwards
  held = null; return p;
}

function draw(t) {
  due = 0; if (calm) return;
  if (slow > 26 && sharp > .5) { sharp *= .8; slow = 16; pixels(); }
  const r = trip.getBoundingClientRect(), goal = target(Math.min(N, Math.max(0, -r.top / (r.height - H) * (N + .25)))), dt = last ? Math.min(100, t - last) : 0, was = cur;
  cur = cur < 0 ? goal : cur + (goal - cur) * (1 - Math.exp(-(dt || 16) / (idle ? 200 : 85))); if (Math.abs(goal - cur) < .0005) cur = goal; // glides after the finger
  last = t;
  const i = Math.min(N - 1, Math.floor(cur)), e = ease(cur, i), before = was < 0 ? e : e + Math.max(-.07, Math.min(.07, ease(was, i) - e)), run = Math.abs(before - e) > .0015;
  get(i);
  if (pics[i] && pics[i].t) {
    const a = pics[i + 1] && pics[i + 1].t;
    [pics[i].t, a].forEach((x, j) => { gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, x || pics[i].t); gl.uniform4fv(U['B' + j], x ? box[i + j] : box[i]); });
    gl.uniform2f(U.R, W, H); gl.uniform1f(U.D, D); gl.uniform2fv(U.F, hole[i]); gl.uniform2f(U.E, before, e);
    gl.uniform1f(U.has, a ? 1 : 0); gl.uniform1i(U.S, run ? sharp < .8 ? 4 : 7 : 1);
    gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  if (cur !== goal) { // still falling; a device that cannot keep up gets fewer pixels
    if (dt) slow = slow * .9 + dt * .1;
    ask();
  } else last = 0;
  const s = e > .5 ? i + 1 : i, o = Math.min(1, Math.max(0, s > i ? (e - .9) * 12 : 1.5 - e * 5)); // the words step aside while falling, and wait until the next world is there
  if (s !== now) { if (worlds[now]) worlds[now].classList.remove('on'); worlds[now = s].classList.add('on'); names.forEach((a, j) => j === s ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  say[s].style.opacity = o; say[s].inert = o < .3;
  stage.classList.toggle('light', worlds[s].hasAttribute('data-light') && (s === i || o > .3));
}
const ask = () => { due = due || requestAnimationFrame(draw); };
const pixels = () => { D = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / W / H)) * sharp; cv.width = W * D; cv.height = H * D; D = cv.width / W; };

function size() {
  root.classList.toggle('fall', !calm);
  if (knob) knob.textContent = calm ? 'Turn on the zoom' : 'Turn off the zoom';
  if (calm) { W = 0; return say.forEach(s => { s.style.opacity = ''; s.inert = false; }); }
  const w = stage.clientWidth, h = stage.clientHeight; if (w === W && h === H) return ask();
  W = w; H = h; pixels(); worlds.forEach((_, i) => place(i)); cur = -1; last = 0; ask();
}
if (gl) start();
size(); addEventListener('resize', size); addEventListener('scroll', () => { idle = false; clearTimeout(timer); timer = setTimeout(() => { idle = true; ask(); }, 140); ask(); }, { passive: true });
const again = () => { calm = !gl || !U || reduced.matches && wish() !== 'on'; size(); };
if (reduced.addEventListener) reduced.addEventListener('change', again);
if (knob) { knob.hidden = !U; knob.addEventListener('click', () => { wish(calm ? 'on' : 'off'); again(); scrollTo(0, 0); }); }
cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => location.reload());

// opening a site: the words go, the picture stays, and most sites start on that same picture
trip.addEventListener('click', e => {
  const a = e.target.closest('.say a'); if (!a || calm || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); stage.classList.add('leaving'); setTimeout(() => location.href = a.href, 180);
});
addEventListener('pageshow', () => stage.classList.remove('leaving'));
