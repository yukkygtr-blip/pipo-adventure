import * as THREE from 'three';

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function noShadowCast(o) { o.traverse((m) => { if (m.isMesh) m.castShadow = false; }); return o; }

function makeDecorator(kind) {
  const R = rng(kind.length * 977 + 13);
  return (L, x, y, z, w, d, opts) => {
    if (opts.bare) return;
    const area = w * d;
    const n = Math.min(20, Math.floor(area / (kind === 'meadow' ? 13 : 22)));
    for (let i = 0; i < n; i++) {
      // keep plants near the edges so the play space stays readable
      let px, pz;
      const edge = R() < 0.75;
      if (edge) {
        const side = Math.floor(R() * 4);
        const t = R();
        if (side === 0) { px = x - w / 2 + 0.6 + R() * 1.2; pz = z - d / 2 + t * d; }
        else if (side === 1) { px = x + w / 2 - 0.6 - R() * 1.2; pz = z - d / 2 + t * d; }
        else if (side === 2) { pz = z - d / 2 + 0.6 + R() * 1.2; px = x - w / 2 + t * w; }
        else { pz = z + d / 2 - 0.6 - R() * 1.2; px = x - w / 2 + t * w; }
      } else { px = x - w / 2 + 1 + R() * (w - 2); pz = z - d / 2 + 1 + R() * (d - 2); }
      const r = R();
      if (kind === 'meadow') {
        if (r < 0.45) noShadowCast(L.deco('fern', px, y, pz, 0.45 + R() * 0.35, R() * 6));
        else if (r < 0.8) noShadowCast(L.deco('flower', px, y, pz, 0.7 + R() * 0.5, R() * 6));
        else L.deco('shrub', px, y, pz, 1.1 + R() * 0.6, R() * 6);
      } else if (kind === 'canyon') {
        if (r < 0.35) L.deco('quiver', px, y, pz, 1.1 + R() * 0.8, R() * 6);
        else if (r < 0.6) noShadowCast(L.deco('shrub', px, y, pz, 0.9 + R() * 0.5, R() * 6));
        else if (r < 0.75) L.deco('stump', px, y - 0.05, pz, 0.6 + R() * 0.3, R() * 6);
      } else if (kind === 'snow') {
        if (r < 0.25) L.deco('stump', px, y - 0.05, pz, 0.6 + R() * 0.4, R() * 6);
        else if (r < 0.45) noShadowCast(L.deco('fern', px, y, pz, 0.35, R() * 6));
      }
    }
    // rock faces hugging the cliff edges break up the boxy silhouette
    if (w * d > 60 && !opts.noRocks) {
      const k = Math.floor(R() * 2) + 1;
      for (let i = 0; i < k; i++) {
        const sx = R() < 0.5 ? -1 : 1;
        const key = R() < 0.5 ? 'rockFace1' : 'rockFace2';
        const s = 0.55 + R() * 0.35;
        L.deco(key, x + sx * (w / 2 + 0.6), y - 3.2 * s - 0.6, z - d / 2 + R() * d, s, R() * 6);
      }
    }
  };
}

// giant scanned rock faces as distant mesas / sea stacks along the course
function backdrop(L, floorY, smin, smax, tint, seed) {
  const R = rng(seed);
  for (let i = 0; i < 26; i++) {
    const z = 40 - i * 12 - R() * 8;
    const side = i % 2 ? 1 : -1;
    const x = side * (45 + R() * 60) + (i > 13 ? 10 : 0);
    const s = smin + R() * (smax - smin);
    const o = L.deco(R() < 0.5 ? 'rockFace1' : 'rockFace2', x, floorY - s * 0.6, z, s, R() * 6);
    if (o) o.traverse((m) => { if (m.isMesh) { m.castShadow = false; if (tint !== 0xffffff) { m.material = m.material.clone(); m.material.color.set(tint); } } });
  }
}

