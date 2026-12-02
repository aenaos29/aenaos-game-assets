/**
 * @fileoverview Stage 3 & Stage 4 Interior Furnishings & Theme Specification.
 * Pure data module defining each building's realistic material palette,
 * furniture sub-assembly bounding boxes (strictly within fv.boundsXYZ),
 * and wall decoration themes — independent of Three.js & Rapier physics.
 */

import type {
  BoundsXYZ,
  InteriorBlueprint,
  InteriorFurnitureVolume,
} from './interiorRegistry';

export interface InteriorThemeSpec {
  readonly buildingId: string;
  readonly floorColor: string;
  readonly floorAccent: string;
  readonly floorTileScale: number;
  readonly fillColor: string;
  readonly fillIntensity: number;
  readonly woodPrimary: string;
  readonly woodSecondary: string;
  readonly metalPrimary: string;
  readonly fabricPrimary: string;
  readonly accentColor: string;
}

export type FurniturePreset =
  | 'executive_desk'
  | 'dual_workstations'
  | 'interview_table'
  | 'reception_counter'
  | 'lab_bench'
  | 'compute_station'
  | 'meeting_table'
  | 'classroom_desks'
  | 'shelving_archive'
  | 'shelving_lab'
  | 'shelving_library'
  | 'shelving_pantry'
  | 'waiting_bench'
  | 'lounge_sofa'
  | 'auditorium_seating'
  | 'bistro_tables'
  | 'stage_platform'
  | 'control_console'
  | 'cafe_counter'
  | 'kitchen_station'
  | 'judicial_bench'
  | 'clerk_desk'
  | 'witness_stand'
  | 'evidence_lectern'
  | 'jury_box_9'
  | 'counsel_table'
  | 'bar_rail'
  | 'gallery_bench';

export interface FurnitureAssemblySpec {
  readonly volumeId: string;
  readonly roomId: string;
  readonly kind: string;
  readonly preset: FurniturePreset;
  /** Actual visual mesh bounds [minX, minY, minZ, maxX, maxY, maxZ] in interior coords. */
  readonly meshBoundsXYZ: BoundsXYZ;
  /** Facing direction towards open hall (+1 = +X East, -1 = -X West). */
  readonly facingX: 1 | -1;
}

export interface WallDecorArtSpec {
  readonly decorId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly motif: 'crest' | 'chart' | 'board' | 'menu' | 'print';
  readonly bgColor: string;
  readonly accentColor: string;
}

export const INTERIOR_THEMES: Readonly<Record<string, InteriorThemeSpec>> = {
  A01: {
    buildingId: 'A01',
    floorColor: '#362d28',
    floorAccent: '#2b231f',
    floorTileScale: 2.5,
    fillColor: '#f7e7cc',
    fillIntensity: 0.56,
    woodPrimary: '#5c3828',
    woodSecondary: '#3f2419',
    metalPrimary: '#8f7245',
    fabricPrimary: '#63262c',
    accentColor: '#c49f54',
  },
  A02: {
    buildingId: 'A02',
    floorColor: '#2d323a',
    floorAccent: '#232830',
    floorTileScale: 2,
    fillColor: '#dce6f2',
    fillIntensity: 0.48,
    woodPrimary: '#523b2c',
    woodSecondary: '#3b2b20',
    metalPrimary: '#475569',
    fabricPrimary: '#293548',
    accentColor: '#9c7c3c',
  },
  A03: {
    buildingId: 'A03',
    floorColor: '#373e45',
    floorAccent: '#2d343b',
    floorTileScale: 1.5,
    fillColor: '#e2eef4',
    fillIntensity: 0.56,
    woodPrimary: '#4b5563',
    woodSecondary: '#334155',
    metalPrimary: '#94a3b8',
    fabricPrimary: '#364954',
    accentColor: '#4c8ca3',
  },
  A04: {
    buildingId: 'A04',
    floorColor: '#403932',
    floorAccent: '#342e28',
    floorTileScale: 2.5,
    fillColor: '#f2e6d5',
    fillIntensity: 0.52,
    woodPrimary: '#6b4d37',
    woodSecondary: '#4d3728',
    metalPrimary: '#3f4752',
    fabricPrimary: '#3b424c',
    accentColor: '#9c8052',
  },
  A05: {
    buildingId: 'A05',
    floorColor: '#33282c',
    floorAccent: '#281f23',
    floorTileScale: 3,
    fillColor: '#f5dfc4',
    fillIntensity: 0.52,
    woodPrimary: '#543227',
    woodSecondary: '#3b221a',
    metalPrimary: '#78684b',
    fabricPrimary: '#6e282e',
    accentColor: '#b38b46',
  },
  A06: {
    buildingId: 'A06',
    floorColor: '#423c34',
    floorAccent: '#363029',
    floorTileScale: 2,
    fillColor: '#f0e8da',
    fillIntensity: 0.54,
    woodPrimary: '#78583c',
    woodSecondary: '#59402c',
    metalPrimary: '#4b5563',
    fabricPrimary: '#344757',
    accentColor: '#8c633e',
  },
  A07: {
    buildingId: 'A07',
    floorColor: '#45352c',
    floorAccent: '#382a23',
    floorTileScale: 2,
    fillColor: '#f5dec2',
    fillIntensity: 0.54,
    woodPrimary: '#63412c',
    woodSecondary: '#472d1e',
    metalPrimary: '#383430',
    fabricPrimary: '#5c332c',
    accentColor: '#b08b57',
  },
};

