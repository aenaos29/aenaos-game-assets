/**
 * @fileoverview Independent Oriented 2D Collision & Clearance Solver.
 * Accounts for object orientation (rotationY), zero-thickness wall segments,
 * circles, and OBB volumes when evaluating clearances and sliding movement.
 */

import {
  PLAYER_SPEC,
  WORLD_BOUNDS,
  type SpatialBounds2D,
  type SpatialObstacle,
} from '../evidence/campusRegistry';

/** Transforms a world point (px, pz) into an obstacle's local frame. */
export function worldToLocal(
  px: number,
  pz: number,
  ox: number,
  oz: number,
  rotationY: number,
): {lx: number; lz: number} {
  const dx = px - ox;
  const dz = pz - oz;
  if (rotationY === 0) {
    return {lx: dx, lz: dz};
  }
  const c = Math.cos(-rotationY);
  const s = Math.sin(-rotationY);
  return {
    lx: dx * c - dz * s,
    lz: dx * s + dz * c,
  };
}

/** Transforms a local vector (vx, vz) back into world X-Z space. */
export function localToWorld(
  lx: number,
  lz: number,
  rotationY: number,
): {wx: number; wz: number} {
  if (rotationY === 0) {
    return {wx: lx, wz: lz};
  }
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  return {
    wx: lx * c - lz * s,
    wz: lx * s + lz * c,
  };
}

function closestPointOnSegment(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): {cx: number; cz: number; dist: number} {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-10) {
    return {cx: x1, cz: z1, dist: Math.hypot(px - x1, pz - z1)};
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
  const cx = x1 + t * vx;
  const cz = z1 + t * vz;
  return {cx, cz, dist: Math.hypot(px - cx, pz - cz)};
}

/**
 * Signed distance from a point (px, pz) to an oriented obstacle surface.
 * Negative values indicate interior penetration.
 */
export function signedDistanceToObstacle(
  px: number,
  pz: number,
  obs: SpatialObstacle,
): number {
  if (obs.shape === 'segment') {
    const x2 = obs.x2 ?? obs.x;
    const z2 = obs.z2 ?? obs.z;
    return closestPointOnSegment(px, pz, obs.x, obs.z, x2, z2).dist;
  }
  if (obs.shape === 'circle') {
    return Math.hypot(px - obs.x, pz - obs.z) - obs.radius;
  }
  const {lx, lz} = worldToLocal(px, pz, obs.x, obs.z, obs.rotationY);
  const hw = obs.width / 2;
  const hd = obs.depth / 2;
  const qx = Math.abs(lx) - hw;
  const qz = Math.abs(lz) - hd;
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inDist = Math.min(Math.max(qx, qz), 0);
  return outDist + inDist;
}

/**
 * Resolves a circular player footprint (radius = halfWidth + minClearance)
 * against all spatial obstacles and the active spatial bounds.
 */
export function resolvePlayerMovement(
  targetX: number,
  targetZ: number,
  obstacles: readonly SpatialObstacle[],
  effectiveRadius: number = PLAYER_SPEC.effectiveRadius,
  bounds: SpatialBounds2D = WORLD_BOUNDS,
): {x: number; z: number; collided: boolean} {
  let x = Math.max(
    bounds.minX + effectiveRadius,
    Math.min(bounds.maxX - effectiveRadius, targetX),
  );
  let z = Math.max(
    bounds.minZ + effectiveRadius,
    Math.min(bounds.maxZ - effectiveRadius, targetZ),
  );
  let collided = x !== targetX || z !== targetZ;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.shape === 'segment') {
        const x2 = obs.x2 ?? obs.x;
        const z2 = obs.z2 ?? obs.z;
        const {cx, cz, dist} = closestPointOnSegment(x, z, obs.x, obs.z, x2, z2);
        if (dist < effectiveRadius) {
          collided = true;
          if (dist > 1e-6) {
            const push = effectiveRadius - dist;
            x += ((x - cx) / dist) * push;
            z += ((z - cz) / dist) * push;
          } else {
            // Point sits directly on the zero-thickness line: push along normal
            const dx = x2 - obs.x;
            const dz = z2 - obs.z;
            const len = Math.hypot(dx, dz) || 1;
            x += (-dz / len) * effectiveRadius;
            z += (dx / len) * effectiveRadius;
          }
        }
      } else if (obs.shape === 'circle') {
        const dx = x - obs.x;
        const dz = z - obs.z;
        const minDist = obs.radius + effectiveRadius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          collided = true;
          const dist = Math.sqrt(distSq);
          if (dist > 1e-6) {
            const push = minDist - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            z += minDist;
          }
        }
      } else {
        const {lx, lz} = worldToLocal(x, z, obs.x, obs.z, obs.rotationY);
        const hw = obs.width / 2;
        const hd = obs.depth / 2;
        const closestX = Math.max(-hw, Math.min(hw, lx));
        const closestZ = Math.max(-hd, Math.min(hd, lz));
        const dx = lx - closestX;
        const dz = lz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < effectiveRadius * effectiveRadius) {
          collided = true;
          let pushLx = 0;
          let pushLz = 0;
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = effectiveRadius - dist;
            pushLx = (dx / dist) * push;
            pushLz = (dz / dist) * push;
          } else {
            const penLeft = hw + lx;
            const penRight = hw - lx;
            const penTop = hd + lz;
            const penBottom = hd - lz;
            const minPen = Math.min(penLeft, penRight, penTop, penBottom);
            if (minPen === penLeft) pushLx = -(penLeft + effectiveRadius);
            else if (minPen === penRight) pushLx = penRight + effectiveRadius;
            else if (minPen === penTop) pushLz = -(penTop + effectiveRadius);
            else pushLz = penBottom + effectiveRadius;
          }
          const {wx, wz} = localToWorld(pushLx, pushLz, obs.rotationY);
          x += wx;
          z += wz;
        }
      }
    }
  }

  x = Math.max(
    bounds.minX + effectiveRadius,
    Math.min(bounds.maxX - effectiveRadius, x),
  );
  z = Math.max(
    bounds.minZ + effectiveRadius,
    Math.min(bounds.maxZ - effectiveRadius, z),
  );

  return {x, z, collided};
}

