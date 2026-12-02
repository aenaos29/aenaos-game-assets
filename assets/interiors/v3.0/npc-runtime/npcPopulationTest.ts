/**
 * @fileoverview First Functional NPC Population Testing Phase — Deterministic
 * Test Population Selection & Runtime Validation Helpers.
 *
 * Strictly instantiates NPC test androids at existing validated positions only.
 * Does NOT activate the final gameplay population randomizer, assign canonical
 * witness identities, or instantiate functional evidence entities.
 */

import {PLAYER_SPEC, type SpatialObstacle} from '../evidence/campusRegistry';
import type {
  MovingPositionRoute,
  OccupiedBodyVolume,
  SeatAnchor,
  StandingPosition,
} from '../witnesses/populationTypes';
import type {EnvironmentPopulationPlan} from '../witnesses/populationRegistry';

export type OccupancyPercent = 25 | 50 | 75 | 100;

export interface NpcTypeToggleState {
  readonly seated: boolean;
  readonly standing: boolean;
  readonly moving: boolean;
}

export interface NpcTestConfig {
  readonly occupancyPercent: OccupancyPercent;
  readonly activeTypes: NpcTypeToggleState;
  readonly visibleTypes: NpcTypeToggleState;
}

export const DEFAULT_NPC_TEST_CONFIG: NpcTestConfig = {
  occupancyPercent: 100,
  activeTypes: {
    seated: true,
    standing: true,
    moving: true,
  },
  visibleTypes: {
    seated: true,
    standing: true,
    moving: true,
  },
};

export const NPC_DIAGNOSTIC_COLORS = {
  SEATED: '#1565C0',
  STANDING: '#29B6F6',
  MOVING: '#AB47BC',
} as const;

export interface ActiveNpcInstance {
  readonly id: string;
  readonly environmentId: string;
  readonly roomId: string;
  readonly positionType: 'SEATED' | 'STANDING' | 'MOVING';
  readonly color: string;
  readonly positionXYZ: readonly [number, number, number];
  readonly facingDeg: number;
  readonly occupiedVolume: OccupiedBodyVolume;
  readonly interactionAnchorIds: readonly string[];
  readonly anchorPlayerXZ: readonly [number, number] | null;
  readonly seat?: SeatAnchor;
  readonly standing?: StandingPosition;
  readonly movingRoute?: MovingPositionRoute;
}

/**
 * Deterministically selects `occupancyPercent` of compatible validated positions
 * using round-robin interleaving across SEATED, STANDING, and MOVING so all
 * three position types are represented at 25%, 50%, 75%, and 100%.
 * Then applies the independent `activeTypes` filter.
 */
