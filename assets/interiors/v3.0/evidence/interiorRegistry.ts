/**
 * @fileoverview Independent Interior Spatial Blueprint Registry (v2.0).
 * Loads the six camera-aware building interior JSON blueprints (A02-A07)
 * while preserving v0.1 backups in spatial/blueprints/v0_1_backup/.
 */

import a01Json from '../canonical-case/blueprints/A01_justice_hall.json';
import a02Json from '../canonical-case/blueprints/A02_police_station.json';
import a03Json from '../canonical-case/blueprints/A03_labs.json';
import a04Json from '../canonical-case/blueprints/A04_offices.json';
import a05Json from '../canonical-case/blueprints/A05_auditorium.json';
import a06Json from '../canonical-case/blueprints/A06_school.json';
import a07Json from '../canonical-case/blueprints/A07_cafe.json';
import {
  PLAYER_SPEC,
  type DoorwayMarkerSpec,
  type SpatialBounds2D,
  type SpatialObstacle,
} from './campusRegistry';

export type WallSegmentTuple = readonly [number, number, number, number];
export type BoundsXZ = readonly [number, number, number, number];
export type BoundsXYZ = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface InteriorRoomSpec {
  readonly id: string;
  readonly name: string;
  readonly enclosed?: boolean;
  readonly boundsXZ: BoundsXZ;
  readonly accessTargetXZ: readonly [number, number];
}

export interface InteriorDoorSpec {
  readonly room: string;
  readonly centerXZ: readonly [number, number];
  readonly width: number;
}

export interface InteriorFurnitureVolume {
  readonly id: string;
  readonly room: string;
  readonly kind: string;
  readonly preset?: string;
  readonly facingX?: 1 | -1;
  readonly blocking: boolean;
  readonly boundsXYZ: BoundsXYZ;
}

export interface InteriorWallDecoration {
  readonly id: string;
  readonly room: string;
  readonly blocking: boolean;
  readonly boundsXYZ: BoundsXYZ;
}

export interface InteriorFloorDecoration {
  readonly id: string;
  readonly label: string;
  readonly boundsXZ: BoundsXZ;
  readonly color: string;
}

export interface InteriorProtectedRoute {
  readonly id: string;
  readonly label: string;
  readonly waypoints: ReadonlyArray<readonly [number, number]>;
  readonly minWidth: number;
}

export interface InteriorNpcZone {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly facingDeg: number;
}

export interface InteriorBlueprint {
  readonly schema: string;
  readonly version?: string;
  readonly building: string;
  readonly name: string;
  readonly units: string;
  readonly axes: string;
  readonly footprint: readonly [number, number];
  readonly previousFootprint?: readonly [number, number];
  readonly interiorHeight: number;
  readonly wallStyle: {
    readonly color: string;
    readonly logicalThickness: number;
    readonly opaqueBaseHeight: number;
    readonly upperOpacity: number;
    readonly collisionIndependent: boolean;
    readonly wallDecorDepth: number;
  };
  readonly placeholderStyle: {
    readonly color: string;
    readonly opacity: number;
  };
  readonly player: {
    readonly width: number;
    readonly clearance: number;
    readonly minIntendedPassage: number;
  };
  readonly mainEntrance: {
    readonly centerXZ: readonly [number, number];
    readonly width: number;
  };
  readonly spawnXZ: readonly [number, number];
  readonly protectedCorridor: {
    readonly boundsXZ: BoundsXZ;
  };
  readonly protectedRoutes?: readonly InteriorProtectedRoute[];
  readonly walls: readonly WallSegmentTuple[];
  readonly rooms: readonly InteriorRoomSpec[];
  readonly doors: readonly InteriorDoorSpec[];
  readonly furnitureVolumes: readonly InteriorFurnitureVolume[];
  readonly wallDecorations: readonly InteriorWallDecoration[];
  readonly floorDecorations?: readonly InteriorFloorDecoration[];
  readonly npcZones?: readonly InteriorNpcZone[];
}

export const PREVIOUS_INTERIOR_FOOTPRINTS: Readonly<
  Record<string, readonly [number, number]>
> = {
  A01: [26, 20],
  A02: [18, 14],
  A03: [20, 16],
  A04: [18, 14],
  A05: [24, 18],
  A06: [20, 16],
  A07: [16, 12],
};

export const APPROVED_INTERIOR_FOOTPRINTS: Readonly<
  Record<string, readonly [number, number]>
