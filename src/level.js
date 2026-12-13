import * as THREE from 'three';
import { Collider } from './physics.js';
import { pbr, worldBox, worldCylinder } from './assets.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- shared geometry / materials ----------
let SH = null;
function shared() {
  if (SH) return SH;
  const gearShape = new THREE.Shape();
  const teeth = 10, R = 0.34, r = 0.27;
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? R : r;
    if (i === 0) gearShape.moveTo(Math.cos(a0) * rad, Math.sin(a0) * rad);
    gearShape.lineTo(Math.cos(a0) * rad, Math.sin(a0) * rad);
    gearShape.lineTo(Math.cos(a1) * rad, Math.sin(a1) * rad);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.1, 0, Math.PI * 2, true); gearShape.holes.push(hole);
  const gearGeo = new THREE.ExtrudeGeometry(gearShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 });
  gearGeo.center();
  SH = {
    gearGeo,
    gold: new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: 0.22, emissive: 0x3a2400, emissiveIntensity: 0.4 }),
    chipGeo: new THREE.OctahedronGeometry(0.45, 0),
    chipMat: new THREE.MeshPhysicalMaterial({ color: 0x66e0ff, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.88, emissive: 0x1ea0ff, emissiveIntensity: 1.1, clearcoat: 1, iridescence: 0.6 }),
    ringMat: new THREE.MeshStandardMaterial({ color: 0xdde6ff, metalness: 1, roughness: 0.15 }),
    heartMat: new THREE.MeshPhysicalMaterial({ color: 0xff2d55, roughness: 0.2, clearcoat: 1, emissive: 0x550010, emissiveIntensity: 0.6 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xc8ced8, metalness: 1, roughness: 0.2 }),
    orange: new THREE.MeshPhysicalMaterial({ color: 0xff7a1a, roughness: 0.3, clearcoat: 1 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf2f4f8, roughness: 0.3, clearcoat: 1 }),
    glowBlue: new THREE.MeshStandardMaterial({ color: 0x0b1a2a, emissive: 0x29b6ff, emissiveIntensity: 2.2 }),
    glowRed: new THREE.MeshStandardMaterial({ color: 0x2a0b0b, emissive: 0xff2a1a, emissiveIntensity: 3 }),
    glowGreen: new THREE.MeshStandardMaterial({ color: 0x0b2a12, emissive: 0x3dff7a, emissiveIntensity: 2.4 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x23262d, metalness: 0.6, roughness: 0.4 }),
  };
  return SH;
}

function heartGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.3); s.bezierCurveTo(-0.05, -0.2, -0.38, -0.02, -0.38, 0.14); s.bezierCurveTo(-0.38, 0.32, -0.12, 0.38, 0, 0.2);
  s.bezierCurveTo(0.12, 0.38, 0.38, 0.32, 0.38, 0.14); s.bezierCurveTo(0.38, -0.02, 0.05, -0.2, 0, -0.3);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4 });
  g.center(); return g;
}

function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }

// ---------- Level ----------
export class Level {
  constructor(game, def) {
    this.game = game;
    this.def = def;
    this.group = new THREE.Group();
    this.physics = game.physics;
    this.entities = [];
    this.path = [];
    this.spawn = V(0, 0, 0); this.spawnYaw = 0;
    this.killY = -25;
    this.totalGears = 0;
    this.totalChips = 0;
    this.models = game.models;
    this.theme = def.theme;
    shared();
  }

  add(o) { this.group.add(o); return o; }
  addEntity(e) { this.entities.push(e); return e; }

  // --- terrain blocks: y is the TOP surface
  ground(x, y, z, w, d, opts = {}) {
    const h = opts.h ?? 12;
    const top = opts.top ?? this.theme.top, side = opts.side ?? this.theme.side;
    const geo = worldBox(w, h, d);
    const mats = [pbr(side), pbr(side), pbr(top, opts.topOpts), pbr(side), pbr(side), pbr(side)];
    const m = shadowed(new THREE.Mesh(geo, mats));
    m.position.set(x, y - h / 2, z);
    this.add(m);
    const c = this.physics.add(new Collider(V(x - w / 2, y - h, z - d / 2), V(x + w / 2, y, z + d / 2), { friction: opts.friction ?? 1 }));
    if (opts.decorate !== false && this.theme.decorate) this.theme.decorate(this, x, y, z, w, d, opts);
    return { mesh: m, collider: c };
  }