/** Returns true if a circle at (px, pz) has at least `effectiveRadius` clearance from all obstacles. */
export function isPointClear(
  px: number,
  pz: number,
  obstacles: readonly SpatialObstacle[],
  effectiveRadius: number = PLAYER_SPEC.effectiveRadius,
  bounds: SpatialBounds2D = WORLD_BOUNDS,
): boolean {
  if (
    px < bounds.minX + effectiveRadius - 1e-4 ||
    px > bounds.maxX - effectiveRadius + 1e-4 ||
    pz < bounds.minZ + effectiveRadius - 1e-4 ||
    pz > bounds.maxZ - effectiveRadius + 1e-4
  ) {
    return false;
  }
  for (let i = 0; i < obstacles.length; i++) {
    if (signedDistanceToObstacle(px, pz, obstacles[i]) < effectiveRadius - 1e-4) {
      return false;
    }
  }
  return true;
}

/**
 * Computes the 4 world-space corners of an oriented box obstacle in X-Z.
 */
export function getOrientedBoxCorners(
  obs: Pick<SpatialObstacle, 'x' | 'z' | 'width' | 'depth' | 'rotationY'>,
): Array<[number, number]> {
  const hw = obs.width / 2;
  const hd = obs.depth / 2;
  const locals: Array<[number, number]> = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  return locals.map(([lx, lz]) => {
    const {wx, wz} = localToWorld(lx, lz, obs.rotationY);
    return [obs.x + wx, obs.z + wz];
  });
}

function segmentToBoxDistance(seg: SpatialObstacle, box: SpatialObstacle): number {
  const x1 = seg.x;
  const z1 = seg.z;
  const x2 = seg.x2 ?? seg.x;
  const z2 = seg.z2 ?? seg.z;
  const len = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(len / 0.1));
  let minD = Infinity;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const pz = z1 + (z2 - z1) * t;
    const sd = signedDistanceToObstacle(px, pz, box);
    if (sd < minD) minD = sd;
  }
  return minD;
}

/**
 * Computes exact pairwise separation between two obstacles (accounting for rotationY).
 * Negative value = overlap penetration depth in metres; 0 = flush touch; positive = gap in metres.
 */
export function obstacleSeparationDistance(
  a: SpatialObstacle,
  b: SpatialObstacle,
): number {
  if (a.shape === 'segment' && b.shape === 'segment') {
    // Segment endpoints distance check (wall-to-wall intersections)
    const d1 = signedDistanceToObstacle(a.x, a.z, b);
    const d2 = signedDistanceToObstacle(a.x2 ?? a.x, a.z2 ?? a.z, b);
    return Math.min(d1, d2);
  }
  if (a.shape === 'segment' && b.shape === 'box') {
    return segmentToBoxDistance(a, b);
  }
  if (a.shape === 'box' && b.shape === 'segment') {
    return segmentToBoxDistance(b, a);
  }
  if (a.shape === 'segment' && b.shape === 'circle') {
    return signedDistanceToObstacle(b.x, b.z, a) - b.radius;
  }
  if (a.shape === 'circle' && b.shape === 'segment') {
    return signedDistanceToObstacle(a.x, a.z, b) - a.radius;
  }

  if (a.shape === 'circle' && b.shape === 'circle') {
    return Math.hypot(a.x - b.x, a.z - b.z) - (a.radius + b.radius);
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    return signedDistanceToObstacle(a.x, a.z, b) - a.radius;
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    return signedDistanceToObstacle(b.x, b.z, a) - b.radius;
  }

  const cornersA = getOrientedBoxCorners(a);
  const cornersB = getOrientedBoxCorners(b);
  const axes: Array<[number, number]> = [
    [Math.cos(a.rotationY), Math.sin(a.rotationY)],
    [-Math.sin(a.rotationY), Math.cos(a.rotationY)],
    [Math.cos(b.rotationY), Math.sin(b.rotationY)],
    [-Math.sin(b.rotationY), Math.cos(b.rotationY)],
  ];

  let maxAxisGap = -Infinity;
  let separated = false;

  for (const [ax, az] of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    for (const [cx, cz] of cornersA) {
      const proj = cx * ax + cz * az;
      if (proj < minA) minA = proj;
      if (proj > maxA) maxA = proj;
    }
    let minB = Infinity;
    let maxB = -Infinity;
    for (const [cx, cz] of cornersB) {
      const proj = cx * ax + cz * az;
      if (proj < minB) minB = proj;
      if (proj > maxB) maxB = proj;
    }

    const gap = Math.max(minA - maxB, minB - maxA);
    if (gap > 0) separated = true;
    if (gap > maxAxisGap) maxAxisGap = gap;
  }

  if (!separated) {
    return maxAxisGap;
  }

  let minDist = Infinity;
  for (const [cx, cz] of cornersA) {
    const d = signedDistanceToObstacle(cx, cz, b);
    if (d < minDist) minDist = d;
  }
  for (const [cx, cz] of cornersB) {
    const d = signedDistanceToObstacle(cx, cz, a);
    if (d < minDist) minDist = d;
  }
  return Math.max(0, minDist);
}
