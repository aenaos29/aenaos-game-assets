/**
 * @fileoverview Authoritative Static Spatial Analysis, Simulated Full-Occupancy
 * Validation & Structured JSON Export Engine.
 * Uses the exact active registries, collision solver, and 9-color scheme.
 * Diagnostic layers NEVER create runtime colliders during gameplay.
 */

import {
  BENCH_SPECS,
  CAMPUS_BUILDINGS,
  ENCLOSED_CAMPUS_BOUNDS,
  EXTERIOR_DOORWAYS,
  EXTERIOR_TREES,
  FENCE_SEGMENTS,
  FOUNTAIN_SPEC,
  LAMP_SPECS,
  PATIO_TABLE_SPECS,
  PLANTER_SPECS,
  PLAYER_SPEC,
  PROTECTED_ROUTES,
  SPATIAL_OBSTACLES,
  WORLD_BOUNDS,
  type DoorwayMarkerSpec,
  type ProtectedRoute,
  type SpatialBounds2D,
  type SpatialObstacle,
} from '../evidence/campusRegistry';
import {
  getOrientedBoxCorners,
  isPointClear,
  obstacleSeparationDistance,
  signedDistanceToObstacle,
} from './collision';
import {CANONICAL_HINT_CATALOGUE} from '../hints/hintRegistry';
import {
  buildInteriorObstacles,
  getInteriorBounds,
  getInteriorDoorways,
  INTERIOR_BLUEPRINTS,
  INTERIOR_BUILDING_IDS,
  PREVIOUS_INTERIOR_FOOTPRINTS,
  type InteriorBlueprint,
  type InteriorRoomSpec,
} from '../evidence/interiorRegistry';
import {
  activeNpcToObstacle,
  selectTestNpcPopulation,
  type ActiveNpcInstance,
  type NpcTestConfig,
} from '../npc-runtime/npcPopulationTest';
import {getBuildingFurnitureSpecs} from '../evidence/interiorFurnishings';
import {
  getAllPopulationPlans,
  type EnvironmentPopulationPlan,
} from '../witnesses/populationRegistry';
import type {
  EvidenceMarker,
  InteractionAnchor,
  MovingPositionRoute,
  OccupancyExclusionGroup,
  SeatAnchor,
  StandingPosition,
} from '../witnesses/populationTypes';

export const SPATIAL_COLORS = {
  OBSTACLE_RED: '#E53935',
  SEATED_DARK_BLUE: '#1565C0',
  STANDING_LIGHT_BLUE: '#29B6F6',
  MOVING_PURPLE: '#AB47BC',
  EVIDENCE_YELLOW: '#FDD835',
  INTERACTION_TURQUOISE: '#00BFA5',
  ACCESSIBLE_GREEN: '#43A047',
  DOORWAY_ORANGE: '#FB8C00',
  ISOLATED_GREY: '#757575',
} as const;

export interface SpatialDebugLayers {
  readonly obstacles: boolean;
  readonly seatedPositions: boolean;
  readonly standingPositions: boolean;
  readonly movingRoutes: boolean;
  readonly evidence: boolean;
  readonly interactionAnchors: boolean;
  readonly accessibleSpace: boolean;
  readonly isolatedSpace: boolean;
  readonly doorways: boolean;
  readonly labels: boolean;
}

export const DEFAULT_DEBUG_LAYERS: SpatialDebugLayers = {
  obstacles: true,
  seatedPositions: true,
  standingPositions: true,
  movingRoutes: true,
  evidence: true,
  interactionAnchors: true,
  accessibleSpace: true,
  isolatedSpace: true,
  doorways: true,
  labels: true,
};

export type MergedRectXZ = readonly [number, number, number, number];

export interface ColliderBoundsExport {
  readonly id: string;
  readonly label: string;
  readonly category: string;
  readonly shape: 'box' | 'circle' | 'segment';
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly radius: number;
  readonly rotationY: number;
  readonly colliderBoundsXZ: MergedRectXZ;
  readonly segmentEndpointsXZ?: readonly [number, number, number, number];
}

export interface OverlapConflict {
  readonly idA: string;
  readonly idB: string;
  readonly categoryA: string;
  readonly categoryB: string;
  readonly penetrationM: number;
  readonly x: number;
  readonly z: number;
}

export interface NarrowPassageItem {
  readonly idA: string;
  readonly idB: string;
  readonly categoryA: string;
  readonly categoryB: string;
  readonly gapM: number;
  readonly requiredM: number;
  readonly x: number;
  readonly z: number;
}

export interface IsolatedAreaPocket {
  readonly id: string;
  readonly areaSqm: number;
  readonly centerX: number;
  readonly centerZ: number;
  readonly boundsXZ: MergedRectXZ;
}

export interface AnchorAccessibilityItem {
  readonly anchorId: string;
  readonly targetId: string;
  readonly targetKind: string;
  readonly interactionType: string;
  readonly playerXZ: readonly [number, number];
  readonly clearOfObstacles: boolean;
  readonly reachableBase: boolean;
  readonly reachableFullOccupancy: boolean;
  readonly lineOfSightClear: boolean;
}

export interface DoorwayValidationItem {
  readonly id: string;
  readonly label: string;
  readonly kind: string;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly unobstructed: boolean;
  readonly blockedBy: readonly string[];
}

export interface RoomAccessValidationItem {
  readonly id: string;
  readonly name: string;
  readonly enclosed: boolean;
  readonly x: number;
  readonly z: number;
  readonly accessibleBase: boolean;
  readonly accessibleFullOccupancy: boolean;
}

export interface RouteValidationItem {
  readonly id: string;
  readonly label: string;
  readonly minWidth: number;
  readonly clear: boolean;
  readonly minMeasuredWidthM: number;
  readonly conflictLocation?: string;
  readonly blockedBy?: string;
}

export interface MovingRouteValidationItem {
  readonly id: string;
  readonly shape: string;
  readonly motionMode: string;
  readonly waypointsXZ: ReadonlyArray<readonly [number, number]>;
  readonly sweptEnvelopeBoundsXZ: ReadonlyArray<
    readonly [number, number, number, number]
  >;
  readonly stoppingPointXZ: readonly [number, number];
  readonly fullEnvelopeChecked: boolean;
  readonly axisAligned: boolean;
  readonly envelopeClear: boolean;
  readonly envelopeClearOfNpcPositions: boolean;
  readonly minClearanceAlongsideM: number;
  readonly hasRequiredPassageAlongside: boolean;
  readonly stoppingPointClear: boolean;
  readonly anchorReachable: boolean;
  readonly cyclePreservesAllAccessibility: boolean;
  readonly valid: boolean;
  readonly blockingObstacleIds: readonly string[];
}

export interface EvidenceValidationSummary {
  readonly totalCandidatePositions: number;
  readonly elevatedSurfacePositions: number;
  readonly floorAndGroundPositions: number;
  readonly npcVolumeOverlaps: readonly OverlapConflict[];
  readonly movingEnvelopeOverlaps: readonly OverlapConflict[];
  readonly pairwiseEvidenceOverlaps: readonly OverlapConflict[];
  readonly staticObstacleOverlaps: readonly OverlapConflict[];
  readonly narrowFloorPassages: readonly NarrowPassageItem[];
  readonly unreachableAnchorIds: readonly string[];
  readonly independentFromCanonicalIds: boolean;
  readonly valid: boolean;
}

export interface CapacitySummary {
  readonly totalSeatedPositions: number;
  readonly totalStandingPositions: number;
  readonly totalMovingPositions: number;
  readonly totalInteractivePositions: number;
  readonly decorativeOnlyPositions: number;
  readonly maxCompatibleSimultaneousOccupancy: number;
  readonly availableEvidencePositions: number;
  readonly evidenceBySurfaceType: Readonly<Record<string, number>>;
}

export interface ReferentialIntegrityResult {
  readonly scopeId: string;
  readonly duplicateSeatIds: readonly string[];
  readonly duplicateStandingIds: readonly string[];
  readonly duplicateMovingIds: readonly string[];
  readonly duplicatePositionIds: readonly string[];
  readonly duplicateInteractionAnchorIds: readonly string[];
  readonly duplicateEvidenceIds: readonly string[];
  readonly duplicateStaticObstacleIds: readonly string[];
  readonly brokenReferences: readonly string[];
  readonly missingParentIdInSeatId: readonly string[];
  readonly valid: boolean;
}

export interface GlobalIntegrityResult {
  readonly duplicatePositionIdsGlobal: readonly string[];
  readonly duplicateInteractionAnchorIdsGlobal: readonly string[];
  readonly duplicateEvidenceIdsGlobal: readonly string[];
  readonly environmentsWithErrors: readonly string[];
  readonly totalPositionsChecked: number;
  readonly totalAnchorsChecked: number;
  readonly totalEvidenceChecked: number;
  readonly valid: boolean;
}

export interface ActiveNpcValidationResult {
  readonly scopeId: string;
  readonly occupancyPercent: number;
  readonly instantiatedCounts: {
    readonly seated: number;
    readonly standing: number;
    readonly moving: number;
    readonly total: number;
  };
  readonly activeNpcIds: readonly string[];
  readonly reachableFloorAreaSqm: number;
  readonly collisionsWithArchitecture: readonly OverlapConflict[];
  readonly pairwiseNpcCollisions: readonly OverlapConflict[];
  readonly blockedRooms: readonly string[];
  readonly blockedDoorways: readonly string[];
  readonly unreachableNpcAnchors: readonly string[];
  readonly unreachableEvidenceAnchors: readonly string[];
  readonly minClearPassageM: number;
  readonly preservesRequiredPassage: boolean;
  readonly valid: boolean;
}

export interface SpatialAnalysisResult {
  readonly scopeId: string;
  readonly scopeName: string;
  readonly isInterior: boolean;
  readonly bounds: SpatialBounds2D;
  readonly footprint: readonly [number, number];
  readonly previousFootprint: readonly [number, number];
  readonly cellSize: number;
  readonly spawnXZ: readonly [number, number];
  readonly staticObstacles: readonly SpatialObstacle[];
  readonly roomsMeta: readonly InteriorRoomSpec[];
  readonly populationPlan: EnvironmentPopulationPlan;
  readonly protectedRoutes: readonly ProtectedRoute[];
  readonly doorways: readonly DoorwayMarkerSpec[];
  readonly accessibleRects: readonly MergedRectXZ[];
  readonly isolatedRects: readonly MergedRectXZ[];
  readonly fullOccupancyAccessibleRects: readonly MergedRectXZ[];
  readonly fullOccupancyIsolatedRects: readonly MergedRectXZ[];
  readonly isolatedPockets: readonly IsolatedAreaPocket[];
  readonly areas: {
    readonly totalFloorAreaSqm: number;
    readonly occupiedStaticAreaSqm: number;
    readonly totalFreeFloorAreaSqm: number;
    readonly accessibleFloorAreaSqm: number;
    readonly nonRequiredIsolatedAreaSqm: number;
    readonly fullOccupancyAccessibleAreaSqm: number;
    readonly requiredNavigationAreaSqm: number;
    readonly interactionSpaceAreaSqm: number;
  };
  readonly minClearanceM: number | null;
  readonly minClearancePair: string;
  readonly staticOverlaps: readonly OverlapConflict[];
  readonly npcVolumeCollisions: readonly OverlapConflict[];
  readonly narrowPassages: readonly NarrowPassageItem[];
  readonly occupancyExclusionGroups: readonly OccupancyExclusionGroup[];
  readonly maxCompatiblePositionIds: readonly string[];
  readonly movingRouteValidation: readonly MovingRouteValidationItem[];
  readonly evidenceValidation: EvidenceValidationSummary;
  readonly anchorValidation: readonly AnchorAccessibilityItem[];
  readonly doorwayValidation: readonly DoorwayValidationItem[];
  readonly roomValidation: readonly RoomAccessValidationItem[];
  readonly routeValidation: readonly RouteValidationItem[];
  readonly capacitySummary: CapacitySummary;
  readonly referentialIntegrity: ReferentialIntegrityResult;
  readonly unresolvedIssues: readonly string[];
}