export function selectTestNpcPopulation(
  plan: EnvironmentPopulationPlan,
  maxCompatibleIds: readonly string[],
  config: NpcTestConfig,
  anchorLookup: ReadonlyMap<string, readonly [number, number]>,
): ActiveNpcInstance[] {
  const compatibleSet = new Set(maxCompatibleIds);

  const seatedPool = plan.seatAnchors.filter((s) => compatibleSet.has(s.id));
  const standingPool = plan.standingPositions.filter((st) =>
    compatibleSet.has(st.id),
  );
  const movingPool = plan.movingRoutes.filter((m) => compatibleSet.has(m.id));

  // Interleave deterministically: MOVING, STANDING, SEATED round-robin
  const interleaved: Array<
    | {type: 'SEATED'; item: SeatAnchor}
    | {type: 'STANDING'; item: StandingPosition}
    | {type: 'MOVING'; item: MovingPositionRoute}
  > = [];

  const maxLen = Math.max(
    seatedPool.length,
    standingPool.length,
    movingPool.length,
  );
  for (let i = 0; i < maxLen; i++) {
    if (i < movingPool.length) {
      interleaved.push({type: 'MOVING', item: movingPool[i]});
    }
    if (i < standingPool.length) {
      interleaved.push({type: 'STANDING', item: standingPool[i]});
    }
    if (i < seatedPool.length) {
      interleaved.push({type: 'SEATED', item: seatedPool[i]});
    }
  }

  const targetCount =
    config.occupancyPercent === 100
      ? interleaved.length
      : Math.max(
          1,
          Math.round((interleaved.length * config.occupancyPercent) / 100),
        );

  const selected = interleaved.slice(0, targetCount);
  const result: ActiveNpcInstance[] = [];

  for (const entry of selected) {
    if (entry.type === 'SEATED') {
      if (!config.activeTypes.seated) continue;
      const s = entry.item;
      const anchorId = s.interactionAnchorIds[0];
      result.push({
        id: s.id,
        environmentId: s.environmentId,
        roomId: s.roomId,
        positionType: 'SEATED',
        color: NPC_DIAGNOSTIC_COLORS.SEATED,
        positionXYZ: s.positionXYZ,
        facingDeg: s.facingDeg,
        occupiedVolume: s.occupiedVolume,
        interactionAnchorIds: s.interactionAnchorIds,
        anchorPlayerXZ: anchorId ? (anchorLookup.get(anchorId) ?? null) : null,
        seat: s,
      });
    } else if (entry.type === 'STANDING') {
      if (!config.activeTypes.standing) continue;
      const st = entry.item;
      const anchorId = st.interactionAnchorIds[0];
      result.push({
        id: st.id,
        environmentId: st.environmentId,
        roomId: st.roomId,
        positionType: 'STANDING',
        color: NPC_DIAGNOSTIC_COLORS.STANDING,
        positionXYZ: st.positionXYZ,
        facingDeg: st.facingDeg,
        occupiedVolume: st.occupiedVolume,
        interactionAnchorIds: st.interactionAnchorIds,
        anchorPlayerXZ: anchorId ? (anchorLookup.get(anchorId) ?? null) : null,
        standing: st,
      });
    } else {
      if (!config.activeTypes.moving) continue;
      const mv = entry.item;
      const anchorId = mv.interactionAnchorIds[0];
      const [sx, sz] = mv.waypointsXZ[0];
      const hw = mv.bodyWidth / 2;
      const hd = mv.bodyDepth / 2;
      result.push({
        id: mv.id,
        environmentId: mv.environmentId,
        roomId: mv.roomId,
        positionType: 'MOVING',
        color: NPC_DIAGNOSTIC_COLORS.MOVING,
        positionXYZ: [sx, 0, sz],
        facingDeg: mv.stoppingFacingDeg,
        occupiedVolume: {
          width: mv.bodyWidth,
          depth: mv.bodyDepth,
          height: mv.bodyHeight,
          boundsXYZ: [
            sx - hw,
            0,
            sz - hd,
            sx + hw,
            mv.bodyHeight,
            sz + hd,
          ],
          extendsBeyondParent: true,
        },
        interactionAnchorIds: mv.interactionAnchorIds,
        anchorPlayerXZ: anchorId ? (anchorLookup.get(anchorId) ?? null) : null,
        movingRoute: mv,
      });
    }
  }

  return result;
}

/** Converts an ActiveNpcInstance into a SpatialObstacle for collision & pathing. */
export function activeNpcToObstacle(
  npc: ActiveNpcInstance,
  overrideXZ?: readonly [number, number],
): SpatialObstacle {
  if (npc.positionType === 'MOVING' && npc.movingRoute) {
    const cx = overrideXZ ? overrideXZ[0] : npc.movingRoute.stoppingPointXZ[0];
    const cz = overrideXZ ? overrideXZ[1] : npc.movingRoute.stoppingPointXZ[1];
    return {
      id: npc.id,
      label: npc.id,
      category: 'npc_spawn',
      shape: 'box',
      x: cx,
      z: cz,
      width: npc.movingRoute.bodyWidth,
      depth: npc.movingRoute.bodyDepth,
      height: npc.movingRoute.bodyHeight,
      radius: 0,
      rotationY: 0,
      insideCampus: true,
    };
  }
  const [minX, minY, minZ, maxX, maxY, maxZ] = npc.occupiedVolume.boundsXYZ;
  return {
    id: npc.id,
    label: npc.id,
    category: 'npc_spawn',
    parentId: npc.seat?.parentFurnitureId,
    shape: 'box',
    x: overrideXZ ? overrideXZ[0] : (minX + maxX) / 2,
    z: overrideXZ ? overrideXZ[1] : (minZ + maxZ) / 2,
    width: maxX - minX,
    depth: maxZ - minZ,
    height: maxY - minY,
    radius: 0,
    rotationY: 0,
    insideCampus: true,
  };
}

export function getPlayerTestBoundsRadius(): number {
  return PLAYER_SPEC.effectiveRadius;
}
