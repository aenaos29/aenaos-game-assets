/**
 * @fileoverview Unified Spatial Position, Interaction Anchor, Evidence Slot,
 * Population Randomizer, and Occupancy Exclusion Type Definitions.
 * Pure data schemas — does NOT instantiate NPCs, animations, or active randomizers.
 */

export type NpcCategory = 'WITNESS' | 'HINTER' | 'RANDOM';

export type PhysicalPositionType = 'SEATED' | 'STANDING' | 'MOVING';

export type RouteShape =
  | 'STRAIGHT'
  | 'L_SHAPE'
  | 'U_SHAPE'
  | 'RECTANGULAR_LOOP';

export type RouteMotionMode = 'PING_PONG' | 'CONTINUOUS_LOOP';

export type CardinalDirection = 'N' | 'S' | 'E' | 'W';

export type InteractionType =
  | 'TALK'
  | 'QUESTION'
  | 'HINT'
  | 'EXAMINE_EVIDENCE';

export interface OccupiedBodyVolume {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  /** World/environment-local [minX, minY, minZ, maxX, maxY, maxZ]. */
  readonly boundsXYZ: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  /** True if torso/legs/feet extend outside parent furniture bounds. */
  readonly extendsBeyondParent: boolean;
}

export interface SeatAnchor {
  readonly id: string;
  readonly environmentId: string;
  readonly roomId: string;
  readonly parentFurnitureId: string;
  readonly positionXYZ: readonly [number, number, number];
  /** Facing angle in degrees (0 = +Z South, 90 = +X East, 180 = -Z North, 270 = -X West). */
  readonly facingDeg: number;
  readonly seatHeight: number;
  readonly sittingPose:
    | 'SEATED_DESK_WORK'
    | 'SEATED_MEETING'
    | 'SEATED_SOFA'
    | 'SEATED_BENCH'
    | 'SEATED_AUDITORIUM'
    | 'SEATED_CAFE';
  readonly occupiedVolume: OccupiedBodyVolume;
  readonly legFootClearanceBoundsXYZ: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  readonly interactionAnchorIds: readonly string[];
  readonly compatibleCategories: readonly NpcCategory[];
  readonly optionalReservedScenarioTag?: string;
}

export interface StandingPosition {
  readonly id: string;
  readonly environmentId: string;
  readonly roomId: string;
  readonly positionXYZ: readonly [number, number, number];
  readonly facingDeg: number;
  readonly occupiedVolume: OccupiedBodyVolume;
  readonly interactionCapable: boolean;
  readonly interactionAnchorIds: readonly string[];
  readonly compatibleCategories: readonly NpcCategory[];
  readonly optionalReservedScenarioTag?: string;
}

export interface MovingPositionRoute {
  readonly id: string;
  readonly environmentId: string;
  readonly roomId: string;
  readonly label: string;
  readonly shape: RouteShape;
  readonly motionMode: RouteMotionMode;
  /** Axis-aligned [X, Z] waypoints. */
  readonly waypointsXZ: ReadonlyArray<readonly [number, number]>;
  readonly segmentDirections: readonly CardinalDirection[];
  readonly bodyWidth: number;
  readonly bodyDepth: number;
  readonly bodyHeight: number;
  /** Complete swept bounding rectangles [minX, minZ, maxX, maxZ] per segment. */
  readonly sweptEnvelopeBoundsXZ: ReadonlyArray<
    readonly [number, number, number, number]
  >;
  readonly stoppingPointXZ: readonly [number, number];
  readonly stoppingFacingDeg: number;
  readonly interactionCapable: boolean;
  readonly interactionAnchorIds: readonly string[];
  readonly compatibleCategories: readonly NpcCategory[];
}

export interface InteractionAnchor {
  readonly id: string;
  readonly environmentId: string;
  readonly targetId: string;
  readonly targetKind: 'NPC_POSITION' | 'EVIDENCE';
  readonly playerXZ: readonly [number, number];
  readonly interactionType: InteractionType;
  readonly validDistanceM: number;
  readonly requiredFacingDeg: number | null;
  readonly requiresLineOfSight: boolean;
  readonly reachabilityRequired: boolean;
}