export const STAGES = [
  {
    id: 1, name: 'ひだまり草原', en: 'SUNNY MEADOW', hdri: 'meadow', bgm: 1,
    env: { exposure: 1.0, sun: [40, 60, 25], sunColor: 0xfff1d6, sunI: 3.2, fog: 0xbdd6e8, fogNear: 120, fogFar: 420, bgBlur: 0.0, envI: 1.0 },
    floor: { type: 'water', y: -9, color: 0x2a7aa6 },
    theme: { top: 'grass', side: 'rock', fallMat: 'wood', decorate: makeDecorator('meadow') },
    backdrop: (L) => backdrop(L, -12, 2.5, 4.5, 0xffffff, 7),
    build: buildStage1,
  },
  {
    id: 2, name: 'あさやけ峡谷', en: 'SUNRISE CANYON', hdri: 'sunrise', bgm: 2,
    env: { exposure: 0.95, sun: [-50, 28, -40], sunColor: 0xffc890, sunI: 3.6, fog: 0xd9a88a, fogNear: 70, fogFar: 320, bgBlur: 0.0, envI: 1.0 },
    floor: { type: 'sand', y: -70 },
    theme: { top: 'sand', side: 'rock', fallMat: 'wood', decorate: makeDecorator('canyon') },
    backdrop: (L) => backdrop(L, -70, 14, 24, 0xe0a982, 21),
    build: buildStage2,
  },
  {
    id: 3, name: 'ゆきやまの頂', en: 'SNOWY PEAK', hdri: 'snow', bgm: 3,
    env: { exposure: 0.9, sun: [30, 45, -60], sunColor: 0xeaf2ff, sunI: 2.8, fog: 0xdfe7f0, fogNear: 80, fogFar: 320, bgBlur: 0.0, envI: 1.1 },
    floor: { type: 'cloud', y: -45 },
    theme: { top: 'snow', side: 'rock', fallMat: 'wood', decorate: makeDecorator('snow') },
    backdrop: (L) => backdrop(L, -48, 10, 18, 0xffffff, 33),
    build: buildStage3,
    snow: true,
  },
];

