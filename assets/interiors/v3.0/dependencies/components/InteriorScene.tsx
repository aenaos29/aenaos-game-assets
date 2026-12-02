/**
 * @fileoverview Shared Furnished Interior Renderer & Preserved Physics Scene.
 * Renders all six building interiors (A02-A07) from a single shared engine:
 * - No roofs
 * - Blue (#3276ae) walls with opaque 0-0.20m base & 85% transparent upper walls (opacity 0.15)
 * - Solid wall & full-volume furniture collision unchanged from Stage 2
 * - Realistic room-specific furniture strictly within assigned volumes
 * - Framed wall decorations strictly within assigned decoration zones
 */

import {useFrame} from '@react-three/fiber';
import {CuboidCollider, RigidBody} from '@react-three/rapier';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  getBuildingFurnitureSpecs,
  INTERIOR_THEMES,
} from '../../evidence/interiorFurnishings';
import type {InteriorBlueprint} from '../../evidence/interiorRegistry';
import {
  FurnishedVolumeMesh,
  WallDecorationMesh,
} from './InteriorFurnishings';

const VISUAL_WALL_THICKNESS = 0.06;

interface WallSegmentGeom {
  readonly id: string;
  readonly cx: number;
  readonly cz: number;
  readonly len: number;
  readonly angleY: number;
}

export const SharedInteriorScene = React.memo(function SharedInteriorScene({
  blueprint,
  navMarker,
}: {
  blueprint: InteriorBlueprint;
  navMarker: {x: number; z: number; active: boolean};
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const [footW, footD] = blueprint.footprint;
  const wallH = blueprint.interiorHeight;
  const baseH = blueprint.wallStyle.opaqueBaseHeight;
  const upperH = Math.max(0.1, wallH - baseH);
  const wallColor = blueprint.wallStyle.color;
  const upperOpacity = blueprint.wallStyle.upperOpacity;

  const theme = INTERIOR_THEMES[blueprint.building] ?? INTERIOR_THEMES.A02;
  const furnitureSpecs = useMemo(
    () => getBuildingFurnitureSpecs(blueprint),
    [blueprint],
  );
  const furnitureById = useMemo(() => {
    const m = new Map<string, (typeof furnitureSpecs)[number]>();
    for (const f of furnitureSpecs) m.set(f.volumeId, f);
    return m;
  }, [furnitureSpecs]);

  const wallSegments = useMemo<WallSegmentGeom[]>(() => {
    return blueprint.walls.map(([x1, z1, x2, z2], idx) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      return {
        id: `W_${idx}`,
        cx: (x1 + x2) / 2,
        cz: (z1 + z2) / 2,
        len: Math.hypot(dx, dz),
        angleY: Math.atan2(dx, dz),
      };
    });
  }, [blueprint]);

  const floorGridTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = theme.floorColor;
    ctx.fillRect(0, 0, 256, 256);

    const grid = 4;
    const cell = 256 / grid;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        ctx.fillStyle =
          (r + c) % 2 === 0 ? theme.floorColor : theme.floorAccent;
        ctx.fillRect(c * cell + 2, r * cell + 2, cell - 4, cell - 4);
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= grid; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(256, i * cell);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(
      footW / theme.floorTileScale,
      footD / theme.floorTileScale,
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [footW, footD, theme]);

  useFrame(({clock}) => {
    if (ringRef.current && navMarker.active) {
      ringRef.current.position.set(navMarker.x, 0.035, navMarker.z);
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 6) * 0.12;
      ringRef.current.scale.set(pulse, pulse, 1);
      ringRef.current.visible = true;
    } else if (ringRef.current) {
      ringRef.current.visible = false;
    }
  });

  const [entX, entZ] = blueprint.mainEntrance.centerXZ;

  return (
    <group>
      {/* Subtle building-matched interior architectural fill light (no shadow cost) */}
      <pointLight
        position={[0, 2.9, 0]}
        color={theme.fillColor}
        intensity={theme.fillIntensity * 9}
        distance={34}
        decay={1.2}
      />

      {/* Floor Base Collider + Building-Themed Interior Floor Slab (NO ROOF, NO CARPETS) */}
      <RigidBody type="fixed" friction={1} colliders={false}>
        <CuboidCollider
          args={[footW / 2, 0.5, footD / 2]}
          position={[0, -0.5, 0]}
        />
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[footW, footD]} />
          <meshStandardMaterial map={floorGridTex} roughness={0.78} />
        </mesh>
      </RigidBody>

      {/* Main Entrance / Exit Threshold Pad */}
      <mesh
        position={[entX, 0.015, entZ - 0.35]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[blueprint.mainEntrance.width, 0.7]} />
        <meshBasicMaterial
          color="#2f855a"
          transparent
          opacity={0.42}
          depthWrite={false}
        />
      </mesh>

      {/* Click / Tap Navigation Target Ring */}
      <mesh
        ref={ringRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.035, 0]}
        visible={false}>
        <ringGeometry args={[0.28, 0.4, 24]} />
        <meshBasicMaterial
          color="#d4af5a"
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      </mesh>

      {/* Blue Walls: Opaque 0-0.20m Base + 85% Transparent Upper (0.20-3.0m) + Independent Solid Colliders */}
      {wallSegments.map((w) => (
        <RigidBody
          key={w.id}
          type="fixed"
          position={[w.cx, 0, w.cz]}
          rotation={[0, w.angleY, 0]}
          colliders={false}>
          <CuboidCollider
            args={[VISUAL_WALL_THICKNESS / 2, wallH / 2, w.len / 2]}
            position={[0, wallH / 2, 0]}
          />
          <mesh position={[0, baseH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[VISUAL_WALL_THICKNESS, baseH, w.len]} />
            <meshStandardMaterial color={wallColor} roughness={0.6} />
          </mesh>
          <mesh position={[0, baseH + upperH / 2, 0]}>
            <boxGeometry args={[VISUAL_WALL_THICKNESS, upperH, w.len]} />
            <meshStandardMaterial
              color={wallColor}
              transparent
              opacity={upperOpacity}
              roughness={0.4}
              depthWrite={false}
            />
          </mesh>
        </RigidBody>
      ))}

      {/* Stage 3 Realistic Furniture inside Preserved Invisible Collision Boundaries */}
      {blueprint.furnitureVolumes.map((fv) => {
        const [minX, minY, minZ, maxX, maxY, maxZ] = fv.boundsXYZ;
        const w = maxX - minX;
        const h = maxY - minY;
        const d = maxZ - minZ;
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const cz = (minZ + maxZ) / 2;
        const furnSpec = furnitureById.get(fv.id);

        return (
          <group key={fv.id}>
            {/* Preserved invisible full-volume collider (not derived from mesh geometry) */}
            <RigidBody
              type="fixed"
              position={[cx, cy, cz]}
              colliders={false}>
              <CuboidCollider args={[w / 2, h / 2, d / 2]} />
            </RigidBody>

            {/* Actual functional furniture strictly inside fv.boundsXYZ */}
            {furnSpec && <FurnishedVolumeMesh spec={furnSpec} theme={theme} />}
          </group>
        );
      })}

      {/* Non-Blocking Wall Decorations inside Designated Zones */}
      {blueprint.wallDecorations.map((dec) => (
        <WallDecorationMesh
          key={dec.id}
          buildingId={blueprint.building}
          decor={dec}
          theme={theme}
        />
      ))}
    </group>
  );
});
