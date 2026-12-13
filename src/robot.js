import * as THREE from 'three';

// PIPO: an original, round, toy-like robot built from primitives with glossy clear-coated plastic.
const shell = () => new THREE.MeshPhysicalMaterial({ color: 0xd9dee6, roughness: 0.32, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08 });
const accent = () => new THREE.MeshPhysicalMaterial({ color: 0xff8a1f, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
const blue = () => new THREE.MeshPhysicalMaterial({ color: 0x2d6cff, roughness: 0.25, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
const visorMat = () => new THREE.MeshPhysicalMaterial({ color: 0x05070c, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.0, reflectivity: 1 });
const chrome = () => new THREE.MeshStandardMaterial({ color: 0xbfc6d0, roughness: 0.18, metalness: 1 });

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

function eyeShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'happy') { // ^ shape
    s.moveTo(-0.055, -0.01); s.quadraticCurveTo(0, 0.09, 0.055, -0.01); s.lineTo(0.035, -0.025); s.quadraticCurveTo(0, 0.045, -0.035, -0.025); s.closePath();
  } else if (kind === 'hurt') { // x-ish squint
    s.moveTo(-0.06, 0.012); s.lineTo(0.06, 0.012); s.lineTo(0.06, -0.012); s.lineTo(-0.06, -0.012); s.closePath();
  } else { // rounded capsule
    const w = 0.042, h = 0.07, r = 0.042;
    s.moveTo(-w, -h + r); s.lineTo(-w, h - r); s.absarc(0, h - r, w, Math.PI, 0, true); s.lineTo(w, -h + r); s.absarc(0, -h + r, w, 0, Math.PI, true);
  }
  return new THREE.ShapeGeometry(s, 12);
}

export class Robot {
  constructor() {
    this.root = new THREE.Group(); // positioned at feet
    this.body = new THREE.Group(); // bob/squash
    this.root.add(this.body);
    const S = shell(), A = accent(), B = blue(), C = chrome();
    this.mats = { S, A, B };

    // Legs
    this.legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(side * 0.12, 0.3, 0); this.body.add(hip);
      mesh(new THREE.CapsuleGeometry(0.055, 0.12, 6, 12), C, hip, 0, -0.1, 0);
      const boot = mesh(new THREE.SphereGeometry(0.11, 24, 16), B, hip, 0, -0.22, 0.03);
      boot.scale.set(1, 0.72, 1.35);
      const sole = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.05, 16), C, hip, 0, -0.28, 0.0);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.rotation.x = Math.PI; flame.position.set(0, -0.45, 0); flame.visible = false; hip.add(flame);
      this.legs.push({ hip, flame, sole });
    }
    // Torso
    this.torso = new THREE.Group(); this.torso.position.y = 0.42; this.body.add(this.torso);
    const chest = mesh(new THREE.SphereGeometry(0.2, 32, 24), S, this.torso, 0, 0, 0); chest.scale.set(1, 0.9, 0.85);
    const belt = mesh(new THREE.TorusGeometry(0.185, 0.025, 12, 40), B, this.torso, 0, -0.06, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.85, 1);
    const panel = mesh(new THREE.CircleGeometry(0.07, 32), new THREE.MeshStandardMaterial({ color: 0x0a0f18, emissive: 0x00c8ff, emissiveIntensity: 1.6, roughness: 0.3 }), this.torso, 0, 0.03, 0.172);
    this.chestLight = panel;
    // Backpack thruster
    const pack = mesh(new THREE.CapsuleGeometry(0.07, 0.12, 8, 16), A, this.torso, 0, 0.02, -0.17);
    // Arms
    this.arms = [];
    for (const side of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(side * 0.21, 0.06, 0); this.torso.add(sh);
      mesh(new THREE.SphereGeometry(0.065, 20, 14), A, sh);
      const upper = mesh(new THREE.CapsuleGeometry(0.042, 0.1, 6, 12), C, sh, side * 0.02, -0.1, 0);
      const hand = mesh(new THREE.SphereGeometry(0.075, 24, 16), S, sh, side * 0.03, -0.22, 0);
      this.arms.push({ sh, hand, side });
    }
    // Head
    this.head = new THREE.Group(); this.head.position.y = 0.78; this.body.add(this.head);
    const skull = mesh(new THREE.SphereGeometry(0.33, 48, 32), S, this.head); skull.scale.set(1.08, 0.92, 0.98);
    // phi = PI/2 faces +Z in three's sphere parametrisation
    const visor = mesh(new THREE.SphereGeometry(0.3, 48, 32, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.27, Math.PI * 0.43), visorMat(), this.head, 0, 0.0, 0.035);
    visor.scale.set(1.08, 0.95, 1.0);
    for (const side of [-1, 1]) {
      const ear = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 28), A, this.head, side * 0.345, 0.0, 0); ear.rotation.z = Math.PI / 2;
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 20), C, this.head, side * 0.36, 0.0, 0).rotation.z = Math.PI / 2;
    }
    // Antenna
    this.antenna = new THREE.Group(); this.antenna.position.set(0, 0.29, 0); this.head.add(this.antenna);
    mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 8), C, this.antenna, 0, 0.08, 0);
    this.bulb = mesh(new THREE.SphereGeometry(0.045, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff7a00, emissive: 0xff6a00, emissiveIntensity: 2.2, roughness: 0.3 }), this.antenna, 0, 0.18, 0);
    // Eyes
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0x6ff3ff });
    this.eyeGeos = { normal: eyeShape('normal'), happy: eyeShape('happy'), hurt: eyeShape('hurt') };
    this.eyes = [];
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(this.eyeGeos.normal, this.eyeMat);
      e.position.set(side * 0.105, 0.02, 0.345);
      e.rotation.y = side * 0.28;
      this.head.add(e);
      this.eyes.push(e);
    }
    const eyeGlow = new THREE.PointLight(0x6ff3ff, 0.6, 1.2, 2); eyeGlow.position.set(0, 0, 0.5); this.head.add(eyeGlow);

    this.t = 0; this.blinkT = 2; this.expr = 'normal'; this.exprT = 0;
    this.spin = 0; this.squash = 1; this.squashV = 0;
  }

  setExpression(kind, dur = 1) { this.expr = kind; this.exprT = dur; }
  impulseSquash(amount) { this.squashV += amount; }

  /** state: {speed, grounded, vy, hovering, attacking, hurt, victory} */
  update(dt, st) {
    this.t += dt;
    const t = this.t;
    // expression & blinking
    if (this.exprT > 0) { this.exprT -= dt; if (this.exprT <= 0) this.expr = 'normal'; }
    this.blinkT -= dt;
    const blink = this.blinkT < 0.12 && this.expr === 'normal';
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3;
    const geo = this.eyeGeos[st.hurt ? 'hurt' : this.expr];
    for (const e of this.eyes) { e.geometry = geo; e.scale.y = blink ? 0.12 : 1; }

    // squash spring
    this.squashV += (1 - this.squash) * 180 * dt;
    this.squashV *= Math.exp(-14 * dt);
    this.squash += this.squashV * dt;
    const sq = THREE.MathUtils.clamp(this.squash, 0.6, 1.4);
    this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));

    const run = Math.min(st.speed / 7, 1);
    const phase = t * (8 + 6 * run);
    let legSwing = 0, armSwing = 0, bob = 0, lean = 0;
    if (st.grounded) {
      legSwing = Math.sin(phase) * 0.9 * run;
      armSwing = Math.sin(phase) * 1.0 * run;
      bob = Math.abs(Math.sin(phase)) * 0.06 * run + Math.sin(t * 2.2) * 0.008 * (1 - run);
      lean = 0.18 * run;
    }
    this.legs[0].hip.rotation.x = legSwing; this.legs[1].hip.rotation.x = -legSwing;
    this.arms[0].sh.rotation.x = -armSwing; this.arms[1].sh.rotation.x = armSwing;
    this.arms[0].sh.rotation.z = -0.15; this.arms[1].sh.rotation.z = 0.15;
    if (!st.grounded) {
      // tuck legs & raise arms when airborne
      const up = st.vy > 0 ? 1 : 0.5;
      this.legs[0].hip.rotation.x = -0.4; this.legs[1].hip.rotation.x = 0.3;
      this.arms[0].sh.rotation.z = -1.2 * up - 0.3; this.arms[1].sh.rotation.z = 1.2 * up + 0.3;
      if (st.hovering) {
        this.legs[0].hip.rotation.x = 0.15; this.legs[1].hip.rotation.x = 0.15;
        this.arms[0].sh.rotation.z = -0.9 + Math.sin(t * 30) * 0.08; this.arms[1].sh.rotation.z = 0.9 - Math.sin(t * 30) * 0.08;
      }
    }
    if (st.victory) {
      this.arms[0].sh.rotation.z = -2.6 + Math.sin(t * 10) * 0.3; this.arms[1].sh.rotation.z = 2.6 - Math.sin(t * 10) * 0.3;
      bob = Math.abs(Math.sin(t * 6)) * 0.15;
    }
    this.body.position.y = bob;
    this.body.rotation.x = lean;
    // head look & antenna jiggle
    this.head.rotation.z = Math.sin(t * 1.3) * 0.04 * (1 - run);
    this.head.rotation.x = -lean * 0.6;
    this.antenna.rotation.x = -lean * 2 + Math.sin(t * 9) * 0.06 * (0.3 + run) - st.vy * 0.03;
    this.antenna.rotation.z = Math.sin(t * 7) * 0.05;
    // thruster flames
    for (const l of this.legs) {
      l.flame.visible = st.hovering;
      if (st.hovering) { const s = 0.8 + Math.random() * 0.5; l.flame.scale.set(1, s, 1); }
    }
    // spin attack
    if (st.attacking) {
      this.spin += dt * 28;
      this.arms[0].sh.rotation.z = -1.5; this.arms[1].sh.rotation.z = 1.5;
    } else {
      this.spin = 0;
    }
    this.body.rotation.y = this.spin;
    // hurt flash
    const flash = st.invuln > 0 && Math.floor(st.invuln * 14) % 2 === 0;
    this.root.visible = !flash;
    this.chestLight.material.emissiveIntensity = 1.2 + Math.sin(t * 4) * 0.5;
  }
}
