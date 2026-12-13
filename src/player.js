import * as THREE from 'three';
import { Robot } from './robot.js';

const RUN = 7.2, ACC_G = 48, ACC_A = 20, GRAV = 30, JUMP = 11.2;
const HOVER_TIME = 1.1;

export class Player {
  constructor(game) {
    this.game = game;
    this.robot = new Robot();
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.hx = 0.3; this.h = 1.05;
    this.grounded = false; this.ground = null;
    this.facing = 0;
    this.coyote = 0; this.jumpBuf = 0;
    this.hovering = false; this.hoverFuel = HOVER_TIME; this.canHover = false;
    this.attackT = 0; this.attackCD = 0; this.airSpinUsed = false;
    this.invuln = 0; this.hp = 3; this.maxHp = 3;
    this.victory = false;
    this.frozen = false;
    this.landSpeed = 0;
  }

  reset(pos, yaw = 0) {
    this.pos.copy(pos); this.vel.set(0, 0, 0);
    this.facing = yaw; this.hovering = false; this.attackT = 0; this.ground = null; this.grounded = false;
    this.victory = false; this.frozen = false;
  }

  get attacking() { return this.attackT > 0; }

  hurt(fromPos, dmg = 1) {
    if (this.invuln > 0 || this.victory) return false;
    this.hp -= dmg;
    this.invuln = 1.6;
    const away = new THREE.Vector3().subVectors(this.pos, fromPos ?? this.pos); away.y = 0;
    if (away.lengthSq() < 0.01) away.set(Math.sin(this.facing), 0, Math.cos(this.facing)).negate();
    away.normalize().multiplyScalar(7);
    this.vel.x = away.x; this.vel.z = away.z; this.vel.y = 7;
    this.robot.setExpression('hurt', 0.8);
    this.game.audio.sfx('hurt');
    this.game.shake(0.35);
    return true;
  }

  bounce(v = 9.5) {
    this.vel.y = v; this.grounded = false; this.ground = null; this.canHover = true; this.hoverFuel = HOVER_TIME; this.airSpinUsed = false;
    this.robot.impulseSquash(4);
  }

  update(dt, inp, camYaw, physics) {
    const g = this.game;
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackCD = Math.max(0, this.attackCD - dt);
    if (this.attackT > 0) this.attackT -= dt;

    let mx = inp.mx, my = inp.my;
    if (this.frozen || this.victory) { mx = 0; my = 0; inp = { ...inp, jumpPressed: false, jumpHeld: false, attack: false }; }

    // camera-relative direction
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    // camera looks along (-sin, -cos); forward input maps to that
    const dx = mx * cos - my * sin;
    const dz = -mx * sin - my * cos;
    const want = new THREE.Vector2(dx, dz).multiplyScalar(RUN);
    const fric = this.grounded && this.ground ? this.ground.friction : 1;
    const acc = (this.grounded ? ACC_G : ACC_A) * (fric < 1 ? 0.18 : 1);
    const cur = new THREE.Vector2(this.vel.x, this.vel.z);
    const diff = want.clone().sub(cur);
    const maxStep = acc * dt;
    if (diff.length() > maxStep) diff.setLength(maxStep);
    if (this.invuln > 1.3) diff.multiplyScalar(0.1); // knockback keeps momentum briefly
    cur.add(diff);
    this.vel.x = cur.x; this.vel.z = cur.y;
    if (Math.hypot(dx, dz) > 0.1) {
      const target = Math.atan2(dx, dz);
      let d = target - this.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * Math.min(1, dt * 14);
    }

    // jump / hover
    this.coyote = this.grounded ? 0.12 : this.coyote - dt;
    this.jumpBuf = inp.jumpPressed ? 0.13 : this.jumpBuf - dt;
    if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vel.y = JUMP; this.grounded = false; this.ground = null; this.coyote = 0; this.jumpBuf = 0;
      this.canHover = true; this.hoverFuel = HOVER_TIME; this.airSpinUsed = false;
      this.robot.impulseSquash(5);
      g.audio.sfx('jump');
      g.fx.puff(this.pos, 6, 0xe8e2d4);
    } else if (!this.grounded && inp.jumpPressed && this.hoverFuel > 0) {
      this.hovering = true;
    }
    if (this.hovering && (!inp.jumpHeld || this.hoverFuel <= 0 || this.grounded)) this.hovering = false;
    if (!this.grounded && !inp.jumpHeld && this.vel.y > 3 && !this.bounced) this.vel.y -= GRAV * 1.3 * dt; // variable jump height

    // attack
    if (inp.attack && this.attackCD <= 0 && this.attackT <= 0) {
      this.attackT = 0.38; this.attackCD = 0.15;
      g.audio.sfx('punch');
      if (!this.grounded && !this.airSpinUsed) { this.vel.y = Math.max(this.vel.y, 4.5); this.airSpinUsed = true; }
    }

    // gravity
    if (this.hovering) {
      this.hoverFuel -= dt;
      this.vel.y += (1.2 - this.vel.y) * Math.min(1, dt * 9);
      if (Math.random() < 0.6) g.fx.thruster(this.pos);
    } else {
      this.vel.y -= GRAV * dt;
      if (this.attacking && this.vel.y < -2) this.vel.y = -2; // spin floats a bit
    }
    this.vel.y = Math.max(this.vel.y, -26);
    g.audio.hover(this.hovering);

    const wasGrounded = this.grounded;
    const fallSpeed = -this.vel.y;
    const info = physics.moveBody(this, dt);
    if (info.landed && !wasGrounded) {
      this.robot.impulseSquash(-Math.min(6, fallSpeed * 0.35));
      if (fallSpeed > 6) { g.audio.sfx('land'); g.fx.puff(this.pos, 8, 0xe8e2d4); }
      this.hovering = false;
    }
    if (this.grounded) { this.hoverFuel = HOVER_TIME; this.airSpinUsed = false; this.bounced = false; }
    if (this.grounded && this.ground && this.ground.kind === 'bounce') {
      this.bounce(20); this.bounced = true; g.audio.sfx('bounce');
      if (this.ground.owner && this.ground.owner.onBounce) this.ground.owner.onBounce();
    }
    if (this.grounded && this.ground && this.ground.owner && this.ground.owner.onStand) this.ground.owner.onStand(dt);

    // robot visual
    this.robot.root.position.copy(this.pos);
    this.robot.root.rotation.y = this.facing;
    this.robot.update(dt, {
      speed: Math.hypot(this.vel.x, this.vel.z), grounded: this.grounded, vy: this.vel.y,
      hovering: this.hovering, attacking: this.attacking, hurt: this.invuln > 1.0, invuln: this.invuln, victory: this.victory,
    });
    if (this.grounded && Math.hypot(this.vel.x, this.vel.z) > 5 && Math.random() < 0.15) g.fx.puff(this.pos, 1, 0xd8d0c0);
  }
}
