// === SCENA, KAMERA I RENDERER ===
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x2a3040, 0.85);
scene.add(hemiLight);

const sun = new THREE.DirectionalLight(0xfff5e0, 1.3);
sun.position.set(180, 260, 120);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
scene.add(sun);

// === STAN GRY ===
let selectedCar = 0;
let selectedTrack = 0;
let gameActive = false;

const keys = {};
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyR' && gameActive) resetCarToStart();
});
window.addEventListener('keyup', e => keys[e.code] = false);

let worldGroup = new THREE.Group();
scene.add(worldGroup);

let playerCar = null;
let wheels = [];
let frontWheelPivots = [];
let tailLightMat = null;
let underglowMat = null;
let flames = [];
let smokeParticles = [];

let roadSamples = [];
const ROAD_HALF_WIDTH = 15.5;

const carState = {
    x: 0, y: 0, z: 0,
    angle: 0,
    velAngle: 0,
    pitch: 0,
    speed: 0,
    steer: 0,
    nitro: 100,
    maxSpeed: 1.36,
    driftScore: 0,
    isDrifting: false,
    nearestIdx: 0
};

// === 6 MODELI AUT – LEPSZE ODEJŚCIE, MOCNIEJSZE TURBO I BAJERY ===
const carModelsData = [
    { name: 'Silvia S15', body: 0xff2a6d, roof: 0x11131a, accent: 0x141720, rim: 0xf1f5f9, neon: 0xff2a6d, maxSpeed: 1.34, accelRate: 0.0135, turboAccel: 0.022, turboMult: 1.34, driftGrip: 0.945 },
    { name: 'RX-7 VeilSide', body: 0xff7b00, roof: 0x181818, accent: 0x111111, rim: 0xffbe0b, neon: 0xff7b00, maxSpeed: 1.40, accelRate: 0.0145, turboAccel: 0.024, turboMult: 1.36, driftGrip: 0.94 },
    { name: 'Skyline R34', body: 0x1d63ed, roof: 0x1d63ed, accent: 0x0f172a, rim: 0xe2e8f0, neon: 0x00e5ff, maxSpeed: 1.44, accelRate: 0.0145, turboAccel: 0.024, turboMult: 1.38, driftGrip: 0.955 },
    { name: 'Supra MK4', body: 0xe63946, roof: 0x111111, accent: 0x191919, rim: 0xd4af37, neon: 0xffbe0b, maxSpeed: 1.48, accelRate: 0.0140, turboAccel: 0.026, turboMult: 1.40, driftGrip: 0.95 },
    { name: 'NSX Type-R', body: 0xf8fafc, roof: 0x0f172a, accent: 0x1e293b, rim: 0xef4444, neon: 0x38bdf8, maxSpeed: 1.42, accelRate: 0.0145, turboAccel: 0.023, turboMult: 1.35, driftGrip: 0.96 },
    { name: 'Lancer Evo IX', body: 0x10b981, roof: 0x0f172a, accent: 0x111827, rim: 0xfef08a, neon: 0x10b981, maxSpeed: 1.38, accelRate: 0.0150, turboAccel: 0.023, turboMult: 1.35, driftGrip: 0.955 }
];