  // ice slab (stage 3)
  ice(x, y, z, w, d, h = 0.6) {
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xa9dcf5, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.92, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x0b2a3a, emissiveIntensity: 0.6 });
    const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
    m.position.set(x, y - h / 2, z); this.add(m);
    this.physics.add(new Collider(V(x - w / 2, y - h, z - d / 2), V(x + w / 2, y, z + d / 2), { friction: 0.15 }));
  }

  block(x, y, z, w, h, d, mat = 'wood') {
    const m = shadowed(new THREE.Mesh(worldBox(w, h, d), pbr(mat)));
    m.position.set(x, y + h / 2, z); this.add(m);
    this.physics.add(new Collider(V(x - w / 2, y, z - d / 2), V(x + w / 2, y + h, z + d / 2)));
    return m;
  }

  pillar(x, y, z, r, h, mat) {
    const m = shadowed(new THREE.Mesh(worldCylinder(r, h), pbr(mat || this.theme.side)));
    m.position.set(x, y - h / 2, z); this.add(m);
    const s = r * 0.85;
    this.physics.add(new Collider(V(x - s, y - h, z - s), V(x + s, y, z + s)));
    if (this.theme.capDecorate) this.theme.capDecorate(this, x, y, z, r);
  }

  platform(x, y, z, w, d, opts = {}) {
    const t = opts.thick ?? 0.5;
    const mat = opts.mat ?? 'wood';
    const m = shadowed(new THREE.Mesh(worldBox(w, t, d), pbr(mat)));
    m.position.set(x, y - t / 2, z); this.add(m);
    this.physics.add(new Collider(V(x - w / 2, y - t, z - d / 2), V(x + w / 2, y, z + d / 2)));
    return m;
  }

  movingPlatform(a, b, w, d, period = 4, phase = 0) {
    const S = shared();
    const t = 0.45;
    const g = new THREE.Group();
    const top = shadowed(new THREE.Mesh(worldBox(w, t, d), pbr('metal')));
    top.position.y = -t / 2; g.add(top);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), S.glowBlue); strip.position.y = -t + 0.06; g.add(strip);
    for (const sx of [-1, 1]) {
      const jet = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.3, 16), S.chrome)); jet.position.set(sx * (w / 2 - 0.4), -t - 0.15, 0); g.add(jet);
    }
    this.add(g);
    const half = V(w / 2, t / 2, d / 2);
    const col = this.physics.add(new Collider(V(0, 0, 0), V(0, 0, 0)));
    const A = V(...a), B = V(...b);
    const ent = {
      update: (dt, time) => {
        const k = 0.5 - 0.5 * Math.cos(((time / period) + phase) * Math.PI * 2);
        const p = A.clone().lerp(B, k);
        g.position.copy(p);
        col.setCenter(V(p.x, p.y - t / 2, p.z), half);
      },
    };
    ent.update(0, 0); col.delta.set(0, 0, 0);
    return this.addEntity(ent);
  }

  fallingPlatform(x, y, z, w = 2.4, d = 2.4) {
    const t = 0.4;
    const m = shadowed(new THREE.Mesh(worldBox(w, t, d), pbr(this.theme.fallMat || 'wood', { tint: 0xffe0b0 })));
    this.add(m);
    const half = V(w / 2, t / 2, d / 2);
    const home = V(x, y - t / 2, z);
    const col = this.physics.add(new Collider(V(0, 0, 0), V(0, 0, 0)));
    const ent = { state: 'idle', timer: 0, vy: 0, pos: home.clone() };
    col.owner = ent;
    ent.onStand = () => { if (ent.state === 'idle') { ent.state = 'shake'; ent.timer = 0.55; this.game.audio.sfx('crumble'); } };
    ent.update = (dt) => {
      if (ent.state === 'shake') {
        ent.timer -= dt;
        m.position.set(home.x + (Math.random() - 0.5) * 0.08, home.y, home.z + (Math.random() - 0.5) * 0.08);
        if (ent.timer <= 0) { ent.state = 'fall'; ent.vy = 0; }
        col.setCenter(home, half); col.delta.set(0, 0, 0);
        return;
      }
      if (ent.state === 'fall') {
        ent.vy -= 22 * dt; ent.pos.y += ent.vy * dt;
        m.position.copy(ent.pos);
        col.setCenter(ent.pos, half);
        if (ent.pos.y < home.y - 3) col.enabled = false;
        if (ent.pos.y < home.y - 40) { ent.state = 'gone'; ent.timer = 2.5; m.visible = false; }
        return;
      }
      if (ent.state === 'gone') {
        ent.timer -= dt;
        if (ent.timer <= 0) { ent.state = 'idle'; ent.pos.copy(home); m.visible = true; col.enabled = true; this.game.fx.sparkle(home, 10, 0xffffff); }
      }
      m.position.copy(home); col.setCenter(home, half); col.delta.set(0, 0, 0);
    };
    ent.update(0);
    return this.addEntity(ent);
  }

  blinkPlatform(x, y, z, w, d, on = 2.2, off = 1.6, offset = 0) {
    const S = shared();
    const t = 0.35;
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, roughness: 0.1, emissive: 0x1aa8ff, emissiveIntensity: 1.2, transparent: true, clearcoat: 1 });
    const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, t, d), mat));
    m.position.set(x, y - t / 2, z); this.add(m);
    const col = this.physics.add(new Collider(V(x - w / 2, y - t, z - d / 2), V(x + w / 2, y, z + d / 2)));
    return this.addEntity({
      update: (dt, time) => {
        const cyc = on + off; const p = ((time + offset) % cyc + cyc) % cyc;
        const solid = p < on;
        col.enabled = solid;
        const warn = solid && p > on - 0.7;
        mat.opacity = solid ? (warn ? (Math.floor(p * 12) % 2 ? 0.35 : 0.95) : 0.95) : 0.12;
        mat.emissiveIntensity = solid ? 1.2 : 0.2;
      },
    });
  }

  bouncePad(x, y, z) {
    const S = shared();
    const g = new THREE.Group(); g.position.set(x, y, z); this.add(g);
    const base = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.25, 32), S.chrome)); base.position.y = 0.125; g.add(base);
    const spring = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 10, 32), S.dark)); spring.rotation.x = Math.PI / 2; spring.position.y = 0.32; g.add(spring);
    const top = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.16, 32), S.orange)); top.position.y = 0.45; g.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 40), S.glowGreen); ring.rotation.x = Math.PI / 2; ring.position.y = 0.54; g.add(ring);
    const ent = { k: 0 };
    const col = this.physics.add(new Collider(V(x - 0.75, y, z - 0.75), V(x + 0.75, y + 0.53, z + 0.75), { kind: 'bounce', owner: ent }));
    ent.onBounce = () => { ent.k = 1; this.game.fx.ring(V(x, y + 0.6, z), 0x7dff9e); };
    ent.update = (dt) => { ent.k = Math.max(0, ent.k - dt * 4); top.position.y = 0.45 + Math.sin(ent.k * Math.PI) * 0.25; };
    return this.addEntity(ent);
  }

  // --- collectibles
  gear(x, y, z) {
    const S = shared();
    const m = shadowed(new THREE.Mesh(S.gearGeo, S.gold)); m.position.set(x, y + 0.6, z); this.add(m);
    this.totalGears++;
    const ent = {
      kind: 'gear', pos: m.position, alive: true, spin: Math.random() * 6,
      update: (dt) => {
        if (!ent.alive) {
          if (ent.fly != null) { ent.fly += dt; m.position.y += dt * 8; m.scale.setScalar(Math.max(0, 1 - ent.fly * 4)); if (ent.fly > 0.25) { m.visible = false; ent.fly = null; } }
          return;
        }
        ent.spin += dt * 3; m.rotation.y = ent.spin;
        const p = this.game.player.pos;
        const dx = p.x - m.position.x, dy = p.y + 0.5 - m.position.y, dz = p.z - m.position.z;
        if (dx * dx + dy * dy + dz * dz < 0.9) {
          ent.alive = false; ent.fly = 0; this.game.collectGear(m.position);
        }
      },
    };
    return this.addEntity(ent);
  }
  gearLine(a, b, n) { for (let i = 0; i < n; i++) { const k = n === 1 ? 0 : i / (n - 1); this.gear(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); } }
  gearArc(a, b, n, h = 2) { for (let i = 0; i < n; i++) { const k = i / (n - 1); this.gear(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * h, a[2] + (b[2] - a[2]) * k); } }
  gearRing(x, y, z, r, n) { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; this.gear(x + Math.cos(a) * r, y, z + Math.sin(a) * r); } }

  /** Floating gear that drops out of a crate/enemy and can be picked up. */
  dropGears(pos, n) {
    const S = shared();
    for (let i = 0; i < n; i++) {
      const m = shadowed(new THREE.Mesh(S.gearGeo, S.gold)); m.position.copy(pos).add(V(0, 0.6, 0)); this.add(m);
      const a = Math.random() * Math.PI * 2;
      const vel = V(Math.cos(a) * 3, 7 + Math.random() * 3, Math.sin(a) * 3);
      const ent = { alive: true, t: 0 };
      ent.update = (dt) => {
        if (!ent.alive) return;
        ent.t += dt;
        vel.y -= 25 * dt;
        m.position.addScaledVector(vel, dt);
        const gy = this.physics.groundBelow(m.position.x, m.position.z, m.position.y + 0.3) + 0.35;
        if (m.position.y < gy && vel.y < 0) { m.position.y = gy; vel.y *= -0.4; vel.x *= 0.6; vel.z *= 0.6; }
        m.rotation.y += dt * 6;
        const p = this.game.player.pos;
        const d = m.position.distanceTo(V(p.x, p.y + 0.5, p.z));
        if (ent.t > 0.25 && d < 1.2) { ent.alive = false; m.visible = false; this.game.collectGear(m.position); }
        if (ent.t > 10 || m.position.y < this.killY) { ent.alive = false; m.visible = false; }
        else if (ent.t > 7) m.visible = Math.floor(ent.t * 10) % 2 === 0;
      };
      this.addEntity(ent);
    }
  }

  chip(x, y, z) {
    const S = shared();
    const g = new THREE.Group(); g.position.set(x, y + 1.1, z); this.add(g);
    const c = shadowed(new THREE.Mesh(S.chipGeo, S.chipMat)); c.scale.set(0.9, 1.3, 0.9); g.add(c);
    const ring = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 10, 48), S.ringMat)); g.add(ring);
    const light = new THREE.PointLight(0x3cc8ff, 6, 6, 2); g.add(light);
    const idx = this.totalChips++;
    const ent = {
      alive: true, t: Math.random() * 5,
      update: (dt) => {
        if (!ent.alive) return;
        ent.t += dt;
        c.rotation.y += dt * 1.5; ring.rotation.x = ent.t * 1.2; ring.rotation.y = ent.t * 0.7;
        g.position.y = y + 1.1 + Math.sin(ent.t * 2) * 0.15;
        const p = this.game.player.pos;
        if (g.position.distanceTo(V(p.x, p.y + 0.5, p.z)) < 1.2) {
          ent.alive = false; g.visible = false; this.game.collectChip(idx, g.position.clone());
        }
      },
    };
    return this.addEntity(ent);
  }

  heart(x, y, z) {
    const S = shared();
    if (!SH.heartGeo) SH.heartGeo = heartGeo();
    const m = shadowed(new THREE.Mesh(SH.heartGeo, S.heartMat)); m.position.set(x, y + 0.8, z); this.add(m);
    const ent = { alive: true, t: 0, update: (dt) => {
      if (!ent.alive) return;
      ent.t += dt; m.rotation.y += dt * 2; m.position.y = y + 0.8 + Math.sin(ent.t * 3) * 0.1;
      const p = this.game.player.pos;
      if (m.position.distanceTo(V(p.x, p.y + 0.5, p.z)) < 1.0) { ent.alive = false; m.visible = false; this.game.collectHeart(m.position); }
    } };
    return this.addEntity(ent);
  }

  crate(x, y, z, gears = 5) {
    const src = this.models.crate;
    const g = src.clone(); g.position.set(x, y, z); g.rotation.y = Math.random() * 0.4 - 0.2;
    // crate model is ~1.17 x 0.46 x 0.53 -> scale to ~1 m cube-ish
    g.scale.set(0.95, 2.1, 1.9); this.add(g);
    const col = this.physics.add(new Collider(V(x - 0.55, y, z - 0.5), V(x + 0.55, y + 0.97, z + 0.5)));
    const ent = { alive: true, hittable: true, pos: V(x, y + 0.5, z) };
    ent.hit = () => {
      if (!ent.alive) return; ent.alive = false; g.visible = false; col.enabled = false;
      this.game.audio.sfx('crate'); this.game.fx.burst(ent.pos, 16, 0x9a6b3c); this.game.fx.puff(ent.pos, 8, 0xd9c8a8);
      this.dropGears(ent.pos, gears);
    };
    ent.update = () => {};
    return this.addEntity(ent);
  }

  // --- enemies
  enemy(type, x, y, z, opts = {}) {
    const S = shared();
    const g = new THREE.Group(); g.position.set(x, y, z); this.add(g);
    const body = new THREE.Group(); g.add(body);
    let radius = 0.55, height = 1.0, stompable = true, fly = false;
    const col = { purple: 0x8a4dff, red: 0xff3b30, yellow: 0xffc400 };
    const plastic = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
    const eye = (parent, px, py, pz, s = 1) => {
      const w = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 20, 14), S.white)); w.position.set(px, py, pz); parent.add(w);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 14, 10), new THREE.MeshBasicMaterial({ color: 0x111111 })); pu.position.set(0, 0, 0.12 * s); w.add(pu);
      return w;
    };
    if (type === 'roller') {
      const b = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), plastic(col.purple))); b.position.y = 0.6; b.scale.y = 0.9; body.add(b);
      eye(body, 0, 0.75, 0.42, 1.4);
      const wheel = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.09, 10, 24), S.dark)); wheel.position.y = 0.15; wheel.rotation.y = Math.PI / 2; body.add(wheel);
      for (const sx of [-1, 1]) { const a = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 10), S.orange)); a.position.set(sx * 0.3, 1.1, 0); a.rotation.z = -sx * 0.4; body.add(a); }
    } else if (type === 'spiky') {
      stompable = false; radius = 0.65;
      const b = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), plastic(col.red))); b.position.y = 0.25; body.add(b);
      const base = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 0.25, 32), S.dark)); base.position.y = 0.125; body.add(base);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, el = i === 0 ? 0 : 0.7;
        const sp = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.38, 10), S.chrome));
        const dir = i === 0 ? V(0, 1, 0) : V(Math.cos(a) * Math.sin(el), Math.cos(el), Math.sin(a) * Math.sin(el));
        sp.position.copy(dir.clone().multiplyScalar(0.62)).add(V(0, 0.25, 0));
        sp.quaternion.setFromUnitVectors(V(0, 1, 0), dir); body.add(sp);
      }
      eye(body, -0.2, 0.45, 0.5, 0.9); eye(body, 0.2, 0.45, 0.5, 0.9);
    } else if (type === 'drone') {
      fly = true; radius = 0.6;
      const b = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 20), plastic(col.yellow))); b.scale.set(1, 0.7, 1); body.add(b);
      const band = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 10, 32), S.dark)); band.rotation.x = Math.PI / 2; body.add(band);
      eye(body, 0, 0, 0.4, 1.2);
      const prop = new THREE.Group(); prop.position.y = 0.45; body.add(prop);
      for (let i = 0; i < 2; i++) { const bl = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.12), S.dark)); bl.rotation.y = i * Math.PI / 2; prop.add(bl); }
      const mast = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2), S.chrome)); mast.position.y = 0.35; body.add(mast);
      body.userData.prop = prop;
    }
    const A = V(x, y, z), B = opts.to ? V(...opts.to) : A.clone();
    const speed = opts.speed ?? 2;
    const ent = { kind: 'enemy', type, alive: true, pos: g.position, stompable, radius, t: Math.random() * 5, dir: 1, k: 0, hittable: true, squash: 0 };
    const len = A.distanceTo(B);
    ent.hit = (fromStomp) => {
      if (!ent.alive) return;
      ent.alive = false; ent.dying = 0.35;
      this.game.audio.sfx(fromStomp ? 'stomp' : 'hit');
      this.game.fx.burst(g.position.clone().add(V(0, 0.5, 0)), 14, 0xffffff);
      this.game.fx.sparkle(g.position.clone().add(V(0, 0.6, 0)), 12, 0xffe066);
      this.dropGears(g.position.clone(), 3);
    };
    ent.update = (dt) => {
      ent.t += dt;
      if (!ent.alive) {
        if (ent.dying > 0) { ent.dying -= dt; body.scale.set(1 + (0.35 - ent.dying) * 2, Math.max(0.05, ent.dying * 2.8), 1 + (0.35 - ent.dying) * 2); if (ent.dying <= 0) g.visible = false; }
        return;
      }
      const p = this.game.player.pos;
      // movement
      if (len > 0.01) {
        ent.k += (speed / len) * dt * ent.dir;
        if (ent.k > 1) { ent.k = 1; ent.dir = -1; } if (ent.k < 0) { ent.k = 0; ent.dir = 1; }
        const target = A.clone().lerp(B, ent.k);
        const mv = target.clone().sub(g.position); mv.y = 0;
        g.position.x = target.x; g.position.z = target.z;
        if (mv.lengthSq() > 1e-6) body.rotation.y = Math.atan2(mv.x, mv.z);
      } else {
        // face player when idle
        const fx = p.x - g.position.x, fz = p.z - g.position.z;
        body.rotation.y += (Math.atan2(fx, fz) - body.rotation.y) * Math.min(1, dt * 3);
      }
      if (fly) { g.position.y = A.y + Math.sin(ent.t * 2.5) * 0.4; body.userData.prop.rotation.y += dt * 30; }
      else { body.position.y = Math.abs(Math.sin(ent.t * 8)) * 0.06; }
      // interaction
      const cy = g.position.y + (fly ? 0 : 0.5);
      const dx = p.x - g.position.x, dz = p.z - g.position.z;
      const horiz = Math.hypot(dx, dz);
      const pl = this.game.player;
      if (pl.attacking && horiz < radius + 0.75 && Math.abs(p.y + 0.5 - cy) < 1.2) { ent.hit(false); return; }
      if (horiz < radius + 0.3 && p.y < cy + 0.7 && p.y + pl.h > cy - 0.5) {
        if (stompable && pl.vel.y < 0 && p.y > cy + 0.05) { ent.hit(true); pl.bounce(10.5); return; }
        pl.hurt(g.position);
      }
    };
    return this.addEntity(ent);
  }

  spinner(x, y, z, length = 4, speed = 1.4, h = 0.6) {
    const S = shared();
    const g = new THREE.Group(); g.position.set(x, y, z); this.add(g);
    const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, h + 0.3, 20), S.chrome)); post.position.y = (h + 0.3) / 2; g.add(post);
    const cap = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), S.orange)); cap.position.y = h + 0.3; g.add(cap);
    const arm = new THREE.Group(); arm.position.y = h; g.add(arm);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, length * 2, 16), S.glowRed); beam.rotation.z = Math.PI / 2; arm.add(beam);
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, length * 2, 16), new THREE.MeshBasicMaterial({ color: 0xff5533, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); sheath.rotation.z = Math.PI / 2; arm.add(sheath);
    this.physics.add(new Collider(V(x - 0.25, y, z - 0.25), V(x + 0.25, y + h + 0.5, z + 0.25)));
    const ent = { a: Math.random() * 6 };
    ent.update = (dt) => {
      ent.a += dt * speed; arm.rotation.y = ent.a;
      const p = this.game.player.pos;
      if (p.y > y + h + 0.25 || p.y + 1.0 < y + h - 0.2) return;
      const dir = V(Math.cos(ent.a), 0, -Math.sin(ent.a));
      const rel = V(p.x - x, 0, p.z - z);
      const along = THREE.MathUtils.clamp(rel.dot(dir), -length, length);
      const closest = dir.multiplyScalar(along);
      if (rel.distanceTo(closest) < 0.45) this.game.player.hurt(V(x, p.y, z).add(closest));
    };
    return this.addEntity(ent);
  }

  /** Rolling hazard ball travelling a → b repeatedly. */
  roller(a, b, r = 1.1, period = 4, offset = 0, mat = 'rock') {
    const m = shadowed(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), pbr(mat))); this.add(m);
    const A = V(...a), B = V(...b); const dist = A.distanceTo(B);
    const ent = { t: offset };
    ent.update = (dt) => {
      ent.t += dt;
      const k = ((ent.t / period) % 1 + 1) % 1;
      m.position.copy(A).lerp(B, k); m.position.y += r;
      const s = k < 0.08 ? k / 0.08 : k > 0.92 ? (1 - k) / 0.08 : 1; m.scale.setScalar(Math.max(0.01, s));
      const ax = V().subVectors(B, A).normalize();
      m.rotation.set(0, 0, 0); m.rotateOnWorldAxis(V(ax.z, 0, -ax.x).normalize(), (k * dist) / r);
      const p = this.game.player.pos;
      if (s > 0.5 && m.position.distanceTo(V(p.x, p.y + 0.5, p.z)) < r + 0.45) this.game.player.hurt(m.position);
    };
    return this.addEntity(ent);
  }

  checkpoint(x, y, z, yaw) {
    const S = shared();
    const g = new THREE.Group(); g.position.set(x, y, z); this.add(g);
    const base = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.2, 24), S.chrome)); base.position.y = 0.1; g.add(base);
    const pole = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 12), S.white)); pole.position.y = 1.2; g.add(pole);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x331111, emissive: 0xff3b30, emissiveIntensity: 1.5 });
    const lamp = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 16), lampMat)); lamp.position.y = 2.4; g.add(lamp);
    const flag = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55, 8, 2), new THREE.MeshPhysicalMaterial({ color: 0xff3b30, side: THREE.DoubleSide, roughness: 0.6, sheen: 1 }))); flag.position.set(0.5, 1.95, 0); g.add(flag);
    const light = new THREE.PointLight(0xff3b30, 2, 5, 2); light.position.y = 2.4; g.add(light);
    const ent = { on: false, t: 0, pos: V(x, y, z), yaw };
    ent.update = (dt) => {
      ent.t += dt;
      const fp = flag.geometry.attributes.position;
      for (let i = 0; i < fp.count; i++) { const px = fp.getX(i) + 0.45; fp.setZ(i, Math.sin(ent.t * 6 + px * 5) * 0.08 * px); }
      fp.needsUpdate = true;
      if (ent.on) return;
      const p = this.game.player.pos;
      if (Math.hypot(p.x - x, p.z - z) < 1.6 && Math.abs(p.y - y) < 2.5) {
        ent.on = true;
        lampMat.emissive.set(0x3dff7a); light.color.set(0x3dff7a); flag.material.color.set(0x3dff7a);
        this.game.setCheckpoint(ent.pos.clone().add(V(0, 0.1, 1.5)), yaw);
        this.game.fx.ring(ent.pos.clone().add(V(0, 1, 0)), 0x7dff9e);
      }
    };
    return this.addEntity(ent);
  }

  goal(x, y, z) {
    const S = shared();
    const g = new THREE.Group(); g.position.set(x, y, z); this.add(g);
    const pad = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.4, 48), S.chrome)); pad.position.y = 0.15; pad.scale.y = 0.75; g.add(pad);
    const ringOuter = shadowed(new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.22, 20, 64), S.white)); ringOuter.position.y = 2.8; g.add(ringOuter);
    const lights = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.08, 10, 64), S.glowBlue); lights.position.set(0, 2.8, 0.18); g.add(lights);
    const portalMat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vUv; uniform float t;
        void main(){ vec2 p=vUv-.5; float r=length(p)*2.; float a=atan(p.y,p.x);
          float sw=sin(a*5.+r*12.-t*4.)*.5+.5; float edge=smoothstep(1.,.85,r);
          vec3 c=mix(vec3(.1,.5,1.),vec3(.6,1.,1.),sw)*(1.4-r*.6);
          gl_FragColor=vec4(c*.55, edge*(.45+.3*sw)); }`,
    });
    const disk = new THREE.Mesh(new THREE.CircleGeometry(2.05, 64), portalMat); disk.position.y = 2.8; g.add(disk);
    const light = new THREE.PointLight(0x55ccff, 25, 14, 2); light.position.y = 2.8; g.add(light);
    this.physics.add(new Collider(V(x - 2.4, y - 0.01, z - 2.4), V(x + 2.4, y + 0.3, z + 2.4)));
    const ent = { done: false };
    ent.update = (dt, time) => {
      portalMat.uniforms.t.value = time;
      ringOuter.rotation.z = time * 0.2;
      if (ent.done) return;
      const p = this.game.player.pos;
      if (Math.hypot(p.x - x, p.z - z) < 1.8 && p.y < y + 4.5 && p.y > y - 0.5) { ent.done = true; this.game.reachGoal(V(x, y + 0.3, z)); }
    };
    return this.addEntity(ent);
  }

  // --- decoration from photoreal CC0 models
  deco(key, x, y, z, scale = 1, rotY = 0, tint) {
    const src = this.models[key];
    if (!src) return null;
    const o = src.clone();
    o.position.set(x, y, z); o.scale.setScalar(scale); o.rotation.y = rotY;
    this.add(o);
    return o;
  }

  sign(x, y, z, text, yaw = 0) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 256);
    g.fillStyle = '#fff6df'; g.strokeStyle = 'rgba(40,20,5,.85)'; g.lineWidth = 10; g.font = 'bold 62px "Yu Gothic UI", "Hiragino Maru Gothic ProN", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n'); lines.forEach((l, i) => { const yy = 128 + (i - (lines.length - 1) / 2) * 80; g.strokeText(l, 256, yy); g.fillText(l, 256, yy); });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = yaw; this.add(grp);
    const board = shadowed(new THREE.Mesh(worldBox(2.2, 1.1, 0.1), pbr('wood')));
    board.position.y = 1.5; grp.add(board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.95), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, transparent: true }));
    face.position.set(0, 1.5, 0.056); face.receiveShadow = true; grp.add(face);
    for (const sx of [-0.8, 0.8]) { const p = shadowed(new THREE.Mesh(worldBox(0.12, 1.2, 0.12), pbr('wood'))); p.position.set(sx, 0.6, -0.08); grp.add(p); }
  }

  pathPoint(x, y, z) { this.path.push(V(x, y, z)); }

  update(dt, time) { for (const e of this.entities) e.update(dt, time); }

  hittables() { return this.entities.filter((e) => e.hittable && e.alive && e.pos && e.kind !== 'enemy'); }
}
