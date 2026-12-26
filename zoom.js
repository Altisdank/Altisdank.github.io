// Cosmic zoom. Every world holds the next one as a small opening, and scrolling falls into it.
// Without this script, or with reduced motion, the same worlds simply follow each other down the page.
const trip = document.querySelector('.trip'), stage = trip.querySelector('.stage'), cv = stage.querySelector('canvas'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)'), worlds = [...trip.querySelectorAll('.world')], names = [...trip.querySelectorAll('.names a')];
const N = worlds.length - 1, K = 8, STEPS = 40;
// data-at: where the subject stands, wide / narrow window; data-in: the point where the next world lies, wide then narrow
const say = worlds.map(w => w.querySelector('.say')), at = worlds.map(w => w.dataset.at.split(' ').map(Number)), into = worlds.map(w => w.dataset.in?.split(' ').map(Number));
const pics = worlds.map(w => { const i = new Image; i.decoding = 'async'; return i; }), ready = [];
let W, H, box = [], hole = [], masks = [], cut = document.createElement('canvas'), grain, now = -1, drawn = -1, due = 0;

const get = i => { if (!pics[i] || pics[i].src) return; pics[i].src = stage.clientWidth < stage.clientHeight && worlds[i].dataset.tall || worlds[i].querySelector('img').src; pics[i].decode().then(() => { ready[i] = true; place(i); drawn = -1; ask(); pics.forEach((_, j) => get(j)); }, () => {}); };

function place(i) { // cover the window, keep the subject in view
  if (!ready[i]) return;
  const p = pics[i], s = Math.max(W / p.naturalWidth, H / p.naturalHeight), w = p.naturalWidth * s, h = p.naturalHeight * s, tall = W < H;
  const x = Math.min(0, Math.max(W - w, W * (tall ? .5 : .7) - at[i][tall ? 1 : 0] * w)), y = tall ? 0 : (H - h) / 2;
  box[i] = [x, y, w, h];
  if (!into[i]) return;
  const q = 1 - 1 / K, [u, v] = tall && into[i][2] ? into[i].slice(2) : into[i], cx = Math.min(W * .94, Math.max(W * (tall ? .2 : .06), x + u * w)), cy = Math.min(H * .94, Math.max(H * .06, y + v * h));
  hole[i] = [(cx - W / 2 / K) / q, (cy - H / 2 / K) / q]; // the one point that stands still while everything grows
}

function mask(k) { // from a round, brush-edged speck to the whole window
  const w = 240, h = Math.round(w * H / W), c = document.createElement('canvas'); c.width = w; c.height = h;
  const m = c.getContext('2d'), I = m.createImageData(w, h), u = k / (STEPS - 1), n = 2 + u ** 7 * 20, soft = .3 - .27 * u, A = w / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let X = Math.abs(x + .5 - w / 2) / (w / 2), Y = Math.abs(y + .5 - h / 2) / (h / 2);
    if (A > 1) X *= 1 + (A - 1) * (1 - u); else Y *= 1 + (1 / A - 1) * (1 - u);
    const a = Math.atan2(y - h / 2, x - w / 2), rag = (Math.sin(a * 23) + Math.sin(a * 41 + 2) * .7 + Math.sin(a * 7) * .8) * .018 * (1 - u);
    const q = Math.min(1, Math.max(0, (1 - (X ** n + Y ** n) ** (1 / n) - .05 * (1 - u) + rag) / soft));
    I.data[(y * w + x) * 4 + 3] = 255 * q * q * (3 - 2 * q);
  }
  m.putImageData(I, 0, 0); return c;
}

const paint = (c, i, fx, fy, z) => { const b = box[i]; c.drawImage(pics[i], fx + (b[0] - fx) * z, fy + (b[1] - fy) * z, b[2] * z, b[3] * z); };