function buildDriftCar(idx) {
    const spec = carModelsData[idx];
    carState.maxSpeed = spec.maxSpeed;

    const group = new THREE.Group();
    wheels = [];
    frontWheelPivots = [];
    flames = [];

    const paintMat = new THREE.MeshPhysicalMaterial({
        color: spec.body, metalness: 0.72, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.06
    });
    const roofMat = new THREE.MeshPhysicalMaterial({
        color: spec.roof, metalness: 0.65, roughness: 0.22, clearcoat: 0.8
    });
    const carbonMat = new THREE.MeshStandardMaterial({ color: spec.accent, metalness: 0.45, roughness: 0.55 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x080c14, metalness: 0.92, roughness: 0.04 });

    // Bajer: świecący neon pod podwoziem (underglow)
    underglowMat = new THREE.MeshBasicMaterial({
        color: spec.neon, transparent: true, opacity: 0.55
    });
    const underglow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.7), underglowMat);
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.set(0, 0.12, 0);
    group.add(underglow);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 5.25), carbonMat);
    splitter.position.set(0, 0.28, 0.05);
    group.add(splitter);

    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.54, 4.95), paintMat);
    mainBody.position.set(0, 0.62, 0);
    mainBody.castShadow = true;
    group.add(mainBody);

    const archGeo = new THREE.BoxGeometry(2.42, 0.42, 1.35);
    const frontArch = new THREE.Mesh(archGeo, paintMat);
    frontArch.position.set(0, 0.56, 1.48);
    group.add(frontArch);
    const rearArch = new THREE.Mesh(archGeo, paintMat);
    rearArch.position.set(0, 0.56, -1.48);
    group.add(rearArch);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 1.85), paintMat);
    hood.position.set(0, 0.92, 1.38);
    hood.rotation.x = 0.08;
    group.add(hood);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 2.15), glassMat);
    cabin.position.set(0, 1.14, -0.22);
    cabin.rotation.x = 0.04;
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 1.55), roofMat);
    roof.position.set(0, 1.42, -0.32);
    group.add(roof);

    [-0.68, 0.68].forEach(px => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.22), carbonMat);
        strut.position.set(px, 1.04, -2.28);
        group.add(strut);
    });
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.07, 0.48), carbonMat);
    wingBlade.position.set(0, 1.24, -2.38);
    wingBlade.rotation.x = -0.12;
    group.add(wingBlade);

    const hlMat = new THREE.MeshBasicMaterial({ color: 0xeafaff });
    [-0.82, 0.82].forEach(lx => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.08), hlMat);
        hl.position.set(lx, 0.74, 2.48);
        group.add(hl);
    });

    tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.08), tailLightMat);
    tailLight.position.set(0, 0.76, -2.48);
    group.add(tailLight);

    // Podwójny wydech + mocniejsze płomienie TURBO
    const pipeGeo = new THREE.CylinderGeometry(0.12, 0.13, 0.3, 12);
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.9, roughness: 0.2 });
    const flameGeo = new THREE.ConeGeometry(0.22, 1.75, 8);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.92 });

    [-0.56, 0.56].forEach(ex => {
        const pipe = new THREE.Mesh(pipeGeo, pipeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.34, -2.56);
        group.add(pipe);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.rotation.x = -Math.PI / 2;
        flame.position.set(ex, 0.34, -3.45);
        flame.visible = false;
        group.add(flame);
        flames.push(flame);
    });

    const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 24);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 });
    const rimGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.36, 12);
    const rimMat = new THREE.MeshStandardMaterial({ color: spec.rim, metalness: 0.88, roughness: 0.18 });

    const wheelCoords = [
        { x: -1.18, y: 0.42, z: 1.52, front: true },
        { x:  1.18, y: 0.42, z: 1.52, front: true },
        { x: -1.20, y: 0.42, z: -1.52, front: false },
        { x:  1.20, y: 0.42, z: -1.52, front: false }
    ];

    wheelCoords.forEach(wc => {
        const pivot = new THREE.Group();
        pivot.position.set(wc.x, wc.y, wc.z);
        const spinGroup = new THREE.Group();
        const tire = new THREE.Mesh(tireGeo, tireMat);
        tire.rotation.z = Math.PI / 2;
        spinGroup.add(tire);
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.rotation.z = Math.PI / 2;
        spinGroup.add(rim);
        if (!wc.front) spinGroup.rotation.z = wc.x < 0 ? 0.08 : -0.08;
        pivot.add(spinGroup);
        group.add(pivot);
        wheels.push(spinGroup);
        if (wc.front) frontWheelPivots.push(pivot);
    });

    return group;
}

// === 4 DŁUGIE, MALOWNICZE DROGI PRZEZ GÓRY ===
const mapConfigs = [
    {
        name: 'ALPY – SŁONECZNA PRZEŁĘCZ',
        sky: 0x6ab7ff, fog: 0xaad4ff, ground: 0x3b6e3f, rock: 0x6c757d, snow: true,
        road: 0x2c3038, barrier: 0xd9dce0, post: 0xe63946, tree: 0x1b4d2e,
        heightScale: 0.85, curveScale: 1.0
    },
    {
        name: 'KANION CZERWONYCH SKAŁ',
        sky: 0xe76f51, fog: 0xf4a261, ground: 0xb56542, rock: 0x8c3b23, snow: false,
        road: 0x2b2827, barrier: 0xf1faee, post: 0xffbe0b, tree: 0x606c38,
        heightScale: 0.65, curveScale: 1.2
    },
    {
        name: 'JAPOŃSKIE GÓRY NOCĄ',
        sky: 0x0b0f1f, fog: 0x171d38, ground: 0x101c18, rock: 0x23293a, snow: false,
        road: 0x191c26, barrier: 0x00e5ff, post: 0xff2a6d, tree: 0x0f2d22,
        heightScale: 0.95, curveScale: 1.1
    },
    {
        name: 'ZIMOWY SZCZYT',
        sky: 0xcfe2f3, fog: 0xdcebf7, ground: 0xeef5fb, rock: 0x7f8c9a, snow: true,
        road: 0x323842, barrier: 0xff7b00, post: 0xffffff, tree: 0x2d5a47,
        heightScale: 1.0, curveScale: 0.95
    }
];

