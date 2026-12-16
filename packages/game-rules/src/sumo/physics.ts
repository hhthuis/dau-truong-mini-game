import type { SumoBody, SumoBump } from '../../../protocol/src/sumo';

// Movement / impulses adapted from sumo-bumpers, MIT, Multiplayer Agent (2026).
export const SUMO = {
  step: 1 / 30, capacity: 30, target: 3,
  radius: 0.9, accel: 13, drag: 1.5, dashSpeed: 13, dashTime: 0.35,
  dashCooldown: 1.2, gravity: 26, outY: -4, bounce: 0.8, pop: 3,
  dashMass: 1.8, stunTime: 0.5,
  edges: [26, 22, 18, 14, 10, 6], segLen: 3.2,
  shrinkStart: 8, ringEvery: 7, ringSpread: 3,
  countdownMs: 3500, overMs: 3500, inputTimeoutMs: 350, disconnectMs: 10000,
} as const;

export function randomFromSeed(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function createFloor(seed: number) {
  const random = randomFromSeed(seed);
  const rings = SUMO.edges.slice(0, -1).map((outer, k) => {
    const inner = SUMO.edges[k + 1];
    const n = Math.max(6, Math.round(Math.PI * (outer + inner) / SUMO.segLen));
    return { outer, inner, n, falls: Array.from({ length: n }, () => SUMO.shrinkStart + k * SUMO.ringEvery + random() * SUMO.ringSpread) };
  });
  return (x: number, z: number, time: number) => {
    const r = Math.hypot(x, z);
    if (r >= SUMO.edges[0]) return false;
    const ring = rings.find((item) => r >= item.inner);
    if (!ring) return time < SUMO.shrinkStart + rings.length * SUMO.ringEvery + SUMO.ringSpread;
    const j = ((Math.round(Math.atan2(z, x) / (2 * Math.PI) * ring.n) % ring.n) + ring.n) % ring.n;
    return time < ring.falls[j];
  };
}
export function spawnBody(index: number, count: number): SumoBody {
  const a = Math.PI / 2 + index / Math.max(1, count) * Math.PI * 2;
  return { x: Math.cos(a) * 17, y: 0, z: Math.sin(a) * 17,
    vx: 0, vy: 0, vz: 0, h: Math.atan2(-Math.cos(a), -Math.sin(a)),
    falling: false, dashT: 0, dashCd: 0.5, stun: 0 };
}
export function stepBody(b: SumoBody, mx: number, mz: number, dash: boolean,
  dt: number, time: number, ground: ReturnType<typeof createFloor>) {
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  b.dashT = Math.max(0, b.dashT - dt);
  b.dashCd = Math.max(0, b.dashCd - dt);
  b.stun = Math.max(0, b.stun - dt);
  if (!b.falling) {
    if (dash && b.dashCd <= 0 && b.stun <= 0) {
      const dx = len > 0.2 ? mx / Math.min(1, len) : Math.sin(b.h);
      const dz = len > 0.2 ? mz / Math.min(1, len) : Math.cos(b.h);
      const dl = Math.hypot(dx, dz) || 1;
      b.vx = b.vx * 0.25 + dx / dl * SUMO.dashSpeed;
      b.vz = b.vz * 0.25 + dz / dl * SUMO.dashSpeed;
      b.dashT = SUMO.dashTime; b.dashCd = SUMO.dashCooldown;
    }
    const grip = b.stun > 0 ? 0.15 : 1;
    b.vx += mx * SUMO.accel * grip * dt; b.vz += mz * SUMO.accel * grip * dt;
    const drag = Math.exp(-SUMO.drag * dt); b.vx *= drag; b.vz *= drag;
  }
  b.x += b.vx * dt; b.z += b.vz * dt;
  if (!b.falling && !ground(b.x, b.z, time)) b.falling = true;
  if (b.falling) {
    b.vy -= SUMO.gravity * dt; b.y += b.vy * dt;
    b.vx *= Math.exp(-0.5 * dt); b.vz *= Math.exp(-0.5 * dt);
  }
  if (Math.hypot(b.vx, b.vz) > 0.5 && !b.falling) {
    const angle = Math.atan2(b.vx, b.vz) - b.h;
    b.h += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, 8 * dt);
  }
}
export function kick(b: SumoBody, nx: number, nz: number, velocity: number) {
  const vn = b.vx * nx + b.vz * nz;
  b.vx += (velocity - vn) * nx; b.vz += (velocity - vn) * nz; b.stun = SUMO.stunTime;
}
export function collide(bodies: { id: string; body: SumoBody }[], now: number, pairs: Map<string, number>) {
  const hits: SumoBump[] = [];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const A = bodies[i], B = bodies[j], a = A.body, b = B.body;
    if (a.falling || b.falling) continue;
    const dx = b.x - a.x, dz = b.z - a.z, distance = Math.hypot(dx, dz);
    if (distance >= 2 * SUMO.radius + 0.02) continue;
    const nx = distance > 1e-6 ? dx / distance : 1;
    const nz = distance > 1e-6 ? dz / distance : 0;
    const push = Math.max(0, 2 * SUMO.radius - distance);
    a.x -= nx * push / 2; a.z -= nz * push / 2;
    b.x += nx * push / 2; b.z += nz * push / 2;
    const ua = a.vx * nx + a.vz * nz, ub = b.vx * nx + b.vz * nz, closing = ua - ub;
    const pair = [A.id, B.id].sort().join('|');
    if (closing < 0.4 || now - (pairs.get(pair) ?? -Infinity) < 300) continue;
    pairs.set(pair, now);
    const ma = a.dashT > 0 ? SUMO.dashMass : 1, mb = b.dashT > 0 ? SUMO.dashMass : 1;
    const momentum = ma * ua + mb * ub;
    const va = (momentum - mb * SUMO.bounce * closing - SUMO.pop * mb) / (ma + mb);
    const vb = (momentum + ma * SUMO.bounce * closing + SUMO.pop * ma) / (ma + mb);
    kick(a, nx, nz, va); kick(b, nx, nz, vb);
    hits.push({ a: A.id, b: B.id, nx, nz, ua: va, ub: vb, x: a.x + nx * SUMO.radius, z: a.z + nz * SUMO.radius, p: closing });
  }
  return hits;
}