// ======================= STAGE 1 : SUNNY MEADOW =======================
function buildStage1(L) {
  L.spawn.set(0, 0, 6); L.spawnYaw = 0; L.killY = -8;
  L.pathPoint(0, 0, 8);
  // 1. start island
  L.ground(0, 0, -2, 18, 26);
  L.sign(-4, 0, 4, 'ようこそ！\nPIPOの冒険', 0.3);
  L.gearLine([0, 0, 2], [0, 0, -8], 5);
  L.crate(5, 0, -4, 5); L.crate(5, 0.97, -4, 3);
  L.crate(-5, 0, -9, 5);
  L.heart(-6, 0, -12);
  L.enemy('roller', -2, 0, -11, { to: [3, 0, -11], speed: 1.6 });
  // 2. hop over small gaps
  L.pathPoint(0, 0, -15);
  L.platform(0, 0, -19, 4, 4, { mat: 'wood' });
  L.gearArc([0, 0, -15], [0, 0, -19], 3, 1.5);
  L.platform(0, 0.6, -25, 4, 4, { mat: 'wood' });
  L.gearArc([0, 0.6, -21], [0, 0.6, -25], 3, 1.5);
  L.platform(0, 1.2, -31, 4, 4, { mat: 'wood' });
  // 3. second island with stepping stones to chip 1
  L.ground(0, 1.2, -44, 20, 20);
  L.enemy('roller', -5, 1.2, -40, { to: [5, 1.2, -40], speed: 2 });
  L.enemy('roller', 5, 1.2, -48, { to: [-5, 1.2, -48], speed: 2.2 });
  L.gearRing(0, 1.2, -44, 3, 8);
  L.pillar(-12, 2.4, -38, 1.3, 14);
  L.pillar(-15, 3.8, -42, 1.3, 15);
  L.pillar(-18, 5.4, -46, 1.3, 16);
  L.gearLine([-12, 2.4, -38], [-18, 5.4, -46], 4);
  L.chip(-18, 5.4, -46);
  L.checkpoint(4, 1.2, -51, 0);
  L.pathPoint(0, 1.2, -52);
  // 4. moving platforms across a wide gap
  L.sign(-3, 1.2, -52, 'うごく床に\nのってわたろう', 0.2);
  L.movingPlatform([0, 1.2, -60], [0, 1.2, -60], 3.5, 3.5, 4);
  L.movingPlatform([-6, 1.2, -67], [6, 1.2, -67], 3.5, 3.5, 4.5);
  L.movingPlatform([6, 1.2, -75], [-6, 1.2, -75], 3.5, 3.5, 4.5);
  L.gearLine([-4, 2.2, -71], [4, 2.2, -71], 4);
  L.platform(0, 1.2, -82, 4, 4, { mat: 'wood' });
  L.pathPoint(0, 1.2, -84);
  // 5. island with spiky enemy, bounce pad to high ledge
  L.ground(0, 1.2, -95, 18, 18);
  L.sign(5, 1.2, -88, 'トゲトゲは\nパンチでたおせ！', -0.3);
  L.enemy('spiky', 0, 1.2, -96, { to: [0, 1.2, -100], speed: 1 });
  L.crate(-5, 1.2, -92, 5); L.crate(-6.2, 1.2, -92, 5); L.crate(-5.6, 2.17, -92, 6);
  L.bouncePad(6, 1.2, -100);
  L.ground(11, 7.5, -100, 6, 6, { h: 20 });
  L.heart(11, 7.5, -100);
  L.gearLine([11, 7.5, -98], [11, 7.5, -102], 3);
  L.gearLine([6, 3.5, -100], [6, 6.5, -100], 3);
  // 6. hover gap
  L.sign(-4, 1.2, -102, 'ジャンプ中に\n長押しでホバー！', 0.2);
  L.gearArc([0, 1.5, -104], [0, 1.5, -112], 5, 2.5);
  L.ground(0, 1.5, -121, 14, 16);
  L.enemy('drone', 0, 3.2, -122, { to: [0, 3.2, -126], speed: 1.2 });
  L.checkpoint(-4, 1.5, -126, 0);
  L.pathPoint(0, 1.5, -128);
  // 7. falling platforms
  L.fallingPlatform(0, 1.5, -133); L.gear(0, 1.5, -133);
  L.fallingPlatform(2.5, 2.0, -137.5); L.gear(2.5, 2.0, -137.5);
  L.fallingPlatform(0, 2.5, -142); L.gear(0, 2.5, -142);
  L.fallingPlatform(-2.5, 3.0, -146.5); L.gear(-2.5, 3.0, -146.5);
  L.fallingPlatform(0, 3.5, -151); L.gear(0, 3.5, -151);
  // 8. big arena: spinner and enemies
  L.ground(0, 3.5, -166, 26, 24);
  L.pathPoint(0, 3.5, -158);
  L.spinner(0, 3.5, -166, 5, 1.3);
  L.gearRing(0, 3.5, -166, 7, 12);
  L.enemy('roller', -9, 3.5, -158, { to: [-9, 3.5, -174], speed: 2.4 });
  L.enemy('roller', 9, 3.5, -174, { to: [9, 3.5, -158], speed: 2.4 });
  L.enemy('drone', -5, 5.5, -172, { to: [5, 5.5, -172], speed: 2 });
  L.crate(10, 3.5, -176, 8); L.heart(-10, 3.5, -176);
  L.checkpoint(0, 3.5, -176, 0);
  // 9. side path to chip 2 (to the right)
  L.platform(17, 3.5, -170, 3, 3, { mat: 'wood' });
  L.movingPlatform([22, 3.5, -170], [30, 3.5, -170], 3, 3, 5);
  L.ground(37, 3.5, -170, 7, 7);
  L.enemy('spiky', 37, 3.5, -170);
  L.chip(38, 3.5, -172);
  // 10. rising steps
  L.pathPoint(0, 3.5, -180);
  L.pillar(0, 4.5, -183, 1.6, 16);
  L.pillar(3, 5.8, -187.5, 1.6, 17);
  L.pillar(0, 7.1, -192, 1.6, 18);
  L.pillar(-3, 8.4, -196.5, 1.6, 19);
  L.gearLine([0, 4.5, -183], [-3, 8.4, -196.5], 4);
  L.blinkPlatform(0, 8.4, -201.5, 3, 3, 2.4, 1.4, 0);
  L.blinkPlatform(0, 8.4, -206.5, 3, 3, 2.4, 1.4, 1.2);
  // 11. final field: rolling boulders
  L.ground(0, 8.4, -225, 22, 32);
  L.pathPoint(0, 8.4, -212);
  L.sign(-6, 8.4, -212, 'ころがる岩に\nちゅうい！', 0.3);
  L.roller([-11, 8.4, -218], [11, 8.4, -218], 1.1, 3.2, 0);
  L.roller([11, 8.4, -224], [-11, 8.4, -224], 1.1, 3.6, 1.5);
  L.roller([-11, 8.4, -230], [11, 8.4, -230], 1.1, 3.0, 0.7);
  L.gearLine([0, 8.4, -215], [0, 8.4, -233], 7);
  // chip 3 atop rock tower reached with bounce pad
  L.bouncePad(-8, 8.4, -236);
  L.ground(-8, 14.5, -242, 5, 5, { h: 24, bare: true });
  L.chip(-8, 14.5, -242);
  L.crate(7, 8.4, -236, 8);
  L.pathPoint(0, 8.4, -240);
  L.goal(0, 8.4, -240);
}

