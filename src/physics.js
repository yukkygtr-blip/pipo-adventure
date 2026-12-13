import * as THREE from 'three';

// Axis-aligned box colliders. Moving colliders update their box every frame and expose `delta`.
export class Collider {
  constructor(min, max, opts = {}) {
    this.min = min.clone();
    this.max = max.clone();
    this.delta = new THREE.Vector3();
    this.kind = opts.kind || 'solid'; // solid | bounce | ice
    this.enabled = true;
    this.owner = opts.owner || null;
    this.friction = opts.friction ?? 1;
  }
  setCenter(c, half) {
    const prevX = (this.min.x + this.max.x) / 2, prevY = (this.min.y + this.max.y) / 2, prevZ = (this.min.z + this.max.z) / 2;
    this.min.set(c.x - half.x, c.y - half.y, c.z - half.z);
    this.max.set(c.x + half.x, c.y + half.y, c.z + half.z);
    this.delta.set(c.x - prevX, c.y - prevY, c.z - prevZ);
  }
}

export class PhysicsWorld {
  constructor() { this.colliders = []; }
  add(c) { this.colliders.push(c); return c; }
  clear() { this.colliders.length = 0; }

  /** Highest collider top under (x,z) at or below y. Returns -Infinity if none. */
  groundBelow(x, z, y, r = 0) {
    let best = -Infinity;
    for (const c of this.colliders) {
      if (!c.enabled) continue;
      if (x < c.min.x - r || x > c.max.x + r || z < c.min.z - r || z > c.max.z + r) continue;
      if (c.max.y <= y + 0.05 && c.max.y > best) best = c.max.y;
    }
    return best;
  }

  /**
   * Move a body (feet-centred AABB with half extents hx, hy (full height = 2*hy), hz).
   * Returns collision info. body: { pos, vel, hx, h, ground }
   */
  moveBody(body, dt) {
    const info = { landed: false, ground: null, hitHead: false, hitWall: false };
    const { pos, vel } = body;
    const hx = body.hx, h = body.h;
    const cols = this.colliders;
    const overlaps = (c, px, py, pz) =>
      px + hx > c.min.x && px - hx < c.max.x && pz + hx > c.min.z && pz - hx < c.max.z && py + h > c.min.y && py < c.max.y;

    // Ride moving platform from last frame
    if (body.ground && body.ground.enabled) {
      pos.add(body.ground.delta);
    }

    // X axis
    const stepH = 0.45;
    for (const axis of ['x', 'z']) {
      const d = vel[axis] * dt;
      if (d === 0) continue;
      pos[axis] += d;
      for (const c of cols) {
        if (!c.enabled || !overlaps(c, pos.x, pos.y, pos.z)) continue;
        // step up small ledges
        const rise = c.max.y - pos.y;
        if (rise > 0 && rise <= stepH && body.grounded) {
          let free = true;
          for (const o of cols) if (o !== c && o.enabled && overlaps(o, pos.x, c.max.y + 0.001, pos.z)) { free = false; break; }
          if (free) { pos.y = c.max.y + 0.001; continue; }
        }
        if (d > 0) pos[axis] = c.min[axis] - hx - 0.0001;
        else pos[axis] = c.max[axis] + hx + 0.0001;
        info.hitWall = true;
      }
    }
    // Y axis
    pos.y += vel.y * dt;
    body.grounded = false;
    body.ground = null;
    for (const c of cols) {
      if (!c.enabled || !overlaps(c, pos.x, pos.y, pos.z)) continue;
      if (vel.y <= 0 && pos.y - vel.y * dt >= c.max.y - 0.25 - Math.max(0, -c.delta.y) - 0.05) {
        pos.y = c.max.y;
        if (vel.y < 0) info.landed = true;
        vel.y = 0;
        body.grounded = true;
        body.ground = c;
        info.ground = c;
      } else if (vel.y > 0) {
        pos.y = c.min.y - h - 0.0001;
        vel.y = 0;
        info.hitHead = true;
      } else {
        // pushed up by platform moving into us
        pos.y = c.max.y;
        body.grounded = true; body.ground = c; info.ground = c;
      }
    }
    // ground probe (stay glued when walking down small steps / on moving platforms)
    if (!body.grounded && vel.y <= 0) {
      for (const c of cols) {
        if (!c.enabled) continue;
        if (pos.x + hx > c.min.x && pos.x - hx < c.max.x && pos.z + hx > c.min.z && pos.z - hx < c.max.z) {
          const gap = pos.y - c.max.y;
          if (gap >= -0.01 && gap < 0.06) { body.grounded = true; body.ground = c; info.ground = c; pos.y = c.max.y; vel.y = 0; break; }
        }
      }
    }
    return info;
  }
}
