/**
 * @fileoverview Furniture-Driven Spatial Population & Interaction Registry.
 * Builds explicit Seat Anchors (from actual furniture geometry), Standing
 * Positions, Axis-Aligned Moving Routes (with swept envelopes), Interaction
 * Anchors, Diagnostic Evidence Markers, and Occupancy Exclusion Groups for
 * EXTERIOR and A02-A07.
 *
 * Does NOT instantiate NPCs, animations, evidence entities, or active randomizers.
 */

import {
  BENCH_SPECS,
  PATIO_TABLE_SPECS,
  PLAYER_SPEC,
} from '../evidence/campusRegistry';
import {
  getBuildingFurnitureSpecs,
  type FurnitureAssemblySpec,
} from '../evidence/interiorFurnishings';
import {
  INTERIOR_BLUEPRINTS,
  INTERIOR_BUILDING_IDS,
  type InteriorBlueprint,
} from '../evidence/interiorRegistry';
import {
  dirToFacingDeg,
  makeOccupiedBodyVolume,
  type CanonicalEvidenceCategory,
  type CardinalDirection,
  type EvidenceMarker,
  type EvidenceSurfaceType,
  type InteractionAnchor,
  type MovingPositionRoute,
  type NpcCategory,
  type NpcPositionSlotDescriptor,
  type RouteMotionMode,
  type RouteShape,
  type SeatAnchor,
  type StandingPosition,
} from './populationTypes';

export interface EnvironmentPopulationPlan {
  readonly environmentId: string;
  readonly seatAnchors: readonly SeatAnchor[];
  readonly standingPositions: readonly StandingPosition[];
  readonly movingRoutes: readonly MovingPositionRoute[];
  readonly interactionAnchors: readonly InteractionAnchor[];
  readonly evidenceMarkers: readonly EvidenceMarker[];
  readonly allSlots: readonly NpcPositionSlotDescriptor[];
}