function areStructuralParts(a: SpatialObstacle, b: SpatialObstacle): boolean {
  if (a.parentId && a.parentId === b.id) return true;
  if (b.parentId && b.parentId === a.id) return true;
  if (a.parentId && b.parentId && a.parentId === b.parentId) return true;
  if (a.category === 'fence' && b.category === 'fence') return true;
  if (a.category === 'wall' && b.category === 'wall') return true;
  return false;
}

function isIntentionalFlushSeam(
  a: SpatialObstacle,
  b: SpatialObstacle,
  sep: number,
): boolean {
  if (
    (a.category === 'bench' && b.category === 'planter') ||
    (a.category === 'planter' && b.category === 'bench')
  ) {
    const sufA = a.id.split('_').pop();
    const sufB = b.id.split('_').pop();
    return sufA !== undefined && sufA === sufB;
  }
  if (
    ((a.category === 'furniture' && b.category === 'wall') ||
      (a.category === 'wall' && b.category === 'furniture')) &&
    sep >= 0 &&
    sep <= 0.15
  ) {
    return true;
  }
  return false;
}

function mergeGridCellsToRects(
  mask: Uint8Array,
  cols: number,
  rows: number,
  bounds: SpatialBounds2D,
  cellSize: number,
): MergedRectXZ[] {
  const rects: MergedRectXZ[] = [];
  for (let r = 0; r < rows; r++) {
    const z0 = Number((bounds.minZ + r * cellSize).toFixed(3));
    const z1 = Number((bounds.minZ + (r + 1) * cellSize).toFixed(3));
    let c = 0;
    while (c < cols) {
      if (mask[r * cols + c] === 1) {
        const startC = c;
        while (c < cols && mask[r * cols + c] === 1) c++;
        const x0 = Number((bounds.minX + startC * cellSize).toFixed(3));
        const x1 = Number((bounds.minX + c * cellSize).toFixed(3));
        rects.push([x0, z0, x1, z1]);
      } else {
        c++;
      }
    }
  }
  return rects;
}

function extractIsolatedPockets(
  isolatedMask: Uint8Array,
  cols: number,
  rows: number,
  bounds: SpatialBounds2D,
  cellSize: number,
): IsolatedAreaPocket[] {
  const seen = new Uint8Array(cols * rows);
  const pockets: IsolatedAreaPocket[] = [];
  const cellArea = cellSize * cellSize;
  const dirs = [1, -1, cols, -cols];

  for (let i = 0; i < isolatedMask.length; i++) {
    if (isolatedMask[i] !== 1 || seen[i] === 1) continue;
    const queue = [i];
    seen[i] = 1;
    let head = 0;
    let minC = cols;
    let maxC = 0;
    let minR = rows;
    let maxR = 0;
    let sumX = 0;
    let sumZ = 0;

    while (head < queue.length) {
      const curr = queue[head++];
      const cc = curr % cols;
      const cr = Math.floor(curr / cols);
      if (cc < minC) minC = cc;
      if (cc > maxC) maxC = cc;
      if (cr < minR) minR = cr;
      if (cr > maxR) maxR = cr;
      sumX += bounds.minX + (cc + 0.5) * cellSize;
      sumZ += bounds.minZ + (cr + 0.5) * cellSize;

      for (let d = 0; d < 4; d++) {
        const next = curr + dirs[d];
        if (next < 0 || next >= isolatedMask.length) continue;
        if (d === 0 && cc === cols - 1) continue;
        if (d === 1 && cc === 0) continue;
        if (isolatedMask[next] === 1 && seen[next] === 0) {
          seen[next] = 1;
          queue.push(next);
        }
      }
    }

    const area = queue.length * cellArea;
    if (area >= 0.25) {
      pockets.push({
        id: `ISOLATED_${pockets.length + 1}`,
        areaSqm: Number(area.toFixed(2)),
        centerX: Number((sumX / queue.length).toFixed(2)),
        centerZ: Number((sumZ / queue.length).toFixed(2)),
        boundsXZ: [
          Number((bounds.minX + minC * cellSize).toFixed(2)),
          Number((bounds.minZ + minR * cellSize).toFixed(2)),
          Number((bounds.minX + (maxC + 1) * cellSize).toFixed(2)),
          Number((bounds.minZ + (maxR + 1) * cellSize).toFixed(2)),
        ],
      });
    }
  }
  return pockets;
}

export function getObstacleColliderBoundsXZ(
  obs: SpatialObstacle,
): MergedRectXZ {
  if (obs.shape === 'segment') {
    const x2 = obs.x2 ?? obs.x;
    const z2 = obs.z2 ?? obs.z;
    return [
      Number(Math.min(obs.x, x2).toFixed(3)),
      Number(Math.min(obs.z, z2).toFixed(3)),
      Number(Math.max(obs.x, x2).toFixed(3)),
      Number(Math.max(obs.z, z2).toFixed(3)),
    ];
  }
  if (obs.shape === 'circle') {
    return [
      Number((obs.x - obs.radius).toFixed(3)),
      Number((obs.z - obs.radius).toFixed(3)),
      Number((obs.x + obs.radius).toFixed(3)),
      Number((obs.z + obs.radius).toFixed(3)),
    ];
  }
  if (obs.rotationY === 0) {
    return [
      Number((obs.x - obs.width / 2).toFixed(3)),
      Number((obs.z - obs.depth / 2).toFixed(3)),
      Number((obs.x + obs.width / 2).toFixed(3)),
      Number((obs.z + obs.depth / 2).toFixed(3)),
    ];
  }
  const corners = getOrientedBoxCorners(obs);
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [cx, cz] of corners) {
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cz < minZ) minZ = cz;
    if (cz > maxZ) maxZ = cz;
  }
  return [
    Number(minX.toFixed(3)),
    Number(minZ.toFixed(3)),
    Number(maxX.toFixed(3)),
    Number(maxZ.toFixed(3)),
  ];
}

function toColliderExport(obs: SpatialObstacle): ColliderBoundsExport {
  return {
    id: obs.id,
    label: obs.label,
    category: obs.category,
    shape: obs.shape,
    x: Number(obs.x.toFixed(3)),
    z: Number(obs.z.toFixed(3)),
    width: Number(obs.width.toFixed(3)),
    depth: Number(obs.depth.toFixed(3)),
    height: Number(obs.height.toFixed(3)),
    radius: Number(obs.radius.toFixed(3)),
    rotationY: Number(obs.rotationY.toFixed(4)),
    colliderBoundsXZ: getObstacleColliderBoundsXZ(obs),
    ...(obs.shape === 'segment'
      ? {
          segmentEndpointsXZ: [
            obs.x,
            obs.z,
            obs.x2 ?? obs.x,
            obs.z2 ?? obs.z,
          ] as const,
        }
      : {}),
  };
}

function runGridReachability(
  obstacles: readonly SpatialObstacle[],
  bounds: SpatialBounds2D,
  cellSize: number,
  spawnXZ: readonly [number, number],
) {
  const cols = Math.round((bounds.maxX - bounds.minX) / cellSize);
  const rows = Math.round((bounds.maxZ - bounds.minZ) / cellSize);
  const totalCells = cols * rows;
  const physicallyEmpty = new Uint8Array(totalCells);
  const playerClear = new Uint8Array(totalCells);
  const reachableCenter = new Uint8Array(totalCells);
  const accessibleSwept = new Uint8Array(totalCells);
  const isolatedMask = new Uint8Array(totalCells);

  let emptyCount = 0;

  for (let r = 0; r < rows; r++) {
    const wz = bounds.minZ + (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const wx = bounds.minX + (c + 0.5) * cellSize;
      const idx = r * cols + c;
      let insideCollider = false;
      let minDist = Infinity;

      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        const sd = signedDistanceToObstacle(wx, wz, obs);
        if (obs.shape === 'segment') {
          if (sd <= 0.03) insideCollider = true;
        } else if (sd <= 0) {
          insideCollider = true;
        }
        if (sd < minDist) minDist = sd;
      }

      if (!insideCollider) {
        physicallyEmpty[idx] = 1;
        emptyCount++;
        if (
          wx >= bounds.minX + PLAYER_SPEC.effectiveRadius - 1e-4 &&
          wx <= bounds.maxX - PLAYER_SPEC.effectiveRadius + 1e-4 &&
          wz >= bounds.minZ + PLAYER_SPEC.effectiveRadius - 1e-4 &&
          wz <= bounds.maxZ - PLAYER_SPEC.effectiveRadius + 1e-4 &&
          minDist >= PLAYER_SPEC.effectiveRadius - 1e-4
        ) {
          playerClear[idx] = 1;
        }
      }
    }
  }

  const spawnC = Math.max(
    0,
    Math.min(cols - 1, Math.floor((spawnXZ[0] - bounds.minX) / cellSize)),
  );
  const spawnR = Math.max(
    0,
    Math.min(rows - 1, Math.floor((spawnXZ[1] - bounds.minZ) / cellSize)),
  );
  const spawnIdx = spawnR * cols + spawnC;

  const queue: number[] = [];
  if (playerClear[spawnIdx] === 1) {
    reachableCenter[spawnIdx] = 1;
    queue.push(spawnIdx);
  } else {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nc = spawnC + dc;
        const nr = spawnR + dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
          const nIdx = nr * cols + nc;
          if (playerClear[nIdx] === 1 && reachableCenter[nIdx] === 0) {
            reachableCenter[nIdx] = 1;
            queue.push(nIdx);
          }
        }
      }
    }
  }

  let head = 0;
  const bfsDirs = [1, -1, cols, -cols];
  while (head < queue.length) {
    const curr = queue[head++];
    const cc = curr % cols;
    for (let d = 0; d < 4; d++) {
      const next = curr + bfsDirs[d];
      if (next < 0 || next >= totalCells) continue;
      if (d === 0 && cc === cols - 1) continue;
      if (d === 1 && cc === 0) continue;
      if (playerClear[next] === 1 && reachableCenter[next] === 0) {
        reachableCenter[next] = 1;
        queue.push(next);
      }
    }
  }

  const sweepCells = Math.ceil(PLAYER_SPEC.halfRadius / cellSize);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (reachableCenter[r * cols + c] !== 1) continue;
      for (let dr = -sweepCells; dr <= sweepCells; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= rows) continue;
        for (let dc = -sweepCells; dc <= sweepCells; dc++) {
          const nc = c + dc;
          if (nc < 0 || nc >= cols) continue;
          if (
            Math.hypot(dc * cellSize, dr * cellSize) <=
            PLAYER_SPEC.halfRadius + cellSize * 0.5
          ) {
            const idx = nr * cols + nc;
            if (physicallyEmpty[idx] === 1) accessibleSwept[idx] = 1;
          }
        }
      }
    }
  }

  let accessibleCount = 0;
  let isolatedCount = 0;
  for (let i = 0; i < totalCells; i++) {
    if (accessibleSwept[i] === 1) {
      accessibleCount++;
    } else if (physicallyEmpty[i] === 1) {
      isolatedMask[i] = 1;
      isolatedCount++;
    }
  }

  return {
    cols,
    rows,
    emptyCount,
    accessibleCount,
    isolatedCount,
    reachableCenter,
    accessibleSwept,
    isolatedMask,
  };
}

function isReachableAtPoint(
  px: number,
  pz: number,
  reachableCenter: Uint8Array,
  cols: number,
  rows: number,
  bounds: SpatialBounds2D,
  cellSize: number,
  toleranceM = 0.45,
): boolean {
  const minC = Math.max(
    0,
    Math.floor((px - toleranceM - bounds.minX) / cellSize),
  );
  const maxC = Math.min(
    cols - 1,
    Math.floor((px + toleranceM - bounds.minX) / cellSize),
  );
  const minR = Math.max(
    0,
    Math.floor((pz - toleranceM - bounds.minZ) / cellSize),
  );
  const maxR = Math.min(
    rows - 1,
    Math.floor((pz + toleranceM - bounds.minZ) / cellSize),
  );
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (reachableCenter[r * cols + c] !== 1) continue;
      const wx = bounds.minX + (c + 0.5) * cellSize;
      const wz = bounds.minZ + (r + 0.5) * cellSize;
      if (Math.hypot(wx - px, wz - pz) <= toleranceM) return true;
    }
  }
  return false;
}