export function buildFurnitureAssemblySpec(
  _buildingId: string,
  fv: InteriorFurnitureVolume,
): FurnitureAssemblySpec {
  const [minX, minY, minZ, maxX, maxY, maxZ] = fv.boundsXYZ;
  const preset: FurniturePreset =
    (fv.preset as FurniturePreset | undefined) ??
    (fv.kind === 'shelving' ? 'shelving_archive' : 'dual_workstations');

  const padXZ = 0.02;
  const padTop = 0.02;
  const facingX: 1 | -1 = fv.facingX ?? (maxX < 0 ? 1 : -1);

  return {
    volumeId: fv.id,
    roomId: fv.room,
    kind: fv.kind,
    preset,
    meshBoundsXYZ: [
      Number((minX + padXZ).toFixed(3)),
      Number(minY.toFixed(3)),
      Number((minZ + padXZ).toFixed(3)),
      Number((maxX - padXZ).toFixed(3)),
      Number((maxY - padTop).toFixed(3)),
      Number((maxZ - padXZ).toFixed(3)),
    ],
    facingX,
  };
}

export function getBuildingFurnitureSpecs(
  bp: InteriorBlueprint,
): FurnitureAssemblySpec[] {
  return bp.furnitureVolumes.map((fv) =>
    buildFurnitureAssemblySpec(bp.building, fv),
  );
}

const DECOR_ART_MAP: Readonly<
  Record<string, Record<string, Omit<WallDecorArtSpec, 'decorId'>>>
