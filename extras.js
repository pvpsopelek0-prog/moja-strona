// extras.js – dodaj w index.html zaraz PO <script src="script.js"></script>
(() => {
'use strict';

// ===== 1. NOWE MAPY (Tokio, NYC, Sakura) =====
mapConfigs[2].night = true;
mapConfigs.push(
  { name: 'TOKIO NEON – SHIBUYA NOCĄ', sky: 0x05030f, fog: 0x1a0b33, ground: 0x0a0a14, rock: 0x1b1233, snow: false,
    road: 0x14141c, barrier: 0xff2a6d, post: 0x00e5ff, tree: 0xff2a6d, heightScale: 0.12, curveScale: 0.8,
    city: true, night: true, glow: 1.0, neon: [0xff2a6d, 0x00e5ff, 0xffbe0b, 0xa855f7] },
  { name: 'NYC – MANHATTAN O ZACHODZIE', sky: 0xff9a5a, fog: 0xffc08a, ground: 0x2a2d36, rock: 0x555b66, snow: false,
    road: 0x24262c, barrier: 0xffd166, post: 0xffffff, tree: 0x2f6b3a, heightScale: 0.08, curveScale: 0.7,
    city: true, glow: 0.45, tall: 150, sunColor: 0xff9a5a },
  { name: 'SAKURA – GÓRA HARUNA', sky: 0xffc8dd, fog: 0xffe5ef, ground: 0x7bb06a, rock: 0x8e7f9c, snow: false,
    road: 0x33323c, barrier: 0xffffff, post: 0xff6fa5, tree: 0xff9ec7, heightScale: 0.8, curveScale: 1.05 }
);

function winMat(lit, glow) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#0b0b12'; x.fillRect(0, 0, 64, 128);
  for (let r = 0; r < 16; r++) for (let q = 0; q < 8; q++) if (Math.random() < lit) {
    x.fillStyle = ['#ffe9a8', '#9fe8ff', '#ff8fc0'][(Math.random() * 3) | 0];
    x.fillRect(q * 8 + 1, r * 8 + 1, 5, 5);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3);
  return new THREE.MeshStandardMaterial({ color: 0x1c1c28, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow, roughness: 0.7 });
}

function addCity(cfg) {
  const mats = [winMat(0.45, cfg.glow), winMat(0.25, cfg.glow), winMat(0.65, cfg.glow)];
  const tall = cfg.tall || 110;
  for (let i = 2; i < roadSamples.length - 2; i += 2) {
    const s = roadSamples[i];
    [-1, 1].forEach(side => {
      const dx = 14 + Math.random() * 10, len = 14 + Math.random() * 8, h = 35 + Math.random() * tall;
      const dist = ROAD_HALF_WIDTH + 6 + dx / 2 + Math.random() * 4;
      const b = new THREE.Mesh(new THREE.BoxGeometry(dx, h, len), mats[(Math.random() * 3) | 0]);
      b.position.set(s.x + s.perpX * dist * side, s.y + h / 2 - 2, s.z + s.perpZ * dist * side);
      b.rotation.y = s.angle;
      worldGroup.add(b);
      if (cfg.neon && Math.random() < 0.45) {
        const col = cfg.neon[(Math.random() * cfg.neon.length) | 0];
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, len * 0.8), new THREE.MeshBasicMaterial({ color: col }));
        const off = -side * (dx / 2 + 0.3);
        strip.position.set(b.position.x + s.perpX * off, s.y + 6 + Math.random() * (h * 0.7), b.position.z + s.perpZ * off);
        strip.rotation.y = s.angle;
        worldGroup.add(strip);
      }
    });
  }
}

const _buildMap = buildMountainMap;
buildMountainMap = function (i) {
  _buildMap(i);
  const cfg = mapConfigs[i];
  hemiLight.intensity = cfg.night ? 0.35 : 0.85;
  sun.intensity = cfg.night ? 0.35 : 1.3;
  sun.color.setHex(cfg.sunColor || 0xfff5e0);
  if (cfg.city) addCity(cfg);
};

const ts = document.getElementById('track-select');
mapConfigs.forEach((c, i) => {
  if (i < 4) return;
  const b = document.createElement('button');
  b.className = 'opt'; b.dataset.track = i; b.textContent = c.name;
  b.addEventListener('click', () => {
    ts.querySelectorAll('.opt').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    selectedTrack = i; buildMountainMap(i);
  });
  ts.appendChild(b);
});

// ===== 2. STYL ANIME: czarny kontur (cel-shading) na karoserii =====
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x05050a, side: THREE.BackSide });
const _buildCar = buildDriftCar;
buildDriftCar = function (i) {
  const g = _buildCar(i);
  const list = [];
  g.traverse(o => { if (o.isMesh && o.geometry.type === 'BoxGeometry' && o.material.type !== 'MeshBasicMaterial') list.push(o); });
  list.forEach(o => {
    const ol = new THREE.Mesh(o.geometry, outlineMat);
    ol.position.copy(o.position); ol.rotation.copy(o.rotation); ol.scale.setScalar(1.05);
    o.parent.add(ol);
  });
  return g;
};