// ======================= STAGE 2 : SUNRISE CANYON =======================
function buildStage2(L) {
  L.spawn.set(0, 0, 6); L.spawnYaw = 0; L.killY = -14;
  L.pathPoint(0, 0, 8);
  L.ground(0, 0, 0, 16, 20, { h: 100 });
  L.sign(-4, 0, 6, 'あさやけ峡谷\nスタート！', 0.3);
  L.gearLine([0, 0, 3], [0, 0, -7], 5);
  L.enemy('roller', -4, 0, -5, { to: [4, 0, -5], speed: 2 });
  L.crate(5, 0, -7, 5);
  // 1. narrow rock bridge with boulders rolling along it
  L.pathPoint(0, 0, -10);
  L.ground(0, 0, -26, 4, 32, { h: 100, noRocks: true });
  L.roller([0, 0, -42], [0, 0, -10], 1.0, 4.5, 0, 'rock');
  L.gearLine([0, 0, -14], [0, 0, -38], 8);
  // escape nooks on the bridge sides
  L.platform(3.6, 0, -20, 3, 3, { mat: 'wood' });
  L.platform(-3.6, 0, -32, 3, 3, { mat: 'wood' });
  L.heart(-3.6, 0, -32);
  L.ground(0, 0, -50, 16, 16, { h: 100 });
  L.checkpoint(5, 0, -46, 0);
  L.enemy('spiky', -3, 0, -52, { to: [3, 0, -52], speed: 1.4 });
  L.pathPoint(0, 0, -56);
  // 2. pillar hopping across a chasm, with chip 1 detour on lower pillar
  L.pillar(0, 0.5, -63, 1.4, 100);
  L.pillar(-3, 1.2, -68, 1.3, 100);
  L.pillar(0, 1.9, -73, 1.3, 100);
  L.pillar(3, 2.6, -78, 1.3, 100);
  L.pillar(0, 3.3, -83, 1.4, 100);
  L.gearLine([0, 1.5, -63], [0, 4.3, -83], 5);
  L.pillar(-9, -2.5, -75, 1.5, 100);
  L.chip(-9, -2.5, -75);
  L.pillar(-6, -1, -71, 1.1, 100);
  // 3. moving platform chain with drones
  L.ground(0, 3.3, -93, 12, 12, { h: 100 });
  L.crate(-3, 3.3, -96, 6); L.crate(3, 3.3, -96, 6);
  L.pathPoint(0, 3.3, -98);
  L.movingPlatform([0, 3.3, -103], [0, 3.3, -113], 3.4, 3.4, 5);
  L.enemy('drone', 0, 6.5, -110, { to: [0, 4.6, -110], speed: 0.8 });
  L.movingPlatform([-2, 3.3, -120], [-2, 7.3, -120], 3.4, 3.4, 4);
  L.movingPlatform([4, 7.3, -126], [12, 7.3, -126], 3.4, 3.4, 5);
  L.gearArc([-2, 7.8, -120], [4, 7.8, -126], 4, 1.5);
  L.ground(18, 7.3, -128, 10, 12, { h: 100 });
  L.checkpoint(18, 7.3, -124, 0);
  L.pathPoint(18, 7.3, -128);
  L.enemy('roller', 15, 7.3, -132, { to: [21, 7.3, -132], speed: 2.4 });
  // 4. blink platforms heading left (west -> camera turns)
  L.blinkPlatform(18, 7.3, -138, 3, 3, 2.2, 1.6, 0);
  L.blinkPlatform(18, 7.3, -143, 3, 3, 2.2, 1.6, 1.0);
  L.blinkPlatform(18, 7.3, -148, 3, 3, 2.2, 1.6, 2.0);
  L.blinkPlatform(18, 7.3, -153, 3, 3, 2.2, 1.6, 3.0);
  L.gearLine([18, 7.3, -138], [18, 7.3, -153], 4);
  L.ground(18, 7.3, -164, 14, 14, { h: 100 });
  L.pathPoint(18, 7.3, -164);
  L.spinner(18, 7.3, -164, 4.5, 1.6);
  L.enemy('drone', 14, 9, -168, { to: [22, 9, -168], speed: 2 });
  L.heart(23, 7.3, -169);
  // chip 2: hover far out to a lone mesa
  L.gearArc([25, 7.3, -160], [31, 7.3, -160], 4, 2);
  L.ground(35, 6.5, -160, 5, 5, { h: 100, noRocks: true });
  L.chip(35, 6.5, -161);
  L.bouncePad(35.5, 6.5, -158.8);
  // 5. falling plank bridge
  L.pathPoint(18, 7.3, -172);
  for (let i = 0; i < 6; i++) { L.fallingPlatform(18 + (i % 2 ? 1.5 : -1.5), 7.3, -175 - i * 4); L.gear(18 + (i % 2 ? 1.5 : -1.5), 7.3, -175 - i * 4); }
  L.ground(18, 7.3, -206, 18, 18, { h: 100 });
  L.checkpoint(14, 7.3, -199, 0);
  L.enemy('spiky', 18, 7.3, -206, { to: [22, 7.3, -210], speed: 1.2 });
  L.enemy('roller', 12, 7.3, -210, { to: [12, 7.3, -202], speed: 2 });
  L.crate(24, 7.3, -212, 8); L.crate(24, 8.27, -212, 4);
  L.pathPoint(18, 7.3, -212);
  // 6. canyon climb: bounce pads and ledges up
  L.bouncePad(18, 7.3, -213);
  L.ground(18, 13.5, -222, 8, 6, { h: 100 });
  L.gearLine([18, 9, -214], [18, 12.5, -218], 3);
  L.enemy('drone', 18, 15.5, -222, { to: [14, 15.5, -222], speed: 1 });
  L.movingPlatform([18, 13.5, -228], [18, 19, -228], 3, 3, 4);
  L.ground(18, 19, -236, 10, 8, { h: 100 });
  L.heart(21, 19, -238);
  // 7. last stretch: rollers + goal
  L.ground(18, 19, -256, 14, 26, { h: 100 });
  L.pathPoint(18, 19, -244);
  L.roller([11, 19, -248], [25, 19, -248], 1.0, 2.8, 0);
  L.roller([25, 19, -255], [11, 19, -255], 1.0, 2.6, 1.0);
  L.enemy('spiky', 18, 19, -252);
  L.chip(12, 19, -262);
  L.gearLine([18, 19, -246], [18, 19, -258], 5);
  L.pathPoint(18, 19, -264);
  L.goal(18, 19, -264);
}