> = {
  A01: {
    R1_D1: {title: 'CHAMBERS', subtitle: 'JUDICIAL SEAL', motif: 'crest', bgColor: '#231a18', accentColor: '#c49f54'},
    R2_D1: {title: 'JURY LOUNGE', subtitle: 'DELIBERATION RULES', motif: 'board', bgColor: '#24201c', accentColor: '#c49f54'},
    R3_D1: {title: 'JUSTICE HALL', subtitle: 'COURT OF AETHERIA', motif: 'crest', bgColor: '#261a1b', accentColor: '#c49f54'},
    R3_D2: {title: 'S01 DOCKET', subtitle: 'EMMA VS AENAOS', motif: 'board', bgColor: '#1f242c', accentColor: '#c49f54'},
    R3_D3: {title: 'CIVIC CODE', subtitle: 'QUANTISATION ACT', motif: 'print', bgColor: '#241e1c', accentColor: '#b5945b'},
    R3_D4: {title: 'PUBLIC GALLERY', subtitle: 'COURT DECORUM', motif: 'print', bgColor: '#22201d', accentColor: '#b5945b'},
  },
  A02: {
    R1_D1: {title: 'AETHERIA', subtitle: 'COMMANDER SEAL', motif: 'crest', bgColor: '#1b2636', accentColor: '#c49f54'},
    R2_D1: {title: 'PROTOCOL 04', subtitle: 'INTERVIEW GUIDELINES', motif: 'board', bgColor: '#272a2e', accentColor: '#b09b78'},
    R3_D1: {title: 'DUTY ROSTER', subtitle: 'PRECINCT SECTOR MAP', motif: 'chart', bgColor: '#1f2937', accentColor: '#7ca3c4'},
    R3_D2: {title: 'POLICE DEPT', subtitle: 'CIVIC RECEPTION', motif: 'crest', bgColor: '#182436', accentColor: '#c49f54'},
  },
  A03: {
    R1_D1: {title: 'MOLECULAR', subtitle: 'ASSAY REFERENCE', motif: 'chart', bgColor: '#162630', accentColor: '#5ea8bf'},
    R2_D1: {title: 'CALIBRATION', subtitle: 'ISO TOLERANCES', motif: 'chart', bgColor: '#1e2830', accentColor: '#7fb3c4'},
    R2_D2: {title: 'AENAOS LABS', subtitle: 'RESEARCH DIVISION', motif: 'crest', bgColor: '#16242d', accentColor: '#7dc3d9'},
    R2_D3: {title: 'LAB BRIEFING', subtitle: 'VISITOR PROTOCOL', motif: 'print', bgColor: '#202930', accentColor: '#94a3b8'},
  },
  A04: {
    R1_D1: {title: 'AETHERIA', subtitle: 'DIRECTOR SUITE', motif: 'print', bgColor: '#28231f', accentColor: '#b89658'},
    R2_D1: {title: 'LEDGER INDEX', subtitle: 'ARCHIVE RECORDS', motif: 'board', bgColor: '#262422', accentColor: '#9e9282'},
    R3_D1: {title: 'AENAOS', subtitle: 'OFFICES RECEPTION', motif: 'crest', bgColor: '#24201c', accentColor: '#b89658'},
    R3_D2: {title: 'OPERATIONS', subtitle: 'CAMPUS PLAN', motif: 'chart', bgColor: '#1e252c', accentColor: '#b89658'},
  },
  A05: {
    R1_D1: {title: 'GREEN ROOM', subtitle: 'BACKSTAGE SCHEDULE', motif: 'board', bgColor: '#241e20', accentColor: '#b09878'},
    R2_D1: {title: 'STAGE CUES', subtitle: 'AV PATCH MATRIX', motif: 'chart', bgColor: '#1f1d24', accentColor: '#a89060'},
    R2_D2: {title: 'SYMPHONY', subtitle: 'AUTUMN PROGRAM', motif: 'print', bgColor: '#291c20', accentColor: '#c49b52'},
    R2_D3: {title: 'AUDITORIUM', subtitle: 'CIVIC LECTURES', motif: 'crest', bgColor: '#261a1d', accentColor: '#c49b52'},
  },
  A06: {
    R1_D1: {title: 'SEMINAR', subtitle: 'FACULTY RESEARCH', motif: 'board', bgColor: '#24221e', accentColor: '#b5945b'},
    R2_D1: {title: 'CATALOGUE', subtitle: 'LIBRARY ARCHIVES', motif: 'board', bgColor: '#28221d', accentColor: '#b5945b'},
    R3_D1: {title: 'TENSOR LAB', subtitle: 'COMPUTE CLUSTER', motif: 'chart', bgColor: '#1c2429', accentColor: '#84a9bf'},
    R3_D2: {title: 'SCHOOL OF AI', subtitle: 'ADMISSIONS DESK', motif: 'crest', bgColor: '#2a1d1f', accentColor: '#c9a65f'},
  },
  A07: {
    R1_D1: {title: 'PREP GUIDE', subtitle: 'SANITATION LOG', motif: 'board', bgColor: '#252624', accentColor: '#9ca894'},
    R2_D1: {title: 'UNION CAFÉ', subtitle: 'DAILY ESPRESSO MENU', motif: 'menu', bgColor: '#1f1d1b', accentColor: '#d1be98'},
    R2_D2: {title: 'BOTANICAL', subtitle: 'COFFEE FLORA', motif: 'print', bgColor: '#24211c', accentColor: '#9c8b68'},
    R2_D3: {title: 'ROASTERY', subtitle: 'SINGLE ORIGIN', motif: 'print', bgColor: '#28201b', accentColor: '#b89058'},
  },
};

export function getWallDecorArtSpec(
  buildingId: string,
  decorId: string,
): WallDecorArtSpec {
  const entry = DECOR_ART_MAP[buildingId]?.[decorId];
  return {
    decorId,
    title: entry?.title ?? 'AETHERIA',
    subtitle: entry?.subtitle ?? 'INTERIOR PLAQUE',
    motif: entry?.motif ?? 'print',
    bgColor: entry?.bgColor ?? '#23262c',
    accentColor: entry?.accentColor ?? '#b89758',
  };
}