function opening(i, u, inner) { // world i, cut to its opening, with the world after it already waiting inside
  const m = cut.getContext('2d'); m.setTransform(cut.width / W, 0, 0, cut.height / H, 0, 0);
  m.globalCompositeOperation = 'copy'; paint(m, i, 0, 0, 1);
  if (inner) { m.globalCompositeOperation = 'source-over'; m.globalAlpha = inner; const [x, y] = hole[i]; m.drawImage(speck(i + 1), x - x / K, y - y / K, W / K, H / K); m.globalAlpha = 1; }
  m.globalCompositeOperation = 'destination-in'; m.drawImage(masks[Math.round(u * (STEPS - 1))], 0, 0, W, H); return cut;
}
const specks = [];
function speck(i) { // the world at rest inside its parent, never larger than an eighth of the window
  if (specks[i]) return specks[i];
  const c = document.createElement('canvas'); c.width = cut.width / 4; c.height = cut.height / 4; const m = c.getContext('2d'); m.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
  paint(m, i, 0, 0, 1); m.globalCompositeOperation = 'destination-in'; m.drawImage(masks[0], 0, 0, W, H); return specks[i] = c;
}

function draw() {
  due = 0; if (calm.matches) return;
  const r = trip.getBoundingClientRect(), p = Math.min(N, Math.max(0, -r.top / (r.height - H) * (N + .25))); if (p === drawn) return; drawn = p;
  const i = Math.min(N - 1, Math.floor(p)), q = Math.min(1, Math.max(0, (p - i - .05) / .9)), e = q < .5 ? (2 * q) ** 1.7 / 2 : 1 - (2 - 2 * q) ** 1.7 / 2; // slow at each world, fast between
  get(i);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (e < 1 && ready[i]) {
    const [fx, fy] = hole[i], z = K ** e, k = K ** (e - 1); paint(g, i, fx, fy, z);
    const rush = Math.sin(Math.PI * e);
    if (e > .02) { for (let b = 1; b < 4; b++) { g.globalAlpha = .2 * rush; paint(g, i, fx, fy, z * (1 + b * .02)); } g.globalAlpha = .1 * rush; g.fillStyle = grain; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (ready[i + 1]) g.drawImage(e < .001 ? speck(i + 1) : opening(i + 1, e, ready[i + 2] ? e * e : 0), fx - fx * k, fy - fy * k, W * k, H * k);
  } else if (ready[i + 1]) paint(g, i + 1, 0, 0, 1);
  const s = e > .5 ? i + 1 : i, o = Math.min(1, Math.max(0, Math.abs(e - .5) * 5 - 1)); // the words step aside while falling
  if (s !== now) { worlds[now]?.classList.remove('on'); worlds[now = s].classList.add('on'); names.forEach((a, j) => j === s ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  say[s].style.opacity = o; say[s].inert = o < .3;
  stage.classList.toggle('light', worlds[s].hasAttribute('data-light') && (s === i || o > .3));
}
const ask = () => due ||= requestAnimationFrame(draw);

function size() {
  document.documentElement.classList.toggle('fall', !calm.matches);
  if (calm.matches) return say.forEach(s => { s.style.opacity = ''; s.inert = false; });
  const w = stage.clientWidth, h = stage.clientHeight; if (w === W && h === H) return ask();
  W = w; H = h; const d = Math.min(devicePixelRatio || 1, 1.5, 2560 / W);
  cv.width = cut.width = W * d; cv.height = cut.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  masks = Array.from({ length: STEPS }, (_, k) => mask(k)); specks.length = 0;
  const t = document.createElement('canvas'); t.width = t.height = 160; const m = t.getContext('2d'), I = m.createImageData(160, 160);
  for (let k = 0; k < I.data.length; k += 4) { I.data[k] = I.data[k + 1] = I.data[k + 2] = Math.random() * 255; I.data[k + 3] = 255; } m.putImageData(I, 0, 0); grain = g.createPattern(t, 'repeat');
  worlds.forEach((_, i) => place(i)); drawn = -1; draw();
}
size(); addEventListener('resize', size); calm.addEventListener('change', () => { W = 0; size(); }); addEventListener('scroll', ask, { passive: true });

// opening a site: the words go, the picture stays, and most sites start on that same picture
trip.addEventListener('click', e => {
  const a = e.target.closest('.say a'); if (!a || calm.matches || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); stage.classList.add('leaving'); setTimeout(() => location.href = a.href, 180);
});
addEventListener('pageshow', () => stage.classList.remove('leaving'));