function createMountainRoadTexture(baseHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#' + baseHex.toString(16).padStart(6, '0');
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 2000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(10, 0, 6, 256);
    ctx.fillRect(240, 0, 6, 256);

    ctx.fillStyle = 'rgba(255, 200, 40, 0.7)';
    ctx.fillRect(125, 20, 6, 90);
    ctx.fillRect(125, 140, 6, 90);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

function buildRibbonMesh(samples, leftOffset, rightOffset, yBottom, yTop, material, uvScale = 0.04) {
    const positions = [];
    const uvs = [];
    const indices = [];

    let distAcc = 0;
    for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (i > 0) {
            const prev = samples[i - 1];
            distAcc += Math.hypot(s.x - prev.x, s.z - prev.z);
        }

        const lx = s.x + s.perpX * leftOffset;
        const lz = s.z + s.perpZ * leftOffset;
        const rx = s.x + s.perpX * rightOffset;
        const rz = s.z + s.perpZ * rightOffset;

        positions.push(lx, s.y + yTop, lz);
        positions.push(rx, s.y + yTop, rz);

        const v = distAcc * uvScale;
        uvs.push(0, v);
        uvs.push(1, v);

        if (i < samples.length - 1) {
            const a = i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            indices.push(a, c, b);
            indices.push(b, c, d);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
}

function buildMountainMap(index) {
    scene.remove(worldGroup);
    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const cfg = mapConfigs[index];
    document.getElementById('track-name').textContent = cfg.name;
    scene.background = new THREE.Color(cfg.sky);
    scene.fog = new THREE.Fog(cfg.fog, 110, 680);

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(4500, 4500),
        new THREE.MeshStandardMaterial({ color: cfg.ground, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -35;
    ground.receiveShadow = true;
    worldGroup.add(ground);

    const SEGMENTS = 360;
    const STEP_Z = 9.0;
    const pts = [];

    for (let i = 0; i < SEGMENTS; i++) {
        const t = i / SEGMENTS;
        const z = i * STEP_Z;
        const x = (Math.sin(t * Math.PI * 5) * 110 + Math.sin(t * Math.PI * 10) * 35) * cfg.curveScale;
        const y = (Math.sin(t * Math.PI * 2.5) * 26 + t * 38) * cfg.heightScale;
        pts.push(new THREE.Vector3(x, y, z));
    }

    const roadCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    const SAMPLE_COUNT = 500;
    roadSamples = [];

    for (let i = 0; i < SAMPLE_COUNT; i++) {
        const t = i / (SAMPLE_COUNT - 1);
        const tNext = Math.min(1, (i + 1) / (SAMPLE_COUNT - 1));
        const p1 = roadCurve.getPointAt(t);
        const p2 = roadCurve.getPointAt(tNext);

        const dir = new THREE.Vector3().subVectors(p2, p1);
        const angle = Math.atan2(dir.x, dir.z);
        const flatDist = Math.hypot(dir.x, dir.z) || 0.001;
        const pitch = -Math.atan2(dir.y, flatDist);

        roadSamples.push({
            x: p1.x, y: p1.y, z: p1.z,
            angle, pitch,
            perpX: Math.cos(angle),
            perpZ: -Math.sin(angle)
        });
    }

    const roadMat = new THREE.MeshStandardMaterial({
        map: createMountainRoadTexture(cfg.road),
        roughness: 0.55,
        metalness: 0.12,
        side: THREE.DoubleSide
    });
    const barrierMat = new THREE.MeshStandardMaterial({
        color: cfg.barrier, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide
    });
    const postMat = new THREE.MeshStandardMaterial({ color: cfg.post, emissive: cfg.post, emissiveIntensity: 0.35 });
    const rockMat = new THREE.MeshStandardMaterial({ color: cfg.rock, roughness: 0.95, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.9, flatShading: true });

    worldGroup.add(buildRibbonMesh(roadSamples, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, -0.5, 0, roadMat, 0.035));
    worldGroup.add(buildRibbonMesh(roadSamples, -ROAD_HALF_WIDTH - 0.8, -ROAD_HALF_WIDTH, 0, 1.0, barrierMat, 0.05));
    worldGroup.add(buildRibbonMesh(roadSamples, ROAD_HALF_WIDTH, ROAD_HALF_WIDTH + 0.8, 0, 1.0, barrierMat, 0.05));

    const roadFullWidth = ROAD_HALF_WIDTH * 2;

    for (let i = 0; i < roadSamples.length; i++) {
        const s = roadSamples[i];

        if (i % 3 === 0) {
            [-1, 1].forEach(side => {
                const offset = side * (ROAD_HALF_WIDTH + 0.4);
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 0.35), postMat);
                post.position.set(s.x + s.perpX * offset, s.y + 0.7, s.z + s.perpZ * offset);
                worldGroup.add(post);
            });
        }

        if (i % 5 === 0) {
            [-1, 1].forEach(side => {
                const dist = ROAD_HALF_WIDTH + 36 + Math.random() * 90;
                const mx = s.x + s.perpX * dist * side;
                const mz = s.z + s.perpZ * dist * side;
                const mh = 40 + Math.random() * 115;
                const mr = 26 + Math.random() * 50;

                const mountain = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), rockMat);
                mountain.position.set(mx, s.y - 32 + mh / 2, mz);
                mountain.rotation.y = Math.random() * Math.PI;
                worldGroup.add(mountain);

                if (cfg.snow && mh > 78) {
                    const cap = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.38, mh * 0.36, 7), snowMat);
                    cap.position.set(mx, s.y - 32 + mh * 0.83, mz);
                    cap.rotation.y = mountain.rotation.y;
                    worldGroup.add(cap);
                }
            });
        }

        if (i % 4 === 0) {
            const side = i % 2 === 0 ? 1 : -1;
            const dist = ROAD_HALF_WIDTH + 10 + Math.random() * 18;
            const tx = s.x + s.perpX * dist * side;
            const tz = s.z + s.perpZ * dist * side;

            const trunk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.45, 0.75, 5, 6),
                new THREE.MeshLambertMaterial({ color: 0x4a3525 })
            );
            trunk.position.set(tx, s.y + 1.2, tz);
            worldGroup.add(trunk);

            const crown = new THREE.Mesh(
                new THREE.ConeGeometry(4.5, 14, 7),
                new THREE.MeshLambertMaterial({ color: cfg.tree })
            );
            crown.position.set(tx, s.y + 9.2, tz);
            worldGroup.add(crown);
        }
    }

    [0, roadSamples.length - 1].forEach(idx => {
        const s = roadSamples[idx];
        const gateMat = new THREE.MeshBasicMaterial({ color: idx === 0 ? 0xffffff : 0x00e5ff });
        [-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH].forEach(side => {
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.5, 1.1), gateMat);
            pylon.position.set(s.x + s.perpX * side, s.y + 4.25, s.z + s.perpZ * side);
            worldGroup.add(pylon);
        });
        const banner = new THREE.Mesh(new THREE.BoxGeometry(roadFullWidth + 2, 1.4, 1.2), gateMat);
        banner.position.set(s.x, s.y + 8.8, s.z);
        banner.rotation.y = s.angle;
        worldGroup.add(banner);
    });

    if (playerCar) scene.remove(playerCar);
    playerCar = buildDriftCar(selectedCar);
    scene.add(playerCar);

    resetCarToStart();
}

