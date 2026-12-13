import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { PhysicsWorld } from './physics.js';
import { Player } from './player.js';
import { Level } from './level.js';
import { STAGES } from './stages.js';
import { loadHDR, preloadModels, pbr, MODELS } from './assets.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'pipo-adventure-save-v1';

class Game {
  constructor() {
    this.canvas = $('game');
    this.quality = localStorage.getItem('pipo-quality') || 'high';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1500);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.input = new Input(this.canvas);
    this.audio = new Audio();
    this.physics = new PhysicsWorld();
    this.fx = new FX(this.scene);
    this.player = new Player(this);
    this.scene.add(this.player.robot.root);
    this.clock = new THREE.Clock();
    this.state = 'title';
    this.time = 0;
    this.camYaw = 0; this.camPitch = 0.38; this.camDist = 7.5; this.camManualT = 0;
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3();
    this.shakeAmt = 0;
    this.save = JSON.parse(localStorage.getItem(SAVE_KEY) || '{"unlocked":1,"best":{}}');

    // sun
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    const sc = this.sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 220;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6b5a40, 0.25);
    this.scene.add(this.hemi);

    // blob shadow under the player (platforming aid)
    const bc = document.createElement('canvas'); bc.width = bc.height = 64;
    const bg = bc.getContext('2d'); const gr = bg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); bg.fillStyle = gr; bg.fillRect(0, 0, 64, 64);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.renderOrder = 2;
    this.scene.add(this.blob);

    this.setupComposer();
    addEventListener('resize', () => this.resize());
    this.resize();
    this.bindUI();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  setupComposer() {
    const q = this.quality;
    const pr = Math.min(devicePixelRatio, q === 'high' ? 2 : q === 'medium' ? 1.25 : 1);
    this.renderer.setPixelRatio(pr);
    this.sun.shadow.mapSize.set(q === 'low' ? 1024 : q === 'medium' ? 2048 : 4096, q === 'low' ? 1024 : q === 'medium' ? 2048 : 4096);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.35, 1.5);
    if (q !== 'low') this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    if (q !== 'low') this.composer.addPass(new SMAAPass());
    this.resize();
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    if (this.composer) this.composer.setSize(innerWidth, innerHeight);
  }

  // ---------------- UI ----------------
  bindUI() {
    this.renderStageSelect();
    document.querySelectorAll('.qbtn').forEach((b) => {
      b.classList.toggle('active', b.dataset.q === this.quality);
      b.onclick = () => { this.quality = b.dataset.q; localStorage.setItem('pipo-quality', this.quality); document.querySelectorAll('.qbtn').forEach((x) => x.classList.toggle('active', x === b)); this.setupComposer(); };
    });
    $('btn-resume').onclick = () => this.togglePause(false);
    $('btn-restart').onclick = () => { this.togglePause(false); this.respawn(false); };
    $('btn-quit').onclick = () => this.toTitle();
    $('btn-next').onclick = () => { const n = this.stageIdx + 1; if (n < STAGES.length) this.startStage(n); else this.toTitle(); };
    $('btn-title').onclick = () => this.toTitle();
  }

  renderStageSelect() {
    const box = $('stage-select'); box.innerHTML = '';
    STAGES.forEach((s, i) => {
      const locked = i + 1 > this.save.unlocked;
      const b = this.save.best[s.id];
      const el = document.createElement('button');
      el.className = 'stage-card' + (locked ? ' locked' : '');
      el.innerHTML = `<div class="num">STAGE ${s.id}</div><div class="name">${s.name}</div><div class="best">${locked ? '🔒 まえのステージをクリア' : b ? `ベスト ${fmt(b.time)}　⚙${b.gears}　◆${b.chips}/3` : s.en}</div>`;
      el.onclick = () => { if (!locked) { this.audio.ensure(); this.startStage(i); } };
      box.appendChild(el);
    });
  }

  toast(text, dur = 1.6) {
    const t = $('toast'); t.textContent = text; t.classList.add('show');
    clearTimeout(this._toastT); this._toastT = setTimeout(() => t.classList.remove('show'), dur * 1000);
  }

  updateHUD() {
    const h = $('hearts'); let html = '';
    for (let i = 0; i < this.player.maxHp; i++) html += `<div class="heart ${i < this.player.hp ? '' : 'empty'}"></div>`;
    if (h._last !== html) { h.innerHTML = html; h._last = html; }
    $('gears').textContent = this.gears;
    $('chips').textContent = `${this.chips.filter(Boolean).length} / ${this.level.totalChips}`;
    $('timer').textContent = fmt(this.stageTime);
  }

  // ---------------- stage lifecycle ----------------
  async startStage(i) {
    this.state = 'loading';
    $('title').classList.add('hidden'); $('clear').classList.add('hidden'); $('pause').classList.add('hidden');
    $('loading').classList.remove('hidden');
    $('loading-text').textContent = '読み込み中…';
    this.audio.stopBGM();
    const def = STAGES[i];
    this.stageIdx = i;
    // tear down previous
    if (this.level) { this.scene.remove(this.level.group); disposeGroup(this.level.group); }
    if (this.floor) { this.scene.remove(this.floor); this.floor = null; }
    if (this.snow) { this.scene.remove(this.snow); this.snow = null; }
    this.physics.clear(); this.fx.clear();
    try {
      const [hdr, models] = await Promise.all([loadHDR(def.hdri), preloadModels(Object.keys(MODELS))]);
      this.models = models;
      if (this.envMap && this.envMap !== this.roomEnv) this.envMap.dispose();
      if (this.bgTex) this.bgTex.dispose();
      this.envMap = this.pmrem.fromEquirectangular(hdr).texture;
      this.bgTex = hdr;
      this.scene.environment = this.envMap;
      this.scene.background = hdr;
      this.scene.backgroundBlurriness = def.env.bgBlur;
      this.scene.environmentIntensity = def.env.envI;
      this.scene.backgroundIntensity = 1;
    } catch (e) {
      console.error(e); $('loading-text').textContent = '素材の読み込みに失敗しました'; return;
    }
    const env = def.env;
    this.renderer.toneMappingExposure = env.exposure;
    this.sun.color.set(env.sunColor); this.sun.intensity = env.sunI;
    this.sunDir = new THREE.Vector3(...env.sun).normalize();
    this.scene.fog = new THREE.Fog(env.fog, env.fogNear, env.fogFar);

    this.level = new Level(this, def);
    def.build(this.level);
    if (def.backdrop) def.backdrop(this.level);
    this.scene.add(this.level.group);
    this.buildFloor(def);
    if (def.snow) this.buildSnow();

    this.gears = 0; this.chips = []; this.stageTime = 0;
    this.player.hp = this.player.maxHp; this.player.invuln = 0;
    this.checkpoint = { pos: this.level.spawn.clone(), yaw: this.level.spawnYaw };
    this.player.reset(this.level.spawn, Math.PI + this.level.spawnYaw);
    this.player.facing = Math.PI;
    this.camYaw = this.level.spawnYaw; this.camPitch = 0.38; this.camDist = 7.5;
    this.snapCamera();
    // warm up shaders
    this.renderer.compile(this.scene, this.camera);
    $('stage-name').textContent = `STAGE ${def.id}  ${def.name}`;
    $('loading').classList.add('hidden'); $('hud').classList.remove('hidden');
    this.state = 'play';
    this.audio.playBGM(def.bgm);
    this.toast(`STAGE ${def.id}　${def.name}`, 2.4);
    this.clock.getDelta();
  }

  buildFloor(def) {
    const f = def.floor;
    let mesh;
    if (f.type === 'water') {
      const mat = new THREE.MeshPhysicalMaterial({ color: f.color, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, normalMap: pbr('rock').normalMap.clone(), normalScale: new THREE.Vector2(0.15, 0.15) });
      mat.normalMap.repeat.set(60, 60);
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), mat);
      this.waterMat = mat;
    } else if (f.type === 'sand') {
      const m = pbr('sand', { tile: 6 }).clone();
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), m);
      const uv = mesh.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1600, uv.getY(i) * 1600);
      mesh.geometry.setAttribute('uv1', uv.clone());
      this.waterMat = null;
    } else {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(200,210,225,${Math.random() * 0.25})`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 40, 0, 7); g.fill(); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); t.colorSpace = THREE.SRGBColorSpace;
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: t, roughness: 1, color: 0xf4f7fb, transparent: true, opacity: 0.95 }));
      this.cloudTex = t; this.waterMat = null;
    }
    mesh.rotation.x = -Math.PI / 2; mesh.position.y = f.y; mesh.receiveShadow = true;
    this.floor = mesh; this.scene.add(mesh);
  }

  buildSnow() {
    const n = 2500; const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 30; pos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, map: this.fx.tex, transparent: true, depthWrite: false, opacity: 0.9 }));
    this.scene.add(this.snow);
  }

  setCheckpoint(pos, yaw) {
    this.checkpoint = { pos, yaw };
    this.audio.sfx('checkpoint');
    this.toast('チェックポイント！');
    if (this.player.hp < this.player.maxHp) this.player.hp = this.player.maxHp;
  }

  respawn(dmg = true) {
    if (dmg) this.player.hp -= 1;
    if (this.player.hp <= 0) { this.player.hp = this.player.maxHp; const lost = Math.min(this.gears, 10); this.gears -= lost; this.toast(lost ? `ダウン… ギア -${lost}` : 'ダウン…'); }
    this.player.reset(this.checkpoint.pos, this.checkpoint.yaw + Math.PI);
    this.player.facing = this.checkpoint.yaw + Math.PI;
    this.player.invuln = 1.2;
    this.camYaw = this.checkpoint.yaw;
    this.snapCamera();
  }

  collectGear(pos) {
    this.gears++; this.audio.sfx('gear'); this.fx.sparkle(pos, 5);
    if (this.gears % 50 === 0 && this.player.hp < this.player.maxHp) { this.player.hp++; this.audio.sfx('heart'); }
  }
  collectChip(idx, pos) {
    this.chips[idx] = true; this.audio.sfx('chip'); this.fx.sparkle(pos, 30, 0x7fe8ff); this.fx.ring(pos, 0x7fe8ff);
    this.player.robot.setExpression('happy', 1.5);
    this.toast(`パワーチップ ゲット！ (${this.chips.filter(Boolean).length}/${this.level.totalChips})`);
  }
  collectHeart(pos) {
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1); this.audio.sfx('heart'); this.fx.sparkle(pos, 12, 0xff6b8a);
    this.player.robot.setExpression('happy', 1);
  }

  reachGoal(pos) {
    this.state = 'clearing';
    this.clearT = 0;
    this.player.victory = true;
    this.player.robot.setExpression('happy', 10);
    this.audio.duckBGM(0.15);
    this.audio.sfx('clear');
    this.fx.ring(pos.clone().add(new THREE.Vector3(0, 1, 0)), 0x7fe8ff);
    const def = STAGES[this.stageIdx];
    const chips = this.chips.filter(Boolean).length;
    const prev = this.save.best[def.id];
    const rec = { time: prev ? Math.min(prev.time, this.stageTime) : this.stageTime, gears: Math.max(prev?.gears || 0, this.gears), chips: Math.max(prev?.chips || 0, chips) };
    this.save.best[def.id] = rec;
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(STAGES.length, this.stageIdx + 2));
    localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    $('clear-stats').innerHTML = `クリアタイム　${fmt(this.stageTime)}<br>ギア　${this.gears}<br>パワーチップ　${chips} / ${this.level.totalChips}`;
    $('btn-next').textContent = this.stageIdx + 1 < STAGES.length ? 'つぎのステージへ' : 'エンディング（タイトルへ）';
  }

  togglePause(force) {
    const p = force ?? this.state === 'play';
    if (p && this.state === 'play') { this.state = 'pause'; $('pause').classList.remove('hidden'); this.audio.duckBGM(0.12); this.audio.hover(false); }
    else if (!p && this.state === 'pause') { this.state = 'play'; $('pause').classList.add('hidden'); this.audio.duckBGM(0.45); this.clock.getDelta(); }
  }

  toTitle() {
    this.state = 'title';
    this.audio.stopBGM(); this.audio.hover(false);
    ['hud', 'pause', 'clear', 'loading'].forEach((id) => $(id).classList.add('hidden'));
    $('title').classList.remove('hidden');
    this.renderStageSelect();
  }

  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }

  // ---------------- camera ----------------
  pathYaw() {
    const path = this.level.path; const p = this.player.pos;
    if (path.length < 2) return this.camYaw;
    let best = 0, bd = Infinity;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      const ab = new THREE.Vector3().subVectors(b, a); ab.y = 0;
      const t = THREE.MathUtils.clamp(new THREE.Vector3().subVectors(p, a).setY(0).dot(ab) / ab.lengthSq(), 0, 1);
      const d = a.clone().addScaledVector(ab, t).setY(0).distanceTo(p.clone().setY(0));
      if (d < bd) { bd = d; best = i; }
    }
    const a = path[best], b = path[best + 1];
    return Math.atan2(-(b.x - a.x), -(b.z - a.z));
  }

  snapCamera() { this.updateCamera(0, { camX: 0, camY: 0, mouseDX: 0, mouseDY: 0, mx: 0, my: 0 }, true); }

  updateCamera(dt, inp, snap = false) {
    const manual = inp.camX || inp.camY || inp.mouseDX || inp.mouseDY;
    this.camYaw -= inp.camX * dt * 2.2 + inp.mouseDX * 0.005;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + inp.camY * dt * 1.5 + inp.mouseDY * 0.004, 0.05, 1.2);
    if (manual) this.camManualT = 2.5; else this.camManualT -= dt;
    if (!snap && this.camManualT <= 0 && this.state === 'play') {
      // ease toward the level's forward direction
      const target = this.pathYaw();
      let d = target - this.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.camYaw += d * Math.min(1, dt * 0.9);
    }
    const p = this.player.pos;
    const look = new THREE.Vector3(p.x, p.y + 1.0, p.z);
    // vertical follow: lag behind jumps for readability
    if (snap) this.camLook.copy(look);
    else {
      this.camLook.x += (look.x - this.camLook.x) * Math.min(1, dt * 10);
      this.camLook.z += (look.z - this.camLook.z) * Math.min(1, dt * 10);
      const groundedY = this.player.grounded || p.y < this.camLook.y - 1.5 || p.y > this.camLook.y + 3;
      if (groundedY) this.camLook.y += (look.y - this.camLook.y) * Math.min(1, dt * 5);
    }
    const dist = this.camDist;
    const off = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch)).multiplyScalar(dist);
    const want = this.camLook.clone().add(off);
    if (snap) this.camPos.copy(want); else this.camPos.lerp(want, Math.min(1, dt * 12));
    this.camera.position.copy(this.camPos);
    if (this.shakeAmt > 0) {
      this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * this.shakeAmt, (Math.random() - 0.5) * this.shakeAmt, 0));
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.5);
    }
    this.camera.lookAt(this.camLook);
  }

  // ---------------- main loop ----------------
  frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 30);
    const inp = this.input.poll();
    if (this.state === 'play' || this.state === 'clearing') {
      if (inp.pause && this.state === 'play') { this.togglePause(true); }
      else this.step(dt, inp);
    } else if (this.state === 'pause') {
      if (inp.pause) this.togglePause(false);
    } else if (this.state === 'title') {
      this.titleOrbit(dt);
    }
    if (this.state !== 'loading') this.composer.render();
  }

  titleOrbit(dt) {
    // simple idle scene behind the title: robot turning on a disk
    if (!this._titleInit) {
      this._titleInit = true;
      this.titleGroup = new THREE.Group();
      this.scene.add(this.titleGroup);
      this.scene.background = new THREE.Color(0x2a5ea8);
      if (!this.roomEnv) this.roomEnv = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.roomEnv; this.scene.fog = null; this.renderer.toneMappingExposure = 1;
      if (this.level) { this.scene.remove(this.level.group); }
      if (this.floor) { this.scene.remove(this.floor); this.floor = null; }
      if (this.snow) { this.scene.remove(this.snow); this.snow = null; }
      this.blob.visible = false; this.fx.clear();
      this.sun.position.set(5, 10, 6); this.sun.target.position.set(0, 0, 0);
      const disk = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.4, 48), new THREE.MeshPhysicalMaterial({ color: 0x6f86a8, roughness: 0.35, clearcoat: 1 }));
      disk.position.y = -0.2; disk.receiveShadow = true; this.titleGroup.add(disk);
      this.player.reset(new THREE.Vector3(0, 0, 0), 0);
    }
    this.time += dt;
    const r = this.player.robot;
    r.root.position.set(0, 0, 0);
    r.root.rotation.y = Math.sin(this.time * 0.6) * 0.6;
    r.update(dt, { speed: 0, grounded: true, vy: 0, hovering: false, attacking: false, hurt: false, invuln: 0, victory: Math.sin(this.time * 0.5) > 0.7 });
    this.camera.position.set(0, 0.9, 4.4); this.camera.lookAt(0, 0.15, 0);
  }

  step(dt, inp) {
    if (this.titleGroup) { this.scene.remove(this.titleGroup); this.titleGroup = null; this._titleInit = false; }
    this.time += dt;
    if (this.state === 'play') this.stageTime += dt;
    const pl = this.player;
    this.level.update(dt, this.time);
    pl.update(dt, inp, this.camYaw, this.physics);

    // punch breaks crates
    if (pl.attacking) {
      for (const e of this.level.entities) {
        if (e.hittable && e.alive && e.kind !== 'enemy' && e.pos && e.pos.distanceTo(new THREE.Vector3(pl.pos.x, pl.pos.y + 0.5, pl.pos.z)) < 1.5) e.hit();
      }
    }
    // fell off
    if (pl.pos.y < this.level.killY && this.state === 'play') { this.audio.sfx('fall'); this.respawn(true); }
    if (pl.hp <= 0 && this.state === 'play') this.respawn(false);

    // clear sequence
    if (this.state === 'clearing') {
      this.clearT += dt;
      if (this.clearT > 3 && $('clear').classList.contains('hidden')) { $('clear').classList.remove('hidden'); $('hud').classList.add('hidden'); }
      this.camYaw = Math.sin(this.clearT * 0.6) * 0.55; this.camManualT = 99;
      this.camDist += (5.5 - this.camDist) * Math.min(1, dt * 2); this.camPitch += (0.22 - this.camPitch) * Math.min(1, dt * 2);
      this.player.facing += (0 - this.player.facing) * Math.min(1, dt * 4);
    }

    this.updateCamera(dt, inp);
    // sun & shadow follow the player
    const c = pl.pos;
    this.sun.position.copy(c).addScaledVector(this.sunDir, 90);
    this.sun.target.position.copy(c);
    // blob shadow
    const gy = this.physics.groundBelow(c.x, c.z, c.y + 0.1, 0.0);
    if (gy > -Infinity && c.y - gy < 30) {
      this.blob.visible = true; this.blob.position.set(c.x, gy + 0.02, c.z);
      const s = THREE.MathUtils.clamp(0.9 - (c.y - gy) * 0.04, 0.35, 0.9); this.blob.scale.setScalar(s * 1.2);
      this.blob.material.opacity = THREE.MathUtils.clamp(1 - (c.y - gy) * 0.05, 0.3, 1);
    } else this.blob.visible = false;
    if (this.waterMat) this.waterMat.normalMap.offset.set(this.time * 0.01, this.time * 0.006);
    if (this.cloudTex) this.cloudTex.offset.x = this.time * 0.004;
    if (this.snow) {
      this.snow.position.set(c.x, c.y - 8, c.z);
      const a = this.snow.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 1.4; if (y < 0) y += 30; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(this.time + i) * dt * 0.3); }
      a.needsUpdate = true;
    }
    this.fx.update(dt);
    this.updateHUD();
  }
}

function fmt(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }

function disposeGroup(g) {
  // geometries/materials are shared with caches (models, gears); let GC handle the rest
}

window.game = new Game();
