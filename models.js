(() => {
'use strict';

const MODELS = [
  { file: 'https://raw.githubusercontent.com/mrdoob/three.js/r128/examples/models/gltf/ferrari.glb', label: 'Ferrari 458 Italia', paintMat: 'Body_Color', flip: true, length: 4.9,
    wheels: { fl: 'wheel_fl', fr: 'wheel_fr', rl: 'wheel_rl', rr: 'wheel_rr' },
    spec: { body: 0xd90429, roof: 0x111111, accent: 0x111111, rim: 0xdddddd, neon: 0xff2a2a,
            maxSpeed: 1.5, accelRate: 0.0155, turboAccel: 0.026, turboMult: 1.4, driftGrip: 0.95 } }
];

const ec = document.createElement('canvas'); ec.width = 512; ec.height = 256;
const eg = ec.getContext('2d'), gr = eg.createLinearGradient(0, 0, 0, 256);
gr.addColorStop(0, '#6fa8ff'); gr.addColorStop(.5, '#ffd9b0'); gr.addColorStop(.52, '#2a2438'); gr.addColorStop(1, '#0a0a12');
eg.fillStyle = gr; eg.fillRect(0, 0, 512, 256);
eg.fillStyle = '#fff'; eg.fillRect(60, 70, 120, 18); eg.fillRect(300, 56, 150, 14); eg.fillRect(210, 30, 60, 10);
const et = new THREE.CanvasTexture(ec); et.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(et).texture;

const cache = {};
const base = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/';
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });

function register(m, src) {
  const idx = carModelsData.length;
  m.spec.name = m.label; carModelsData.push(m.spec); cache[idx] = { m, src };
  const b = document.createElement('button');
  b.className = 'opt'; b.dataset.car = idx; b.textContent = m.label;
  b.addEventListener('click', () => {
    document.querySelectorAll('#car-select .opt').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); selectedCar = idx;
    if (playerCar) scene.remove(playerCar);
    playerCar = buildDriftCar(idx); scene.add(playerCar); resetCarToStart();
  });
  document.getElementById('car-select').appendChild(b);
}

loadScript(base + 'DRACOLoader.js').then(() => loadScript(base + 'GLTFLoader.js')).then(() => {
  const dl = new THREE.DRACOLoader(); dl.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
  const gl = new THREE.GLTFLoader(); gl.setDRACOLoader(dl);
  MODELS.forEach(m => gl.load(m.file, g => register(m, g.scene), undefined, e => console.warn('Nie wczytano modelu', m.file, e)));
}).catch(e => console.warn('Nie udało się pobrać loaderów GLTF', e));

const _build = buildDriftCar;
buildDriftCar = function (i) {
  const g = _build(i), c = cache[i];
  if (!c) return g;
  const { m, src } = c;
  g.children.forEach((ch, k) => { if (k > 0 && !flames.includes(ch)) ch.visible = false; });

  const model = src.clone(true);
  const box = new THREE.Box3().setFromObject(model), sz = box.getSize(new THREE.Vector3()), ct = box.getCenter(new THREE.Vector3());
  model.position.set(-ct.x, -box.min.y, -ct.z);
  const holder = new THREE.Group(); holder.add(model);
  holder.scale.setScalar(m.length / sz.z);
  if (m.flip) holder.rotation.y = Math.PI;

  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(mt => { if (mt.name === m.paintMat) mt.color.setHex(carModelsData[i].body); });
  });

  const mk = n => { const w = model.getObjectByName(n), p = new THREE.Group();
    p.position.copy(w.position); w.parent.add(p); p.add(w); w.position.set(0, 0, 0); return { p, w }; };
  const fl = mk(m.wheels.fl), fr = mk(m.wheels.fr), rl = mk(m.wheels.rl), rr = mk(m.wheels.rr);
  g.userData.mw = { front: [fl, fr], all: [fl, fr, rl, rr] };
  g.add(holder);
  return g;
};

(function loop() {
  requestAnimationFrame(loop);
  const mw = playerCar && playerCar.userData.mw;
  if (!mw || !gameActive) return;
  mw.all.forEach(x => { x.w.rotation.x -= carState.speed * 0.72; });
  mw.front.forEach(x => { x.p.rotation.y = carState.steer; });
})();
})();