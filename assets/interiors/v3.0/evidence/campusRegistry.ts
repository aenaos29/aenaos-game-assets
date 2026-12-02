/**
 * @fileoverview Independent Spatial Registry for Aetheria Campus.
 * Pure spatial definitions (dimensions, positions, orientations, projections,
 * obstacles, reserved NPC bays, protected pedestrian routes, and approved
 * pre-build specifications). Completely decoupled from Three.js rendering,
 * React state, and Rapier physics.
 */

export type ObstacleCategory =
  | 'building'
  | 'projection'
  | 'equipment'
  | 'fountain'
  | 'planter'
  | 'bench'
  | 'lamp'
  | 'patio'
  | 'fence'
  | 'tree';

export interface SpatialBounds2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface SpatialObstacle {
  readonly id: string;
  readonly label: string;
  readonly category: ObstacleCategory | 'wall' | 'furniture' | 'npc_spawn';
  readonly parentId?: string;
  readonly shape: 'box' | 'circle' | 'segment';
  /** Center X in metres (+X is East) or segment start X. */
  readonly x: number;
  /** Center Z in metres (+Z is South / Front) or segment start Z. */
  readonly z: number;
  /** Segment end X (segment only). */
  readonly x2?: number;
  /** Segment end Z (segment only). */
  readonly z2?: number;
  /** Full X width in metres (box only). */
  readonly width: number;
  /** Full Z depth in metres (box only). */
  readonly depth: number;
  /** Vertical height in metres (for volume/visibility calculations). */
  readonly height: number;
  /** Radius in metres (circle only). */
  readonly radius: number;
  /** Y-axis orientation in radians (0 = facing +Z). */
  readonly rotationY: number;
  /** Whether the obstacle is inside the enclosed campus perimeter. */
  readonly insideCampus: boolean;
}

export interface BuildingSpec {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly style:
    | 'courthouse'
    | 'police'
    | 'labs'
    | 'offices'
    | 'auditorium'
    | 'school'
    | 'cafe';
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  /** Facing rotation in radians (0 = +Z). */
  readonly rotationY: number;
  /** Depth of +Z architectural projection (stairs/portico/awning) in metres. */
  readonly frontProjectionDepth: number;
  /** Width of +Z architectural projection in metres. */
  readonly frontProjectionWidth: number;
  /** Reachable player waypoint directly in front of the +Z entrance. */
  readonly entrancePoint: readonly [number, number];
  /** Accessible observation point >= 10 m south of the +Z projection. */
  readonly observationPoint: readonly [number, number];
  /** Discovery trigger radius around entrancePoint. */
  readonly discoveryRadius: number;
  readonly description: string;
  /** Architectural sign & roof/canopy metadata shared between renderer and diagnostics. */
  readonly signSpec: {
    /** Center Y height of sign plaque in metres. */
    readonly y: number;
    /** Local +Z offset beyond the front wall (hd). */
    readonly zOffset: number;
    /** Sign plaque width in metres. */
    readonly width: number;
    /** Sign plaque height in metres. */
    readonly height: number;
    /** Maximum +Z roof overhang beyond front wall (0.0 = flush with +Z facade). */
    readonly roofFrontOverhangZ: number;
    /** Top Y of any +Z entrance canopy/awning/portico below the sign. */
    readonly canopyTopY: number;
    /** Local +Z projection of the canopy/awning beyond front wall. */
    readonly canopyFrontZ: number;
  };
}

export interface ApprovedBuildingBaseline {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly minObservationSpace: number;
}

export interface ProtectedRoute {
  readonly id: string;
  readonly label: string;
  readonly waypoints: ReadonlyArray<readonly [number, number]>;
  readonly minWidth: number;
}