function hasSightlineBetween(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  wallsOnly: readonly SpatialObstacle[],
): boolean {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(2, Math.ceil(dist / 0.25));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x0 + (x1 - x0) * t;
    const pz = z0 + (z1 - z0) * t;
    for (const w of wallsOnly) {
      if (signedDistanceToObstacle(px, pz, w) <= 0.08) return false;
    }
  }
  return true;
}

function positionToObstacles(
  pos: SeatAnchor | StandingPosition | MovingPositionRoute,
): SpatialObstacle[] {
  if ('parentFurnitureId' in pos) {
    const [minX, minY, minZ, maxX, maxY, maxZ] = pos.occupiedVolume.boundsXYZ;
    return [
      {
        id: pos.id,
        label: pos.id,
        category: 'npc_spawn',
        parentId: pos.parentFurnitureId,
        shape: 'box',
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        width: maxX - minX,
        depth: maxZ - minZ,
        height: maxY - minY,
        radius: 0,
        rotationY: 0,
        insideCampus: true,
      },
    ];
  }
  if ('occupiedVolume' in pos) {
    const [minX, minY, minZ, maxX, maxY, maxZ] = pos.occupiedVolume.boundsXYZ;
    return [
      {
        id: pos.id,
        label: pos.id,
        category: 'npc_spawn',
        shape: 'box',
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        width: maxX - minX,
        depth: maxZ - minZ,
        height: maxY - minY,
        radius: 0,
        rotationY: 0,
        insideCampus: true,
      },
    ];
  }
  // MovingPositionRoute -> swept segment boxes (or stopping point for occupancy simulation)
  return pos.sweptEnvelopeBoundsXZ.map(([minX, minZ, maxX, maxZ], idx) => ({
    id: `${pos.id}_SEG_${idx}`,
    label: pos.label,
    category: 'npc_spawn',
    parentId: pos.id,
    shape: 'box',
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    width: maxX - minX,
    depth: maxZ - minZ,
    height: pos.bodyHeight,
    radius: 0,
    rotationY: 0,
    insideCampus: true,
  }));
}

function evidenceToObstacle(ev: EvidenceMarker): SpatialObstacle {
  return {
    id: ev.id,
    label: ev.label,
    category: 'projection',
    shape: 'circle',
    x: ev.positionXYZ[0],
    z: ev.positionXYZ[2],
    width: ev.radius * 2,
    depth: ev.radius * 2,
    height: 0.45,
    radius: ev.radius,
    rotationY: 0,
    insideCampus: true,
  };
}