export type EvidenceSurfaceType =
  | 'DESK'
  | 'TABLE'
  | 'COUNTER'
  | 'SHELF'
  | 'STAGE'
  | 'BENCH'
  | 'FLOOR'
  | 'WALL_SIDE'
  | 'OUTDOOR_GROUND'
  | 'OUTDOOR_FIXTURE';

export type CanonicalEvidenceCategory =
  | 'DOCUMENT'
  | 'PHYSICAL'
  | 'DIGITAL'
  | 'FORENSIC';

export interface EvidenceMarker {
  readonly id: string;
  readonly environmentId: string;
  readonly roomId: string;
  readonly surfaceType: EvidenceSurfaceType;
  readonly supportingFurnitureId: string | null;
  /** Physical placement slots remain independent of canonical evidence IDs for future randomization. */
  readonly assignedCanonicalEvidenceId: null;
  readonly compatibleEvidenceCategories: readonly CanonicalEvidenceCategory[];
  readonly blocksFloorPassage: boolean;
  readonly label: string;
  readonly positionXYZ: readonly [number, number, number];
  readonly radius: number;
  readonly interactionAnchorId: string;
  readonly diagnosticOnly: true;
}

export interface OccupancyExclusionGroup {
  readonly id: string;
  readonly reason: string;
  readonly positionIds: readonly string[];
  readonly maxSimultaneous: number;
}

/**
 * Unified NPC Population Randomizer — Data Preparation Schemas (INACTIVE).
 */
export interface NpcPositionSlotDescriptor {
  readonly positionId: string;
  readonly environmentId: string;
  readonly roomId: string;
  readonly positionType: PhysicalPositionType;
  readonly compatibleCategories: readonly NpcCategory[];
  readonly interactive: boolean;
  readonly interactionAnchorIds: readonly string[];
  readonly optionalReservedScenarioTag?: string;
}

export interface NpcPopulationAssignment {
  readonly positionId: string;
  readonly environmentId: string;
  readonly positionType: PhysicalPositionType;
  readonly npcCategory: NpcCategory;
  readonly characterId: string;
  readonly hintId?: string;
}

export interface PopulationRandomizerConfig {
  readonly active: false;
  readonly seed: number;
  readonly requiredWitnessIds: readonly string[];
  readonly requiredHintIds: readonly string[];
  readonly rules: readonly [
    'GUARANTEE_ALL_REQUIRED_WITNESSES',
    'GUARANTEE_ALL_REQUIRED_HINTS',
    'POPULATE_REMAINING_COMPATIBLE_WITH_OPTIONAL',
    'ALLOW_UNUSED_POSITIONS_EMPTY',
    'PREVENT_DUPLICATE_OCCUPANCY',
    'PERSIST_ASSIGNMENTS_DURING_RUN',
    'REGENERATE_ON_NEW_GAME',
    'REPRODUCIBLE_VIA_STORED_SEED',
  ];
}

export interface PopulationRunState {
  readonly seed: number;
  readonly assignments: readonly NpcPopulationAssignment[];
  readonly deliveredHintIds: readonly string[];
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function canCategoryOccupySlot(
  slot: NpcPositionSlotDescriptor,
  category: NpcCategory,
  requiresInteraction: boolean,
): boolean {
  if (!slot.compatibleCategories.includes(category)) return false;
  if (requiresInteraction && !slot.interactive) return false;
  return true;
}

/** Computes exact facing degrees from a local +X/+Z unit direction. */
export function dirToFacingDeg(dx: number, dz: number): number {
  const rad = Math.atan2(dx, dz);
  return ((Math.round((rad * 180) / Math.PI) % 360) + 360) % 360;
}

/** Helper building a centered OccupiedBodyVolume and boundsXYZ. */
export function makeOccupiedBodyVolume(
  cx: number,
  baseY: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  extendsBeyondParent: boolean,
): OccupiedBodyVolume {
  const hw = width / 2;
  const hd = depth / 2;
  return {
    width: Number(width.toFixed(3)),
    depth: Number(depth.toFixed(3)),
    height: Number(height.toFixed(3)),
    boundsXYZ: [
      Number((cx - hw).toFixed(3)),
      Number(baseY.toFixed(3)),
      Number((cz - hd).toFixed(3)),
      Number((cx + hw).toFixed(3)),
      Number((baseY + height).toFixed(3)),
      Number((cz + hd).toFixed(3)),
    ],
    extendsBeyondParent,
  };
}