function resetCarToStart() {
    if (!roadSamples.length) return;
    const s = roadSamples[0];
    carState.x = s.x;
    carState.y = s.y;
    carState.z = s.z;
    carState.angle = s.angle;
    carState.velAngle = s.angle;
    carState.pitch = s.pitch;
    carState.speed = 0;
    carState.steer = 0;
    carState.nitro = 100;
    carState.driftScore = 0;
    carState.nearestIdx = 0;
}

function spawnSmoke(x, y, z) {
    const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 })
    );
    p.position.set(x, y + 0.45, z);
    scene.add(p);
    smokeParticles.push({ mesh: p, life: 25 });
}

// === OBSŁUGA MENU ===
document.querySelectorAll('#car-select .opt').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#car-select .opt').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedCar = Number(btn.dataset.car);
        if (playerCar) scene.remove(playerCar);
        playerCar = buildDriftCar(selectedCar);
        scene.add(playerCar);
        resetCarToStart();
    });
});

document.querySelectorAll('#track-select .opt').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#track-select .opt').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedTrack = Number(btn.dataset.track);
        buildMountainMap(selectedTrack);
    });
});

document.getElementById('start-btn').addEventListener('click', () => {
    buildMountainMap(selectedTrack);
    document.getElementById('menu').style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    gameActive = true;
});