// ===== 3. MUZYKA (generowana w przeglądarce, własne motywy w stylu gatunków) =====
const N = [0, 2, 3, 5, 7, 8, 10], P = [0, 3, 5, 7, 10];
const songs = [
  { bpm: 150, root: 57, sc: N, w: 'sawtooth', lead: [0, 2, 4, 2, 5, 4, 2, 1], drum: 'euro' },  // Alpy – eurobeat
  { bpm: 112, root: 50, sc: P, w: 'square',   lead: [0, 2, 1, 3, 2, 4, 3, 1], drum: 'funk' },  // Kanion – funk
  { bpm: 160, root: 52, sc: N, w: 'sawtooth', lead: [0, 4, 2, 4, 5, 4, 2, 0], drum: 'euro' },  // Góry nocą – szybki eurobeat
  { bpm: 100, root: 60, sc: P, w: 'triangle', lead: [0, 1, 2, 1, 3, 2, 1, 0], drum: 'chill' }, // Zima – spokojnie
  { bpm: 118, root: 48, sc: N, w: 'sawtooth', lead: [4, 2, 0, 2, 4, 5, 6, 5], drum: 'euro' },  // Tokio – synthwave
  { bpm: 92,  root: 43, sc: P, w: 'triangle', lead: [0, 0, 2, 0, 3, 2, 0, 1], drum: 'hip' },   // NYC – hip-hop
  { bpm: 128, root: 55, sc: P, w: 'sine',     lead: [0, 2, 3, 2, 4, 3, 2, 0], drum: 'chill' }  // Sakura – lo-fi
];
const prog = [0, 5, 3, 4];
let ac, master, nb, timer, playing = -1, muted = false;

function setup() {
  if (ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function osc(type, f, t, d, v) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
function noise(t, d, v, hp) {
  const s = ac.createBufferSource(); s.buffer = nb;
  const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d);
}
function kick(t) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
  g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.22);
}
function note(m, deg) {
  const k = deg + prog[0];
  return m.root + m.sc[((k % m.sc.length) + m.sc.length) % m.sc.length] + 12 * Math.floor(k / m.sc.length);
}
function play(step, t, m) {
  const s = step % 16, bar = Math.floor(step / 16) % 4, sh = prog[bar];
  const kickOn = m.drum === 'hip' ? [0, 6, 10].includes(s) : m.drum === 'chill' ? (s % 8 === 0 || s === 10) : s % 4 === 0;
  if (kickOn) kick(t);
  if (s === 4 || s === 12) noise(t, 0.14, 0.25, 1200);
  if (m.drum === 'euro' ? s % 4 === 2 : s % 2 === 1) noise(t, 0.04, 0.12, 7000);
  const bassEvery = m.drum === 'euro' ? 2 : 4;
  if (s % bassEvery === 0) osc('sawtooth', mtof(note(m, sh) - 12), t, 0.2, 0.16);
  if (s % 2 === 0) osc(m.w, mtof(note(m, m.lead[(step >> 1) % 8] + sh) + 12), t, 0.18, 0.07);
}
function startMusic(i) {
  if (playing === i) return;
  stopMusic(); setup(); if (ac.state === 'suspended') ac.resume();
  const m = songs[i % songs.length]; let step = 0, nextT = ac.currentTime + 0.1; playing = i;
  timer = setInterval(() => {
    while (nextT < ac.currentTime + 0.3) { play(step++, nextT, m); nextT += 60 / m.bpm / 4; }
  }, 50);
}
function stopMusic() { clearInterval(timer); playing = -1; }
window.addEventListener('keydown', e => { if (e.code === 'KeyM' && master) { muted = !muted; master.gain.value = muted ? 0 : 0.5; } });

// ===== 4. META: czas, wynik, orbita kamery i powrót do lobby =====
const st = document.createElement('style');
st.textContent = `#finish{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;pointer-events:none;opacity:0;background:rgba(0,0,0,0);transition:opacity .8s,background 1s;font-style:italic;font-weight:900;text-align:center}
#finish.on{opacity:1;background:radial-gradient(circle,rgba(0,0,0,0) 30%,rgba(0,0,0,.65))}
#finish.black{background:#000}
#finish h2{font-size:92px;letter-spacing:6px;color:#ff2a6d;text-shadow:0 0 30px #ff2a6d}
#finish p{font-size:26px;margin-top:10px;text-shadow:0 2px 10px #000}`;
document.head.appendChild(st);
const ov = document.createElement('div'); ov.id = 'finish'; document.body.appendChild(ov);

let t0 = performance.now(), done = false; const best = {};
const fmt = s => Math.floor(s / 60) + ':' + (s % 60).toFixed(2).padStart(5, '0');

const _reset = resetCarToStart;
resetCarToStart = function () { _reset(); done = false; t0 = performance.now(); };

function finish() {
  if (done) return; done = true; gameActive = false;
  const t = (performance.now() - t0) / 1000;
  const rec = !best[selectedTrack] || t < best[selectedTrack]; if (rec) best[selectedTrack] = t;
  ov.innerHTML = `<h2>META!</h2><p>Czas: ${fmt(t)}${rec ? ' – NOWY REKORD' : ''}</p><p>Drift: ${carState.driftScore}</p>`;
  ov.className = 'on';
  setTimeout(() => ov.classList.add('black'), 4200);
  setTimeout(() => {
    stopMusic();
    document.getElementById('hud').style.display = 'none';
    document.getElementById('menu').style.display = 'flex';
    resetCarToStart(); ov.className = '';
  }, 5200);
}
setInterval(() => {
  if (gameActive && roadSamples.length && carState.nearestIdx >= roadSamples.length - 4) finish();
}, 100);

// muzyka: podgląd przy wyborze trasy, stop po powrocie do garażu
document.querySelectorAll('#track-select .opt').forEach(b => b.addEventListener('click', () => startMusic(selectedTrack)));
document.getElementById('start-btn').addEventListener('click', () => startMusic(selectedTrack));
document.getElementById('menu-btn').addEventListener('click', stopMusic);
})();