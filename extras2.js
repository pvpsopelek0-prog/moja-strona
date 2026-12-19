// extras2.js – dodaj w index.html PO extras.js
(() => {
'use strict';
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

// ===== NIEBO: gradient + wielkie słońce (każda mapa ma swoje) =====
const skyCols = [[0x2f7fe0,0xbfe0ff],[0x7a2a3a,0xffa05a],[0x05030f,0x4a1670],[0x9fc3e6,0xeef5fb],[0x05030f,0x7a1fa2],[0x3b2a6d,0xff9a5a],[0xff8fb8,0xffe5ef]];
const sunCols = ['255,240,200','255,170,90','255,60,160','255,255,255','255,60,160','255,150,70','255,255,240'];
const sky = new THREE.Mesh(new THREE.SphereGeometry(1300, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { t: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
  vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 t,b;varying float h;void main(){gl_FragColor=vec4(mix(b,t,pow(clamp(h*1.6,0.,1.),.7)),1.);}'
}));
sky.renderOrder = -2; scene.add(sky);
const sc = document.createElement('canvas'); sc.width = sc.height = 256;
const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sc), fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
disc.scale.set(420, 420, 1); scene.add(disc);
function setSky(i) {
  const [t, b] = skyCols[i % skyCols.length];
  sky.material.uniforms.t.value.setHex(t); sky.material.uniforms.b.value.setHex(b);
  scene.fog.color.setHex(b);
  const g = sc.getContext('2d'), r = sunCols[i % sunCols.length], gr = g.createRadialGradient(128,128,0,128,128,128);
  gr.addColorStop(0, `rgba(${r},1)`); gr.addColorStop(.22, `rgba(${r},.95)`); gr.addColorStop(.26, `rgba(${r},.35)`); gr.addColorStop(1, `rgba(${r},0)`);
  g.clearRect(0,0,256,256); g.fillStyle = gr; g.fillRect(0,0,256,256); disc.material.map.needsUpdate = true;
}
const _bm = buildMountainMap;
buildMountainMap = function (i) { _bm(i); setSky(i); };
setSky(selectedTrack);

// ===== STATY AUT w menu =====
const sd = document.createElement('div'); sd.id = 'stats'; document.getElementById('car-select').after(sd);
const cl = v => Math.max(15, Math.min(100, v));
const bar = (n, v) => `<div class="st"><b>${n}</b><i style="width:${cl(v)}%"></i></div>`;
function stats(i) { const c = carModelsData[i];
  sd.innerHTML = bar('SPEED', (c.maxSpeed - 1.3) / .2 * 100) + bar('ACCEL', (c.accelRate - .0125) / .0025 * 100) + bar('DRIFT', (.97 - c.driftGrip) / .04 * 100); }
stats(0);
document.querySelectorAll('#car-select .opt').forEach(b => b.addEventListener('click', () => stats(+b.dataset.car)));

// ===== ŚLADY OPON =====
const skidGeo = new THREE.PlaneGeometry(.45, 1.4), skidMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const marks = [];
function clearMarks() { marks.forEach(m => scene.remove(m)); marks.length = 0; }
const _rs = resetCarToStart; resetCarToStart = function () { _rs(); clearMarks(); };
function skid() {
  const a = carState.velAngle, fx = Math.sin(a), fz = Math.cos(a), px = Math.cos(a), pz = -Math.sin(a);
  [-1.2, 1.2].forEach(o => {
    const m = new THREE.Mesh(skidGeo, skidMat); m.rotation.order = 'YXZ';
    m.position.set(carState.x - fx * 1.5 + px * o, carState.y + .07, carState.z - fz * 1.5 + pz * o);
    m.rotation.set(-Math.PI / 2 + carState.pitch, a, 0); scene.add(m); marks.push(m);
  });
  while (marks.length > 320) scene.remove(marks.shift());
}

// ===== DŹWIĘK SILNIKA + PISK OPON =====
let ac, o1, o2, eg, sg;
function audioInit() {
  if (ac) return; ac = new (window.AudioContext || window.webkitAudioContext)();
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  eg = ac.createGain(); eg.gain.value = 0; lp.connect(eg); eg.connect(ac.destination);
  o1 = ac.createOscillator(); o1.type = 'sawtooth'; o2 = ac.createOscillator(); o2.type = 'square';
  o1.connect(lp); o2.connect(lp); o1.start(); o2.start();
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 3;
  sg = ac.createGain(); sg.gain.value = 0; ns.connect(bp); bp.connect(sg); sg.connect(ac.destination); ns.start();
}
document.getElementById('start-btn').addEventListener('click', () => { audioInit(); if (ac.state === 'suspended') ac.resume(); });

// ===== PĘTLA: niebo, światła, linie prędkości, dźwięk =====
const cv = document.createElement('canvas'); cv.id = 'lines'; document.body.appendChild(cv); const cx = cv.getContext('2d');
const size = () => { cv.width = innerWidth; cv.height = innerHeight; }; size(); addEventListener('resize', size);
const dir = new THREE.Vector3(.45, .2, .86).multiplyScalar(1000);
function loop() {
  requestAnimationFrame(loop);
  sky.position.copy(camera.position); disc.position.copy(camera.position).add(dir);
  cx.clearRect(0, 0, cv.width, cv.height);
  const v = Math.abs(carState.speed), boost = (keys.ShiftLeft || keys.ShiftRight) && carState.nitro > 1, kmh = v * 120;
  if (gameActive && playerCar) {
    if (!playerCar.userData.hl) {
      const hl = new THREE.SpotLight(0xfff2cc, 0, 110, .5, .6); hl.position.set(0, 1, 2.2);
      const tg = new THREE.Object3D(); tg.position.set(0, 0, 30); hl.target = tg; playerCar.add(hl, tg); playerCar.userData.hl = hl;
    }
    playerCar.userData.hl.intensity = mapConfigs[selectedTrack].night ? 3 : 0;
    if (carState.isDrifting) skid();
    const k = Math.min(1, (v - .75) / .6 + (boost ? .5 : 0));
    if (k > 0) {
      const w = cv.width, h = cv.height; cx.strokeStyle = `rgba(255,255,255,${.22 * k})`; cx.lineWidth = 1.5;
      for (let i = 0; i < 34 * k; i++) { const an = Math.random() * 6.283, r1 = Math.min(w, h) * (.38 + Math.random() * .2), r2 = r1 + 60 + Math.random() * 160 * k;
        cx.beginPath(); cx.moveTo(w / 2 + Math.cos(an) * r1, h / 2 + Math.sin(an) * r1); cx.lineTo(w / 2 + Math.cos(an) * r2, h / 2 + Math.sin(an) * r2); cx.stroke(); }
    }
  }
  if (ac) {
    const t = ac.currentTime, on = gameActive && playerCar;
    const f = 48 + ((kmh % 32) / 32) * 95 + Math.floor(kmh / 32) * 14 + (boost ? 18 : 0);
    o1.frequency.setTargetAtTime(f, t, .05); o2.frequency.setTargetAtTime(f * 1.005, t, .05);
    eg.gain.setTargetAtTime(on ? .035 + v * .05 : 0, t, .1);
    sg.gain.setTargetAtTime(on && carState.isDrifting ? .07 : 0, t, .06);
  }
}
loop();
})();