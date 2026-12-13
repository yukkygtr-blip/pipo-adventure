import * as THREE from 'three';

function softTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Pooled sprite particles: dust puffs, sparkles, thruster flames, debris.
export class FX {
  constructor(scene) {
    this.scene = scene;
    this.tex = softTex();
    this.pool = [];
    this.live = [];
    for (let i = 0; i < 260; i++) {
      const add = new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false });
      const s = new THREE.Sprite(add); s.visible = false; scene.add(s);
      this.pool.push(s);
    }
  }
  spawn(pos, vel, life, size, color, additive = false, grav = 0, grow = 1) {
    const s = this.pool.pop(); if (!s) return;
    s.visible = true; s.position.copy(pos);
    s.material.color.set(color);
    s.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.material.opacity = 1;
    s.scale.setScalar(size);
    this.live.push({ s, vel: vel.clone(), life, max: life, size, grav, grow });
  }
  puff(pos, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * 2, 0.6 + Math.random(), Math.sin(a) * 2);
      this.spawn(pos.clone().add(new THREE.Vector3(0, 0.1, 0)), v, 0.5 + Math.random() * 0.3, 0.35, color, false, 0, 2.2);
    }
  }
  sparkle(pos, n, color = 0xffe680) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 6, (Math.random() - 0.5) * 6);
      this.spawn(pos, v, 0.6 + Math.random() * 0.4, 0.25, color, true, 9, 0.2);
    }
  }
  burst(pos, n, color) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 7, (Math.random() - 0.5) * 9);
      this.spawn(pos, v, 0.7 + Math.random() * 0.5, 0.3, color, false, 16, 0.5);
    }
  }
  thruster(pos) {
    const p = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.25, -0.05, (Math.random() - 0.5) * 0.25));
    this.spawn(p, new THREE.Vector3(0, -4 - Math.random() * 2, 0), 0.25, 0.25, 0x66e6ff, true, 0, 0.3);
  }
  ring(pos, color) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.spawn(pos, new THREE.Vector3(Math.cos(a) * 5, 1, Math.sin(a) * 5), 0.6, 0.3, color, true, 0, 0.4);
    }
  }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; this.pool.push(p.s); this.live.splice(i, 1); continue; }
      p.vel.y -= p.grav * dt;
      p.vel.multiplyScalar(Math.exp(-2 * dt));
      p.s.position.addScaledVector(p.vel, dt);
      const k = p.life / p.max;
      p.s.material.opacity = k;
      p.s.scale.setScalar(p.size * (1 + (1 - k) * (p.grow - 1)));
    }
  }
  clear() { for (const p of this.live) { p.s.visible = false; this.pool.push(p.s); } this.live.length = 0; }
}