function buildSeatAnchorsFromFurniture(
  envId: string,
  spec: FurnitureAssemblySpec,
): {seats: SeatAnchor[]; anchors: InteractionAnchor[]} {
  const [minX, , minZ, maxX, , maxZ] = spec.meshBoundsXYZ;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const fx = spec.facingX; // +1 (East) or -1 (West)
  const seats: SeatAnchor[] = [];
  const anchors: InteractionAnchor[] = [];

  const pushSeat = (
    suffix: string,
    sx: number,
    sz: number,
    facingDeg: number,
    seatHeight: number,
    sittingPose: SeatAnchor['sittingPose'],
    bodyW: number,
    bodyD: number,
    bodyH: number,
    legBounds: readonly [number, number, number, number, number, number],
    anchorPos: readonly [number, number] | null,
    interactionType: InteractionAnchor['interactionType'],
    compatibleCategories: readonly NpcCategory[],
    optionalReservedScenarioTag?: string,
  ) => {
    const seatId = `SEAT_${envId}_${spec.volumeId}_${suffix}`;
    const anchorIds: string[] = [];
    if (anchorPos) {
      const aId = `IA_${seatId}`;
      anchorIds.push(aId);
      const adx = sx - anchorPos[0];
      const adz = sz - anchorPos[1];
      anchors.push({
        id: aId,
        environmentId: envId,
        targetId: seatId,
        targetKind: 'NPC_POSITION',
        playerXZ: [
          Number(anchorPos[0].toFixed(2)),
          Number(anchorPos[1].toFixed(2)),
        ],
        interactionType,
        validDistanceM: Number(Math.max(1.2, Math.hypot(adx, adz) + 0.5).toFixed(2)),
        requiredFacingDeg: dirToFacingDeg(adx, adz),
        requiresLineOfSight: true,
        reachabilityRequired: true,
      });
    }

    const extendsBeyond =
      sx - bodyW / 2 < minX - 0.03 ||
      sx + bodyW / 2 > maxX + 0.03 ||
      sz - bodyD / 2 < minZ - 0.03 ||
      sz + bodyD / 2 > maxZ + 0.03;

    seats.push({
      id: seatId,
      environmentId: envId,
      roomId: spec.roomId,
      parentFurnitureId: spec.volumeId,
      positionXYZ: [
        Number(sx.toFixed(3)),
        Number(seatHeight.toFixed(3)),
        Number(sz.toFixed(3)),
      ],
      facingDeg,
      seatHeight,
      sittingPose,
      occupiedVolume: makeOccupiedBodyVolume(
        sx,
        0,
        sz,
        bodyW,
        bodyD,
        bodyH,
        extendsBeyond,
      ),
      legFootClearanceBoundsXYZ: legBounds,
      interactionAnchorIds: anchorIds,
      compatibleCategories,
      ...(optionalReservedScenarioTag ? {optionalReservedScenarioTag} : {}),
    });
  };

  if (spec.preset === 'executive_desk') {
    const sx = cx - fx * 0.12;
    const sz = cz;
    const facingDeg = fx === 1 ? 90 : 270;
    const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
    pushSeat(
      'EXEC',
      sx,
      sz,
      facingDeg,
      0.48,
      'SEATED_DESK_WORK',
      0.52,
      0.52,
      1.36,
      [
        Number((sx - 0.25).toFixed(2)),
        0,
        Number((sz - 0.28).toFixed(2)),
        Number((sx + 0.25).toFixed(2)),
        0.7,
        Number((sz + 0.28).toFixed(2)),
      ],
      [anchorX, sz],
      'QUESTION',
      ['WITNESS', 'HINTER', 'RANDOM'],
    );
  } else if (spec.preset === 'reception_counter') {
    const sx = cx - fx * 0.38;
    const sz = cz;
    const facingDeg = fx === 1 ? 90 : 270;
    const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
    pushSeat(
      'REC',
      sx,
      sz,
      facingDeg,
      0.48,
      'SEATED_DESK_WORK',
      0.5,
      0.5,
      1.36,
      [
        Number((sx - 0.24).toFixed(2)),
        0,
        Number((sz - 0.26).toFixed(2)),
        Number((sx + 0.24).toFixed(2)),
        0.7,
        Number((sz + 0.26).toFixed(2)),
      ],
      [anchorX, sz],
      'HINT',
      ['WITNESS', 'HINTER', 'RANDOM'],
    );
  } else if (spec.preset === 'dual_workstations') {
    [-d * 0.26, d * 0.26].forEach((zOff, idx) => {
      const sx = cx + fx * 0.36;
      const sz = cz + zOff;
      const facingDeg = fx === 1 ? 270 : 90;
      const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
      pushSeat(
        idx === 0 ? 'WS_N' : 'WS_S',
        sx,
        sz,
        facingDeg,
        0.47,
        'SEATED_DESK_WORK',
        0.5,
        0.5,
        1.35,
        [
          Number((sx - 0.26).toFixed(2)),
          0,
          Number((sz - 0.26).toFixed(2)),
          Number((sx + 0.26).toFixed(2)),
          0.7,
          Number((sz + 0.26).toFixed(2)),
        ],
        [anchorX, sz],
        'TALK',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
    });
  } else if (
    spec.preset === 'lab_bench' ||
    spec.preset === 'compute_station'
  ) {
    [-0.75, 0.75].forEach((zOff, idx) => {
      const sx = cx + fx * 0.48;
      const sz = cz + zOff;
      const facingDeg = fx === 1 ? 270 : 90;
      const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
      pushSeat(
        idx === 0 ? 'BENCH_N' : 'BENCH_S',
        sx,
        sz,
        facingDeg,
        0.47,
        'SEATED_DESK_WORK',
        0.5,
        0.5,
        1.35,
        [
          Number((sx - 0.25).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((sx + 0.25).toFixed(2)),
          0.7,
          Number((sz + 0.25).toFixed(2)),
        ],
        [anchorX, sz],
        'HINT',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
    });
  } else if (spec.preset === 'classroom_desks') {
    [-d * 0.25, d * 0.25].forEach((zOff, idx) => {
      const sx = cx + fx * 0.42;
      const sz = cz + zOff;
      const facingDeg = fx === 1 ? 270 : 90;
      const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
      pushSeat(
        idx === 0 ? 'DESK_N' : 'DESK_S',
        sx,
        sz,
        facingDeg,
        0.46,
        'SEATED_DESK_WORK',
        0.5,
        0.5,
        1.34,
        [
          Number((sx - 0.25).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((sx + 0.25).toFixed(2)),
          0.7,
          Number((sz + 0.25).toFixed(2)),
        ],
        [anchorX, sz],
        'TALK',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
    });
  } else if (spec.preset === 'interview_table') {
    // 2 opposing chairs (west & east of interview table)
    [
      {suffix: 'INT_W', sx: cx - 0.6, facingDeg: 90, anchorX: minX - 0.72},
      {suffix: 'INT_E', sx: cx + 0.6, facingDeg: 270, anchorX: maxX + 0.72},
    ].forEach((cfg) => {
      pushSeat(
        cfg.suffix,
        cfg.sx,
        cz,
        cfg.facingDeg,
        0.47,
        'SEATED_MEETING',
        0.5,
        0.5,
        1.35,
        [
          Number((cfg.sx - 0.25).toFixed(2)),
          0,
          Number((cz - 0.26).toFixed(2)),
          Number((cfg.sx + 0.25).toFixed(2)),
          0.7,
          Number((cz + 0.26).toFixed(2)),
        ],
        [cfg.anchorX, cz],
        'QUESTION',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
    });
  } else if (spec.preset === 'meeting_table') {
    const zPair = [-d * 0.22, d * 0.22];
    zPair.forEach((zOff, zi) => {
      const sz = cz + zOff;
      pushSeat(
        `MEET_W${zi + 1}`,
        cx - 0.6,
        sz,
        90,
        0.47,
        'SEATED_MEETING',
        0.5,
        0.5,
        1.35,
        [
          Number((cx - 0.85).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((cx - 0.35).toFixed(2)),
          0.7,
          Number((sz + 0.25).toFixed(2)),
        ],
        [minX - 0.72, sz],
        'QUESTION',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
      pushSeat(
        `MEET_E${zi + 1}`,
        cx + 0.6,
        sz,
        270,
        0.47,
        'SEATED_MEETING',
        0.5,
        0.5,
        1.35,
        [
          Number((cx + 0.35).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((cx + 0.85).toFixed(2)),
          0.7,
          Number((sz + 0.25).toFixed(2)),
        ],
        [maxX + 0.72, sz],
        'QUESTION',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
    });
  } else if (
    spec.preset === 'waiting_bench' ||
    spec.preset === 'lounge_sofa'
  ) {
    const wideX = w > d;
    if (wideX) {
      [-w * 0.24, w * 0.24].forEach((xOff, idx) => {
        const sx = cx + xOff;
        const sz = cz + 0.34;
        const anchorZ = minZ - 0.72;
        pushSeat(
          idx === 0 ? 'SOFA_W' : 'SOFA_E',
          sx,
          sz,
          180,
          0.46,
          'SEATED_SOFA',
          0.52,
          0.52,
          1.34,
          [
            Number((sx - 0.26).toFixed(2)),
            0,
            Number((sz - 0.35).toFixed(2)),
            Number((sx + 0.26).toFixed(2)),
            0.55,
            Number((sz + 0.25).toFixed(2)),
          ],
          [sx, anchorZ],
          'TALK',
          ['WITNESS', 'HINTER', 'RANDOM'],
        );
      });
    } else {
      [-d * 0.24, d * 0.24].forEach((zOff, idx) => {
        const sx = cx - fx * 0.42;
        const sz = cz + zOff;
        const facingDeg = fx === 1 ? 90 : 270;
        const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
        pushSeat(
          idx === 0 ? 'SOFA_N' : 'SOFA_S',
          sx,
          sz,
          facingDeg,
          0.46,
          'SEATED_SOFA',
          0.52,
          0.52,
          1.34,
          [
            Number((sx - 0.3).toFixed(2)),
            0,
            Number((sz - 0.26).toFixed(2)),
            Number((sx + 0.3).toFixed(2)),
            0.55,
            Number((sz + 0.26).toFixed(2)),
          ],
          [anchorX, sz],
          'TALK',
          ['WITNESS', 'HINTER', 'RANDOM'],
        );
      });
    }
  } else if (spec.preset === 'auditorium_seating') {
    const rows = [-fx * 0.64, fx * 0.64];
    const zSlots = [-d * 0.31, 0, d * 0.31];
    rows.forEach((xOff, rowIdx) => {
      const isRearRow = rowIdx === 0;
      const seatH = isRearRow ? 0.57 : 0.45;
      zSlots.forEach((zOff, colIdx) => {
        const sx = cx + xOff;
        const sz = cz + zOff;
        const facingDeg = fx === 1 ? 90 : 270;
        const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
        // Front row has direct aisle interaction anchor; rear row can also be talked to from side aisle
        const sideAisleAnchorX = fx === 1 ? minX - 0.72 : maxX + 0.72;
        pushSeat(
          `R${rowIdx + 1}_S${colIdx + 1}`,
          sx,
          sz,
          facingDeg,
          seatH,
          'SEATED_AUDITORIUM',
          0.46,
          0.52,
          1.34,
          [
            Number((sx - 0.24).toFixed(2)),
            0,
            Number((sz - 0.26).toFixed(2)),
            Number((sx + 0.24).toFixed(2)),
            0.65,
            Number((sz + 0.26).toFixed(2)),
          ],
          [isRearRow ? sideAisleAnchorX : anchorX, sz],
          'TALK',
          ['WITNESS', 'HINTER', 'RANDOM'],
        );
      });
    });
  } else if (spec.preset === 'bistro_tables') {
    [-d * 0.25, d * 0.25].forEach((zOff, tIdx) => {
      const tz = cz + zOff;
      const xOffset = Math.min(0.58, w * 0.32);
      const hallSideAnchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
      // West chair & East chair around bistro table
      pushSeat(
        `T${tIdx + 1}_W`,
        cx - xOffset,
        tz,
        90,
        0.46,
        'SEATED_CAFE',
        0.46,
        0.46,
        1.34,
        [
          Number((cx - xOffset - 0.23).toFixed(2)),
          0,
          Number((tz - 0.23).toFixed(2)),
          Number((cx - xOffset + 0.23).toFixed(2)),
          0.7,
          Number((tz + 0.23).toFixed(2)),
        ],
        [hallSideAnchorX, tz],
        'TALK',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
      pushSeat(
        `T${tIdx + 1}_E`,
        cx + xOffset,
        tz,
        270,
        0.46,
        'SEATED_CAFE',
        0.46,
        0.46,
        1.34,
        [
          Number((cx + xOffset - 0.23).toFixed(2)),
          0,
          Number((tz - 0.23).toFixed(2)),
          Number((cx + xOffset + 0.23).toFixed(2)),
          0.7,
          Number((tz + 0.23).toFixed(2)),
        ],
        [hallSideAnchorX, tz],
        'TALK',
        ['WITNESS', 'HINTER', 'RANDOM'],
      );
    });
  } else if (spec.preset === 'control_console') {
    const sx = cx + fx * 0.48;
    const sz = cz;
    const facingDeg = fx === 1 ? 270 : 90;
    const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
    pushSeat(
      'AV',
      sx,
      sz,
      facingDeg,
      0.48,
      'SEATED_DESK_WORK',
      0.52,
      0.52,
      1.35,
      [
        Number((sx - 0.26).toFixed(2)),
        0,
        Number((sz - 0.26).toFixed(2)),
        Number((sx + 0.26).toFixed(2)),
        0.7,
        Number((sz + 0.26).toFixed(2)),
      ],
      [anchorX, sz],
      'HINT',
      ['WITNESS', 'HINTER', 'RANDOM'],
    );
  } else if (spec.preset === 'judicial_bench') {
    const sx = cx;
    const sz = cz - 0.35;
    pushSeat(
      'JUDGE',
      sx,
      sz,
      0,
      0.58,
      'SEATED_DESK_WORK',
      0.52,
      0.52,
      1.36,
      [
        Number((sx - 0.26).toFixed(2)),
        0,
        Number((sz - 0.26).toFixed(2)),
        Number((sx + 0.26).toFixed(2)),
        0.75,
        Number((sz + 0.26).toFixed(2)),
      ],
      [-1.3, maxZ + 0.87],
      'QUESTION',
      ['WITNESS', 'HINTER', 'RANDOM'],
      'S01_JUDGE',
    );
  } else if (spec.preset === 'clerk_desk') {
    const sx = cx - fx * 0.35;
    const sz = cz;
    const facingDeg = fx === 1 ? 90 : 270;
    const anchorX = fx === 1 ? maxX + 0.72 : minX - 0.72;
    pushSeat(
      'CLERK',
      sx,
      sz,
      facingDeg,
      0.47,
      'SEATED_DESK_WORK',
      0.5,
      0.5,
      1.35,
      [
        Number((sx - 0.25).toFixed(2)),
        0,
        Number((sz - 0.25).toFixed(2)),
        Number((sx + 0.25).toFixed(2)),
        0.7,
        Number((sz + 0.25).toFixed(2)),
      ],
      [anchorX, sz],
      'TALK',
      ['WITNESS', 'HINTER', 'RANDOM'],
      'S01_CLERK',
    );
  } else if (spec.preset === 'witness_stand') {
    const sx = cx + 0.3;
    const sz = cz;
    pushSeat(
      'WITNESS',
      sx,
      sz,
      270,
      0.54,
      'SEATED_MEETING',
      0.5,
      0.5,
      1.35,
      [
        Number((sx - 0.25).toFixed(2)),
        0,
        Number((sz - 0.25).toFixed(2)),
        Number((sx + 0.25).toFixed(2)),
        0.72,
        Number((sz + 0.25).toFixed(2)),
      ],
      [minX - 0.77, sz],
      'QUESTION',
      ['WITNESS'],
      'S01_ACTIVE_WITNESS',
    );
  } else if (spec.preset === 'jury_box_9') {
    const rearZs = [-2.18, -1.14, -0.1, 0.94, 1.98];
    rearZs.forEach((zOff, idx) => {
      const sx = cx - 0.85;
      const sz = cz + zOff;
      pushSeat(
        `J${idx + 1}`,
        sx,
        sz,
        90,
        0.58,
        'SEATED_AUDITORIUM',
        0.48,
        0.5,
        1.35,
        [
          Number((sx - 0.24).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((sx + 0.24).toFixed(2)),
          0.74,
          Number((sz + 0.25).toFixed(2)),
        ],
        [maxX + 0.57, sz],
        'TALK',
        ['RANDOM'],
        `S01_JUROR_${idx + 1}`,
      );
    });
    const frontZs = [-1.95, -0.65, 0.65, 1.95];
    frontZs.forEach((zOff, idx) => {
      const sx = cx + 0.75;
      const sz = cz + zOff;
      pushSeat(
        `J${idx + 6}`,
        sx,
        sz,
        90,
        0.46,
        'SEATED_AUDITORIUM',
        0.48,
        0.5,
        1.34,
        [
          Number((sx - 0.24).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((sx + 0.24).toFixed(2)),
          0.66,
          Number((sz + 0.25).toFixed(2)),
        ],
        [maxX + 0.57, sz],
        'TALK',
        ['RANDOM'],
        `S01_JUROR_${idx + 6}`,
      );
    });
  } else if (spec.preset === 'counsel_table') {
    // Separate seats for Lawyer and Client:
    // West table (R3_F6, fx === 1): LEX (Lawyer, left) & EMMA (Client, right)
    // East table (R3_F7, fx === -1): AENAOS (Defendant, left) & ARTHUR (Lawyer, right)
    const isPlaintiffSide = fx === 1;
    const leftCfg = isPlaintiffSide
      ? {suffix: 'LEX', tag: 'S01_PLAINTIFF_LAWYER_LEX'}
      : {suffix: 'AENAOS', tag: 'S01_DEFENDANT_CLIENT_AENAOS'};
    const rightCfg = isPlaintiffSide
      ? {suffix: 'EMMA', tag: 'S01_PLAINTIFF_CLIENT_EMMA'}
      : {suffix: 'ARTHUR', tag: 'S01_DEFENSE_LAWYER_ARTHUR'};

    const sz = cz + 0.68;
    [
      {xOff: -0.6, anchorX: minX - 0.67, ...leftCfg},
      {xOff: 0.6, anchorX: maxX + 0.67, ...rightCfg},
    ].forEach((cfg) => {
      const sx = cx + cfg.xOff;
      pushSeat(
        cfg.suffix,
        sx,
        sz,
        180,
        0.47,
        'SEATED_DESK_WORK',
        0.5,
        0.5,
        1.35,
        [
          Number((sx - 0.25).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((sx + 0.25).toFixed(2)),
          0.7,
          Number((sz + 0.25).toFixed(2)),
        ],
        [cfg.anchorX, sz],
        'QUESTION',
        ['WITNESS', 'HINTER', 'RANDOM'],
        cfg.tag,
      );
    });
  } else if (spec.preset === 'gallery_bench') {
    // 4 evenly spaced seats per 7.2m bench (16 seats across 4 benches)
    const xOffsets = [-2.4, -0.8, 0.8, 2.4];
    const isNorthRow = cz < 6.8;
    const sz = cz - 0.08;
    const anchorZ = isNorthRow ? minZ - 0.62 : maxZ + 0.72;
    xOffsets.forEach((xOff, idx) => {
      const sx = cx + xOff;
      pushSeat(
        `G${idx + 1}`,
        sx,
        sz,
        180,
        0.46,
        'SEATED_AUDITORIUM',
        0.46,
        0.5,
        1.34,
        [
          Number((sx - 0.23).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((sx + 0.23).toFixed(2)),
          0.65,
          Number((sz + 0.25).toFixed(2)),
        ],
        [sx, anchorZ],
        'TALK',
        ['RANDOM'],
      );
    });
  }

  return {seats, anchors};
}

function makeStandingPosition(params: {
  id: string;
  environmentId: string;
  roomId: string;
  x: number;
  z: number;
  facingDeg: number;
  anchorXZ: readonly [number, number] | null;
  interactionType: InteractionAnchor['interactionType'];
  compatibleCategories: readonly NpcCategory[];
  optionalReservedScenarioTag?: string;
}): {standing: StandingPosition; anchor: InteractionAnchor | null} {
  const anchorId = params.anchorXZ ? `IA_${params.id}` : null;
  const standing: StandingPosition = {
    id: params.id,
    environmentId: params.environmentId,
    roomId: params.roomId,
    positionXYZ: [params.x, 0, params.z],
    facingDeg: params.facingDeg,
    occupiedVolume: makeOccupiedBodyVolume(
      params.x,
      0,
      params.z,
      PLAYER_SPEC.width,
      PLAYER_SPEC.depth,
      PLAYER_SPEC.height,
      true,
    ),
    interactionCapable: anchorId !== null,
    interactionAnchorIds: anchorId ? [anchorId] : [],
    compatibleCategories: params.compatibleCategories,
    ...(params.optionalReservedScenarioTag
      ? {optionalReservedScenarioTag: params.optionalReservedScenarioTag}
      : {}),
  };

  let anchor: InteractionAnchor | null = null;
  if (params.anchorXZ && anchorId) {
    const dx = params.x - params.anchorXZ[0];
    const dz = params.z - params.anchorXZ[1];
    anchor = {
      id: anchorId,
      environmentId: params.environmentId,
      targetId: params.id,
      targetKind: 'NPC_POSITION',
      playerXZ: params.anchorXZ,
      interactionType: params.interactionType,
      validDistanceM: Number(Math.max(1.2, Math.hypot(dx, dz) + 0.45).toFixed(2)),
      requiredFacingDeg: dirToFacingDeg(dx, dz),
      requiresLineOfSight: true,
      reachabilityRequired: true,
    };
  }

  return {standing, anchor};
}

function makeMovingRoute(params: {
  id: string;
  environmentId: string;
  roomId: string;
  label: string;
  shape: RouteShape;
  motionMode: RouteMotionMode;
  waypointsXZ: ReadonlyArray<readonly [number, number]>;
  stoppingPointXZ: readonly [number, number];
  stoppingFacingDeg: number;
  anchorXZ: readonly [number, number];
  compatibleCategories: readonly NpcCategory[];
}): {route: MovingPositionRoute; anchor: InteractionAnchor} {
  const bw = PLAYER_SPEC.width;
  const bd = PLAYER_SPEC.depth;
  const hw = bw / 2;
  const hd = bd / 2;

  const segDirs: CardinalDirection[] = [];
  const swept: Array<readonly [number, number, number, number]> = [];
  const wps = params.waypointsXZ;
  const segCount =
    params.motionMode === 'CONTINUOUS_LOOP' ? wps.length : wps.length - 1;

  for (let i = 0; i < segCount; i++) {
    const [x0, z0] = wps[i];
    const [x1, z1] = wps[(i + 1) % wps.length];
    const dx = x1 - x0;
    const dz = z1 - z0;
    if (Math.abs(dx) >= Math.abs(dz)) {
      segDirs.push(dx >= 0 ? 'E' : 'W');
    } else {
      segDirs.push(dz >= 0 ? 'S' : 'N');
    }
    swept.push([
      Number((Math.min(x0, x1) - hw).toFixed(3)),
      Number((Math.min(z0, z1) - hd).toFixed(3)),
      Number((Math.max(x0, x1) + hw).toFixed(3)),
      Number((Math.max(z0, z1) + hd).toFixed(3)),
    ]);
  }

  const anchorId = `IA_${params.id}`;
  const adx = params.stoppingPointXZ[0] - params.anchorXZ[0];
  const adz = params.stoppingPointXZ[1] - params.anchorXZ[1];

  return {
    route: {
      id: params.id,
      environmentId: params.environmentId,
      roomId: params.roomId,
      label: params.label,
      shape: params.shape,
      motionMode: params.motionMode,
      waypointsXZ: params.waypointsXZ,
      segmentDirections: segDirs,
      bodyWidth: bw,
      bodyDepth: bd,
      bodyHeight: PLAYER_SPEC.height,
      sweptEnvelopeBoundsXZ: swept,
      stoppingPointXZ: params.stoppingPointXZ,
      stoppingFacingDeg: params.stoppingFacingDeg,
      interactionCapable: true,
      interactionAnchorIds: [anchorId],
      compatibleCategories: params.compatibleCategories,
    },
    anchor: {
      id: anchorId,
      environmentId: params.environmentId,
      targetId: params.id,
      targetKind: 'NPC_POSITION',
      playerXZ: params.anchorXZ,
      interactionType: 'TALK',
      validDistanceM: Number(Math.max(1.2, Math.hypot(adx, adz) + 0.5).toFixed(2)),
      requiredFacingDeg: dirToFacingDeg(adx, adz),
      requiresLineOfSight: true,
      reachabilityRequired: true,
    },
  };
}

const ALL_EVIDENCE_CATEGORIES: readonly CanonicalEvidenceCategory[] = [
  'DOCUMENT',
  'PHYSICAL',
  'DIGITAL',
  'FORENSIC',
];

function makeEvidenceMarker(params: {
  id: string;
  environmentId: string;
  roomId: string;
  surfaceType: EvidenceSurfaceType;
  supportingFurnitureId: string | null;
  label: string;
  positionXYZ: readonly [number, number, number];
  anchorXZ: readonly [number, number];
  radius?: number;
  compatibleEvidenceCategories?: readonly CanonicalEvidenceCategory[];
}): {evidence: EvidenceMarker; anchor: InteractionAnchor} {
  const anchorId = `IA_${params.id}`;
  const dx = params.positionXYZ[0] - params.anchorXZ[0];
  const dz = params.positionXYZ[2] - params.anchorXZ[1];
  const blocksFloorPassage =
    params.surfaceType === 'FLOOR' ||
    params.surfaceType === 'WALL_SIDE' ||
    params.surfaceType === 'OUTDOOR_GROUND';

  return {
    evidence: {
      id: params.id,
      environmentId: params.environmentId,
      roomId: params.roomId,
      surfaceType: params.surfaceType,
      supportingFurnitureId: params.supportingFurnitureId,
      assignedCanonicalEvidenceId: null,
      compatibleEvidenceCategories:
        params.compatibleEvidenceCategories ?? ALL_EVIDENCE_CATEGORIES,
      blocksFloorPassage,
      label: params.label,
      positionXYZ: params.positionXYZ,
      radius: params.radius ?? 0.25,
      interactionAnchorId: anchorId,
      diagnosticOnly: true,
    },
    anchor: {
      id: anchorId,
      environmentId: params.environmentId,
      targetId: params.id,
      targetKind: 'EVIDENCE',
      playerXZ: params.anchorXZ,
      interactionType: 'EXAMINE_EVIDENCE',
      validDistanceM: Number(Math.max(1.2, Math.hypot(dx, dz) + 0.5).toFixed(2)),
      requiredFacingDeg: dirToFacingDeg(dx, dz),
      requiresLineOfSight: true,
      reachabilityRequired: true,
    },
  };
}

function addEvidenceList(
  envId: string,
  items: ReadonlyArray<{
    id: string;
    roomId: string;
    surfaceType: EvidenceSurfaceType;
    supportingFurnitureId: string | null;
    label: string;
    positionXYZ: readonly [number, number, number];
    anchorXZ: readonly [number, number];
    radius?: number;
  }>,
  evidences: EvidenceMarker[],
  anchors: InteractionAnchor[],
) {
  for (const item of items) {
    const res = makeEvidenceMarker({...item, environmentId: envId});
    evidences.push(res.evidence);
    anchors.push(res.anchor);
  }
}

function toSlotDescriptors(
  seats: readonly SeatAnchor[],
  standings: readonly StandingPosition[],
  movings: readonly MovingPositionRoute[],
): NpcPositionSlotDescriptor[] {
  return [
    ...seats.map((s) => ({
      positionId: s.id,
      environmentId: s.environmentId,
      roomId: s.roomId,
      positionType: 'SEATED' as const,
      compatibleCategories: s.compatibleCategories,
      interactive: s.interactionAnchorIds.length > 0,
      interactionAnchorIds: s.interactionAnchorIds,
      optionalReservedScenarioTag: s.optionalReservedScenarioTag,
    })),
    ...standings.map((st) => ({
      positionId: st.id,
      environmentId: st.environmentId,
      roomId: st.roomId,
      positionType: 'STANDING' as const,
      compatibleCategories: st.compatibleCategories,
      interactive: st.interactionCapable,
      interactionAnchorIds: st.interactionAnchorIds,
      optionalReservedScenarioTag: st.optionalReservedScenarioTag,
    })),
    ...movings.map((m) => ({
      positionId: m.id,
      environmentId: m.environmentId,
      roomId: m.roomId,
      positionType: 'MOVING' as const,
      compatibleCategories: m.compatibleCategories,
      interactive: m.interactionCapable,
      interactionAnchorIds: m.interactionAnchorIds,
    })),
  ];
}

function buildExteriorPopulationPlan(): EnvironmentPopulationPlan {
  const seats: SeatAnchor[] = [];
  const standings: StandingPosition[] = [];
  const movings: MovingPositionRoute[] = [];
  const anchors: InteractionAnchor[] = [];
  const evidences: EvidenceMarker[] = [];

  // 1. Seated positions from the 4 exterior benches (2 per 2.0m bench, ΔZ = 1.36 m)
  for (const bench of BENCH_SPECS) {
    const facingEast = bench.x < 0;
    const facingDeg = facingEast ? 90 : 270;
    const anchorX = facingEast ? bench.x + 1.15 : bench.x - 1.15;
    [-0.68, 0.68].forEach((zOff, idx) => {
      const sz = Number((bench.z + zOff).toFixed(2));
      const seatId = `SEAT_EXT_${bench.id}_${idx === 0 ? 'N' : 'S'}`;
      const iaId = `IA_${seatId}`;
      seats.push({
        id: seatId,
        environmentId: 'EXTERIOR',
        roomId: 'CENTRAL_PLAZA',
        parentFurnitureId: bench.id,
        positionXYZ: [bench.x, 0.46, sz],
        facingDeg,
        seatHeight: 0.46,
        sittingPose: 'SEATED_BENCH',
        occupiedVolume: makeOccupiedBodyVolume(
          bench.x,
          0,
          sz,
          0.5,
          0.5,
          1.35,
          true,
        ),
        legFootClearanceBoundsXYZ: [
          Number((bench.x - 0.32).toFixed(2)),
          0,
          Number((sz - 0.25).toFixed(2)),
          Number((bench.x + 0.32).toFixed(2)),
          0.6,
          Number((sz + 0.25).toFixed(2)),
        ],
        interactionAnchorIds: [iaId],
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      anchors.push({
        id: iaId,
        environmentId: 'EXTERIOR',
        targetId: seatId,
        targetKind: 'NPC_POSITION',
        playerXZ: [Number(anchorX.toFixed(2)), sz],
        interactionType: 'TALK',
        validDistanceM: 1.75,
        requiredFacingDeg: facingEast ? 270 : 90,
        requiresLineOfSight: true,
        reachabilityRequired: true,
      });
    });
  }

  // 2. Seated positions from the 2 UNION Café outdoor patio tables (2 seats each)
  for (const table of PATIO_TABLE_SPECS) {
    const anchorZ = table.z < 18 ? table.z - 1.45 : table.z + 1.45;
    [
      {suffix: 'W', x: table.x - 0.68, facingDeg: 90},
      {suffix: 'E', x: table.x + 0.68, facingDeg: 270},
    ].forEach((cfg) => {
      const sx = Number(cfg.x.toFixed(2));
      const seatId = `SEAT_EXT_${table.id}_${cfg.suffix}`;
      const iaId = `IA_${seatId}`;
      seats.push({
        id: seatId,
        environmentId: 'EXTERIOR',
        roomId: 'CAFE_TERRACE',
        parentFurnitureId: table.id,
        positionXYZ: [sx, 0.46, table.z],
        facingDeg: cfg.facingDeg,
        seatHeight: 0.46,
        sittingPose: 'SEATED_CAFE',
        occupiedVolume: makeOccupiedBodyVolume(
          sx,
          0,
          table.z,
          0.46,
          0.46,
          1.34,
          false,
        ),
        legFootClearanceBoundsXYZ: [
          Number((sx - 0.23).toFixed(2)),
          0,
          Number((table.z - 0.23).toFixed(2)),
          Number((sx + 0.23).toFixed(2)),
          0.7,
          Number((table.z + 0.23).toFixed(2)),
        ],
        interactionAnchorIds: [iaId],
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      anchors.push({
        id: iaId,
        environmentId: 'EXTERIOR',
        targetId: seatId,
        targetKind: 'NPC_POSITION',
        playerXZ: [sx, Number(anchorZ.toFixed(2))],
        interactionType: 'TALK',
        validDistanceM: 1.95,
        requiredFacingDeg: table.z < 18 ? 0 : 180,
        requiresLineOfSight: true,
        reachabilityRequired: true,
      });
    });
  }

  // 3. Standing positions in validated exterior forecourts
  const standingSpecs = [
    {id: 'STAND_EXT_A02', roomId: 'POLICE_FORECOURT', x: -31.2, z: -23.8, facingDeg: 0, anchorXZ: [-31.2, -22.2] as const, type: 'TALK' as const},
    {id: 'STAND_EXT_A03', roomId: 'LABS_FORECOURT', x: 30.8, z: -23.8, facingDeg: 0, anchorXZ: [30.8, -22.2] as const, type: 'TALK' as const},
    {id: 'STAND_EXT_A04', roomId: 'OFFICES_FORECOURT', x: -20.2, z: 3.6, facingDeg: 0, anchorXZ: [-20.2, 5.2] as const, type: 'TALK' as const},
    {id: 'STAND_EXT_A05', roomId: 'AUDITORIUM_FORECOURT', x: 32.2, z: 3.6, facingDeg: 0, anchorXZ: [32.2, 5.2] as const, type: 'TALK' as const},
  ];

  for (const st of standingSpecs) {
    const res = makeStandingPosition({
      id: st.id,
      environmentId: 'EXTERIOR',
      roomId: st.roomId,
      x: st.x,
      z: st.z,
      facingDeg: st.facingDeg,
      anchorXZ: st.anchorXZ,
      interactionType: st.type,
      compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
    });
    standings.push(res.standing);
    if (res.anchor) anchors.push(res.anchor);
  }

  // 4. Moving NPC routes along campus promenades (axis-aligned, swept-validated)
  const extLoop = makeMovingRoute({
    id: 'MOVE_EXT_NORTH_PLAZA',
    environmentId: 'EXTERIOR',
    roomId: 'NORTH_AVENUE',
    label: 'North Promenade Rectangular Patrol',
    shape: 'RECTANGULAR_LOOP',
    motionMode: 'CONTINUOUS_LOOP',
    waypointsXZ: [
      [-13.5, -16.5],
      [13.5, -16.5],
      [13.5, -12.5],
      [-13.5, -12.5],
    ],
    stoppingPointXZ: [0, -16.5],
    stoppingFacingDeg: 0,
    anchorXZ: [0, -15.0],
    compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
  });
  movings.push(extLoop.route);
  anchors.push(extLoop.anchor);

  const extSouthWalk = makeMovingRoute({
    id: 'MOVE_EXT_SOUTH_WALK',
    environmentId: 'EXTERIOR',
    roomId: 'SOUTH_PROMENADE',
    label: 'South Forecourt Walk',
    shape: 'STRAIGHT',
    motionMode: 'PING_PONG',
    waypointsXZ: [
      [-14.0, 28.0],
      [14.0, 28.0],
    ],
    stoppingPointXZ: [0, 28.0],
    stoppingFacingDeg: 0,
    anchorXZ: [0, 29.5],
    compatibleCategories: ['HINTER', 'RANDOM'],
  });
  movings.push(extSouthWalk.route);
  anchors.push(extSouthWalk.anchor);

  // 5. Exterior Diagnostic Evidence Markers (fixtures, planters, patio tables, building forecourts, perimeters & alleys)
  addEvidenceList(
    'EXTERIOR',
    [
      {id: 'EV_EXT_FOUNTAIN_N', roomId: 'CENTRAL_PLAZA', surfaceType: 'OUTDOOR_FIXTURE', supportingFurnitureId: 'FOUNTAIN_01', label: 'Fountain North Rim Slot', positionXYZ: [0.0, 0.65, 1.0], anchorXZ: [0.0, -0.4]},
      {id: 'EV_EXT_FOUNTAIN_S', roomId: 'CENTRAL_PLAZA', surfaceType: 'OUTDOOR_FIXTURE', supportingFurnitureId: 'FOUNTAIN_01', label: 'Fountain South Rim Slot', positionXYZ: [0.0, 0.65, 7.0], anchorXZ: [0.0, 8.3]},
      {id: 'EV_EXT_PATIO_N', roomId: 'CAFE_TERRACE', surfaceType: 'TABLE', supportingFurnitureId: 'PATIO_TABLE_N', label: 'Patio North Table Surface', positionXYZ: [15.6, 0.79, 15.8], anchorXZ: [15.6, 14.0], radius: 0.2},
      {id: 'EV_EXT_PATIO_S', roomId: 'CAFE_TERRACE', surfaceType: 'TABLE', supportingFurnitureId: 'PATIO_TABLE_S', label: 'Patio South Table Surface', positionXYZ: [15.6, 0.79, 20.2], anchorXZ: [15.6, 22.0], radius: 0.2},
      {id: 'EV_EXT_PLANTER_NW', roomId: 'CENTRAL_PLAZA', surfaceType: 'OUTDOOR_FIXTURE', supportingFurnitureId: 'PLANTER_NW', label: 'NW Planter West Curb', positionXYZ: [-10.2, 0.44, -3.5], anchorXZ: [-11.4, -3.5]},
      {id: 'EV_EXT_PLANTER_NE', roomId: 'CENTRAL_PLAZA', surfaceType: 'OUTDOOR_FIXTURE', supportingFurnitureId: 'PLANTER_NE', label: 'NE Planter East Curb', positionXYZ: [10.2, 0.44, -3.5], anchorXZ: [11.4, -3.5]},
      {id: 'EV_EXT_PLANTER_SW', roomId: 'CENTRAL_PLAZA', surfaceType: 'OUTDOOR_FIXTURE', supportingFurnitureId: 'PLANTER_SW', label: 'SW Planter West Curb', positionXYZ: [-10.2, 0.44, 11.5], anchorXZ: [-11.4, 11.5]},
      {id: 'EV_EXT_PLANTER_SE', roomId: 'CENTRAL_PLAZA', surfaceType: 'OUTDOOR_FIXTURE', supportingFurnitureId: 'PLANTER_SE', label: 'SE Planter East Curb', positionXYZ: [10.2, 0.44, 11.5], anchorXZ: [11.4, 11.5]},
      {id: 'EV_EXT_A01_FORECOURT', roomId: 'JUSTICE_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'Justice Hall West Steps Apron', positionXYZ: [-7.4, 0.0, -21.7], anchorXZ: [-7.4, -20.2]},
      {id: 'EV_EXT_A02_FORECOURT', roomId: 'POLICE_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'Police Station West Forecourt', positionXYZ: [-40.2, 0.0, -26.2], anchorXZ: [-40.2, -24.8]},
      {id: 'EV_EXT_A03_FORECOURT', roomId: 'LABS_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'Aenaos Labs West Forecourt', positionXYZ: [21.8, 0.0, -26.2], anchorXZ: [21.8, -24.8]},
      {id: 'EV_EXT_A04_FORECOURT', roomId: 'OFFICES_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'Aenaos Offices West Forecourt', positionXYZ: [-29.2, 0.0, 1.3], anchorXZ: [-29.2, 2.7]},
      {id: 'EV_EXT_A05_FORECOURT', roomId: 'AUDITORIUM_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'Auditorium East Forecourt', positionXYZ: [41.2, 0.0, 1.3], anchorXZ: [41.2, 2.7]},
      {id: 'EV_EXT_A06_FORECOURT_W', roomId: 'SCHOOL_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'School of AI West Forecourt', positionXYZ: [-41.2, 0.0, 23.3], anchorXZ: [-41.2, 24.7]},
      {id: 'EV_EXT_A06_FORECOURT_E', roomId: 'SCHOOL_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'School of AI East Forecourt', positionXYZ: [-31.8, 0.0, 23.3], anchorXZ: [-31.8, 24.7]},
      {id: 'EV_EXT_A07_FORECOURT', roomId: 'CAFE_FORECOURT', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'UNION Café East Forecourt', positionXYZ: [29.2, 0.0, 23.3], anchorXZ: [29.2, 24.7]},
      {id: 'EV_EXT_GATE_EAST', roomId: 'MAIN_GATE', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'South Fence East Alcove', positionXYZ: [6.5, 0.0, 35.4], anchorXZ: [6.5, 34.0]},
      {id: 'EV_EXT_GATE_WEST', roomId: 'MAIN_GATE', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'South Fence West Alcove', positionXYZ: [-6.5, 0.0, 35.4], anchorXZ: [-6.5, 34.0]},
      {id: 'EV_EXT_WEST_COURTYARD', roomId: 'WEST_VERGE', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'West Perimeter Grounds', positionXYZ: [-45.8, 0.0, 7.0], anchorXZ: [-44.4, 7.0]},
      {id: 'EV_EXT_EAST_COURTYARD', roomId: 'EAST_VERGE', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'East Perimeter Grounds', positionXYZ: [45.8, 0.0, 7.0], anchorXZ: [44.4, 7.0]},
      {id: 'EV_EXT_NW_ALLEY', roomId: 'NORTH_GROUNDS', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'North-West Courtyard Alley', positionXYZ: [-20.0, 0.0, -34.0], anchorXZ: [-20.0, -32.6]},
      {id: 'EV_EXT_NE_ALLEY', roomId: 'NORTH_GROUNDS', surfaceType: 'OUTDOOR_GROUND', supportingFurnitureId: null, label: 'North-East Courtyard Alley', positionXYZ: [14.5, 0.0, -34.0], anchorXZ: [14.5, -32.6]},
    ],
    evidences,
    anchors,
  );

  return {
    environmentId: 'EXTERIOR',
    seatAnchors: seats,
    standingPositions: standings,
    movingRoutes: movings,
    interactionAnchors: anchors,
    evidenceMarkers: evidences,
    allSlots: toSlotDescriptors(seats, standings, movings),
  };
}

function buildInteriorPopulationPlan(
  bp: InteriorBlueprint,
): EnvironmentPopulationPlan {
  const envId = bp.building;
  const seats: SeatAnchor[] = [];
  const standings: StandingPosition[] = [];
  const movings: MovingPositionRoute[] = [];
  const anchors: InteractionAnchor[] = [];
  const evidences: EvidenceMarker[] = [];

  // 1. Furniture-driven Seat Anchors
  const furnSpecs = getBuildingFurnitureSpecs(bp);
  for (const spec of furnSpecs) {
    const res = buildSeatAnchorsFromFurniture(envId, spec);
    seats.push(...res.seats);
    anchors.push(...res.anchors);
  }

  // 2. Building-specific Standing, Moving, and Diagnostic Evidence Markers
  if (envId === 'A01') {
    // 3 accessible lawyer addressing positions: near Judge, near Witness, near Jury
    [
      {
        id: 'STAND_A01_ADDRESS_JUDGE',
        roomId: 'R3',
        x: 0.0,
        z: -6.05,
        facingDeg: 180,
        anchorXZ: [1.3, -6.05] as const,
        type: 'TALK' as const,
        optionalReservedScenarioTag: 'S01_LAWYER_NEAR_JUDGE',
      },
      {
        id: 'STAND_A01_ADDRESS_WITNESS',
        roomId: 'R3',
        x: 4.9,
        z: -5.05,
        facingDeg: 180,
        anchorXZ: [3.5, -5.05] as const,
        type: 'QUESTION' as const,
        optionalReservedScenarioTag: 'S01_LAWYER_NEAR_WITNESS',
      },
      {
        id: 'STAND_A01_ADDRESS_JURY',
        roomId: 'R3',
        x: -7.45,
        z: -0.5,
        facingDeg: 270,
        anchorXZ: [-6.55, -0.5] as const,
        type: 'TALK' as const,
        optionalReservedScenarioTag: 'S01_LAWYER_NEAR_JURY',
      },
    ].forEach((s) => {
      const res = makeStandingPosition({
        ...s,
        environmentId: envId,
        interactionType: s.type,
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      standings.push(res.standing);
      if (res.anchor) anchors.push(res.anchor);
    });

    const mv = makeMovingRoute({
      id: 'MOVE_A01_BAILIFF',
      environmentId: envId,
      roomId: 'R3',
      label: 'Courtroom Bailiff Patrol (Well <-> Bar)',
      shape: 'STRAIGHT',
      motionMode: 'PING_PONG',
      waypointsXZ: [
        [-7.2, 2.2],
        [7.2, 2.2],
      ],
      stoppingPointXZ: [0.0, 2.2],
      stoppingFacingDeg: 0,
      anchorXZ: [0.0, 0.9],
      compatibleCategories: ['HINTER', 'RANDOM'],
    });
    movings.push(mv.route);
    anchors.push(mv.anchor);

    addEvidenceList(
      envId,
      [
        {id: 'EV_A01_R3_PODIUM', roomId: 'R3', surfaceType: 'DESK', supportingFurnitureId: 'R3_F4_EVIDENCE_PODIUM', label: 'Evidence Presentation Podium', positionXYZ: [0.0, 1.08, -3.8], anchorXZ: [0.0, -2.5]},
        {id: 'EV_A01_R1_SHELF', roomId: 'R1', surfaceType: 'SHELF', supportingFurnitureId: 'R1_F1_SHELF', label: 'Judicial Chambers Case Archive', positionXYZ: [-10.4, 1.05, -9.45], anchorXZ: [-10.4, -8.1]},
        {id: 'EV_A01_R3_CLERK', roomId: 'R3', surfaceType: 'DESK', supportingFurnitureId: 'R3_F2_CLERK', label: 'Court Clerk Docket Ledger', positionXYZ: [-4.4, 1.05, -7.3], anchorXZ: [-3.2, -7.3]},
        {id: 'EV_A01_R3_PLAINTIFF', roomId: 'R3', surfaceType: 'TABLE', supportingFurnitureId: 'R3_F6_PLAINTIFF_TABLE', label: 'Plaintiff Counsel Brief (LEX/EMMA)', positionXYZ: [-4.5, 0.78, -0.6], anchorXZ: [-4.5, -2.0]},
        {id: 'EV_A01_R3_DEFENSE', roomId: 'R3', surfaceType: 'TABLE', supportingFurnitureId: 'R3_F7_DEFENSE_TABLE', label: 'Defense Counsel Brief (AENAOS/ARTHUR)', positionXYZ: [4.5, 0.78, -0.6], anchorXZ: [4.5, -2.0]},
        {id: 'EV_A01_R3_EXHIBIT', roomId: 'R3', surfaceType: 'DESK', supportingFurnitureId: 'R3_F8_EXHIBIT_CART', label: 'Exhibit Prep Terminal', positionXYZ: [11.8, 0.8, -0.3], anchorXZ: [9.68, -0.3]},
        {id: 'EV_A01_R2_SOFA_TBL', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F1_SOFA', label: 'Witness Lounge Table', positionXYZ: [11.33, 0.45, -8.1], anchorXZ: [10.08, -8.1]},
      ],
      evidences,
      anchors,
    );
  } else if (envId === 'A02') {
    [
      {id: 'STAND_A02_LOBBY', roomId: 'R3', x: -2.8, z: 5.8, facingDeg: 90, anchorXZ: [-1.5, 5.8] as const, type: 'TALK' as const},
    ].forEach((s) => {
      const res = makeStandingPosition({
        ...s,
        environmentId: envId,
        interactionType: s.type,
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      standings.push(res.standing);
      if (res.anchor) anchors.push(res.anchor);
    });

    const mv = makeMovingRoute({
      id: 'MOVE_A02_PATROL',
      environmentId: envId,
      roomId: 'R3',
      label: 'Precinct Central Hall Straight Patrol',
      shape: 'STRAIGHT',
      motionMode: 'PING_PONG',
      waypointsXZ: [
        [0.0, 4.4],
        [0.0, -4.4],
      ],
      stoppingPointXZ: [0.0, 0.2],
      stoppingFacingDeg: 90,
      anchorXZ: [1.3, 0.2],
      compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
    });
    movings.push(mv.route);
    anchors.push(mv.anchor);

    addEvidenceList(
      envId,
      [
        {id: 'EV_A02_R1_DESK', roomId: 'R1', surfaceType: 'DESK', supportingFurnitureId: 'R1_F1', label: 'Commander Desk Corner Slot', positionXYZ: [-7.85, 0.78, -4.0], anchorXZ: [-6.48, -4.0]},
        {id: 'EV_A02_R1_SHELF', roomId: 'R1', surfaceType: 'SHELF', supportingFurnitureId: 'R1_F2', label: 'Commander Archive Shelf Slot', positionXYZ: [-4.5, 1.05, -7.45], anchorXZ: [-4.5, -6.1]},
        {id: 'EV_A02_R1_FLOOR_SW', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Commander Office SW Corner', positionXYZ: [-9.5, 0.0, -2.1], anchorXZ: [-8.2, -2.4]},
        {id: 'EV_A02_R1_FLOOR_SE', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Commander Office SE Corner', positionXYZ: [-3.6, 0.0, -2.1], anchorXZ: [-4.8, -2.5]},
        {id: 'EV_A02_R2_TABLE', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F1', label: 'Interview Table North End', positionXYZ: [6.5, 0.78, -5.6], anchorXZ: [4.68, -5.6]},
        {id: 'EV_A02_R2_FLOOR_NW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Interview Room NW Corner', positionXYZ: [3.6, 0.0, -7.4], anchorXZ: [4.8, -6.4]},
        {id: 'EV_A02_R2_FLOOR_NE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Interview Room NE Corner', positionXYZ: [9.4, 0.0, -7.4], anchorXZ: [8.2, -6.4]},
        {id: 'EV_A02_R2_FLOOR_SE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Interview Room SE Corner', positionXYZ: [9.4, 0.0, -2.1], anchorXZ: [8.1, -2.4]},
        {id: 'EV_A02_R3_SHELF_W', roomId: 'R3', surfaceType: 'SHELF', supportingFurnitureId: 'R3_F1', label: 'Evidence Alcove West Bay', positionXYZ: [-1.1, 1.05, -7.45], anchorXZ: [-1.1, -6.1]},
        {id: 'EV_A02_R3_SHELF_E', roomId: 'R3', surfaceType: 'SHELF', supportingFurnitureId: 'R3_F1', label: 'Evidence Alcove East Bay', positionXYZ: [1.1, 1.05, -7.45], anchorXZ: [1.1, -6.1]},
        {id: 'EV_A02_R3_DESK_MID', roomId: 'R3', surfaceType: 'DESK', supportingFurnitureId: 'R3_F2', label: 'Dispatch Workstation Mid Slot', positionXYZ: [-9.0, 0.76, 2.5], anchorXZ: [-7.08, 2.5]},
        {id: 'EV_A02_R3_COUNTER', roomId: 'R3', surfaceType: 'COUNTER', supportingFurnitureId: 'R3_F3', label: 'Reception Counter North End', positionXYZ: [4.0, 1.09, 3.1], anchorXZ: [2.68, 3.1]},
        {id: 'EV_A02_R3_BENCH_TBL', roomId: 'R3', surfaceType: 'BENCH', supportingFurnitureId: 'R3_F4', label: 'Waiting Bench Side Table', positionXYZ: [8.62, 0.45, 3.3], anchorXZ: [7.38, 3.3]},
        {id: 'EV_A02_R3_FLOOR_SW', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Operations Hall SW Corner', positionXYZ: [-9.4, 0.0, 7.4], anchorXZ: [-8.0, 6.4]},
        {id: 'EV_A02_R3_FLOOR_NW', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Operations Hall NW Wall', positionXYZ: [-9.4, 0.0, -0.9], anchorXZ: [-8.2, -0.2]},
        {id: 'EV_A02_R3_FLOOR_SE', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Operations Hall SE Corner', positionXYZ: [9.4, 0.0, 7.4], anchorXZ: [8.0, 6.4]},
        {id: 'EV_A02_R3_FLOOR_NE', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Operations Hall NE Wall', positionXYZ: [9.4, 0.0, -0.9], anchorXZ: [8.2, -0.2]},
        {id: 'EV_A02_R3_ALCOVE_W', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Evidence Alcove West Wall', positionXYZ: [-2.5, 0.0, -4.8], anchorXZ: [-1.4, -4.8]},
        {id: 'EV_A02_R3_ALCOVE_E', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Evidence Alcove East Wall', positionXYZ: [2.5, 0.0, -4.8], anchorXZ: [1.4, -4.8]},
      ],
      evidences,
      anchors,
    );
  } else if (envId === 'A03') {
    [
      {id: 'STAND_A03_LEAD', roomId: 'R1', x: -4.8, z: -4.6, facingDeg: 270, anchorXZ: [-6.1, -4.6] as const, type: 'WITNESS' as const},
      {id: 'STAND_A03_GALLERY', roomId: 'R2', x: 5.4, z: 4.8, facingDeg: 270, anchorXZ: [4.1, 4.8] as const, type: 'HINT' as const},
    ].forEach((s) => {
      const res = makeStandingPosition({
        ...s,
        environmentId: envId,
        interactionType: s.type === 'WITNESS' ? 'QUESTION' : s.type,
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      standings.push(res.standing);
      if (res.anchor) anchors.push(res.anchor);
    });

    const mv = makeMovingRoute({
      id: 'MOVE_A03_TECH',
      environmentId: envId,
      roomId: 'R2',
      label: 'Main Gallery Straight Walk',
      shape: 'STRAIGHT',
      motionMode: 'PING_PONG',
      waypointsXZ: [
        [-0.3, 4.8],
        [-0.3, -5.2],
      ],
      stoppingPointXZ: [-0.3, 0.2],
      stoppingFacingDeg: 90,
      anchorXZ: [1.0, 0.2],
      compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
    });
    movings.push(mv.route);
    anchors.push(mv.anchor);

    addEvidenceList(
      envId,
      [
        {id: 'EV_A03_R1_BENCH', roomId: 'R1', surfaceType: 'DESK', supportingFurnitureId: 'R1_F1', label: 'Cleanroom Assay Bench Center', positionXYZ: [-9.8, 0.9, -5.1], anchorXZ: [-7.8, -5.1]},
        {id: 'EV_A03_R1_SHELF', roomId: 'R1', surfaceType: 'SHELF', supportingFurnitureId: 'R1_F2', label: 'Cleanroom Reagent Shelf', positionXYZ: [-4.6, 1.05, -7.45], anchorXZ: [-4.6, -6.1]},
        {id: 'EV_A03_R1_FLOOR_SW', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Cleanroom SW Corner', positionXYZ: [-10.4, 0.0, -1.6], anchorXZ: [-9.0, -2.2]},
        {id: 'EV_A03_R1_FLOOR_SE', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Cleanroom SE Corner', positionXYZ: [-3.1, 0.0, -1.6], anchorXZ: [-4.4, -2.2]},
        {id: 'EV_A03_R2_COMPUTE', roomId: 'R2', surfaceType: 'DESK', supportingFurnitureId: 'R2_F1', label: 'Compute Cluster East Deck', positionXYZ: [3.3, 0.85, -4.4], anchorXZ: [4.72, -4.4]},
        {id: 'EV_A03_R2_SHELF_W', roomId: 'R2', surfaceType: 'SHELF', supportingFurnitureId: 'R2_F2', label: 'Gallery Reagent Rack West', positionXYZ: [7.4, 1.05, -7.45], anchorXZ: [7.4, -6.1]},
        {id: 'EV_A03_R2_SHELF_E', roomId: 'R2', surfaceType: 'SHELF', supportingFurnitureId: 'R2_F2', label: 'Gallery Reagent Rack East', positionXYZ: [9.5, 1.05, -7.45], anchorXZ: [9.5, -6.1]},
        {id: 'EV_A03_R2_LAB_BENCH', roomId: 'R2', surfaceType: 'DESK', supportingFurnitureId: 'R2_F3', label: 'Testing Lab Bench Center', positionXYZ: [10.05, 0.9, -2.8], anchorXZ: [8.15, -2.8]},
        {id: 'EV_A03_R2_COUNTER', roomId: 'R2', surfaceType: 'COUNTER', supportingFurnitureId: 'R2_F4', label: 'Lab Reception Counter North', positionXYZ: [-7.18, 1.09, 3.0], anchorXZ: [-5.88, 3.0]},
        {id: 'EV_A03_R2_BENCH_TBL', roomId: 'R2', surfaceType: 'BENCH', supportingFurnitureId: 'R2_F5', label: 'Gallery Lounge Table', positionXYZ: [9.38, 0.45, 4.0], anchorXZ: [8.08, 4.0]},
        {id: 'EV_A03_R2_FLOOR_SW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Gallery SW Corner', positionXYZ: [-10.4, 0.0, 7.4], anchorXZ: [-9.0, 6.4]},
        {id: 'EV_A03_R2_FLOOR_NW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Gallery NW Partition Wall', positionXYZ: [-10.4, 0.0, -0.4], anchorXZ: [-9.1, 0.3]},
        {id: 'EV_A03_R2_FLOOR_SE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Gallery SE Corner', positionXYZ: [10.4, 0.0, 7.4], anchorXZ: [9.0, 6.4]},
        {id: 'EV_A03_R2_FLOOR_N_E', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Gallery North Mid Wall', positionXYZ: [4.8, 0.0, -7.4], anchorXZ: [4.8, -6.0]},
      ],
      evidences,
      anchors,
    );
  } else if (envId === 'A04') {
    [
      {id: 'STAND_A04_ANALYST', roomId: 'R2', x: 5.4, z: -4.4, facingDeg: 0, anchorXZ: [6.6, -4.4] as const, type: 'HINT' as const},
      {id: 'STAND_A04_LOBBY', roomId: 'R3', x: -2.8, z: 5.2, facingDeg: 90, anchorXZ: [-1.5, 5.2] as const, type: 'TALK' as const},
    ].forEach((s) => {
      const res = makeStandingPosition({
        ...s,
        environmentId: envId,
        interactionType: s.type,
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      standings.push(res.standing);
      if (res.anchor) anchors.push(res.anchor);
    });

    const mv = makeMovingRoute({
      id: 'MOVE_A04_COURIER',
      environmentId: envId,
      roomId: 'R3',
      label: 'Operations Hall Straight Route',
      shape: 'STRAIGHT',
      motionMode: 'PING_PONG',
      waypointsXZ: [
        [-4.2, 1.6],
        [5.8, 1.6],
      ],
      stoppingPointXZ: [0.8, 1.6],
      stoppingFacingDeg: 0,
      anchorXZ: [0.8, 2.9],
      compatibleCategories: ['HINTER', 'RANDOM'],
    });
    movings.push(mv.route);
    anchors.push(mv.anchor);

    addEvidenceList(
      envId,
      [
        {id: 'EV_A04_R1_DESK', roomId: 'R1', surfaceType: 'DESK', supportingFurnitureId: 'R1_F1', label: 'Director Desk South Corner', positionXYZ: [-8.05, 0.78, -3.6], anchorXZ: [-6.68, -3.6]},
        {id: 'EV_A04_R1_SHELF', roomId: 'R1', surfaceType: 'SHELF', supportingFurnitureId: 'R1_F2', label: 'Director Credenza Shelf', positionXYZ: [-4.9, 1.05, -7.45], anchorXZ: [-4.9, -6.1]},
        {id: 'EV_A04_R1_FLOOR_SW', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Director Suite SW Corner', positionXYZ: [-9.4, 0.0, -1.6], anchorXZ: [-8.0, -2.2]},
        {id: 'EV_A04_R1_FLOOR_SE', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Director Suite SE Corner', positionXYZ: [-3.6, 0.0, -1.6], anchorXZ: [-4.8, -2.3]},
        {id: 'EV_A04_R2_SHELF_W', roomId: 'R2', surfaceType: 'SHELF', supportingFurnitureId: 'R2_F1', label: 'Archive Room West Rack', positionXYZ: [5.4, 1.05, -7.45], anchorXZ: [5.4, -6.1]},
        {id: 'EV_A04_R2_SHELF_E', roomId: 'R2', surfaceType: 'SHELF', supportingFurnitureId: 'R2_F1', label: 'Archive Room East Rack', positionXYZ: [8.2, 1.05, -7.45], anchorXZ: [8.2, -6.1]},
        {id: 'EV_A04_R2_FLOOR_SW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Archive Room SW Corner', positionXYZ: [4.1, 0.0, -2.1], anchorXZ: [5.2, -2.6]},
        {id: 'EV_A04_R2_FLOOR_SE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Archive Room SE Corner', positionXYZ: [9.4, 0.0, -2.1], anchorXZ: [8.3, -2.6]},
        {id: 'EV_A04_R3_TABLE_MID', roomId: 'R3', surfaceType: 'TABLE', supportingFurnitureId: 'R3_F1', label: 'Boardroom Table Center', positionXYZ: [0.0, 0.8, -4.7], anchorXZ: [1.82, -4.7]},
        {id: 'EV_A04_R3_TABLE_N', roomId: 'R3', surfaceType: 'TABLE', supportingFurnitureId: 'R3_F1', label: 'Boardroom Table North End', positionXYZ: [0.0, 0.8, -6.0], anchorXZ: [-1.82, -6.0]},
        {id: 'EV_A04_R3_DESK_MID', roomId: 'R3', surfaceType: 'DESK', supportingFurnitureId: 'R3_F2', label: 'Staff Workstations Mid Slot', positionXYZ: [9.05, 0.76, 2.0], anchorXZ: [7.08, 2.0]},
        {id: 'EV_A04_R3_COUNTER', roomId: 'R3', surfaceType: 'COUNTER', supportingFurnitureId: 'R3_F3', label: 'Office Reception Counter', positionXYZ: [-7.18, 1.09, 2.6], anchorXZ: [-5.88, 2.6]},
        {id: 'EV_A04_R3_SOFA_TBL', roomId: 'R3', surfaceType: 'TABLE', supportingFurnitureId: 'R3_F4', label: 'Waiting Lounge Coffee Table', positionXYZ: [6.0, 0.45, 6.18], anchorXZ: [6.0, 4.88]},
        {id: 'EV_A04_R3_FLOOR_SW', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Operations Hall SW Corner', positionXYZ: [-9.4, 0.0, 7.4], anchorXZ: [-8.0, 6.4]},
        {id: 'EV_A04_R3_FLOOR_SE', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Operations Hall SE Corner', positionXYZ: [9.4, 0.0, 7.4], anchorXZ: [8.2, 6.4]},
        {id: 'EV_A04_R3_FLOOR_N', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Operations Hall North Wall', positionXYZ: [2.3, 0.0, -7.4], anchorXZ: [2.3, -6.0]},
      ],
      evidences,
      anchors,
    );
  } else if (envId === 'A05') {
    [
      {id: 'STAND_A05_USHER', roomId: 'R2', x: -2.6, z: 6.4, facingDeg: 90, anchorXZ: [-1.3, 6.4] as const, type: 'HINT' as const},
      {id: 'STAND_A05_HOST', roomId: 'R2', x: 2.6, z: 6.4, facingDeg: 270, anchorXZ: [1.3, 6.4] as const, type: 'TALK' as const},
    ].forEach((s) => {
      const res = makeStandingPosition({
        ...s,
        environmentId: envId,
        interactionType: s.type,
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      standings.push(res.standing);
      if (res.anchor) anchors.push(res.anchor);
    });

    const mv = makeMovingRoute({
      id: 'MOVE_A05_PATROL',
      environmentId: envId,
      roomId: 'R2',
      label: 'Grand Center Aisle Straight Walk',
      shape: 'STRAIGHT',
      motionMode: 'PING_PONG',
      waypointsXZ: [
        [0.0, 5.0],
        [0.0, -2.6],
      ],
      stoppingPointXZ: [0.0, 0.5],
      stoppingFacingDeg: 90,
      anchorXZ: [1.3, 0.5],
      compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
    });
    movings.push(mv.route);
    anchors.push(mv.anchor);

    addEvidenceList(
      envId,
      [
        {id: 'EV_A05_R1_SOFA_TBL', roomId: 'R1', surfaceType: 'TABLE', supportingFurnitureId: 'R1_F1', label: 'Green Room Coffee Table', positionXYZ: [-10.38, 0.45, -7.0], anchorXZ: [-9.08, -7.0]},
        {id: 'EV_A05_R1_FLOOR_NE', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Green Room NE Corner', positionXYZ: [-6.6, 0.0, -8.4], anchorXZ: [-7.8, -7.4]},
        {id: 'EV_A05_R1_FLOOR_SE', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Green Room SE Corner', positionXYZ: [-6.6, 0.0, -4.1], anchorXZ: [-7.8, -4.8]},
        {id: 'EV_A05_R2_STAGE_CTR', roomId: 'R2', surfaceType: 'STAGE', supportingFurnitureId: 'R2_F1', label: 'Stage Lectern Slot', positionXYZ: [0.6, 1.15, -5.6], anchorXZ: [0.6, -4.1]},
        {id: 'EV_A05_R2_STAGE_W', roomId: 'R2', surfaceType: 'STAGE', supportingFurnitureId: 'R2_F1', label: 'Stage West Wing Slot', positionXYZ: [-2.6, 0.46, -6.8], anchorXZ: [-2.6, -4.1]},
        {id: 'EV_A05_R2_STAGE_E', roomId: 'R2', surfaceType: 'STAGE', supportingFurnitureId: 'R2_F1', label: 'Stage East Wing Slot', positionXYZ: [3.8, 0.46, -6.8], anchorXZ: [3.8, -4.1]},
        {id: 'EV_A05_R2_AV_DESK', roomId: 'R2', surfaceType: 'DESK', supportingFurnitureId: 'R2_F2', label: 'AV Control Desk North End', positionXYZ: [10.85, 0.8, -7.7], anchorXZ: [8.88, -7.7]},
        {id: 'EV_A05_R2_LOBBY_W', roomId: 'R2', surfaceType: 'BENCH', supportingFurnitureId: 'R2_F5', label: 'West Lobby Bench Table', positionXYZ: [-9.98, 0.45, 7.1], anchorXZ: [-8.68, 7.1]},
        {id: 'EV_A05_R2_LOBBY_E', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F6', label: 'East Lounge Coffee Table', positionXYZ: [10.18, 0.45, 7.2], anchorXZ: [8.88, 7.2]},
        {id: 'EV_A05_R2_FLOOR_W', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'West Auditorium Side Wall', positionXYZ: [-11.4, 0.0, 0.5], anchorXZ: [-10.0, 0.5]},
        {id: 'EV_A05_R2_FLOOR_NW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'West Foyer Partition Wall', positionXYZ: [-11.4, 0.0, -2.8], anchorXZ: [-10.0, -2.4]},
        {id: 'EV_A05_R2_FLOOR_E', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'East Auditorium Side Wall', positionXYZ: [11.4, 0.0, 0.5], anchorXZ: [10.0, 0.5]},
        {id: 'EV_A05_R2_FLOOR_NE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'North-East Stage Alcove', positionXYZ: [7.2, 0.0, -8.4], anchorXZ: [7.2, -7.0]},
        {id: 'EV_A05_R2_FOYER_SW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'South-West Foyer Wall', positionXYZ: [-5.5, 0.0, 8.4], anchorXZ: [-5.5, 7.0]},
        {id: 'EV_A05_R2_FOYER_SE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'South-East Foyer Wall', positionXYZ: [5.5, 0.0, 8.4], anchorXZ: [5.5, 7.0]},
      ],
      evidences,
      anchors,
    );
  } else if (envId === 'A06') {
    [
      {id: 'STAND_A06_LECTURER', roomId: 'R3', x: 6.0, z: 1.9, facingDeg: 90, anchorXZ: [4.7, 1.9] as const, type: 'QUESTION' as const},
      {id: 'STAND_A06_LIBRARIAN', roomId: 'R2', x: 5.0, z: -4.4, facingDeg: 90, anchorXZ: [6.4, -4.4] as const, type: 'HINT' as const},
    ].forEach((s) => {
      const res = makeStandingPosition({
        ...s,
        environmentId: envId,
        interactionType: s.type,
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      standings.push(res.standing);
      if (res.anchor) anchors.push(res.anchor);
    });

    const mv = makeMovingRoute({
      id: 'MOVE_A06_FELLOW',
      environmentId: envId,
      roomId: 'R3',
      label: 'Learning Commons Straight Axis',
      shape: 'STRAIGHT',
      motionMode: 'PING_PONG',
      waypointsXZ: [
        [0.0, 4.8],
        [0.0, -4.8],
      ],
      stoppingPointXZ: [0.0, -0.4],
      stoppingFacingDeg: 90,
      anchorXZ: [1.3, -0.4],
      compatibleCategories: ['HINTER', 'RANDOM'],
    });
    movings.push(mv.route);
    anchors.push(mv.anchor);

    addEvidenceList(
      envId,
      [
        {id: 'EV_A06_R1_DESK', roomId: 'R1', surfaceType: 'DESK', supportingFurnitureId: 'R1_F1', label: 'Faculty Desk North End', positionXYZ: [-9.05, 0.78, -6.4], anchorXZ: [-7.68, -6.4]},
        {id: 'EV_A06_R1_TABLE', roomId: 'R1', surfaceType: 'TABLE', supportingFurnitureId: 'R1_F2', label: 'Seminar Table Center', positionXYZ: [-5.2, 0.78, -5.2], anchorXZ: [-3.5, -5.2]},
        {id: 'EV_A06_R1_FLOOR_SW', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Seminar Room SW Corner', positionXYZ: [-10.4, 0.0, -2.1], anchorXZ: [-9.0, -2.6]},
        {id: 'EV_A06_R2_SHELF_W', roomId: 'R2', surfaceType: 'SHELF', supportingFurnitureId: 'R2_F1', label: 'Library West Bookcase', positionXYZ: [5.4, 1.05, -7.45], anchorXZ: [5.4, -6.1]},
        {id: 'EV_A06_R2_SHELF_E', roomId: 'R2', surfaceType: 'SHELF', supportingFurnitureId: 'R2_F1', label: 'Library East Bookcase', positionXYZ: [9.0, 1.05, -7.45], anchorXZ: [9.0, -6.1]},
        {id: 'EV_A06_R2_FLOOR_SE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Library SE Corner', positionXYZ: [10.4, 0.0, -2.1], anchorXZ: [9.2, -2.8]},
        {id: 'EV_A06_R2_FLOOR_SW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Library SW Corner', positionXYZ: [4.1, 0.0, -2.1], anchorXZ: [5.2, -2.8]},
        {id: 'EV_A06_R3_SHELF_W', roomId: 'R3', surfaceType: 'SHELF', supportingFurnitureId: 'R3_F1', label: 'Commons Bookcase West', positionXYZ: [-1.2, 1.05, -7.45], anchorXZ: [-1.2, -6.1]},
        {id: 'EV_A06_R3_SHELF_E', roomId: 'R3', surfaceType: 'SHELF', supportingFurnitureId: 'R3_F1', label: 'Commons Bookcase East', positionXYZ: [1.2, 1.05, -7.45], anchorXZ: [1.2, -6.1]},
        {id: 'EV_A06_R3_DESK_MID', roomId: 'R3', surfaceType: 'DESK', supportingFurnitureId: 'R3_F2', label: 'Classroom Desk Mid Slot', positionXYZ: [9.5, 0.76, 1.9], anchorXZ: [7.48, 1.9]},
        {id: 'EV_A06_R3_COMPUTE', roomId: 'R3', surfaceType: 'DESK', supportingFurnitureId: 'R3_F3', label: 'Compute Cluster Mid Slot', positionXYZ: [-9.7, 0.85, 2.8], anchorXZ: [-7.68, 2.8]},
        {id: 'EV_A06_R3_COUNTER', roomId: 'R3', surfaceType: 'COUNTER', supportingFurnitureId: 'R3_F4', label: 'Admissions Counter North', positionXYZ: [3.42, 1.09, 4.2], anchorXZ: [2.08, 4.2]},
        {id: 'EV_A06_R3_SOFA_TBL', roomId: 'R3', surfaceType: 'TABLE', supportingFurnitureId: 'R3_F5', label: 'Reading Lounge Coffee Table', positionXYZ: [-5.0, 0.45, 6.33], anchorXZ: [-5.0, 5.08]},
        {id: 'EV_A06_R3_FLOOR_SW', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Commons SW Corner', positionXYZ: [-10.4, 0.0, 7.4], anchorXZ: [-9.0, 6.4]},
        {id: 'EV_A06_R3_FLOOR_SE', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Commons SE Corner', positionXYZ: [10.4, 0.0, 7.4], anchorXZ: [9.0, 6.4]},
        {id: 'EV_A06_R3_ALCOVE_W', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Commons Alcove West Wall', positionXYZ: [-2.5, 0.0, -4.8], anchorXZ: [-1.4, -4.8]},
        {id: 'EV_A06_R3_ALCOVE_E', roomId: 'R3', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Commons Alcove East Wall', positionXYZ: [2.9, 0.0, -4.8], anchorXZ: [1.8, -4.8]},
      ],
      evidences,
      anchors,
    );
  } else if (envId === 'A07') {
    (
      [] as ReadonlyArray<{
        id: string;
        roomId: string;
        x: number;
        z: number;
        facingDeg: number;
        anchorXZ: readonly [number, number];
        type: 'TALK' | 'HINT' | 'QUESTION';
      }>
    ).forEach((s) => {
      const res = makeStandingPosition({
        ...s,
        environmentId: envId,
        interactionType: s.type,
        compatibleCategories: ['WITNESS', 'HINTER', 'RANDOM'],
      });
      standings.push(res.standing);
      if (res.anchor) anchors.push(res.anchor);
    });

    const mv = makeMovingRoute({
      id: 'MOVE_A07_SERVER',
      environmentId: envId,
      roomId: 'R2',
      label: 'Dining Hall Straight Walkway',
      shape: 'STRAIGHT',
      motionMode: 'PING_PONG',
      waypointsXZ: [
        [-3.8, 1.4],
        [3.8, 1.4],
      ],
      stoppingPointXZ: [0.0, 1.4],
      stoppingFacingDeg: 0,
      anchorXZ: [0.0, 2.7],
      compatibleCategories: ['HINTER', 'RANDOM'],
    });
    movings.push(mv.route);
    anchors.push(mv.anchor);

    addEvidenceList(
      envId,
      [
        {id: 'EV_A07_R1_PREP', roomId: 'R1', surfaceType: 'COUNTER', supportingFurnitureId: 'R1_F1', label: 'Kitchen Prep Station Center', positionXYZ: [-7.8, 0.94, -4.0], anchorXZ: [-6.1, -4.0]},
        {id: 'EV_A07_R1_PANTRY', roomId: 'R1', surfaceType: 'SHELF', supportingFurnitureId: 'R1_F2', label: 'Kitchen Pantry Shelf', positionXYZ: [-4.0, 1.05, -6.45], anchorXZ: [-4.0, -5.2]},
        {id: 'EV_A07_R1_FLOOR_SW', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Kitchen SW Corner', positionXYZ: [-8.4, 0.0, -2.1], anchorXZ: [-7.2, -2.6]},
        {id: 'EV_A07_R1_FLOOR_SE', roomId: 'R1', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Kitchen SE Corner', positionXYZ: [-2.6, 0.0, -2.1], anchorXZ: [-3.8, -2.6]},
        {id: 'EV_A07_R2_BAR_N', roomId: 'R2', surfaceType: 'COUNTER', supportingFurnitureId: 'R2_F1', label: 'Espresso Bar North Slot', positionXYZ: [3.4, 0.98, -5.2], anchorXZ: [1.68, -5.2]},
        {id: 'EV_A07_R2_BAR_S', roomId: 'R2', surfaceType: 'COUNTER', supportingFurnitureId: 'R2_F1', label: 'Espresso Bar South Slot', positionXYZ: [3.4, 0.98, -3.6], anchorXZ: [1.68, -3.6]},
        {id: 'EV_A07_R2_BISTRO_EN', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F2', label: 'East Bistro North Table', positionXYZ: [7.4, 0.78, -0.1], anchorXZ: [5.68, -0.1], radius: 0.2},
        {id: 'EV_A07_R2_BISTRO_ES', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F2', label: 'East Bistro South Table', positionXYZ: [7.4, 0.78, 1.7], anchorXZ: [5.68, 1.7], radius: 0.2},
        {id: 'EV_A07_R2_BISTRO_WN', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F3', label: 'West Bistro North Table', positionXYZ: [-7.4, 0.78, 1.3], anchorXZ: [-5.68, 1.3], radius: 0.2},
        {id: 'EV_A07_R2_BISTRO_WS', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F3', label: 'West Bistro South Table', positionXYZ: [-7.4, 0.78, 3.1], anchorXZ: [-5.68, 3.1], radius: 0.2},
        {id: 'EV_A07_R2_LOUNGE_TBL', roomId: 'R2', surfaceType: 'TABLE', supportingFurnitureId: 'R2_F4', label: 'Café Lounge Coffee Table', positionXYZ: [6.2, 0.45, 5.18], anchorXZ: [6.2, 3.88]},
        {id: 'EV_A07_R2_FLOOR_SW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Dining Hall SW Corner', positionXYZ: [-8.4, 0.0, 6.4], anchorXZ: [-7.0, 5.4]},
        {id: 'EV_A07_R2_FLOOR_NW', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Dining Hall NW Partition', positionXYZ: [-8.4, 0.0, -0.8], anchorXZ: [-7.0, -0.2]},
        {id: 'EV_A07_R2_FLOOR_NE', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'Barista Back Corner NE', positionXYZ: [8.4, 0.0, -6.4], anchorXZ: [7.0, -5.8]},
        {id: 'EV_A07_R2_FOYER_W', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'South Foyer West Wall', positionXYZ: [-3.2, 0.0, 6.4], anchorXZ: [-3.2, 5.0]},
        {id: 'EV_A07_R2_FOYER_E', roomId: 'R2', surfaceType: 'WALL_SIDE', supportingFurnitureId: null, label: 'South Foyer East Wall', positionXYZ: [2.8, 0.0, 6.4], anchorXZ: [2.8, 5.0]},
      ],
      evidences,
      anchors,
    );
  }

  return {
    environmentId: envId,
    seatAnchors: seats,
    standingPositions: standings,
    movingRoutes: movings,
    interactionAnchors: anchors,
    evidenceMarkers: evidences,
    allSlots: toSlotDescriptors(seats, standings, movings),
  };
}

let cachedPlans: Readonly<Record<string, EnvironmentPopulationPlan>> | null =
  null;

export function getAllPopulationPlans(): Readonly<
  Record<string, EnvironmentPopulationPlan>
> {
  if (cachedPlans) return cachedPlans;
  const plans: Record<string, EnvironmentPopulationPlan> = {
    EXTERIOR: buildExteriorPopulationPlan(),
  };
  for (const id of INTERIOR_BUILDING_IDS) {
    const bp = INTERIOR_BLUEPRINTS[id];
    if (bp) {
      plans[id] = buildInteriorPopulationPlan(bp);
    }
  }
  cachedPlans = plans;
  return cachedPlans;
}