document.getElementById('menu-btn').addEventListener('click', () => {
    gameActive = false;
    document.getElementById('hud').style.display = 'none';
    document.getElementById('menu').style.display = 'flex';
});

// === FIZYKA JAZDY PO GÓRACH ===
const speedNum = document.getElementById('speed-num');
const nitroBar = document.getElementById('nitro-bar');
const gearEl = document.getElementById('gear');
const driftEl = document.getElementById('drift-status');

function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

function animate() {
    requestAnimationFrame(animate);

    if (gameActive && playerCar && roadSamples.length > 0) {
        const spec = carModelsData[selectedCar];
        const up = keys['KeyW'] || keys['ArrowUp'];
        const down = keys['KeyS'] || keys['ArrowDown'];
        const left = keys['KeyA'] || keys['ArrowLeft'];
        const right = keys['KeyD'] || keys['ArrowRight'];
        const handbrake = keys['Space'];
        const boost = (keys['ShiftLeft'] || keys['ShiftRight']) && carState.nitro > 1;

        let accel = 0;
        if (up) accel = spec.accelRate;
        if (down) accel = -0.028;

        if (boost) {
            accel += spec.turboAccel;
            carState.nitro = Math.max(0, carState.nitro - 0.65);
            flames.forEach(f => { f.visible = true; f.scale.set(1.15, 0.9 + Math.random() * 0.9, 1.15); });
            if (underglowMat) underglowMat.opacity = 0.95;
        } else {
            carState.nitro = Math.min(100, carState.nitro + 0.24);
            flames.forEach(f => f.visible = false);
            if (underglowMat) underglowMat.opacity = 0.45 + Math.abs(carState.speed) * 0.25;
        }

        tailLightMat.color.setHex(down || handbrake ? 0xffffff : 0xff1e1e);

        carState.speed += accel;
        const maxSpd = boost ? carState.maxSpeed * spec.turboMult : carState.maxSpeed;
        carState.speed = Math.max(-0.5, Math.min(maxSpd, carState.speed));
        if (!up && !down && !boost) carState.speed *= 0.987;

        // Szybsza i precyzyjniejsza reakcja skrętu / "bajgla"
        const targetSteer = (left ? 0.46 : 0) - (right ? 0.46 : 0);
        carState.steer += (targetSteer - carState.steer) * 0.26;

        if (Math.abs(carState.speed) > 0.03) {
            const dirSign = carState.speed >= 0 ? 1 : -1;
            const turnRate = handbrake ? 0.046 : 0.032;
            if (left) carState.angle += turnRate * dirSign;
            if (right) carState.angle -= turnRate * dirSign;
        }

        const diff = normalizeAngle(carState.angle - carState.velAngle);
        const grip = handbrake ? spec.driftGrip : 0.86;
        carState.velAngle = normalizeAngle(carState.angle - diff * grip);

        carState.x += Math.sin(carState.velAngle) * carState.speed;
        carState.z += Math.cos(carState.velAngle) * carState.speed;

        let bestIdx = carState.nearestIdx;
        let bestDistSq = Infinity;
        const startScan = Math.max(0, carState.nearestIdx - 25);
        const endScan = Math.min(roadSamples.length - 1, carState.nearestIdx + 25);
        for (let i = startScan; i <= endScan; i++) {
            const s = roadSamples[i];
            const dx = carState.x - s.x;
            const dz = carState.z - s.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
                bestDistSq = dSq;
                bestIdx = i;
            }
        }
        carState.nearestIdx = bestIdx;

        let iA = bestIdx;
        let iB = Math.min(roadSamples.length - 1, bestIdx + 1);
        const sA = roadSamples[iA];
        const sB = roadSamples[iB];
        const segDX = sB.x - sA.x;
        const segDZ = sB.z - sA.z;
        const segLenSq = segDX * segDX + segDZ * segDZ || 1;
        let proj = ((carState.x - sA.x) * segDX + (carState.z - sA.z) * segDZ) / segLenSq;

        if (proj < 0 && bestIdx > 0) {
            iA = bestIdx - 1;
            iB = bestIdx;
            const pA = roadSamples[iA];
            const pB = roadSamples[iB];
            const dx2 = pB.x - pA.x;
            const dz2 = pB.z - pA.z;
            const len2 = dx2 * dx2 + dz2 * dz2 || 1;
            proj = Math.max(0, Math.min(1, ((carState.x - pA.x) * dx2 + (carState.z - pA.z) * dz2) / len2));
        } else {
            proj = Math.max(0, Math.min(1, proj));
        }

        const rA = roadSamples[iA];
        const rB = roadSamples[iB];
        carState.y = rA.y + (rB.y - rA.y) * proj;
        const exactPitch = rA.pitch + (rB.pitch - rA.pitch) * proj;
        carState.pitch += (exactPitch - carState.pitch) * 0.2;

        const curSample = roadSamples[bestIdx];
        const relX = carState.x - curSample.x;
        const relZ = carState.z - curSample.z;
        const lateralOffset = relX * curSample.perpX + relZ * curSample.perpZ;
        const maxLateral = ROAD_HALF_WIDTH - 1.4;
        if (Math.abs(lateralOffset) > maxLateral) {
            const clamped = Math.sign(lateralOffset) * maxLateral;
            carState.x = curSample.x + curSample.perpX * clamped;
            carState.z = curSample.z + curSample.perpZ * clamped;
            carState.speed *= 0.88;
        }

        const slipAngle = Math.abs(normalizeAngle(carState.angle - carState.velAngle));
        carState.isDrifting = (slipAngle > 0.22 && Math.abs(carState.speed) > 0.45);
        if (carState.isDrifting) {
            carState.driftScore += Math.round(slipAngle * Math.abs(carState.speed) * 40);
            driftEl.textContent = 'DRIFT +' + carState.driftScore;
            driftEl.classList.add('active');
            if (Math.random() < 0.65) {
                spawnSmoke(
                    carState.x - Math.sin(carState.angle) * 1.8,
                    carState.y,
                    carState.z - Math.cos(carState.angle) * 1.8
                );
            }
        } else {
            driftEl.classList.remove('active');
        }

        playerCar.position.set(carState.x, carState.y, carState.z);
        playerCar.rotation.order = 'YXZ';
        playerCar.rotation.y = carState.angle;
        playerCar.rotation.x = carState.pitch;
        playerCar.rotation.z = -carState.steer * 0.16 * Math.sign(carState.speed || 1);

        wheels.forEach(w => w.rotation.x += carState.speed * 0.72);
        frontWheelPivots.forEach(p => p.rotation.y = carState.steer);

        // Dynamiczne FOV na turbo + płynna kamera
        const targetFov = boost ? 74 : 65 + Math.abs(carState.speed) * 3;
        camera.fov += (targetFov - camera.fov) * 0.12;
        camera.updateProjectionMatrix();

        const camDist = 8.8 + Math.abs(carState.speed) * 1.6;
        const targetCamX = carState.x - Math.sin(carState.velAngle) * camDist;
        const targetCamY = carState.y + 3.8 + Math.abs(carState.speed) * 0.25;
        const targetCamZ = carState.z - Math.cos(carState.velAngle) * camDist;
        camera.position.lerp(new THREE.Vector3(targetCamX, targetCamY, targetCamZ), 0.15);
        camera.lookAt(carState.x, carState.y + 1.2, carState.z);

        const kmh = Math.round(Math.abs(carState.speed) * 120);
        speedNum.textContent = kmh;
        nitroBar.style.width = carState.nitro + '%';
        gearEl.textContent = carState.speed < -0.05 ? 'R' : (kmh === 0 ? 'N' : Math.min(6, Math.ceil(kmh / 32)));
    } else if (playerCar) {
        const t = Date.now() * 0.00055;
        camera.position.set(
            playerCar.position.x + Math.sin(t) * 9.5,
            playerCar.position.y + 3.6,
            playerCar.position.z + Math.cos(t) * 9.5
        );
        camera.lookAt(playerCar.position.x, playerCar.position.y + 0.9, playerCar.position.z);
    }

    for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const sp = smokeParticles[i];
        sp.life--;
        sp.mesh.position.y += 0.04;
        sp.mesh.scale.multiplyScalar(1.04);
        sp.mesh.material.opacity *= 0.94;
        if (sp.life <= 0) {
            scene.remove(sp.mesh);
            smokeParticles.splice(i, 1);
        }
    }

    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

buildMountainMap(0);
animate();