> = {
  A01: [26, 20],
  A02: [20, 16],
  A03: [22, 16],
  A04: [20, 16],
  A05: [24, 18],
  A06: [22, 16],
  A07: [18, 14],
};

export const INTERIOR_BLUEPRINTS: Readonly<Record<string, InteriorBlueprint>> = {
  A01: a01Json as unknown as InteriorBlueprint,
  A02: a02Json as unknown as InteriorBlueprint,
  A03: a03Json as unknown as InteriorBlueprint,
  A04: a04Json as unknown as InteriorBlueprint,
  A05: a05Json as unknown as InteriorBlueprint,
  A06: a06Json as unknown as InteriorBlueprint,
  A07: a07Json as unknown as InteriorBlueprint,
};

export const INTERIOR_BUILDING_IDS = [
  'A01',
  'A02',
  'A03',
  'A04',
  'A05',
  'A06',
  'A07',
] as const;

export function getInteriorBounds(bp: InteriorBlueprint): SpatialBounds2D {
  const hw = bp.footprint[0] / 2;
  const hd = bp.footprint[1] / 2;
  return {
    minX: -hw,
    maxX: hw,
    minZ: -hd,
    maxZ: hd,
  };
}

/**
 * Returns non-blocking entrance, exit, and interior doorway indicators.
 */
export function getInteriorDoorways(
  bp: InteriorBlueprint,
): DoorwayMarkerSpec[] {
  const result: DoorwayMarkerSpec[] = [
    {
      id: `${bp.building}_MAIN_ENTRANCE`,
      label: `${bp.name} Main Entrance / Exit`,
      kind: 'entrance',
      x: bp.mainEntrance.centerXZ[0],
      z: bp.mainEntrance.centerXZ[1],
      width: bp.mainEntrance.width,
      depth: 0.6,
    },
  ];
  for (const d of bp.doors) {
    result.push({
      id: `${bp.building}_DOOR_${d.room}`,
      label: `${d.room} Doorway`,
      kind: 'doorway',
      x: d.centerXZ[0],
      z: d.centerXZ[1],
      width: d.width,
      depth: 0.45,
    });
  }
  return result;
}

/**
 * Converts an interior blueprint into logical collision obstacles:
 * - Walls as exact zero-thickness segments (logicalThickness = 0)
 * - Reserved furniture volumes as full solid bounding boxes (minX..maxX, minZ..maxZ)
 * - Optional Light-Blue proposed NPC spawn objects as static colliders
 */
export function buildInteriorObstacles(
  bp: InteriorBlueprint,
  includeNpcSpawns = false,
): SpatialObstacle[] {
  const obstacles: SpatialObstacle[] = [];

  bp.walls.forEach(([x1, z1, x2, z2], idx) => {
    obstacles.push({
      id: `${bp.building}_WALL_${idx}`,
      label: `Wall ${idx + 1}`,
      category: 'wall',
      shape: 'segment',
      x: x1,
      z: z1,
      x2,
      z2,
      width: Math.abs(x2 - x1),
      depth: Math.abs(z2 - z1),
      height: bp.interiorHeight,
      radius: 0,
      rotationY: 0,
      insideCampus: true,
    });
  });

  for (const fv of bp.furnitureVolumes) {
    if (!fv.blocking) continue;
    const [minX, minY, minZ, maxX, maxY, maxZ] = fv.boundsXYZ;
    obstacles.push({
      id: fv.id,
      label: `${fv.room} (${fv.kind})`,
      category: 'furniture',
      parentId: fv.room,
      shape: 'box',
      x: (minX + maxX) / 2,
      z: (minZ + maxZ) / 2,
      width: maxX - minX,
      depth: maxZ - minZ,
      height: maxY - minY,
      radius: 0,
      rotationY: 0,
      insideCampus: true,
    });
  }

  if (includeNpcSpawns && bp.npcZones) {
    for (const npc of bp.npcZones) {
      obstacles.push({
        id: npc.id,
        label: npc.label,
        category: 'npc_spawn',
        shape: 'box',
        x: npc.x,
        z: npc.z,
        width: npc.width,
        depth: npc.depth,
        height: PLAYER_SPEC.height,
        radius: 0,
        rotationY: (npc.facingDeg * Math.PI) / 180,
        insideCampus: true,
      });
    }
  }

  return obstacles;
}