export interface DoorwayMarkerSpec {
  readonly id: string;
  readonly label: string;
  readonly kind: 'entrance' | 'exit' | 'doorway' | 'gate';
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

export const WORLD_BOUNDS = {
  width: 100.0,
  depth: 80.0,
  minX: -50.0,
  maxX: 50.0,
  minZ: -40.0,
  maxZ: 40.0,
  totalAreaSqm: 8000.0,
} as const;

export const ENCLOSED_CAMPUS_BOUNDS = {
  width: 92.5,
  depth: 74.0,
  minX: -46.25,
  maxX: 46.25,
  minZ: -38.25,
  maxZ: 35.75,
  areaSqm: 6845.0,
  gateCenterX: 0.0,
  gateZ: 36.0,
  gateWidth: 6.0,
} as const;

export const PLAYER_SPEC = {
  width: 0.6,
  depth: 0.6,
  height: 1.75,
  halfRadius: 0.3,
  minClearance: 0.1,
  effectiveRadius: 0.4, // 0.30 half-width + 0.10 clearance
  minPassageWidth: 0.8,
  spawnX: 0.0,
  spawnZ: 33.0,
  spawnRotY: 0.0,
} as const;

export const CAMERA_SPEC = {
  fov: 50,
  yawDeg: 20,
  horizDist: 14.0,
  vertOffset: 9.0,
  targetHeight: 1.05,
  followSmoothing: 8.5,
  zoomSmoothing: 10.5,
  defaultZoom: 1.0,
  minZoom: 0.55,
  maxZoom: 1.65,
  minFacadeMarginPct: 5.0,
} as const;

/** Adapted 2.5D camera framing for open-plan interiors (preserves exterior CAMERA_SPEC). */
export const INTERIOR_CAMERA_SPEC = {
  fov: 50,
  yawDeg: 20,
  horizDist: 10.2,
  vertOffset: 8.0,
  targetHeight: 1.0,
  followSmoothing: 8.5,
  zoomSmoothing: 10.5,
  defaultZoom: 1.0,
  minZoom: 0.55,
  maxZoom: 1.65,
} as const;

/** Exact seven buildings — all facing +Z (rotationY = 0). */
export const CAMPUS_BUILDINGS: readonly BuildingSpec[] = [
  {
    id: 'A01',
    code: 'A01',
    name: 'Aetheria Justice Hall',
    style: 'courthouse',
    x: 0.0,
    z: -29.5,
    width: 22.0,
    depth: 15.0,
    height: 9.0,
    rotationY: 0,
    frontProjectionWidth: 12.0,
    frontProjectionDepth: 2.2,
    entrancePoint: [0.0, -19.0],
    observationPoint: [0.0, -9.3],
    discoveryRadius: 4.5,
    description: 'Neoclassical limestone civic courthouse with grand colonnade.',
    signSpec: {
      y: 6.2,
      zOffset: 1.85,
      width: 8.4,
      height: 1.31,
      roofFrontOverhangZ: 0.0,
      canopyTopY: 4.2,
      canopyFrontZ: 2.2,
    },
  },
  {
    id: 'A02',
    code: 'A02',
    name: 'Aetheria Police Station',
    style: 'police',
    x: -35.5,
    z: -31.5,
    width: 13.0,
    depth: 10.0,
    height: 6.8,
    rotationY: 0,
    frontProjectionWidth: 7.0,
    frontProjectionDepth: 1.6,
    entrancePoint: [-35.5, -24.1],
    observationPoint: [-35.5, -14.5],
    discoveryRadius: 4.0,
    description: 'Civic stone precinct with portico and shield crest.',
    signSpec: {
      y: 4.82,
      zOffset: 0.14,
      width: 6.8,
      height: 1.06,
      roofFrontOverhangZ: 0.0,
      canopyTopY: 4.18,
      canopyFrontZ: 1.6,
    },
  },
  {
    id: 'A03',
    code: 'A03',
    name: 'Aenaos Labs',
    style: 'labs',
    x: 26.5,
    z: -31.5,
    width: 13.0,
    depth: 10.0,
    height: 7.2,
    rotationY: 0,
    frontProjectionWidth: 7.0,
    frontProjectionDepth: 1.6,
    entrancePoint: [26.5, -24.1],
    observationPoint: [26.5, -14.5],
    discoveryRadius: 4.0,
    description: 'Modern glazed research facility with brushed-steel canopy.',
    signSpec: {
      y: 5.95,
      zOffset: 0.14,
      width: 6.8,
      height: 1.06,
      roofFrontOverhangZ: 0.0,
      canopyTopY: 3.46,
      canopyFrontZ: 1.68,
    },
  },
  {
    id: 'A04',
    code: 'A04',
    name: 'Aenaos Offices',
    style: 'offices',
    x: -24.5,
    z: -4.0,
    width: 13.0,
    depth: 10.0,
    height: 7.2,
    rotationY: 0,
    frontProjectionWidth: 7.0,
    frontProjectionDepth: 1.6,
    entrancePoint: [-24.5, 3.4],
    observationPoint: [-24.5, 11.5],
    discoveryRadius: 4.0,
    description: 'Contemporary slate-steel and limestone administrative hall.',
    signSpec: {
      y: 6.0,
      zOffset: 0.14,
      width: 6.8,
      height: 1.06,
      roofFrontOverhangZ: 0.0,
      canopyTopY: 3.28,
      canopyFrontZ: 1.65,
    },
  },
  {
    id: 'A05',
    code: 'A05',
    name: 'Aetheria Auditorium',
    style: 'auditorium',
    x: 36.5,
    z: -4.0,
    width: 13.0,
    depth: 10.0,
    height: 6.8,
    rotationY: 0,
    frontProjectionWidth: 7.0,
    frontProjectionDepth: 1.6,
    entrancePoint: [36.5, 3.4],
    observationPoint: [36.5, 11.5],
    discoveryRadius: 4.0,
    description: 'Terracotta brick cultural hall with arched colonnade.',
    signSpec: {
      y: 4.85,
      zOffset: 0.14,
      width: 6.8,
      height: 1.06,
      roofFrontOverhangZ: 0.0,
      canopyTopY: 3.48,
      canopyFrontZ: 1.65,
    },
  },
  {
    id: 'A06',
    code: 'A06',
    name: 'Aetheria School of AI',
    style: 'school',
    x: -36.5,
    z: 18.0,
    width: 13.0,
    depth: 10.0,
    height: 6.5,
    rotationY: 0,
    frontProjectionWidth: 7.0,
    frontProjectionDepth: 1.6,
    entrancePoint: [-36.5, 25.4],
    observationPoint: [-36.5, 34.8],
    discoveryRadius: 4.0,
    description: 'Sandstone and brick academic wing with classical portico.',
    signSpec: {
      y: 4.68,
      zOffset: 0.14,
      width: 6.8,
      height: 1.06,
      roofFrontOverhangZ: 0.0,
      canopyTopY: 4.05,
      canopyFrontZ: 1.68,
    },
  },
  {
    id: 'A07',
    code: 'A07',
    name: 'UNION Café',
    style: 'cafe',
    x: 24.5,
    z: 18.0,
    width: 13.0,
    depth: 10.0,
    height: 6.0,
    rotationY: 0,
    frontProjectionWidth: 7.0,
    frontProjectionDepth: 1.6,
    entrancePoint: [24.5, 25.4],
    observationPoint: [24.5, 34.8],
    discoveryRadius: 4.0,
    description: 'Warm brick corner bistro with striped awning and terrace.',
    signSpec: {
      y: 4.05,
      zOffset: 0.14,
      width: 6.8,
      height: 1.06,
      roofFrontOverhangZ: 0.0,
      canopyTopY: 3.17,
      canopyFrontZ: 1.65,
    },
  },
];

/** Approved Pre-Build Baseline Specs for Diagnostics Comparison. */
export const APPROVED_BUILDING_SPECS: readonly ApprovedBuildingBaseline[] =
  CAMPUS_BUILDINGS.map((b) => ({
    id: b.id,
    name: b.name,
    width: b.width,
    depth: b.depth,
    height: b.height,
    x: b.x,
    z: b.z,
    rotationY: 0,
    minObservationSpace: 10.0,
  }));

/** Central Fountain & Landscaped Planters (shared by renderer, physics, diagnostics). */
export const FOUNTAIN_SPEC = {
  id: 'FOUNTAIN_01',
  label: 'Central Plaza Fountain',
  x: 0.0,
  z: 4.0,
  radius: 3.2,
  height: 3.4,
} as const;

export const PLANTER_SPECS = [
  {id: 'PLANTER_NW', label: 'NW Landscaped Planter', x: -8.0, z: -3.5, width: 5.0, depth: 4.5, height: 0.42},
  {id: 'PLANTER_NE', label: 'NE Landscaped Planter', x: 8.0, z: -3.5, width: 5.0, depth: 4.5, height: 0.42},
  {id: 'PLANTER_SW', label: 'SW Landscaped Planter', x: -8.0, z: 11.5, width: 5.0, depth: 4.5, height: 0.42},
  {id: 'PLANTER_SE', label: 'SE Landscaped Planter', x: 8.0, z: 11.5, width: 5.0, depth: 4.5, height: 0.42},
] as const;

export const BENCH_SPECS = [
  {id: 'BENCH_NW', label: 'Plaza Bench NW', x: -5.05, z: -3.5, width: 0.8, depth: 2.0, height: 0.85, rotationY: 0},
  {id: 'BENCH_NE', label: 'Plaza Bench NE', x: 5.05, z: -3.5, width: 0.8, depth: 2.0, height: 0.85, rotationY: Math.PI},
  {id: 'BENCH_SW', label: 'Plaza Bench SW', x: -5.05, z: 11.5, width: 0.8, depth: 2.0, height: 0.85, rotationY: 0},
  {id: 'BENCH_SE', label: 'Plaza Bench SE', x: 5.05, z: 11.5, width: 0.8, depth: 2.0, height: 0.85, rotationY: Math.PI},
] as const;

export const LAMP_SPECS = [
  {id: 'LAMP_N_W', label: 'North Promenade Lamp W', x: -4.3, z: -11.0},
  {id: 'LAMP_N_E', label: 'North Promenade Lamp E', x: 4.3, z: -11.0},
  {id: 'LAMP_M_W', label: 'Mid Promenade Lamp W', x: -4.3, z: 18.5},
  {id: 'LAMP_M_E', label: 'Mid Promenade Lamp E', x: 4.3, z: 18.5},
  {id: 'LAMP_GATE_W', label: 'Main Gate Lamp W', x: -4.3, z: 33.5},
  {id: 'LAMP_GATE_E', label: 'Main Gate Lamp E', x: 4.3, z: 33.5},
  {id: 'LAMP_WEST_MID', label: 'West Avenue Lamp', x: -16.0, z: -10.8},
  {id: 'LAMP_EAST_MID', label: 'East Avenue Lamp', x: 16.0, z: -10.8},
] as const;

export const PATIO_TABLE_SPECS = [
  {id: 'PATIO_TABLE_N', label: 'UNION Café Terrace Table N', x: 15.6, z: 15.8, radius: 1.05, height: 2.5},
  {id: 'PATIO_TABLE_S', label: 'UNION Café Terrace Table S', x: 15.6, z: 20.2, radius: 1.05, height: 2.5},
] as const;

export const FENCE_SEGMENTS = [
  {id: 'FENCE_N', label: 'North Perimeter Fence', x: 0.0, z: -38.5, width: 93.0, depth: 0.5, height: 2.1},
  {id: 'FENCE_W', label: 'West Perimeter Fence', x: -46.5, z: -1.25, width: 0.5, depth: 74.0, height: 2.1},
  {id: 'FENCE_E', label: 'East Perimeter Fence', x: 46.5, z: -1.25, width: 0.5, depth: 74.0, height: 2.1},
  {id: 'FENCE_SW', label: 'South-West Perimeter Fence', x: -24.875, z: 36.0, width: 43.75, depth: 0.5, height: 2.1},
  {id: 'FENCE_SE', label: 'South-East Perimeter Fence', x: 24.875, z: 36.0, width: 43.75, depth: 0.5, height: 2.1},
] as const;

export const EXTERIOR_TREES = [
  {id: 'TREE_EXT_NW1', label: 'Perimeter Tree NW1', x: -48.2, z: -32.0, radius: 0.4, scale: 1.15},
  {id: 'TREE_EXT_NW2', label: 'Perimeter Tree NW2', x: -48.2, z: -12.0, radius: 0.4, scale: 1.05},
  {id: 'TREE_EXT_SW1', label: 'Perimeter Tree SW1', x: -48.2, z: 12.0, radius: 0.4, scale: 1.1},
  {id: 'TREE_EXT_NE1', label: 'Perimeter Tree NE1', x: 48.2, z: -32.0, radius: 0.4, scale: 1.12},
  {id: 'TREE_EXT_NE2', label: 'Perimeter Tree NE2', x: 48.2, z: -12.0, radius: 0.4, scale: 1.08},
  {id: 'TREE_EXT_SE1', label: 'Perimeter Tree SE1', x: 48.2, z: 12.0, radius: 0.4, scale: 1.15},
  {id: 'TREE_EXT_S_W', label: 'Street Sidewalk Tree W', x: -18.0, z: 38.2, radius: 0.35, scale: 0.95},
  {id: 'TREE_EXT_S_E', label: 'Street Sidewalk Tree E', x: 18.0, z: 38.2, radius: 0.35, scale: 0.95},
] as const;

/** Exterior entrances & Main Gate markers (non-blocking visual indicators). */
export const EXTERIOR_DOORWAYS: readonly DoorwayMarkerSpec[] = [
  {
    id: 'EXT_MAIN_GATE',
    label: 'Campus Main Gate',
    kind: 'gate',
    x: ENCLOSED_CAMPUS_BOUNDS.gateCenterX,
    z: ENCLOSED_CAMPUS_BOUNDS.gateZ,
    width: ENCLOSED_CAMPUS_BOUNDS.gateWidth,
    depth: 0.8,
  },
  ...CAMPUS_BUILDINGS.map((b) => ({
    id: `${b.id}_EXT_ENTRANCE`,
    label: `${b.name} Entrance`,
    kind: 'entrance' as const,
    x: b.entrancePoint[0],
    z: b.entrancePoint[1],
    width: 1.8,
    depth: 0.9,
  })),
];

/** Protected pedestrian circulation corridors following valid traversable paths around obstacles. */
export const PROTECTED_ROUTES: readonly ProtectedRoute[] = [
  {
    id: 'ROUTE_GATE_TO_FOUNTAIN',
    label: 'South Promenade (Gate -> Fountain)',
    waypoints: [
      [0, 34.5],
      [0, 10.4],
    ],
    minWidth: 6.0,
  },
  {
    id: 'ROUTE_FOUNTAIN_TO_JUSTICE',
    label: 'North Promenade (Fountain -> Justice Hall)',
    waypoints: [
      [0, -2.4],
      [0, -16.6],
    ],
    minWidth: 6.0,
  },
  {
    id: 'ROUTE_NORTH_AVENUE',
    label: 'North East-West Avenue',
    waypoints: [
      [-41.0, -14.5],
      [41.0, -14.5],
    ],
    minWidth: 6.0,
  },
  {
    id: 'ROUTE_MID_AVENUE',
    label: 'Central East-West Avenue (Around Fountain)',
    waypoints: [
      [-41.0, 7.5],
      [-13.0, 7.5],
      [-5.2, 5.5],
      [-3.6, 8.6],
      [0, 9.4],
      [3.6, 8.6],
      [5.2, 5.5],
      [13.0, 7.5],
      [41.0, 7.5],
    ],
    minWidth: 4.0,
  },
  {
    id: 'ROUTE_SOUTH_AVENUE',
    label: 'South Forecourt Promenade',
    waypoints: [
      [-41.0, 29.5],
      [41.0, 29.5],
    ],
    minWidth: 6.0,
  },
  {
    id: 'ROUTE_WEST_LOOP',
    label: 'West Campus Walkway',
    waypoints: [
      [-13.0, -24.0],
      [-13.0, 29.5],
    ],
    minWidth: 4.0,
  },
  {
    id: 'ROUTE_EAST_LOOP',
    label: 'East Campus Walkway',
    waypoints: [
      [13.0, -24.0],
      [13.0, 11.5],
      [12.5, 13.5],
      [12.5, 29.5],
    ],
    minWidth: 4.0,
  },
];

/**
 * Generates the authoritative flat obstacle list from all volumetric campus
 * definitions (buildings, architectural projections, equipment pads, fountain,
 * planters, benches, lamps, patio tables, perimeter fence, and exterior trees).
 */
export function buildSpatialObstacles(): SpatialObstacle[] {
  const obstacles: SpatialObstacle[] = [];

  for (const b of CAMPUS_BUILDINGS) {
    obstacles.push({
      id: b.id,
      label: b.name,
      category: 'building',
      shape: 'box',
      x: b.x,
      z: b.z,
      width: b.width,
      depth: b.depth,
      height: b.height,
      radius: 0,
      rotationY: b.rotationY,
      insideCampus: true,
    });

    // Architectural +Z projection (flush with +Z wall so 0 overlap)
    obstacles.push({
      id: `${b.id}_PROJ`,
      label: `${b.name} Steps/Portico`,
      category: 'projection',
      parentId: b.id,
      shape: 'box',
      x: b.x,
      z: b.z + b.depth / 2 + b.frontProjectionDepth / 2,
      width: b.frontProjectionWidth,
      depth: b.frontProjectionDepth,
      height: 1.2,
      radius: 0,
      rotationY: b.rotationY,
      insideCampus: true,
    });
  }

  // Aenaos Labs West Equipment Pad (flush with A03 west wall at X = +20.0)
  obstacles.push({
    id: 'A03_TANK_PAD',
    label: 'Aenaos Labs Containment Pad',
    category: 'equipment',
    parentId: 'A03',
    shape: 'box',
    x: 19.0,
    z: -31.5,
    width: 2.0,
    depth: 6.0,
    height: 4.5,
    radius: 0,
    rotationY: 0,
    insideCampus: true,
  });

  // Central Fountain
  obstacles.push({
    id: FOUNTAIN_SPEC.id,
    label: FOUNTAIN_SPEC.label,
    category: 'fountain',
    shape: 'circle',
    x: FOUNTAIN_SPEC.x,
    z: FOUNTAIN_SPEC.z,
    width: FOUNTAIN_SPEC.radius * 2,
    depth: FOUNTAIN_SPEC.radius * 2,
    height: FOUNTAIN_SPEC.height,
    radius: FOUNTAIN_SPEC.radius,
    rotationY: 0,
    insideCampus: true,
  });

  // Planters
  for (const p of PLANTER_SPECS) {
    obstacles.push({
      id: p.id,
      label: p.label,
      category: 'planter',
      shape: 'box',
      x: p.x,
      z: p.z,
      width: p.width,
      depth: p.depth,
      height: p.height,
      radius: 0,
      rotationY: 0,
      insideCampus: true,
    });
  }

  // Benches
  for (const bench of BENCH_SPECS) {
    obstacles.push({
      id: bench.id,
      label: bench.label,
      category: 'bench',
      shape: 'box',
      x: bench.x,
      z: bench.z,
      width: bench.width,
      depth: bench.depth,
      height: bench.height,
      radius: 0,
      rotationY: bench.rotationY,
      insideCampus: true,
    });
  }

  // Street Lamps
  for (const lamp of LAMP_SPECS) {
    obstacles.push({
      id: lamp.id,
      label: lamp.label,
      category: 'lamp',
      shape: 'box',
      x: lamp.x,
      z: lamp.z,
      width: 0.44,
      depth: 0.44,
      height: 3.8,
      radius: 0,
      rotationY: 0,
      insideCampus: true,
    });
  }

  // Café Terrace Patio Tables
  for (const table of PATIO_TABLE_SPECS) {
    obstacles.push({
      id: table.id,
      label: table.label,
      category: 'patio',
      parentId: 'A07',
      shape: 'circle',
      x: table.x,
      z: table.z,
      width: table.radius * 2,
      depth: table.radius * 2,
      height: table.height,
      radius: table.radius,
      rotationY: 0,
      insideCampus: true,
    });
  }

  // Perimeter Fence Segments
  for (const f of FENCE_SEGMENTS) {
    obstacles.push({
      id: f.id,
      label: f.label,
      category: 'fence',
      shape: 'box',
      x: f.x,
      z: f.z,
      width: f.width,
      depth: f.depth,
      height: f.height,
      radius: 0,
      rotationY: 0,
      insideCampus: false,
    });
  }

  // Exterior Verge Trees (outside campus enclosure)
  for (const tree of EXTERIOR_TREES) {
    obstacles.push({
      id: tree.id,
      label: tree.label,
      category: 'tree',
      shape: 'circle',
      x: tree.x,
      z: tree.z,
      width: tree.radius * 2,
      depth: tree.radius * 2,
      height: 5.5 * tree.scale,
      radius: tree.radius,
      rotationY: 0,
      insideCampus: false,
    });
  }

  return obstacles;
}

export const SPATIAL_OBSTACLES: readonly SpatialObstacle[] =
  buildSpatialObstacles();