export function analyzeEnvironmentSpatial(params: {
  scopeId: string;
  scopeName: string;
  isInterior: boolean;
  bounds: SpatialBounds2D;
  previousFootprint: readonly [number, number];
  cellSize: number;
  spawnXZ: readonly [number, number];
  staticObstacles: readonly SpatialObstacle[];
  roomsMeta: readonly InteriorRoomSpec[];
  populationPlan: EnvironmentPopulationPlan;
  protectedRoutes: readonly ProtectedRoute[];
  doorways: readonly DoorwayMarkerSpec[];
  rooms: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly enclosed: boolean;
    readonly x: number;
    readonly z: number;
  }>;
}): SpatialAnalysisResult {
  const {
    scopeId,
    scopeName,
    isInterior,
    bounds,
    previousFootprint,
    cellSize,
    spawnXZ,
    staticObstacles,
    roomsMeta,
    populationPlan,
    protectedRoutes,
    doorways,
    rooms,
  } = params;

  const {
    seatAnchors,
    standingPositions,
    movingRoutes,
    interactionAnchors,
    evidenceMarkers,
  } = populationPlan;

  const widthM = bounds.maxX - bounds.minX;
  const depthM = bounds.maxZ - bounds.minZ;
  const cellArea = cellSize * cellSize;
  const totalFloorAreaSqm = Number((widthM * depthM).toFixed(2));

  // 1. Static architecture overlaps & clearances
  const staticOverlaps: OverlapConflict[] = [];
  const narrowPassages: NarrowPassageItem[] = [];
  const pendingFurnWallGaps: Array<{
    furn: SpatialObstacle;
    wall: SpatialObstacle;
    sep: number;
    midX: number;
    midZ: number;
  }> = [];
  let minClearanceM: number | null = null;
  let minClearancePair = 'None';

  for (let i = 0; i < staticObstacles.length; i++) {
    for (let j = i + 1; j < staticObstacles.length; j++) {
      const a = staticObstacles[i];
      const b = staticObstacles[j];
      if (areStructuralParts(a, b)) continue;
      const sep = obstacleSeparationDistance(a, b);
      const midX = Number(((a.x + b.x) / 2).toFixed(2));
      const midZ = Number(((a.z + b.z) / 2).toFixed(2));

      if (sep < -0.02) {
        staticOverlaps.push({
          idA: a.id,
          idB: b.id,
          categoryA: a.category,
          categoryB: b.category,
          penetrationM: Number(Math.abs(sep).toFixed(3)),
          x: midX,
          z: midZ,
        });
        if (minClearanceM === null || sep < minClearanceM) {
          minClearanceM = Number(sep.toFixed(3));
          minClearancePair = `${a.id} ↔ ${b.id}`;
        }
        continue;
      }

      if (isIntentionalFlushSeam(a, b, sep)) continue;

      if (
        sep >= 0 &&
        (a.insideCampus || isInterior) &&
        (b.insideCampus || isInterior)
      ) {
        const isFurnWallPair =
          (a.category === 'furniture' && b.category === 'wall') ||
          (a.category === 'wall' && b.category === 'furniture');

        if (isFurnWallPair && sep < PLAYER_SPEC.minPassageWidth - 1e-4) {
          const furn = a.category === 'furniture' ? a : b;
          const wall = a.category === 'wall' ? a : b;
          pendingFurnWallGaps.push({furn, wall, sep, midX, midZ});
          continue;
        }

        if (minClearanceM === null || sep < minClearanceM) {
          minClearanceM = Number(sep.toFixed(3));
          minClearancePair = `${a.id} ↔ ${b.id}`;
        }
        if (sep < PLAYER_SPEC.minPassageWidth - 1e-4) {
          narrowPassages.push({
            idA: a.id,
            idB: b.id,
            categoryA: a.category,
            categoryB: b.category,
            gapM: Number(sep.toFixed(3)),
            requiredM: PLAYER_SPEC.minPassageWidth,
            x: midX,
            z: midZ,
          });
        }
      }
    }
  }

  // 2. NPC body volumes vs static obstacles (intentional parent furniture overlap permitted for SEATED!)
  const npcVolumeCollisions: OverlapConflict[] = [];
  for (const seat of seatAnchors) {
    const [box] = positionToObstacles(seat);
    for (const obs of staticObstacles) {
      if (obs.id === seat.parentFurnitureId) continue; // Intentional seating contact permitted
      const sep = obstacleSeparationDistance(box, obs);
      if (sep < -0.02) {
        npcVolumeCollisions.push({
          idA: seat.id,
          idB: obs.id,
          categoryA: 'SEATED',
          categoryB: obs.category,
          penetrationM: Number(Math.abs(sep).toFixed(3)),
          x: Number(box.x.toFixed(2)),
          z: Number(box.z.toFixed(2)),
        });
      }
    }
  }

  for (const st of standingPositions) {
    const [box] = positionToObstacles(st);
    for (const obs of staticObstacles) {
      const sep = obstacleSeparationDistance(box, obs);
      if (sep < -0.02) {
        npcVolumeCollisions.push({
          idA: st.id,
          idB: obs.id,
          categoryA: 'STANDING',
          categoryB: obs.category,
          penetrationM: Number(Math.abs(sep).toFixed(3)),
          x: Number(box.x.toFixed(2)),
          z: Number(box.z.toFixed(2)),
        });
      }
    }
  }

  // 3. Moving Route Complete Swept-Envelope Validation (vs walls, furniture, seated & standing NPCs, >= 0.80 m passage)
  const seatedAndStandingBoxes: SpatialObstacle[] = [
    ...seatAnchors.flatMap((s) => positionToObstacles(s)),
    ...standingPositions.flatMap((st) => positionToObstacles(st)),
  ];

  const movingRouteValidation: MovingRouteValidationItem[] = movingRoutes.map(
    (mr) => {
      const wps = mr.waypointsXZ;
      const segCount =
        mr.motionMode === 'CONTINUOUS_LOOP' ? wps.length : wps.length - 1;
      let axisAligned = segCount > 0;
      for (let i = 0; i < segCount; i++) {
        const [x0, z0] = wps[i];
        const [x1, z1] = wps[(i + 1) % wps.length];
        if (Math.abs(x1 - x0) > 1e-4 && Math.abs(z1 - z0) > 1e-4) {
          axisAligned = false;
        }
      }

      const segBoxes = positionToObstacles(mr);
      const blockingStaticIds: string[] = [];
      const blockingNpcIds: string[] = [];
      let minClearanceAlongside = Infinity;

      for (const segBox of segBoxes) {
        for (const obs of staticObstacles) {
          if (!isInterior && !obs.insideCampus) continue;
          const sep = obstacleSeparationDistance(segBox, obs);
          if (sep < -0.02) {
            if (!blockingStaticIds.includes(obs.id)) {
              blockingStaticIds.push(obs.id);
            }
          }
          if (sep < minClearanceAlongside) {
            minClearanceAlongside = sep;
          }
        }

        for (const npcBox of seatedAndStandingBoxes) {
          const sep = obstacleSeparationDistance(segBox, npcBox);
          if (sep < -0.02) {
            if (!blockingNpcIds.includes(npcBox.id)) {
              blockingNpcIds.push(npcBox.id);
            }
          }
          if (sep < minClearanceAlongside) {
            minClearanceAlongside = sep;
          }
        }

        // Also check against other moving routes if multiple exist (e.g., Exterior)
        for (const otherMr of movingRoutes) {
          if (otherMr.id === mr.id) continue;
          const otherBoxes = positionToObstacles(otherMr);
          for (const ob of otherBoxes) {
            const sep = obstacleSeparationDistance(segBox, ob);
            if (sep < -0.02 && !blockingNpcIds.includes(otherMr.id)) {
              blockingNpcIds.push(otherMr.id);
            }
            if (sep < minClearanceAlongside) {
              minClearanceAlongside = sep;
            }
          }
        }
      }

      const clampedMinClearance =
        minClearanceAlongside === Infinity
          ? 0
          : Number(Math.max(0, minClearanceAlongside).toFixed(3));
      const hasRequiredPassageAlongside =
        clampedMinClearance >= PLAYER_SPEC.minPassageWidth - 1e-4;

      const stopClear = isPointClear(
        mr.stoppingPointXZ[0],
        mr.stoppingPointXZ[1],
        [...staticObstacles, ...seatedAndStandingBoxes],
        PLAYER_SPEC.halfRadius,
        bounds,
      );

      const allBlocking = [...blockingStaticIds, ...blockingNpcIds];
      const envelopeClear = blockingStaticIds.length === 0;
      const envelopeClearOfNpcPositions = blockingNpcIds.length === 0;

      return {
        id: mr.id,
        shape: mr.shape,
        motionMode: mr.motionMode,
        waypointsXZ: mr.waypointsXZ,
        sweptEnvelopeBoundsXZ: mr.sweptEnvelopeBoundsXZ,
        stoppingPointXZ: mr.stoppingPointXZ,
        fullEnvelopeChecked: segBoxes.length > 0 && mr.sweptEnvelopeBoundsXZ.length === segCount,
        axisAligned,
        envelopeClear,
        envelopeClearOfNpcPositions,
        minClearanceAlongsideM: clampedMinClearance,
        hasRequiredPassageAlongside,
        stoppingPointClear: stopClear,
        anchorReachable: false, // Finalized after BFS & cycle accessibility check
        cyclePreservesAllAccessibility: false, // Finalized after cycle accessibility check
        valid: false,
        blockingObstacleIds: allBlocking,
      };
    },
  );

  // 4. Pairwise Simultaneous Occupancy Compatibility & Exclusion Groups
  const allPositionItems: Array<{
    id: string;
    kind: 'SEATED' | 'STANDING' | 'MOVING';
    boxes: SpatialObstacle[];
  }> = [
    ...seatAnchors.map((s) => ({
      id: s.id,
      kind: 'SEATED' as const,
      boxes: positionToObstacles(s),
    })),
    ...standingPositions.map((st) => ({
      id: st.id,
      kind: 'STANDING' as const,
      boxes: positionToObstacles(st),
    })),
    ...movingRoutes.map((m) => ({
      id: m.id,
      kind: 'MOVING' as const,
      boxes: positionToObstacles(m),
    })),
  ];

  const conflictAdj = new Map<string, Set<string>>();
  for (const p of allPositionItems) conflictAdj.set(p.id, new Set());
  const exclusionGroups: OccupancyExclusionGroup[] = [];

  for (let i = 0; i < allPositionItems.length; i++) {
    for (let j = i + 1; j < allPositionItems.length; j++) {
      const a = allPositionItems[i];
      const b = allPositionItems[j];
      let minSep = Infinity;
      for (const ba of a.boxes) {
        for (const bb of b.boxes) {
          const sep = obstacleSeparationDistance(ba, bb);
          if (sep < minSep) minSep = sep;
        }
      }
      // Body penetration or standing/moving conflict (< 0.05m for seats on same furniture, < 0.80m for standing/moving)
      const minRequired =
        a.kind === 'SEATED' && b.kind === 'SEATED' ? 0.02 : 0.35;
      if (minSep < minRequired) {
        conflictAdj.get(a.id)!.add(b.id);
        conflictAdj.get(b.id)!.add(a.id);
        exclusionGroups.push({
          id: `EX_${exclusionGroups.length + 1}`,
          reason:
            minSep < 0
              ? `Occupied volume intersection (${Math.abs(minSep).toFixed(2)}m)`
              : `Insufficient clearance (${minSep.toFixed(2)}m < ${minRequired.toFixed(2)}m)`,
          positionIds: [a.id, b.id],
          maxSimultaneous: 1,
        });
      }
    }
  }

  // Greedy minimum-degree independent set for max compatible simultaneous occupancy
  const sortedByDegree = [...allPositionItems].sort(
    (a, b) =>
      (conflictAdj.get(a.id)?.size ?? 0) - (conflictAdj.get(b.id)?.size ?? 0),
  );
  const chosenSet = new Set<string>();
  for (const item of sortedByDegree) {
    const conflicts = conflictAdj.get(item.id)!;
    let compatible = true;
    for (const cId of conflicts) {
      if (chosenSet.has(cId)) {
        compatible = false;
        break;
      }
    }
    if (compatible) chosenSet.add(item.id);
  }
  const maxCompatiblePositionIds = Array.from(chosenSet);

  // 5. Base Grid Reachability (treats static NPC spawn points as reserved physical objects even when unoccupied)
  const reservedStaticNpcObstacles: SpatialObstacle[] = [
    ...seatAnchors.flatMap((s) => positionToObstacles(s)),
    ...standingPositions.flatMap((st) => positionToObstacles(st)),
  ];

  // Check traversable clearances against reserved static NPC spawn points (excluding intentionally inaccessible gaps)
  for (let i = 0; i < reservedStaticNpcObstacles.length; i++) {
    const npcObs = reservedStaticNpcObstacles[i];
    for (let j = 0; j < staticObstacles.length; j++) {
      const stObs = staticObstacles[j];
      if (!isInterior && !stObs.insideCampus) continue;
      if (npcObs.parentId && npcObs.parentId === stObs.id) continue;
      const sep = obstacleSeparationDistance(npcObs, stObs);
      // Skip intentionally flush/wall-adjacent gaps (<= 0.35 m); flag genuine narrow traversable pinches (0.35 m < sep < 0.80 m)
      if (
        sep > 0.35 &&
        sep < PLAYER_SPEC.minPassageWidth - 1e-4 &&
        stObs.category !== 'wall' &&
        stObs.category !== 'fence'
      ) {
        narrowPassages.push({
          idA: npcObs.id,
          idB: stObs.id,
          categoryA: 'STATIC_NPC_SPAWN',
          categoryB: stObs.category,
          gapM: Number(sep.toFixed(3)),
          requiredM: PLAYER_SPEC.minPassageWidth,
          x: Number(((npcObs.x + stObs.x) / 2).toFixed(2)),
          z: Number(((npcObs.z + stObs.z) / 2).toFixed(2)),
        });
      }
    }
  }

  const baseGrid = runGridReachability(
    [...staticObstacles, ...reservedStaticNpcObstacles],
    bounds,
    cellSize,
    spawnXZ,
  );
  const accessibleRects = mergeGridCellsToRects(
    baseGrid.accessibleSwept,
    baseGrid.cols,
    baseGrid.rows,
    bounds,
    cellSize,
  );
  const isolatedRects = mergeGridCellsToRects(
    baseGrid.isolatedMask,
    baseGrid.cols,
    baseGrid.rows,
    bounds,
    cellSize,
  );
  const isolatedPockets = extractIsolatedPockets(
    baseGrid.isolatedMask,
    baseGrid.cols,
    baseGrid.rows,
    bounds,
    cellSize,
  );

  // 6. Simulated Full-Occupancy Grid Reachability (static + max compatible occupied NPC volumes + floor/outdoor evidence)
  const fullOccNpcObstacles: SpatialObstacle[] = [];
  for (const s of seatAnchors) {
    if (chosenSet.has(s.id)) fullOccNpcObstacles.push(...positionToObstacles(s));
  }
  for (const st of standingPositions) {
    if (chosenSet.has(st.id)) fullOccNpcObstacles.push(...positionToObstacles(st));
  }
  for (const m of movingRoutes) {
    if (chosenSet.has(m.id)) {
      // Stopping body volume represents stationary dialogue/block check in full occupancy
      fullOccNpcObstacles.push({
        id: `${m.id}_STOP`,
        label: m.label,
        category: 'npc_spawn',
        shape: 'box',
        x: m.stoppingPointXZ[0],
        z: m.stoppingPointXZ[1],
        width: m.bodyWidth,
        depth: m.bodyDepth,
        height: m.bodyHeight,
        radius: 0,
        rotationY: 0,
        insideCampus: true,
      });
    }
  }
  const floorEvidenceObstacles: SpatialObstacle[] = evidenceMarkers
    .filter((ev) => ev.blocksFloorPassage)
    .map(evidenceToObstacle);

  const fullOccGrid = runGridReachability(
    [...staticObstacles, ...fullOccNpcObstacles, ...floorEvidenceObstacles],
    bounds,
    cellSize,
    spawnXZ,
  );
  const fullOccupancyAccessibleRects = mergeGridCellsToRects(
    fullOccGrid.accessibleSwept,
    fullOccGrid.cols,
    fullOccGrid.rows,
    bounds,
    cellSize,
  );
  const fullOccupancyIsolatedRects = mergeGridCellsToRects(
    fullOccGrid.isolatedMask,
    fullOccGrid.cols,
    fullOccGrid.rows,
    bounds,
    cellSize,
  );

  // 7. Required Navigation & Interaction Space Areas
  const requiredNavigationAreaSqm = Number(
    protectedRoutes
      .reduce((acc, r) => {
        let len = 0;
        for (let i = 0; i < r.waypoints.length - 1; i++) {
          len += Math.hypot(
            r.waypoints[i + 1][0] - r.waypoints[i][0],
            r.waypoints[i + 1][1] - r.waypoints[i][1],
          );
        }
        return acc + len * r.minWidth;
      }, 0)
      .toFixed(2),
  );
  const interactionSpaceAreaSqm = Number(
    (interactionAnchors.length * (Math.PI * 0.45 * 0.45)).toFixed(2),
  );

  const totalFreeFloorAreaSqm = Number((baseGrid.emptyCount * cellArea).toFixed(2));
  const accessibleFloorAreaSqm = Number(
    (baseGrid.accessibleCount * cellArea).toFixed(2),
  );
  const nonRequiredIsolatedAreaSqm = Number(
    (baseGrid.isolatedCount * cellArea).toFixed(2),
  );
  const occupiedStaticAreaSqm = Number(
    Math.max(0, totalFloorAreaSqm - totalFreeFloorAreaSqm).toFixed(2),
  );
  const fullOccupancyAccessibleAreaSqm = Number(
    (fullOccGrid.accessibleCount * cellArea).toFixed(2),
  );

  // 8. Validate Interaction Anchors (base + full-occupancy reachability + sightline)
  const wallsOnly = staticObstacles.filter(
    (o) => o.category === 'wall' || o.category === 'fence',
  );
  const anchorValidation: AnchorAccessibilityItem[] = interactionAnchors.map(
    (ia) => {
      const [ax, az] = ia.playerXZ;
      const clearOfObstacles = isPointClear(
        ax,
        az,
        staticObstacles,
        PLAYER_SPEC.halfRadius,
        bounds,
      );
      const reachableBase = isReachableAtPoint(
        ax,
        az,
        baseGrid.reachableCenter,
        baseGrid.cols,
        baseGrid.rows,
        bounds,
        cellSize,
      );
      const reachableFullOccupancy = isReachableAtPoint(
        ax,
        az,
        fullOccGrid.reachableCenter,
        fullOccGrid.cols,
        fullOccGrid.rows,
        bounds,
        cellSize,
      );

      let tx = ax;
      let tz = az;
      if (ia.targetKind === 'EVIDENCE') {
        const ev = evidenceMarkers.find((e) => e.id === ia.targetId);
        if (ev) {
          tx = ev.positionXYZ[0];
          tz = ev.positionXYZ[2];
        }
      } else {
        const seat = seatAnchors.find((s) => s.id === ia.targetId);
        const st = standingPositions.find((s) => s.id === ia.targetId);
        const mv = movingRoutes.find((m) => m.id === ia.targetId);
        if (seat) {
          tx = seat.positionXYZ[0];
          tz = seat.positionXYZ[2];
        } else if (st) {
          tx = st.positionXYZ[0];
          tz = st.positionXYZ[2];
        } else if (mv) {
          tx = mv.stoppingPointXZ[0];
          tz = mv.stoppingPointXZ[1];
        }
      }
      const lineOfSightClear =
        !ia.requiresLineOfSight || hasSightlineBetween(ax, az, tx, tz, wallsOnly);

      return {
        anchorId: ia.id,
        targetId: ia.targetId,
        targetKind: ia.targetKind,
        interactionType: ia.interactionType,
        playerXZ: ia.playerXZ,
        clearOfObstacles,
        reachableBase,
        reachableFullOccupancy,
        lineOfSightClear,
      };
    },
  );

  // Sync moving route anchor reachability & full-cycle accessibility preservation
  const finalizedMovingValidation = movingRouteValidation.map((m) => {
    const mr = movingRoutes.find((r) => r.id === m.id);
    const anchorRes = anchorValidation.find((a) => a.targetId === m.id);
    const anchorReachable = anchorRes
      ? anchorRes.reachableBase && anchorRes.reachableFullOccupancy
      : false;

    let cyclePreservesAllAccessibility = false;
    if (mr && m.fullEnvelopeChecked) {
      // Sample the moving NPC's actual 0.60 x 0.60 m occupied body volume across the entire movement cycle
      // (including stoppingPointXZ) rather than blocking the entire swept envelope simultaneously.
      const cycleTests: Array<{
        isStoppingPoint: boolean;
        obstacles: SpatialObstacle[];
      }> = [
        {
          isStoppingPoint: true,
          obstacles: [
            {
              id: `${mr.id}_STOP`,
              label: mr.label,
              category: 'npc_spawn',
              shape: 'box',
              x: mr.stoppingPointXZ[0],
              z: mr.stoppingPointXZ[1],
              width: mr.bodyWidth,
              depth: mr.bodyDepth,
              height: mr.bodyHeight,
              radius: 0,
              rotationY: 0,
              insideCampus: true,
            },
          ],
        },
      ];

      const wps = mr.waypointsXZ;
      const segCount =
        mr.motionMode === 'CONTINUOUS_LOOP' ? wps.length : wps.length - 1;
      for (let i = 0; i < segCount; i++) {
        const [x0, z0] = wps[i];
        const [x1, z1] = wps[(i + 1) % wps.length];
        const len = Math.hypot(x1 - x0, z1 - z0);
        const steps = Math.max(4, Math.ceil(len / 1.0));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          cycleTests.push({
            isStoppingPoint: false,
            obstacles: [
              {
                id: `${mr.id}_STEP`,
                label: mr.label,
                category: 'npc_spawn',
                shape: 'box',
                x: x0 + (x1 - x0) * t,
                z: z0 + (z1 - z0) * t,
                width: mr.bodyWidth,
                depth: mr.bodyDepth,
                height: mr.bodyHeight,
                radius: 0,
                rotationY: 0,
                insideCampus: true,
              },
            ],
          });
        }
      }

      cyclePreservesAllAccessibility = true;
      for (const stepTest of cycleTests) {
        const g = runGridReachability(
          [
            ...staticObstacles,
            ...reservedStaticNpcObstacles,
            ...floorEvidenceObstacles,
            ...stepTest.obstacles,
          ],
          bounds,
          cellSize,
          spawnXZ,
        );

        // 1. All required enclosed rooms (0.55m tol) and open-plan halls (1.05m tol around center) remain reachable
        for (const rm of rooms) {
          const tol = rm.enclosed ? 0.55 : 1.05;
          if (
            !isReachableAtPoint(
              rm.x,
              rm.z,
              g.reachableCenter,
              g.cols,
              g.rows,
              bounds,
              cellSize,
              tol,
            )
          ) {
            cyclePreservesAllAccessibility = false;
            break;
          }
        }
        if (!cyclePreservesAllAccessibility) break;

        // 2. All entrances and doorways remain reachable
        for (const dw of doorways) {
          if (
            !isReachableAtPoint(
              dw.x,
              dw.z,
              g.reachableCenter,
              g.cols,
              g.rows,
              bounds,
              cellSize,
              0.85,
            )
          ) {
            cyclePreservesAllAccessibility = false;
            break;
          }
        }
        if (!cyclePreservesAllAccessibility) break;

        // 3. All evidence anchors and non-self interaction anchors remain reachable;
        //    at stoppingPointXZ, the route's own interaction anchor must also be reachable
        for (const ia of interactionAnchors) {
          if (ia.targetId === mr.id && !stepTest.isStoppingPoint) continue;
          if (
            !isReachableAtPoint(
              ia.playerXZ[0],
              ia.playerXZ[1],
              g.reachableCenter,
              g.cols,
              g.rows,
              bounds,
              cellSize,
            )
          ) {
            cyclePreservesAllAccessibility = false;
            break;
          }
        }
        if (!cyclePreservesAllAccessibility) break;
      }
    }

    const valid =
      m.fullEnvelopeChecked &&
      m.axisAligned &&
      m.envelopeClear &&
      m.envelopeClearOfNpcPositions &&
      m.hasRequiredPassageAlongside &&
      m.stoppingPointClear &&
      anchorReachable &&
      cyclePreservesAllAccessibility;

    return {
      ...m,
      anchorReachable,
      cyclePreservesAllAccessibility,
      valid,
    };
  });

  // 9. Doorways & Rooms (treats static NPC spawn points as reserved physical objects)
  const doorwayValidation: DoorwayValidationItem[] = doorways.map((dw) => {
    const blockedBy: string[] = [];
    const halfW = dw.width / 2;
    for (const obs of staticObstacles) {
      if (obs.category === 'wall' || obs.category === 'fence') {
        const sd = signedDistanceToObstacle(dw.x, dw.z, obs);
        if (sd < halfW - 0.05) blockedBy.push(obs.id);
      } else {
        const sd = signedDistanceToObstacle(dw.x, dw.z, obs);
        if (sd < PLAYER_SPEC.effectiveRadius) blockedBy.push(obs.id);
      }
    }
    for (const npcObs of reservedStaticNpcObstacles) {
      const sd = signedDistanceToObstacle(dw.x, dw.z, npcObs);
      if (sd < PLAYER_SPEC.effectiveRadius) blockedBy.push(npcObs.id);
    }
    return {
      id: dw.id,
      label: dw.label,
      kind: dw.kind,
      x: dw.x,
      z: dw.z,
      width: dw.width,
      unobstructed: blockedBy.length === 0,
      blockedBy,
    };
  });

  const roomValidation: RoomAccessValidationItem[] = rooms.map((rm) => ({
    id: rm.id,
    name: rm.name,
    enclosed: rm.enclosed,
    x: rm.x,
    z: rm.z,
    accessibleBase: isReachableAtPoint(
      rm.x,
      rm.z,
      baseGrid.reachableCenter,
      baseGrid.cols,
      baseGrid.rows,
      bounds,
      cellSize,
      0.55,
    ),
    accessibleFullOccupancy: isReachableAtPoint(
      rm.x,
      rm.z,
      fullOccGrid.reachableCenter,
      fullOccGrid.cols,
      fullOccGrid.rows,
      bounds,
      cellSize,
      0.55,
    ),
  }));

  // 10. Protected Navigation Routes (tested against static obstacles, walls AND reserved static NPC spawn points!)
  const routeValidation: RouteValidationItem[] = protectedRoutes.map(
    (route) => {
      const halfClear = route.minWidth / 2;
      let minSide = Infinity;
      let conflictLocation: string | undefined;
      let blockedBy: string | undefined;

      for (let seg = 0; seg < route.waypoints.length - 1; seg++) {
        const [sx, sz] = route.waypoints[seg];
        const [ex, ez] = route.waypoints[seg + 1];
        const len = Math.hypot(ex - sx, ez - sz);
        const steps = Math.max(2, Math.ceil(len / (isInterior ? 0.25 : 0.5)));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const px = sx + (ex - sx) * t;
          const pz = sz + (ez - sz) * t;
          for (const obs of staticObstacles) {
            if (!isInterior && !obs.insideCampus) continue;
            const sd = signedDistanceToObstacle(px, pz, obs);
            if (sd < minSide) minSide = sd;
            if (sd < halfClear - 0.05 && !blockedBy) {
              blockedBy = obs.id;
              conflictLocation = `(${px.toFixed(1)}, ${pz.toFixed(1)})`;
            }
          }
          for (const npcObs of reservedStaticNpcObstacles) {
            const sd = signedDistanceToObstacle(px, pz, npcObs);
            if (sd < minSide) minSide = sd;
            if (sd < halfClear - 0.05 && !blockedBy) {
              blockedBy = npcObs.id;
              conflictLocation = `(${px.toFixed(1)}, ${pz.toFixed(1)})`;
            }
          }
        }
      }

      const minMeasured =
        minSide === Infinity ? route.minWidth : Number((minSide * 2).toFixed(2));
      return {
        id: route.id,
        label: route.label,
        minWidth: route.minWidth,
        clear: !blockedBy,
        minMeasuredWidthM: Math.max(0, minMeasured),
        conflictLocation,
        blockedBy,
      };
    },
  );

  // Evaluate deferred furniture-to-wall gaps (< 0.80 m):
  // Exclude intentionally non-traversable furniture-to-wall gaps from passage warnings,
  // provided no required access (rooms, doorways, protected routes, or anchors) is affected.
  const hasAnyRequiredAccessFailure =
    roomValidation.some((r) => !r.accessibleBase || !r.accessibleFullOccupancy) ||
    doorwayValidation.some((d) => !d.unobstructed) ||
    routeValidation.some((r) => !r.clear) ||
    anchorValidation.some(
      (a) =>
        !a.clearOfObstacles ||
        !a.reachableBase ||
        !a.reachableFullOccupancy ||
        !a.lineOfSightClear,
    );

  for (const gap of pendingFurnWallGaps) {
    const affectsDoorway = doorways.some(
      (dw) =>
        signedDistanceToObstacle(dw.x, dw.z, gap.furn) <
          dw.width / 2 + PLAYER_SPEC.effectiveRadius &&
        signedDistanceToObstacle(dw.x, dw.z, gap.wall) < dw.width / 2 + 0.15,
    );

    const affectsRoute = routeValidation.some(
      (r) => !r.clear && r.blockedBy === gap.furn.id,
    );

    if (hasAnyRequiredAccessFailure || affectsDoorway || affectsRoute) {
      if (minClearanceM === null || gap.sep < minClearanceM) {
        minClearanceM = Number(gap.sep.toFixed(3));
        minClearancePair = `${gap.furn.id} ↔ ${gap.wall.id}`;
      }
      narrowPassages.push({
        idA: gap.furn.id,
        idB: gap.wall.id,
        categoryA: gap.furn.category,
        categoryB: gap.wall.category,
        gapM: Number(gap.sep.toFixed(3)),
        requiredM: PLAYER_SPEC.minPassageWidth,
        x: gap.midX,
        z: gap.midZ,
      });
    }
  }

  // 10b. Expanded Evidence Position Geometric & Passage Validation
  const evNpcOverlaps: OverlapConflict[] = [];
  const evMoveOverlaps: OverlapConflict[] = [];
  const evPairOverlaps: OverlapConflict[] = [];
  const evStaticOverlaps: OverlapConflict[] = [];
  const evNarrowPassages: NarrowPassageItem[] = [];

  for (let i = 0; i < evidenceMarkers.length; i++) {
    const ev = evidenceMarkers[i];
    const evBox = evidenceToObstacle(ev);

    // vs Seated & Standing NPC occupied volumes (no overlap allowed)
    for (const npcBox of seatedAndStandingBoxes) {
      const sep = obstacleSeparationDistance(evBox, npcBox);
      if (sep < -0.005) {
        evNpcOverlaps.push({
          idA: ev.id,
          idB: npcBox.id,
          categoryA: 'EVIDENCE',
          categoryB: 'NPC_VOLUME',
          penetrationM: Number(Math.abs(sep).toFixed(3)),
          x: Number(ev.positionXYZ[0].toFixed(2)),
          z: Number(ev.positionXYZ[2].toFixed(2)),
        });
      }
    }

    // vs Moving NPC swept movement envelopes (no overlap allowed)
    for (const mv of movingRoutes) {
      for (const segBox of positionToObstacles(mv)) {
        const sep = obstacleSeparationDistance(evBox, segBox);
        if (sep < -0.005) {
          evMoveOverlaps.push({
            idA: ev.id,
            idB: mv.id,
            categoryA: 'EVIDENCE',
            categoryB: 'MOVING_ENVELOPE',
            penetrationM: Number(Math.abs(sep).toFixed(3)),
            x: Number(ev.positionXYZ[0].toFixed(2)),
            z: Number(ev.positionXYZ[2].toFixed(2)),
          });
          break;
        }
      }
    }

    // vs other simultaneous Evidence items (prevent overlap between simultaneously placed items)
    for (let j = i + 1; j < evidenceMarkers.length; j++) {
      const other = evidenceMarkers[j];
      const sep = obstacleSeparationDistance(evBox, evidenceToObstacle(other));
      if (sep < 0.05) {
        evPairOverlaps.push({
          idA: ev.id,
          idB: other.id,
          categoryA: 'EVIDENCE',
          categoryB: 'EVIDENCE',
          penetrationM: Number(Math.max(0, -sep).toFixed(3)),
          x: Number(((ev.positionXYZ[0] + other.positionXYZ[0]) / 2).toFixed(2)),
          z: Number(((ev.positionXYZ[2] + other.positionXYZ[2]) / 2).toFixed(2)),
        });
      }
    }

    // Floor/outdoor-ground evidence vs static obstacles & >= 0.80m passage width
    if (ev.blocksFloorPassage) {
      for (const obs of staticObstacles) {
        if (!isInterior && !obs.insideCampus) continue;
        const sep = obstacleSeparationDistance(evBox, obs);
        if (sep < -0.01) {
          evStaticOverlaps.push({
            idA: ev.id,
            idB: obs.id,
            categoryA: 'EVIDENCE_FLOOR',
            categoryB: obs.category,
            penetrationM: Number(Math.abs(sep).toFixed(3)),
            x: Number(ev.positionXYZ[0].toFixed(2)),
            z: Number(ev.positionXYZ[2].toFixed(2)),
          });
        } else if (
          sep > 0.35 &&
          sep < PLAYER_SPEC.minPassageWidth - 1e-4 &&
          obs.category !== 'wall' &&
          obs.category !== 'fence'
        ) {
          // Only report non-wall-adjacent narrow pinches (> 0.35 m from object yet < 0.80 m clear)
          evNarrowPassages.push({
            idA: ev.id,
            idB: obs.id,
            categoryA: 'EVIDENCE_FLOOR',
            categoryB: obs.category,
            gapM: Number(sep.toFixed(3)),
            requiredM: PLAYER_SPEC.minPassageWidth,
            x: Number(((ev.positionXYZ[0] + obs.x) / 2).toFixed(2)),
            z: Number(((ev.positionXYZ[2] + obs.z) / 2).toFixed(2)),
          });
        }
      }
    }
  }

  const unreachableEvAnchors = anchorValidation
    .filter(
      (a) =>
        a.targetKind === 'EVIDENCE' &&
        (!a.clearOfObstacles ||
          !a.reachableBase ||
          !a.reachableFullOccupancy ||
          !a.lineOfSightClear),
    )
    .map((a) => a.anchorId);

  const independentFromCanonicalIds = evidenceMarkers.every(
    (ev) => ev.assignedCanonicalEvidenceId === null,
  );

  const evidenceValidation: EvidenceValidationSummary = {
    totalCandidatePositions: evidenceMarkers.length,
    elevatedSurfacePositions: evidenceMarkers.filter((e) => !e.blocksFloorPassage)
      .length,
    floorAndGroundPositions: evidenceMarkers.filter((e) => e.blocksFloorPassage)
      .length,
    npcVolumeOverlaps: evNpcOverlaps,
    movingEnvelopeOverlaps: evMoveOverlaps,
    pairwiseEvidenceOverlaps: evPairOverlaps,
    staticObstacleOverlaps: evStaticOverlaps,
    narrowFloorPassages: evNarrowPassages,
    unreachableAnchorIds: unreachableEvAnchors,
    independentFromCanonicalIds,
    valid:
      evidenceMarkers.length > 0 &&
      evNpcOverlaps.length === 0 &&
      evMoveOverlaps.length === 0 &&
      evPairOverlaps.length === 0 &&
      evStaticOverlaps.length === 0 &&
      evNarrowPassages.length === 0 &&
      unreachableEvAnchors.length === 0 &&
      independentFromCanonicalIds,
  };

  // 11. Capacity Summary & Unresolved Issues List
  const interactivePositions =
    seatAnchors.filter((s) => s.interactionAnchorIds.length > 0).length +
    standingPositions.filter((s) => s.interactionCapable).length +
    movingRoutes.filter((m) => m.interactionCapable).length;
  const totalPositions =
    seatAnchors.length + standingPositions.length + movingRoutes.length;

  const evidenceBySurfaceType: Record<string, number> = {};
  for (const ev of evidenceMarkers) {
    evidenceBySurfaceType[ev.surfaceType] =
      (evidenceBySurfaceType[ev.surfaceType] ?? 0) + 1;
  }

  const capacitySummary: CapacitySummary = {
    totalSeatedPositions: seatAnchors.length,
    totalStandingPositions: standingPositions.length,
    totalMovingPositions: movingRoutes.length,
    totalInteractivePositions: interactivePositions,
    decorativeOnlyPositions: totalPositions - interactivePositions,
    maxCompatibleSimultaneousOccupancy: maxCompatiblePositionIds.length,
    availableEvidencePositions: evidenceMarkers.length,
    evidenceBySurfaceType,
  };

  // 12. Duplicate ID & Referential Integrity Check
  const collectDuplicates = (ids: readonly string[]): string[] => {
    const seen = new Set<string>();
    const dups = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) dups.add(id);
      else seen.add(id);
    }
    return Array.from(dups);
  };

  const seatIds = seatAnchors.map((s) => s.id);
  const standingIds = standingPositions.map((s) => s.id);
  const movingIds = movingRoutes.map((m) => m.id);
  const allPosIds = [...seatIds, ...standingIds, ...movingIds];
  const anchorIds = interactionAnchors.map((a) => a.id);
  const evidenceIds = evidenceMarkers.map((e) => e.id);
  const staticIds = staticObstacles.map((o) => o.id);

  const duplicateSeatIds = collectDuplicates(seatIds);
  const duplicateStandingIds = collectDuplicates(standingIds);
  const duplicateMovingIds = collectDuplicates(movingIds);
  const duplicatePositionIds = collectDuplicates(allPosIds);
  const duplicateInteractionAnchorIds = collectDuplicates(anchorIds);
  const duplicateEvidenceIds = collectDuplicates(evidenceIds);
  const duplicateStaticObstacleIds = collectDuplicates(staticIds);

  const staticIdSet = new Set(staticIds);
  const anchorById = new Map<string, InteractionAnchor>();
  for (const a of interactionAnchors) {
    if (!anchorById.has(a.id)) anchorById.set(a.id, a);
  }
  const posTypeById = new Map<string, 'SEATED' | 'STANDING' | 'MOVING'>();
  for (const s of seatAnchors) posTypeById.set(s.id, 'SEATED');
  for (const s of standingPositions) posTypeById.set(s.id, 'STANDING');
  for (const m of movingRoutes) posTypeById.set(m.id, 'MOVING');
  const evidenceIdSet = new Set(evidenceIds);

  const brokenReferences: string[] = [];
  const missingParentIdInSeatId: string[] = [];

  for (const seat of seatAnchors) {
    if (!staticIdSet.has(seat.parentFurnitureId)) {
      brokenReferences.push(
        `${seat.id}: missing parentFurnitureId ${seat.parentFurnitureId}`,
      );
    }
    if (!seat.id.includes(seat.parentFurnitureId)) {
      missingParentIdInSeatId.push(
        `${seat.id} (parent ${seat.parentFurnitureId})`,
      );
    }
    for (const aId of seat.interactionAnchorIds) {
      const a = anchorById.get(aId);
      if (!a) {
        brokenReferences.push(`${seat.id}: missing anchor ${aId}`);
      } else if (a.targetId !== seat.id || a.targetKind !== 'NPC_POSITION') {
        brokenReferences.push(
          `${seat.id}: anchor ${aId} target mismatch (${a.targetKind}:${a.targetId})`,
        );
      }
    }
  }

  for (const st of standingPositions) {
    for (const aId of st.interactionAnchorIds) {
      const a = anchorById.get(aId);
      if (!a) {
        brokenReferences.push(`${st.id}: missing anchor ${aId}`);
      } else if (a.targetId !== st.id || a.targetKind !== 'NPC_POSITION') {
        brokenReferences.push(
          `${st.id}: anchor ${aId} target mismatch (${a.targetKind}:${a.targetId})`,
        );
      }
    }
  }

  for (const mv of movingRoutes) {
    for (const aId of mv.interactionAnchorIds) {
      const a = anchorById.get(aId);
      if (!a) {
        brokenReferences.push(`${mv.id}: missing anchor ${aId}`);
      } else if (a.targetId !== mv.id || a.targetKind !== 'NPC_POSITION') {
        brokenReferences.push(
          `${mv.id}: anchor ${aId} target mismatch (${a.targetKind}:${a.targetId})`,
        );
      }
    }
  }

  for (const ev of evidenceMarkers) {
    if (
      ev.supportingFurnitureId !== null &&
      !staticIdSet.has(ev.supportingFurnitureId)
    ) {
      brokenReferences.push(
        `${ev.id}: missing supportingFurnitureId ${ev.supportingFurnitureId}`,
      );
    }
    const a = anchorById.get(ev.interactionAnchorId);
    if (!a) {
      brokenReferences.push(
        `${ev.id}: missing evidence anchor ${ev.interactionAnchorId}`,
      );
    } else if (a.targetId !== ev.id || a.targetKind !== 'EVIDENCE') {
      brokenReferences.push(
        `${ev.id}: anchor ${ev.interactionAnchorId} target mismatch (${a.targetKind}:${a.targetId})`,
      );
    }
  }

  for (const ia of interactionAnchors) {
    if (ia.targetKind === 'NPC_POSITION' && !posTypeById.has(ia.targetId)) {
      brokenReferences.push(`${ia.id}: orphan NPC target ${ia.targetId}`);
    }
    if (ia.targetKind === 'EVIDENCE' && !evidenceIdSet.has(ia.targetId)) {
      brokenReferences.push(`${ia.id}: orphan evidence target ${ia.targetId}`);
    }
  }

  if (populationPlan.allSlots.length !== allPosIds.length) {
    brokenReferences.push(
      `allSlots count (${populationPlan.allSlots.length}) !== positions count (${allPosIds.length})`,
    );
  }
  for (const slot of populationPlan.allSlots) {
    if (!posTypeById.has(slot.positionId)) {
      brokenReferences.push(`allSlots orphan positionId ${slot.positionId}`);
    }
  }

  const referentialIntegrity: ReferentialIntegrityResult = {
    scopeId,
    duplicateSeatIds,
    duplicateStandingIds,
    duplicateMovingIds,
    duplicatePositionIds,
    duplicateInteractionAnchorIds,
    duplicateEvidenceIds,
    duplicateStaticObstacleIds,
    brokenReferences,
    missingParentIdInSeatId,
    valid:
      duplicateSeatIds.length === 0 &&
      duplicateStandingIds.length === 0 &&
      duplicateMovingIds.length === 0 &&
      duplicatePositionIds.length === 0 &&
      duplicateInteractionAnchorIds.length === 0 &&
      duplicateEvidenceIds.length === 0 &&
      duplicateStaticObstacleIds.length === 0 &&
      brokenReferences.length === 0 &&
      missingParentIdInSeatId.length === 0,
  };

  const unresolvedIssues: string[] = [];
  if (!referentialIntegrity.valid) {
    unresolvedIssues.push(
      `Integrity failure: dupPos=[${duplicatePositionIds.join(',')}] dupIA=[${duplicateInteractionAnchorIds.join(',')}] broken=[${brokenReferences.join(',')}]`,
    );
  }
  for (const ov of staticOverlaps) {
    unresolvedIssues.push(
      `Static overlap: ${ov.idA} ↔ ${ov.idB} (${ov.penetrationM}m @ ${ov.x},${ov.z})`,
    );
  }
  for (const nv of npcVolumeCollisions) {
    unresolvedIssues.push(
      `NPC volume overlap: ${nv.idA} ↔ ${nv.idB} (${nv.penetrationM}m @ ${nv.x},${nv.z})`,
    );
  }
  for (const mv of finalizedMovingValidation) {
    if (!mv.valid) {
      unresolvedIssues.push(
        `Moving route ${mv.id}: checked=${mv.fullEnvelopeChecked} axis=${mv.axisAligned} staticClear=${mv.envelopeClear} npcClear=${mv.envelopeClearOfNpcPositions} sideClear=${mv.minClearanceAlongsideM}m (>=0.80=${mv.hasRequiredPassageAlongside}) stop=${mv.stoppingPointClear} anchor=${mv.anchorReachable} cycle=${mv.cyclePreservesAllAccessibility} [${mv.blockingObstacleIds.join(',')}]`,
      );
    }
  }
  for (const r of routeValidation) {
    if (!r.clear) {
      unresolvedIssues.push(
        `Protected route ${r.id} blocked by ${r.blockedBy} @ ${r.conflictLocation}`,
      );
    }
  }
  for (const rm of roomValidation) {
    if (!rm.accessibleBase) {
      unresolvedIssues.push(`Room ${rm.id} unreachable in base navigation`);
    }
  }
  for (const ia of anchorValidation) {
    if (
      !ia.reachableBase ||
      !ia.reachableFullOccupancy ||
      !ia.clearOfObstacles ||
      !ia.lineOfSightClear
    ) {
      unresolvedIssues.push(
        `Interaction anchor ${ia.anchorId} (${ia.targetId}): clear=${ia.clearOfObstacles} base=${ia.reachableBase} full=${ia.reachableFullOccupancy} los=${ia.lineOfSightClear}`,
      );
    }
  }
  if (!evidenceValidation.valid) {
    unresolvedIssues.push(
      `Evidence validation: npcOv=${evNpcOverlaps.length} moveOv=${evMoveOverlaps.length} pairOv=${evPairOverlaps.length} staticOv=${evStaticOverlaps.length} narrow=${evNarrowPassages.length} unreach=[${unreachableEvAnchors.join(',')}]`,
    );
  }

  return {
    scopeId,
    scopeName,
    isInterior,
    bounds,
    footprint: [widthM, depthM],
    previousFootprint,
    cellSize,
    spawnXZ,
    staticObstacles,
    roomsMeta,
    populationPlan,
    protectedRoutes,
    doorways,
    accessibleRects,
    isolatedRects,
    fullOccupancyAccessibleRects,
    fullOccupancyIsolatedRects,
    isolatedPockets,
    areas: {
      totalFloorAreaSqm,
      occupiedStaticAreaSqm,
      totalFreeFloorAreaSqm,
      accessibleFloorAreaSqm,
      nonRequiredIsolatedAreaSqm,
      fullOccupancyAccessibleAreaSqm,
      requiredNavigationAreaSqm,
      interactionSpaceAreaSqm,
    },
    minClearanceM,
    minClearancePair,
    staticOverlaps,
    npcVolumeCollisions,
    narrowPassages,
    occupancyExclusionGroups: exclusionGroups,
    maxCompatiblePositionIds,
    movingRouteValidation: finalizedMovingValidation,
    evidenceValidation,
    anchorValidation,
    doorwayValidation,
    roomValidation,
    routeValidation,
    capacitySummary,
    referentialIntegrity,
    unresolvedIssues,
  };
}