// ======================= STAGE 3 : SNOWY PEAK =======================
function buildStage3(L) {
  L.spawn.set(0, 0, 6); L.spawnYaw = 0; L.killY = -14;
  L.pathPoint(0, 0, 8);
  L.ground(0, 0, 0, 18, 22, { h: 100 });
  L.sign(-4.5, 0, 6, 'こおりは\nすべるよ！', 0.3);
  L.gearLine([0, 0, 4], [0, 0, -6], 5);
  L.enemy('roller', -4, 0, -6, { to: [4, 0, -6], speed: 2 });
  // 1. ice sheet field
  L.pathPoint(0, 0, -12);
  L.ice(0, 0, -20, 10, 14);
  L.ground(0, -0.6, -20, 10, 14, { h: 99.4, bare: true, noRocks: true, decorate: false });
  L.enemy('roller', -3, 0, -16, { to: [3, 0, -24], speed: 2.5 });
  L.gearRing(0, 0, -20, 3, 8);
  L.ground(0, 0, -34, 14, 14, { h: 100 });
  L.crate(-4, 0, -37, 6); L.heart(5, 0, -38);
  L.checkpoint(4, 0, -30, 0);
  // 2. ice floes over the void (slippery small platforms)
  L.pathPoint(0, 0, -42);
  L.ice(0, 0, -45, 3, 3, 0.8); L.ice(-3, 0.5, -50, 3, 3, 0.8); L.ice(0, 1, -55, 3, 3, 0.8); L.ice(3, 1.5, -60, 3, 3, 0.8);
  L.gearLine([0, 0.5, -45], [3, 2, -60], 4);
  L.ground(0, 1.5, -70, 14, 12, { h: 100 });
  L.spinner(0, 1.5, -70, 4.5, 1.8);
  L.enemy('drone', -4, 3.5, -74, { to: [4, 3.5, -74], speed: 2 });
  // chip 1 behind spinner on a ledge
  L.ground(-10, 4, -74, 4, 4, { h: 100, noRocks: true });
  L.bouncePad(-5, 1.5, -66);
  L.chip(-10, 4, -74);
  // 3. snowball avalanche lane
  L.pathPoint(0, 1.5, -78);
  L.ground(0, 1.5, -95, 12, 32, { h: 100 });
  L.sign(4, 1.5, -80, 'ゆきだまが\nころがってくる！', -0.3);
  L.roller([-3, 1.5, -110], [-3, 1.5, -82], 1.3, 3.5, 0, 'snow');
  L.roller([3, 1.5, -110], [3, 1.5, -82], 1.3, 3.5, 1.75, 'snow');
  L.roller([0, 1.5, -110], [0, 1.5, -82], 0.9, 2.6, 0.9, 'snow');
  L.gearLine([-5, 1.5, -84], [-5, 1.5, -108], 6);
  L.crate(5, 1.5, -100, 6);
  L.ground(0, 1.5, -118, 14, 10, { h: 100 });
  L.checkpoint(0, 1.5, -116, 0);
  L.heart(5, 1.5, -120);
  // 4. blink + moving platforms
  L.pathPoint(0, 1.5, -122);
  L.blinkPlatform(0, 1.5, -127, 3, 3, 2.0, 1.5, 0);
  L.blinkPlatform(-4, 2.5, -131, 3, 3, 2.0, 1.5, 0.8);
  L.blinkPlatform(0, 3.5, -135, 3, 3, 2.0, 1.5, 1.6);
  L.blinkPlatform(4, 4.5, -139, 3, 3, 2.0, 1.5, 2.4);
  L.gearLine([0, 1.5, -127], [4, 4.5, -139], 4);
  L.movingPlatform([4, 4.5, -145], [-6, 4.5, -145], 3.4, 3.4, 5);
  L.movingPlatform([-6, 4.5, -151], [-6, 4.5, -160], 3.4, 3.4, 4.5);
  L.enemy('drone', -6, 7, -155, { to: [-6, 5.7, -155], speed: 0.8 });
  L.ground(-6, 4.5, -170, 14, 12, { h: 100 });
  L.enemy('spiky', -6, 4.5, -170, { to: [-2, 4.5, -170], speed: 1.4 });
  L.enemy('roller', -10, 4.5, -166, { to: [-10, 4.5, -174], speed: 2 });
  L.crate(-1, 4.5, -175, 8);
  L.checkpoint(-10, 4.5, -175, 0);
  // chip 2: secret hover path to the left
  L.gearArc([-14, 4.5, -170], [-18, 4.5, -170], 4, 2);
  L.ice(-21, 4.5, -170, 4, 4, 1);
  L.enemy('spiky', -21, 4.5, -169.5);
  L.chip(-21.5, 4.5, -171.3);
  // 5. the climb: pillars and bounce pads up the peak
  L.pathPoint(-6, 4.5, -178);
  L.pillar(-6, 6, -181, 1.5, 100);
  L.pillar(-2, 7.5, -185, 1.5, 100);
  L.pillar(-6, 9, -189, 1.5, 100);
  L.pillar(-10, 10.5, -193, 1.5, 100);
  L.gearLine([-6, 6, -181], [-10, 10.5, -193], 4);
  L.ground(-6, 10.5, -202, 12, 10, { h: 100 });
  L.spinner(-6, 10.5, -202, 4, -2.0);
  L.heart(-11, 10.5, -205);
  L.bouncePad(-2, 10.5, -206);
  L.ground(-2, 16.5, -214, 6, 6, { h: 100 });
  L.gearLine([-2, 13, -207], [-2, 16, -211], 3);
  L.fallingPlatform(-2, 16.5, -220); L.fallingPlatform(1, 17.1, -224); L.fallingPlatform(-2, 17.7, -228);
  // 6. summit plateau
  L.ground(-2, 17.7, -244, 20, 26, { h: 100 });
  L.pathPoint(-2, 17.7, -236);
  L.checkpoint(-8, 17.7, -234, 0);
  L.roller([-11, 17.7, -242], [7, 17.7, -242], 1.2, 3.0, 0, 'snow');
  L.roller([7, 17.7, -248], [-11, 17.7, -248], 1.2, 3.2, 1.2, 'snow');
  L.enemy('drone', -2, 20, -252, { to: [-8, 20, -252], speed: 2 });
  L.enemy('spiky', 3, 17.7, -238, { to: [3, 17.7, -233], speed: 1.2 });
  L.gearLine([-2, 17.7, -236], [-2, 17.7, -252], 6);
  L.chip(6, 17.7, -254);
  L.crate(-9, 17.7, -254, 10);
  L.pathPoint(-2, 17.7, -256);
  L.goal(-2, 17.7, -256);
}