/**
 * Validates duplicate IDs and referential integrity globally across all environments.
 */
export function validateGlobalPopulationIntegrity(
  analyses: Readonly<Record<string, SpatialAnalysisResult>>,
): GlobalIntegrityResult {
  const posSeen = new Set<string>();
  const iaSeen = new Set<string>();
  const evSeen = new Set<string>();
  const dupPos = new Set<string>();
  const dupIa = new Set<string>();
  const dupEv = new Set<string>();
  const envErrors: string[] = [];

  let totalPos = 0;
  let totalIa = 0;
  let totalEv = 0;

  for (const key of ['EXTERIOR', ...INTERIOR_BUILDING_IDS]) {
    const a = analyses[key];
    if (!a) continue;
    if (!a.referentialIntegrity.valid) {
      envErrors.push(key);
    }
    for (const s of a.populationPlan.allSlots) {
      totalPos++;
      if (posSeen.has(s.positionId)) dupPos.add(s.positionId);
      else posSeen.add(s.positionId);
    }
    for (const ia of a.populationPlan.interactionAnchors) {
      totalIa++;
      if (iaSeen.has(ia.id)) dupIa.add(ia.id);
      else iaSeen.add(ia.id);
    }
    for (const ev of a.populationPlan.evidenceMarkers) {
      totalEv++;
      if (evSeen.has(ev.id)) dupEv.add(ev.id);
      else evSeen.add(ev.id);
    }
  }

  const duplicatePositionIdsGlobal = Array.from(dupPos);
  const duplicateInteractionAnchorIdsGlobal = Array.from(dupIa);
  const duplicateEvidenceIdsGlobal = Array.from(dupEv);

  return {
    duplicatePositionIdsGlobal,
    duplicateInteractionAnchorIdsGlobal,
    duplicateEvidenceIdsGlobal,
    environmentsWithErrors: envErrors,
    totalPositionsChecked: totalPos,
    totalAnchorsChecked: totalIa,
    totalEvidenceChecked: totalEv,
    valid:
      duplicatePositionIdsGlobal.length === 0 &&
      duplicateInteractionAnchorIdsGlobal.length === 0 &&
      duplicateEvidenceIdsGlobal.length === 0 &&
      envErrors.length === 0,
  };
}

/**
 * Validates spatial & functional accessibility with actual instantiated NPC
 * test entities present in the environment.
 */
export function validateActiveNpcPopulation(
  analysis: SpatialAnalysisResult,
  npcConfig: NpcTestConfig,
): {
  activeNpcs: ActiveNpcInstance[];
  validation: ActiveNpcValidationResult;
} {
  const anchorLookup = new Map<string, readonly [number, number]>();
  for (const ia of analysis.populationPlan.interactionAnchors) {
    anchorLookup.set(ia.id, ia.playerXZ);
  }

  const activeNpcs = selectTestNpcPopulation(
    analysis.populationPlan,
    analysis.maxCompatiblePositionIds,
    npcConfig,
    anchorLookup,
  );

  const npcObstacles = activeNpcs.map((n) => activeNpcToObstacle(n));
  const collisionsWithArchitecture: OverlapConflict[] = [];
  const pairwiseNpcCollisions: OverlapConflict[] = [];
  let minClearPassageM = Infinity;

  for (let i = 0; i < activeNpcs.length; i++) {
    const npc = activeNpcs[i];
    const obsA = npcObstacles[i];

    for (const stObs of analysis.staticObstacles) {
      if (!analysis.isInterior && !stObs.insideCampus) continue;
      if (npc.seat && stObs.id === npc.seat.parentFurnitureId) continue;
      const sep = obstacleSeparationDistance(obsA, stObs);
      if (sep < -0.02) {
        collisionsWithArchitecture.push({
          idA: npc.id,
          idB: stObs.id,
          categoryA: npc.positionType,
          categoryB: stObs.category,
          penetrationM: Number(Math.abs(sep).toFixed(3)),
          x: Number(obsA.x.toFixed(2)),
          z: Number(obsA.z.toFixed(2)),
        });
      }
      if (
        npc.positionType !== 'SEATED' &&
        sep > 0.35 &&
        sep < minClearPassageM &&
        stObs.category !== 'wall' &&
        stObs.category !== 'fence'
      ) {
        minClearPassageM = sep;
      }
    }

    for (let j = i + 1; j < activeNpcs.length; j++) {
      const sep = obstacleSeparationDistance(obsA, npcObstacles[j]);
      if (sep < -0.02) {
        pairwiseNpcCollisions.push({
          idA: npc.id,
          idB: activeNpcs[j].id,
          categoryA: npc.positionType,
          categoryB: activeNpcs[j].positionType,
          penetrationM: Number(Math.abs(sep).toFixed(3)),
          x: Number(((obsA.x + npcObstacles[j].x) / 2).toFixed(2)),
          z: Number(((obsA.z + npcObstacles[j].z) / 2).toFixed(2)),
        });
      }
    }
  }

  const g = runGridReachability(
    [...analysis.staticObstacles, ...npcObstacles],
    analysis.bounds,
    analysis.cellSize,
    analysis.spawnXZ,
  );

  const blockedRooms: string[] = [];
  for (const rm of analysis.roomValidation) {
    const tol = rm.enclosed ? 0.55 : 1.05;
    if (
      !isReachableAtPoint(
        rm.x,
        rm.z,
        g.reachableCenter,
        g.cols,
        g.rows,
        analysis.bounds,
        analysis.cellSize,
        tol,
      )
    ) {
      blockedRooms.push(rm.id);
    }
  }

  const blockedDoorways: string[] = [];
  for (const dw of analysis.doorways) {
    if (
      !isReachableAtPoint(
        dw.x,
        dw.z,
        g.reachableCenter,
        g.cols,
        g.rows,
        analysis.bounds,
        analysis.cellSize,
        0.85,
      )
    ) {
      blockedDoorways.push(dw.id);
    }
  }

  const activeSet = new Set(activeNpcs.map((n) => n.id));
  const unreachableNpcAnchors: string[] = [];
  const unreachableEvidenceAnchors: string[] = [];

  for (const ia of analysis.populationPlan.interactionAnchors) {
    if (ia.targetKind === 'NPC_POSITION') {
      if (!activeSet.has(ia.targetId)) continue;
      if (
        !isReachableAtPoint(
          ia.playerXZ[0],
          ia.playerXZ[1],
          g.reachableCenter,
          g.cols,
          g.rows,
          analysis.bounds,
          analysis.cellSize,
        )
      ) {
        unreachableNpcAnchors.push(ia.id);
      }
    } else if (ia.targetKind === 'EVIDENCE') {
      if (
        !isReachableAtPoint(
          ia.playerXZ[0],
          ia.playerXZ[1],
          g.reachableCenter,
          g.cols,
          g.rows,
          analysis.bounds,
          analysis.cellSize,
        )
      ) {
        unreachableEvidenceAnchors.push(ia.id);
      }
    }
  }

  const seated = activeNpcs.filter((n) => n.positionType === 'SEATED').length;
  const standing = activeNpcs.filter(
    (n) => n.positionType === 'STANDING',
  ).length;
  const moving = activeNpcs.filter((n) => n.positionType === 'MOVING').length;
  const clampedMinPassage =
    minClearPassageM === Infinity
      ? PLAYER_SPEC.minPassageWidth
      : Number(minClearPassageM.toFixed(3));
  const preservesRequiredPassage =
    clampedMinPassage >= PLAYER_SPEC.minPassageWidth - 1e-4;

  const reachableFloorAreaSqm = Number(
    (g.accessibleCount * analysis.cellSize * analysis.cellSize).toFixed(2),
  );

  const valid =
    collisionsWithArchitecture.length === 0 &&
    pairwiseNpcCollisions.length === 0 &&
    blockedRooms.length === 0 &&
    blockedDoorways.length === 0 &&
    unreachableNpcAnchors.length === 0 &&
    unreachableEvidenceAnchors.length === 0 &&
    preservesRequiredPassage;

  return {
    activeNpcs,
    validation: {
      scopeId: analysis.scopeId,
      occupancyPercent: npcConfig.occupancyPercent,
      instantiatedCounts: {
        seated,
        standing,
        moving,
        total: activeNpcs.length,
      },
      activeNpcIds: activeNpcs.map((n) => n.id),
      reachableFloorAreaSqm,
      collisionsWithArchitecture,
      pairwiseNpcCollisions,
      blockedRooms,
      blockedDoorways,
      unreachableNpcAnchors,
      unreachableEvidenceAnchors,
      minClearPassageM: clampedMinPassage,
      preservesRequiredPassage,
      valid,
    },
  };
}

export function runAllSpatialAnalyses(): Readonly<
  Record<string, SpatialAnalysisResult>
> {
  const plans = getAllPopulationPlans();
  const out: Record<string, SpatialAnalysisResult> = {};

  out.EXTERIOR = analyzeEnvironmentSpatial({
    scopeId: 'EXTERIOR',
    scopeName: 'Exterior Campus (100×80m)',
    isInterior: false,
    bounds: WORLD_BOUNDS,
    previousFootprint: [WORLD_BOUNDS.width, WORLD_BOUNDS.depth],
    cellSize: 0.5,
    spawnXZ: [PLAYER_SPEC.spawnX, PLAYER_SPEC.spawnZ],
    staticObstacles: SPATIAL_OBSTACLES,
    roomsMeta: [],
    populationPlan: plans.EXTERIOR,
    protectedRoutes: PROTECTED_ROUTES,
    doorways: EXTERIOR_DOORWAYS,
    rooms: CAMPUS_BUILDINGS.map((b) => ({
      id: b.id,
      name: b.name,
      enclosed: false,
      x: b.entrancePoint[0],
      z: b.entrancePoint[1],
    })),
  });

  for (const id of INTERIOR_BUILDING_IDS) {
    const bp: InteriorBlueprint | undefined = INTERIOR_BLUEPRINTS[id];
    const plan = plans[id];
    if (!bp || !plan) continue;
    const prevFp =
      bp.previousFootprint ??
      PREVIOUS_INTERIOR_FOOTPRINTS[id] ??
      bp.footprint;

    out[id] = analyzeEnvironmentSpatial({
      scopeId: id,
      scopeName: `${id}: ${bp.name}`,
      isInterior: true,
      bounds: getInteriorBounds(bp),
      previousFootprint: prevFp,
      cellSize: 0.25,
      spawnXZ: bp.spawnXZ,
      staticObstacles: buildInteriorObstacles(bp, false),
      roomsMeta: bp.rooms,
      populationPlan: plan,
      protectedRoutes: bp.protectedRoutes ?? [],
      doorways: getInteriorDoorways(bp),
      rooms: bp.rooms.map((r) => ({
        id: r.id,
        name: r.name,
        enclosed: r.enclosed === true,
        x: r.accessTargetXZ[0],
        z: r.accessTargetXZ[1],
      })),
    });
  }

  return out;
}

export const ENVIRONMENT_EXPORT_FILENAMES: Readonly<Record<string, string>> = {
  EXTERIOR: 'EXTERIOR.json',
  A01: 'A01_justice_hall.json',
  A02: 'A02_police_station.json',
  A03: 'A03_labs.json',
  A04: 'A04_offices.json',
  A05: 'A05_auditorium.json',
  A06: 'A06_school.json',
  A07: 'A07_cafe.json',
};

export function buildEnvironmentExportPayload(
  scopeId: string,
  analysis: SpatialAnalysisResult,
  activeNpcValidation?: ActiveNpcValidationResult,
  diagnosticReport?: unknown,
): Record<string, unknown> {
  const bp: InteriorBlueprint | undefined =
    scopeId !== 'EXTERIOR' ? INTERIOR_BLUEPRINTS[scopeId] : undefined;

  const allColliders = analysis.staticObstacles.map(toColliderExport);

  const walls = analysis.staticObstacles
    .filter((o) => o.category === 'wall' || o.category === 'fence')
    .map(toColliderExport);

  const furniture = analysis.staticObstacles
    .filter((o) => o.category !== 'wall' && o.category !== 'fence')
    .map(toColliderExport);

  const exteriorRegistryObjects =
    scopeId === 'EXTERIOR'
      ? {
          buildings: CAMPUS_BUILDINGS,
          fountain: FOUNTAIN_SPEC,
          planters: PLANTER_SPECS,
          benches: BENCH_SPECS,
          lamps: LAMP_SPECS,
          patioTables: PATIO_TABLE_SPECS,
          fenceSegments: FENCE_SEGMENTS,
          exteriorTrees: EXTERIOR_TREES,
        }
      : undefined;

  const interiorRegistryObjects = bp
    ? {
        blueprintVersion: bp.version ?? '3.0',
        schema: bp.schema,
        wallSegmentsRaw: bp.walls,
        furnitureVolumesRaw: bp.furnitureVolumes,
        furnitureAssemblies: getBuildingFurnitureSpecs(bp),
        wallDecorations: bp.wallDecorations,
        floorDecorations: bp.floorDecorations ?? [],
        protectedCorridor: bp.protectedCorridor,
      }
    : undefined;

  return {
    environmentId: analysis.scopeId,
    environmentName: analysis.scopeName,
    coordinateSystem: {
      units: 'metres',
      axes: '+X East/Right, +Y Up, +Z South/Front',
      origin: '[0, 0, 0]',
    },
    dimensions: {
      previousDimensionsM: analysis.previousFootprint,
      updatedDimensionsM: analysis.footprint,
      heightM: bp ? bp.interiorHeight : null,
      ...(scopeId === 'EXTERIOR'
        ? {
            enclosedCampusBoundsXZ: [
              ENCLOSED_CAMPUS_BOUNDS.minX,
              ENCLOSED_CAMPUS_BOUNDS.minZ,
              ENCLOSED_CAMPUS_BOUNDS.maxX,
              ENCLOSED_CAMPUS_BOUNDS.maxZ,
            ],
            enclosedCampusDimensionsM: [
              ENCLOSED_CAMPUS_BOUNDS.width,
              ENCLOSED_CAMPUS_BOUNDS.depth,
            ],
          }
        : {}),
    },
    floorBoundariesXZ: [
      analysis.bounds.minX,
      analysis.bounds.minZ,
      analysis.bounds.maxX,
      analysis.bounds.maxZ,
    ],
    rooms: analysis.roomsMeta,
    playerCollisionDimensions: {
      widthM: PLAYER_SPEC.width,
      depthM: PLAYER_SPEC.depth,
      heightM: PLAYER_SPEC.height,
      safetyClearancePerSideM: PLAYER_SPEC.minClearance,
      effectiveCollisionRadiusM: PLAYER_SPEC.effectiveRadius,
      minRequiredPassageWidthM: PLAYER_SPEC.minPassageWidth,
      spawnXZ: analysis.spawnXZ,
    },
    allColliders,
    walls,
    doorways: analysis.doorways.map((d) => ({
      id: d.id,
      label: d.label,
      kind: d.kind,
      centerXZ: [d.x, d.z],
      widthM: d.width,
      depthM: d.depth,
    })),
    furniture,
    ...(exteriorRegistryObjects ? {exteriorRegistryObjects} : {}),
    ...(interiorRegistryObjects ? {interiorRegistryObjects} : {}),
    npcSpawnPoints: {
      seatedPositions: analysis.populationPlan.seatAnchors,
      standingPositions: analysis.populationPlan.standingPositions,
      movingPositions: analysis.populationPlan.movingRoutes,
      totalCount:
        analysis.populationPlan.seatAnchors.length +
        analysis.populationPlan.standingPositions.length +
        analysis.populationPlan.movingRoutes.length,
    },
    seatAnchors: analysis.populationPlan.seatAnchors,
    standingPositions: analysis.populationPlan.standingPositions,
    movingRoutes: analysis.populationPlan.movingRoutes,
    occupiedBodyVolumes: [
      ...analysis.populationPlan.seatAnchors.map((s) => ({
        positionId: s.id,
        type: 'SEATED',
        ...s.occupiedVolume,
      })),
      ...analysis.populationPlan.standingPositions.map((st) => ({
        positionId: st.id,
        type: 'STANDING',
        ...st.occupiedVolume,
      })),
    ],
    interactionAnchors: analysis.populationPlan.interactionAnchors,
    interactionPoints: analysis.populationPlan.interactionAnchors,
    evidencePositions: analysis.populationPlan.evidenceMarkers,
    compatibleNpcCategoriesByPosition: analysis.populationPlan.allSlots.map(
      (s) => ({
        positionId: s.positionId,
        positionType: s.positionType,
        interactive: s.interactive,
        compatibleCategories: s.compatibleCategories,
      }),
    ),
    populationRandomizerSlots: analysis.populationPlan.allSlots,
    occupancyExclusionGroups: analysis.occupancyExclusionGroups,
    maxCompatiblePositionIds: analysis.maxCompatiblePositionIds,
    capacitySummary: analysis.capacitySummary,
    referentialIntegrity: analysis.referentialIntegrity,
    freeSpaceGeometry: {
      gridCellSizeM: analysis.cellSize,
      areaSummarySqm: analysis.areas,
      reachableRectanglesXZ: analysis.accessibleRects,
      nonRequiredIsolatedRectanglesXZ: analysis.isolatedRects,
      isolatedPockets: analysis.isolatedPockets,
      simulatedFullOccupancyReachableRectsXZ:
        analysis.fullOccupancyAccessibleRects,
    },
    protectedNavigationRoutes: analysis.protectedRoutes,
    minimumRequiredPassageWidthM: PLAYER_SPEC.minPassageWidth,
    detectedCollisions: {
      staticOverlaps: analysis.staticOverlaps,
      npcVolumeCollisions: analysis.npcVolumeCollisions,
      narrowPassages: analysis.narrowPassages,
    },
    functionalAccessibilityResults: {
      roomsAndEntrances: analysis.roomValidation,
      doorways: analysis.doorwayValidation,
      protectedRoutes: analysis.routeValidation,
      movingRouteEnvelopes: analysis.movingRouteValidation,
      evidencePlacementValidation: analysis.evidenceValidation,
      interactionAndEvidenceAnchors: analysis.anchorValidation,
    },
    ...(diagnosticReport ? {diagnosticReport} : {}),
    ...(activeNpcValidation ? {activeNpcTestValidation: activeNpcValidation} : {}),
    validationStatus:
      analysis.unresolvedIssues.length === 0 ? 'PASS' : 'ISSUES_DETECTED',
    unresolvedIssues: analysis.unresolvedIssues,
  };
}

export function buildAllEnvironmentsExportPayload(
  analyses: Readonly<Record<string, SpatialAnalysisResult>>,
  activeNpcValidations?: Readonly<Record<string, ActiveNpcValidationResult>>,
): Record<string, unknown> {
  const globalIntegrity = validateGlobalPopulationIntegrity(analyses);
  const environments: Record<string, unknown> = {};
  const aggregateCapacity = {
    totalSeatedPositions: 0,
    totalStandingPositions: 0,
    totalMovingPositions: 0,
    totalInteractivePositions: 0,
    decorativeOnlyPositions: 0,
    maxCompatibleSimultaneousOccupancy: 0,
    availableEvidencePositions: 0,
  };

  for (const key of ['EXTERIOR', ...INTERIOR_BUILDING_IDS]) {
    const a = analyses[key];
    if (!a) continue;
    environments[key] = buildEnvironmentExportPayload(
      key,
      a,
      activeNpcValidations?.[key],
    );
    aggregateCapacity.totalSeatedPositions +=
      a.capacitySummary.totalSeatedPositions;
    aggregateCapacity.totalStandingPositions +=
      a.capacitySummary.totalStandingPositions;
    aggregateCapacity.totalMovingPositions +=
      a.capacitySummary.totalMovingPositions;
    aggregateCapacity.totalInteractivePositions +=
      a.capacitySummary.totalInteractivePositions;
    aggregateCapacity.decorativeOnlyPositions +=
      a.capacitySummary.decorativeOnlyPositions;
    aggregateCapacity.maxCompatibleSimultaneousOccupancy +=
      a.capacitySummary.maxCompatibleSimultaneousOccupancy;
    aggregateCapacity.availableEvidencePositions +=
      a.capacitySummary.availableEvidencePositions;
  }

  return {
    schema: 'aetheria-spatial-architecture-v3.0',
    exportedAt: new Date().toISOString(),
    colorLegend: SPATIAL_COLORS,
    playerCollisionDimensions: {
      widthM: PLAYER_SPEC.width,
      depthM: PLAYER_SPEC.depth,
      heightM: PLAYER_SPEC.height,
      safetyClearancePerSideM: PLAYER_SPEC.minClearance,
      effectiveCollisionRadiusM: PLAYER_SPEC.effectiveRadius,
      minRequiredPassageWidthM: PLAYER_SPEC.minPassageWidth,
    },
    aggregateCapacitySummary: aggregateCapacity,
    globalIntegrityValidation: globalIntegrity,
    populationRandomizerSchemaStatus: 'PREPARED_INACTIVE',
    hintCatalogueEntriesCount: CANONICAL_HINT_CATALOGUE.length,
    environments,
  };
}
