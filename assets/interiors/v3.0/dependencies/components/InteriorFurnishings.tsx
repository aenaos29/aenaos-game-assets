/**
 * @fileoverview Lightweight Procedural Furniture & Wall Decoration Assemblies.
 * Every furniture group is built strictly inside its assigned meshBoundsXYZ
 * (0.02 m inset inside the invisible fv.boundsXYZ collider) using shared
 * reusable materials and low-poly box/cylinder primitives.
 */

import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {InteriorWallDecoration} from '../../evidence/interiorRegistry';
import {
  type FurnitureAssemblySpec,
  getWallDecorArtSpec,
  type InteriorThemeSpec,
  type WallDecorArtSpec,
} from '../../evidence/interiorFurnishings';

const decorTexCache = new Map<string, THREE.CanvasTexture>();

function getWallDecorTexture(spec: WallDecorArtSpec): THREE.CanvasTexture {
  const key = `${spec.decorId}:${spec.title}:${spec.bgColor}`;
  const existing = decorTexCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = spec.accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Subtle motif graphic
  ctx.fillStyle = spec.accentColor;
  ctx.strokeStyle = spec.accentColor;
  if (spec.motif === 'crest') {
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 118, 42, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 118, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.motif === 'chart') {
    ctx.lineWidth = 3;
    ctx.strokeRect(110, 72, 292, 92);
    ctx.beginPath();
    ctx.moveTo(130, 142);
    ctx.lineTo(195, 108);
    ctx.lineTo(265, 128);
    ctx.lineTo(372, 88);
    ctx.stroke();
  } else if (spec.motif === 'menu') {
    ctx.fillRect(100, 86, 312, 3);
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = 'rgba(240,230,210,0.65)';
      ctx.fillRect(115, 108 + r * 24, 180, 6);
      ctx.fillRect(345, 108 + r * 24, 50, 6);
    }
  } else if (spec.motif === 'board') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(96, 74, 145, 86);
    ctx.fillRect(270, 74, 145, 86);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(120, 74, 272, 86);
  }

  ctx.fillStyle = '#f2ede2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 40px "Cinzel", Georgia, serif';
  ctx.fillText(spec.title, canvas.width / 2, 240, canvas.width - 72);

  ctx.fillStyle = spec.accentColor;
  ctx.font = '600 22px "Inter", sans-serif';
  ctx.fillText(spec.subtitle, canvas.width / 2, 295, canvas.width - 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  decorTexCache.set(key, tex);
  return tex;
}

/** Shared Office / Task Chair fitting safely within bounds. */
function TaskChair({
  position,
  facingX,
  fabricColor,
  metalColor,
}: {
  position: [number, number, number];
  facingX: 1 | -1;
  fabricColor: string;
  metalColor: string;
}) {
  return (
    <group position={position}>
      {/* Base & column */}
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.24, 0.06, 8]} />
        <meshStandardMaterial color={metalColor} metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.36, 8]} />
        <meshStandardMaterial color={metalColor} metalness={0.55} roughness={0.4} />
      </mesh>
      {/* Seat */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.42, 0.07, 0.42]} />
        <meshStandardMaterial color={fabricColor} roughness={0.82} />
      </mesh>
      {/* Backrest (placed behind seat relative to facingX) */}
      <mesh position={[-facingX * 0.19, 0.72, 0]} castShadow>
        <boxGeometry args={[0.06, 0.48, 0.4]} />
        <meshStandardMaterial color={fabricColor} roughness={0.82} />
      </mesh>
    </group>
  );
}

/** Compact Desktop Monitor + Keyboard unit (<= 0.42 m above desk). */
function DeskTerminal({
  position,
  facingX,
  screenColor = '#284a63',
}: {
  position: [number, number, number];
  facingX: 1 | -1;
  screenColor?: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.14, 0.03, 0.18]} />
        <meshStandardMaterial color="#272c33" metalness={0.45} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[0.04, 0.22, 0.06]} />
        <meshStandardMaterial color="#1f242b" metalness={0.45} roughness={0.5} />
      </mesh>
      <mesh position={[facingX * 0.02, 0.24, 0]}>
        <boxGeometry args={[0.04, 0.26, 0.44]} />
        <meshStandardMaterial color="#181c22" roughness={0.45} />
      </mesh>
      <mesh position={[facingX * 0.042, 0.24, 0]}>
        <boxGeometry args={[0.01, 0.22, 0.4]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={0.45}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

export const FurnishedVolumeMesh = React.memo(function FurnishedVolumeMesh({
  spec,
  theme,
}: {
  spec: FurnitureAssemblySpec;
  theme: InteriorThemeSpec;
}) {
  const [minX, minY, minZ, maxX, maxY, maxZ] = spec.meshBoundsXYZ;
  const w = maxX - minX; // ~1.76 m
  const h = maxY - minY; // ~1.18 m or ~1.98 m
  const d = maxZ - minZ; // ~3.36 m or ~2.86 m
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const fx = spec.facingX; // +1 for west rooms, -1 for east rooms

  return (
    <group position={[cx, minY, cz]}>
      {/* 1. Executive Desk + Credenza + Lamp + Chair */}
      {spec.preset === 'executive_desk' && (
        <group>
          {/* Rear credenza against outer wall */}
          <mesh position={[-fx * 0.56, 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.74, d * 0.78]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.78} />
          </mesh>
          {/* Executive desk toward room */}
          <mesh position={[fx * 0.35, 0.74, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.06, d * 0.68]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.68} />
          </mesh>
          {/* Desk pedestals */}
          <mesh position={[fx * 0.35, 0.36, -d * 0.24]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.7, 0.46]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.78} />
          </mesh>
          <mesh position={[fx * 0.35, 0.36, d * 0.24]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.7, 0.46]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.78} />
          </mesh>
          <TaskChair
            position={[-fx * 0.12, 0, 0]}
            facingX={fx}
            fabricColor={theme.fabricPrimary}
            metalColor={theme.metalPrimary}
          />
          <DeskTerminal
            position={[fx * 0.32, 0.77, -0.18]}
            facingX={-fx as 1 | -1}
          />
          {/* Brass desk lamp (top <= 1.12m) */}
          <mesh position={[fx * 0.42, 0.88, 0.55]} castShadow>
            <cylinderGeometry args={[0.04, 0.09, 0.22, 8]} />
            <meshStandardMaterial color={theme.accentColor} metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[fx * 0.42, 1.03, 0.55]}>
            <coneGeometry args={[0.14, 0.12, 10]} />
            <meshStandardMaterial
              color={theme.accentColor}
              emissive="#8a6827"
              emissiveIntensity={0.35}
              metalness={0.5}
              roughness={0.4}
            />
          </mesh>
        </group>
      )}

      {/* 2. Dual Workstations (2 paired desks + monitors + divider + 2 chairs) */}
      {spec.preset === 'dual_workstations' && (
        <group>
          {[-d * 0.26, d * 0.26].map((zOff, i) => (
            <group key={i} position={[0, 0, zOff]}>
              <mesh position={[-fx * 0.26, 0.74, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.78, 0.05, d * 0.42]} />
                <meshStandardMaterial color={theme.woodPrimary} roughness={0.72} />
              </mesh>
              {[-d * 0.17, d * 0.17].map((legZ, li) => (
                <mesh key={li} position={[-fx * 0.26, 0.36, legZ]} castShadow>
                  <boxGeometry args={[0.68, 0.72, 0.05]} />
                  <meshStandardMaterial color={theme.metalPrimary} metalness={0.45} roughness={0.5} />
                </mesh>
              ))}
              {/* Low privacy screen */}
              <mesh position={[-fx * 0.62, 0.96, 0]}>
                <boxGeometry args={[0.04, 0.38, d * 0.4]} />
                <meshStandardMaterial color={theme.fabricPrimary} roughness={0.85} />
              </mesh>
              <DeskTerminal position={[-fx * 0.38, 0.765, 0]} facingX={fx} />
              <TaskChair
                position={[fx * 0.36, 0, 0]}
                facingX={-fx as 1 | -1}
                fabricColor={theme.fabricPrimary}
                metalColor={theme.metalPrimary}
              />
            </group>
          ))}
        </group>
      )}

      {/* 3. Interview / Meeting Table */}
      {(spec.preset === 'interview_table' || spec.preset === 'meeting_table') && (
        <group>
          <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.06, d * 0.76]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.68} />
          </mesh>
          {[-d * 0.3, d * 0.3].map((lz, i) => (
            <mesh key={i} position={[0, 0.36, lz]} castShadow>
              <boxGeometry args={[0.72, 0.72, 0.08]} />
              <meshStandardMaterial color={theme.metalPrimary} metalness={0.5} roughness={0.45} />
            </mesh>
          ))}
          {/* Chairs flanking both sides */}
          {[-d * 0.22, d * 0.22].map((czOff, i) => (
            <React.Fragment key={i}>
              <TaskChair
                position={[-0.6, 0, czOff]}
                facingX={1}
                fabricColor={theme.fabricPrimary}
                metalColor={theme.metalPrimary}
              />
              <TaskChair
                position={[0.6, 0, czOff]}
                facingX={-1}
                fabricColor={theme.fabricPrimary}
                metalColor={theme.metalPrimary}
              />
            </React.Fragment>
          ))}
          {/* Center tabletop unit */}
          <mesh position={[0, 0.81, 0]}>
            <boxGeometry args={[0.22, 0.06, 0.34]} />
            <meshStandardMaterial color="#1f2937" metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* 4. Reception Counter */}
      {spec.preset === 'reception_counter' && (
        <group>
          <mesh position={[fx * 0.32, 0.52, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 1.04, d * 0.82]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.72} />
          </mesh>
          {/* Transaction ledge */}
          <mesh position={[fx * 0.45, 1.07, 0]} castShadow>
            <boxGeometry args={[0.42, 0.06, d * 0.84]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.55} />
          </mesh>
          {/* Low glazed partition (total top <= 1.17 m) */}
          <mesh position={[fx * 0.58, 1.13, 0]}>
            <boxGeometry args={[0.02, 0.08, d * 0.6]} />
            <meshStandardMaterial color="#93c5fd" transparent opacity={0.35} roughness={0.15} />
          </mesh>
          <DeskTerminal position={[fx * 0.18, 0.82, -0.2]} facingX={-fx as 1 | -1} />
          <TaskChair
            position={[-fx * 0.38, 0, 0]}
            facingX={fx}
            fabricColor={theme.fabricPrimary}
            metalColor={theme.metalPrimary}
          />
        </group>
      )}

      {/* 5. Lab Bench & Compute Station */}
      {(spec.preset === 'lab_bench' || spec.preset === 'compute_station') && (
        <group>
          {/* Main phenolic lab/compute bench (0.76m for compute_station so monitors stay <= 1.16m) */}
          <mesh
            position={[
              -fx * 0.2,
              spec.preset === 'compute_station' ? 0.76 : 0.84,
              0,
            ]}
            castShadow
            receiveShadow>
            <boxGeometry args={[0.88, 0.06, d * 0.88]} />
            <meshStandardMaterial color="#252930" roughness={0.42} />
          </mesh>
          <mesh
            position={[
              -fx * 0.2,
              spec.preset === 'compute_station' ? 0.37 : 0.41,
              0,
            ]}
            castShadow
            receiveShadow>
            <boxGeometry
              args={[
                0.8,
                spec.preset === 'compute_station' ? 0.72 : 0.8,
                d * 0.82,
              ]}
            />
            <meshStandardMaterial color={theme.metalPrimary} metalness={0.35} roughness={0.55} />
          </mesh>
          {spec.preset === 'lab_bench' ? (
            <>
              {/* Optical instrument & reagent tray (<= 1.16m) */}
              <mesh position={[-fx * 0.25, 1.0, -0.6]} castShadow>
                <boxGeometry args={[0.32, 0.26, 0.38]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh position={[-fx * 0.22, 0.99, 0.55]} castShadow>
                <cylinderGeometry args={[0.08, 0.11, 0.24, 10]} />
                <meshStandardMaterial color="#60a5fa" transparent opacity={0.7} roughness={0.15} />
              </mesh>
            </>
          ) : (
            <>
              {/* Dual compute terminals (top <= 1.16m) */}
              <DeskTerminal position={[-fx * 0.32, 0.79, -0.75]} facingX={fx} screenColor="#1d4ed8" />
              <DeskTerminal position={[-fx * 0.32, 0.79, 0.75]} facingX={fx} screenColor="#0f766e" />
            </>
          )}
          <TaskChair
            position={[fx * 0.48, 0, -0.75]}
            facingX={-fx as 1 | -1}
            fabricColor={theme.fabricPrimary}
            metalColor={theme.metalPrimary}
          />
          <TaskChair
            position={[fx * 0.48, 0, 0.75]}
            facingX={-fx as 1 | -1}
            fabricColor={theme.fabricPrimary}
            metalColor={theme.metalPrimary}
          />
        </group>
      )}

      {/* 6. Classroom Desks (2 paired student desks + chairs facing center hall) */}
      {spec.preset === 'classroom_desks' && (
        <group>
          {[-d * 0.25, d * 0.25].map((zOff, idx) => (
            <group key={idx} position={[0, 0, zOff]}>
              <mesh position={[-fx * 0.34, 0.73, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.64, 0.05, d * 0.4]} />
                <meshStandardMaterial color={theme.woodPrimary} roughness={0.7} />
              </mesh>
              {[-d * 0.16, d * 0.16].map((lz, li) => (
                <mesh key={li} position={[-fx * 0.34, 0.36, lz]} castShadow>
                  <boxGeometry args={[0.54, 0.7, 0.05]} />
                  <meshStandardMaterial color={theme.metalPrimary} metalness={0.45} roughness={0.5} />
                </mesh>
              ))}
              <DeskTerminal position={[-fx * 0.38, 0.755, 0]} facingX={fx} />
              <TaskChair
                position={[fx * 0.42, 0, 0]}
                facingX={-fx as 1 | -1}
                fabricColor={theme.fabricPrimary}
                metalColor={theme.metalPrimary}
              />
            </group>
          ))}
        </group>
      )}

      {/* 7. Tall Shelving Variants (adapts cleanly to North-wall wide X bays or side-wall Z bays) */}
      {(spec.preset === 'shelving_archive' ||
        spec.preset === 'shelving_lab' ||
        spec.preset === 'shelving_library' ||
        spec.preset === 'shelving_pantry') && (() => {
        const wideX = w >= d;
        const bayCount = 2;
        const baySpanW = wideX ? w * 0.45 : Math.min(w * 0.9, 0.92);
        const baySpanD = wideX ? Math.min(d * 0.88, 0.85) : d * 0.45;
        const bayCenters = wideX
          ? [-w * 0.25, w * 0.25]
          : [-d * 0.25, d * 0.25];

        return (
          <group>
            {Array.from({length: bayCount}, (_, bayIdx) => (
              <group
                key={bayIdx}
                position={
                  wideX ? [bayCenters[bayIdx], 0, 0] : [0, 0, bayCenters[bayIdx]]
                }>
                {[-baySpanW * 0.46, baySpanW * 0.46].map((ux, xi) =>
                  [-baySpanD * 0.44, baySpanD * 0.44].map((uz, zi) => (
                    <mesh key={`${xi}_${zi}`} position={[ux, h / 2, uz]} castShadow>
                      <boxGeometry args={[0.06, h, 0.06]} />
                      <meshStandardMaterial
                        color={
                          spec.preset === 'shelving_library'
                            ? theme.woodSecondary
                            : theme.metalPrimary
                        }
                        metalness={spec.preset === 'shelving_library' ? 0.1 : 0.5}
                        roughness={0.5}
                      />
                    </mesh>
                  )),
                )}
                {[0.18, 0.72, 1.26, 1.82].map((sy, si) => (
                  <group key={si} position={[0, sy, 0]}>
                    <mesh castShadow receiveShadow>
                      <boxGeometry args={[baySpanW * 0.96, 0.04, baySpanD * 0.94]} />
                      <meshStandardMaterial
                        color={
                          spec.preset === 'shelving_library' ||
                          spec.preset === 'shelving_pantry'
                            ? theme.woodPrimary
                            : '#64748b'
                        }
                        roughness={0.65}
                      />
                    </mesh>
                    {si < 3 && (
                      <mesh position={[0, 0.2, 0]} castShadow>
                        <boxGeometry args={[baySpanW * 0.82, 0.32, baySpanD * 0.76]} />
                        <meshStandardMaterial
                          color={
                            spec.preset === 'shelving_library'
                              ? si % 2 === 0
                                ? '#5c3c2e'
                                : '#314454'
                              : spec.preset === 'shelving_lab'
                                ? '#cbd5e1'
                                : spec.preset === 'shelving_pantry'
                                  ? '#8c6947'
                                  : '#8f8474'
                          }
                          roughness={0.78}
                        />
                      </mesh>
                    )}
                  </group>
                ))}
              </group>
            ))}
          </group>
        );
      })()}

      {/* 8. Waiting Bench & Lounge Sofa (adapts cleanly to Z-oriented or X-oriented footprints) */}
      {(spec.preset === 'waiting_bench' || spec.preset === 'lounge_sofa') && (() => {
        const wideX = w > d;
        return wideX ? (
          <group>
            <mesh position={[0, 0.24, 0.34]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.84, 0.44, 0.74]} />
              <meshStandardMaterial color={theme.fabricPrimary} roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.62, 0.62]} castShadow>
              <boxGeometry args={[w * 0.84, 0.48, 0.18]} />
              <meshStandardMaterial color={theme.fabricPrimary} roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.42, -0.42]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.56, 0.05, 0.52]} />
              <meshStandardMaterial color={theme.woodPrimary} roughness={0.68} />
            </mesh>
            <mesh position={[-w * 0.2, 0.2, -0.42]} castShadow>
              <boxGeometry args={[0.05, 0.4, 0.44]} />
              <meshStandardMaterial color={theme.metalPrimary} metalness={0.45} roughness={0.5} />
            </mesh>
            <mesh position={[w * 0.2, 0.2, -0.42]} castShadow>
              <boxGeometry args={[0.05, 0.4, 0.44]} />
              <meshStandardMaterial color={theme.metalPrimary} metalness={0.45} roughness={0.5} />
            </mesh>
          </group>
        ) : (
          <group>
            <mesh position={[-fx * 0.42, 0.24, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.74, 0.44, d * 0.78]} />
              <meshStandardMaterial color={theme.fabricPrimary} roughness={0.86} />
            </mesh>
            <mesh position={[-fx * 0.7, 0.62, 0]} castShadow>
              <boxGeometry args={[0.18, 0.48, d * 0.78]} />
              <meshStandardMaterial color={theme.fabricPrimary} roughness={0.86} />
            </mesh>
            <mesh position={[fx * 0.42, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.56, 0.05, d * 0.48]} />
              <meshStandardMaterial color={theme.woodPrimary} roughness={0.68} />
            </mesh>
            <mesh position={[fx * 0.42, 0.2, -d * 0.18]} castShadow>
              <boxGeometry args={[0.48, 0.4, 0.05]} />
              <meshStandardMaterial color={theme.metalPrimary} metalness={0.45} roughness={0.5} />
            </mesh>
            <mesh position={[fx * 0.42, 0.2, d * 0.18]} castShadow>
              <boxGeometry args={[0.48, 0.4, 0.05]} />
              <meshStandardMaterial color={theme.metalPrimary} metalness={0.45} roughness={0.5} />
            </mesh>
          </group>
        );
      })()}

      {/* 9. Auditorium Tiered Velvet Seating (1.28 m row pitch for full simultaneous compatibility) */}
      {spec.preset === 'auditorium_seating' && (
        <group>
          {[-fx * 0.64, fx * 0.64].map((xOff, rowIdx) => (
            <group key={rowIdx} position={[xOff, rowIdx === 0 ? 0.12 : 0, 0]}>
              {rowIdx === 0 && (
                <mesh position={[0, -0.06, 0]} receiveShadow>
                  <boxGeometry args={[0.88, 0.12, d * 0.92]} />
                  <meshStandardMaterial color={theme.woodSecondary} roughness={0.8} />
                </mesh>
              )}
              {[-d * 0.31, 0, d * 0.31].map((sz, si) => (
                <group key={si} position={[0, 0, sz]}>
                  <mesh position={[0, 0.24, 0]} castShadow>
                    <boxGeometry args={[0.48, 0.42, 0.62]} />
                    <meshStandardMaterial color={theme.fabricPrimary} roughness={0.88} />
                  </mesh>
                  <mesh position={[-fx * 0.2, 0.62, 0]} castShadow>
                    <boxGeometry args={[0.1, 0.56, 0.62]} />
                    <meshStandardMaterial color={theme.fabricPrimary} roughness={0.88} />
                  </mesh>
                </group>
              ))}
            </group>
          ))}
        </group>
      )}

      {/* 10. Grand Stage Platform + Lectern + Acoustic Backdrop Steps (Auditorium) */}
      {spec.preset === 'stage_platform' && (
        <group>
          <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.96, 0.44, d * 0.94]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.65} />
          </mesh>
          {/* Front stage fascia trim */}
          <mesh position={[0, 0.12, d * 0.45]}>
            <boxGeometry args={[w * 0.96, 0.2, 0.08]} />
            <meshStandardMaterial color={theme.accentColor} metalness={0.45} roughness={0.45} />
          </mesh>
          {/* Brass-trimmed speaker lectern facing +Z audience */}
          <mesh position={[0, 0.78, d * 0.28]} castShadow>
            <boxGeometry args={[0.62, 0.68, 0.48]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.62} />
          </mesh>
          <mesh position={[0, 1.13, d * 0.28]}>
            <boxGeometry args={[0.68, 0.04, 0.54]} />
            <meshStandardMaterial color={theme.accentColor} metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* 11. AV Control Console (Auditorium R2) */}
      {spec.preset === 'control_console' && (
        <group>
          <mesh position={[-fx * 0.18, 0.74, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.84, 0.08, d * 0.78]} />
            <meshStandardMaterial color="#1f242c" roughness={0.5} />
          </mesh>
          <mesh position={[-fx * 0.18, 0.36, -d * 0.3]} castShadow>
            <boxGeometry args={[0.72, 0.7, 0.1]} />
            <meshStandardMaterial color={theme.metalPrimary} metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[-fx * 0.18, 0.36, d * 0.3]} castShadow>
            <boxGeometry args={[0.72, 0.7, 0.1]} />
            <meshStandardMaterial color={theme.metalPrimary} metalness={0.5} roughness={0.45} />
          </mesh>
          {/* Mixing fader deck */}
          <mesh position={[-fx * 0.04, 0.81, 0]}>
            <boxGeometry args={[0.42, 0.06, 1.1]} />
            <meshStandardMaterial color="#374151" metalness={0.55} roughness={0.35} />
          </mesh>
          <DeskTerminal position={[-fx * 0.36, 0.78, -0.5]} facingX={fx} screenColor="#b45309" />
          <DeskTerminal position={[-fx * 0.36, 0.78, 0.5]} facingX={fx} screenColor="#0369a1" />
          <TaskChair
            position={[fx * 0.48, 0, 0]}
            facingX={-fx as 1 | -1}
            fabricColor={theme.fabricPrimary}
            metalColor={theme.metalPrimary}
          />
        </group>
      )}

      {/* 12. Bistro Tables (UNION Café) */}
      {spec.preset === 'bistro_tables' && (
        <group>
          {[-d * 0.25, d * 0.25].map((zOff, i) => (
            <group key={i} position={[0, 0, zOff]}>
              <mesh position={[0, 0.37, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.22, 0.74, 10]} />
                <meshStandardMaterial color={theme.metalPrimary} metalness={0.5} roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.46, 0.46, 0.05, 16]} />
                <meshStandardMaterial color={theme.woodPrimary} roughness={0.62} />
              </mesh>
              {/* 2 Bistro chairs tucked cleanly inside width */}
              <mesh position={[-Math.min(0.58, w * 0.32), 0.23, 0]} castShadow>
                <boxGeometry args={[0.34, 0.46, 0.36]} />
                <meshStandardMaterial color={theme.woodSecondary} roughness={0.78} />
              </mesh>
              <mesh position={[-Math.min(0.72, w * 0.4), 0.58, 0]} castShadow>
                <boxGeometry args={[0.06, 0.34, 0.36]} />
                <meshStandardMaterial color={theme.woodSecondary} roughness={0.78} />
              </mesh>
              <mesh position={[Math.min(0.58, w * 0.32), 0.23, 0]} castShadow>
                <boxGeometry args={[0.34, 0.46, 0.36]} />
                <meshStandardMaterial color={theme.woodSecondary} roughness={0.78} />
              </mesh>
              <mesh position={[Math.min(0.72, w * 0.4), 0.58, 0]} castShadow>
                <boxGeometry args={[0.06, 0.34, 0.36]} />
                <meshStandardMaterial color={theme.woodSecondary} roughness={0.78} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 13. Café Espresso Counter & Kitchen Prep Station (UNION Café R5 & R1) */}
      {(spec.preset === 'cafe_counter' || spec.preset === 'kitchen_station') && (
        <group>
          <mesh position={[fx * 0.22, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.9, d * 0.88]} />
            <meshStandardMaterial
              color={
                spec.preset === 'kitchen_station' ? '#94a3b8' : theme.woodPrimary
              }
              metalness={spec.preset === 'kitchen_station' ? 0.55 : 0.05}
              roughness={spec.preset === 'kitchen_station' ? 0.35 : 0.72}
            />
          </mesh>
          {/* Marble / stainless countertop */}
          <mesh position={[fx * 0.22, 0.92, 0]} castShadow>
            <boxGeometry args={[0.84, 0.05, d * 0.9]} />
            <meshStandardMaterial
              color={spec.preset === 'kitchen_station' ? '#cbd5e1' : '#d6cfc4'}
              metalness={spec.preset === 'kitchen_station' ? 0.6 : 0.05}
              roughness={0.3}
            />
          </mesh>
          {/* Espresso machine or range unit (top <= 1.16 m) */}
          <mesh position={[fx * 0.16, 1.05, -0.45]} castShadow>
            <boxGeometry args={[0.42, 0.22, 0.54]} />
            <meshStandardMaterial color="#374151" metalness={0.65} roughness={0.3} />
          </mesh>
          {/* Pastry vitrine / prep tray */}
          <mesh position={[fx * 0.22, 1.04, 0.45]}>
            <boxGeometry args={[0.44, 0.2, 0.58]} />
            <meshStandardMaterial
              color="#e2e8f0"
              transparent
              opacity={0.45}
              roughness={0.15}
            />
          </mesh>
        </group>
      )}

      {/* 14. Judicial Bench (Judge dais + raised mahogany bench + chair facing +Z) */}
      {spec.preset === 'judicial_bench' && (
        <group>
          {/* Elevated dais */}
          <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.96, 0.16, d * 0.94]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.72} />
          </mesh>
          {/* Main judicial desk facing +Z */}
          <mesh position={[0, 0.66, 0.52]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.88, 1.0, 0.82]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.62} />
          </mesh>
          {/* Desk trim ledge */}
          <mesh position={[0, 1.18, 0.52]} castShadow>
            <boxGeometry args={[w * 0.9, 0.06, 0.88]} />
            <meshStandardMaterial color={theme.accentColor} metalness={0.4} roughness={0.45} />
          </mesh>
          {/* High-back judge chair at [0, 0.16, -0.35] facing +Z */}
          <mesh position={[0, 0.37, -0.35]} castShadow>
            <cylinderGeometry args={[0.24, 0.26, 0.42, 10]} />
            <meshStandardMaterial color={theme.metalPrimary} metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.56, -0.35]} castShadow>
            <boxGeometry args={[0.52, 0.08, 0.5]} />
            <meshStandardMaterial color={theme.fabricPrimary} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.86, -0.58]} castShadow>
            <boxGeometry args={[0.5, 0.58, 0.1]} />
            <meshStandardMaterial color={theme.fabricPrimary} roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* 15. Court Clerk Desk */}
      {spec.preset === 'clerk_desk' && (
        <group>
          <mesh position={[fx * 0.26, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.98, d * 0.86]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.68} />
          </mesh>
          <mesh position={[fx * 0.26, 1.01, 0]} castShadow>
            <boxGeometry args={[0.84, 0.05, d * 0.9]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.58} />
          </mesh>
          <DeskTerminal position={[fx * 0.16, 0.78, -0.25]} facingX={-fx as 1 | -1} />
          <TaskChair
            position={[-fx * 0.35, 0, 0]}
            facingX={fx}
            fabricColor={theme.fabricPrimary}
            metalColor={theme.metalPrimary}
          />
        </group>
      )}

      {/* 16. Witness Stand (raised platform + balustrade + seat facing -X) */}
      {spec.preset === 'witness_stand' && (
        <group>
          <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.94, 0.12, d * 0.94]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.72} />
          </mesh>
          {/* Front & side modesty rails */}
          <mesh position={[fx * 0.36, 0.56, 0]} castShadow>
            <boxGeometry args={[0.18, 0.9, d * 0.86]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.56, -d * 0.4]} castShadow>
            <boxGeometry args={[w * 0.82, 0.9, 0.12]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.56, d * 0.4]} castShadow>
            <boxGeometry args={[w * 0.82, 0.9, 0.12]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.65} />
          </mesh>
          <TaskChair
            position={[-fx * 0.3, 0.12, 0]}
            facingX={fx}
            fabricColor={theme.fabricPrimary}
            metalColor={theme.metalPrimary}
          />
        </group>
      )}

      {/* 17. Evidence Presentation Lectern */}
      {spec.preset === 'evidence_lectern' && (
        <group>
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.86, 0.96, d * 0.76]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.62} />
          </mesh>
          <mesh position={[0, 1.0, 0]} castShadow>
            <boxGeometry args={[w * 0.92, 0.08, d * 0.84]} />
            <meshStandardMaterial color={theme.accentColor} metalness={0.45} roughness={0.42} />
          </mesh>
        </group>
      )}

      {/* 18. Jury Box (2 tiers: rear 5 seats + front 4 seats, strictly inside bounds) */}
      {spec.preset === 'jury_box_9' && (
        <group>
          {/* Rear tier raised 0.12 m */}
          <mesh position={[-0.85, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1.6, 0.12, d * 0.96]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.76} />
          </mesh>
          {/* Front mahogany modesty rail facing +X */}
          <mesh position={[1.64, 0.48, 0]} castShadow>
            <boxGeometry args={[0.14, 0.96, d * 0.96]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.65} />
          </mesh>
          {/* 5 rear juror chairs */}
          {[-2.18, -1.14, -0.1, 0.94, 1.98].map((zOff, i) => (
            <TaskChair
              key={`JR_${i}`}
              position={[-0.85, 0.12, zOff]}
              facingX={1}
              fabricColor={theme.fabricPrimary}
              metalColor={theme.metalPrimary}
            />
          ))}
          {/* 4 front juror chairs */}
          {[-1.95, -0.65, 0.65, 1.95].map((zOff, i) => (
            <TaskChair
              key={`JF_${i}`}
              position={[0.75, 0, zOff]}
              facingX={1}
              fabricColor={theme.fabricPrimary}
              metalColor={theme.metalPrimary}
            />
          ))}
        </group>
      )}

      {/* 19. Counsel Table (Separate seats for Lawyer and Client facing -Z) */}
      {spec.preset === 'counsel_table' && (
        <group>
          {/* Mahogany table along -Z half */}
          <mesh position={[0, 0.74, -0.45]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.92, 0.06, 0.98]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.64} />
          </mesh>
          <mesh position={[-w * 0.38, 0.36, -0.45]} castShadow>
            <boxGeometry args={[0.1, 0.72, 0.86]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.72} />
          </mesh>
          <mesh position={[w * 0.38, 0.36, -0.45]} castShadow>
            <boxGeometry args={[0.1, 0.72, 0.86]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.72} />
          </mesh>
          {/* Two separate chairs on +Z side facing -Z */}
          {[-0.6, 0.6].map((xOff, i) => (
            <group key={i} position={[xOff, 0, 0.68]}>
              <mesh position={[0, 0.24, 0]} castShadow>
                <cylinderGeometry args={[0.2, 0.22, 0.44, 8]} />
                <meshStandardMaterial color={theme.metalPrimary} metalness={0.5} roughness={0.45} />
              </mesh>
              <mesh position={[0, 0.46, 0]} castShadow>
                <boxGeometry args={[0.44, 0.07, 0.44]} />
                <meshStandardMaterial color={theme.fabricPrimary} roughness={0.84} />
              </mesh>
              <mesh position={[0, 0.72, 0.2]} castShadow>
                <boxGeometry args={[0.44, 0.48, 0.07]} />
                <meshStandardMaterial color={theme.fabricPrimary} roughness={0.84} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 20. Courtroom Bar Partition Rail */}
      {spec.preset === 'bar_rail' && (
        <group>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.98, 0.88, d * 0.8]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.66} />
          </mesh>
          <mesh position={[0, 0.91, 0]} castShadow>
            <boxGeometry args={[w * 0.99, 0.06, d * 0.9]} />
            <meshStandardMaterial color={theme.accentColor} metalness={0.4} roughness={0.45} />
          </mesh>
        </group>
      )}

      {/* 21. Public Gallery Bench (4 cushioned seat bays facing -Z) */}
      {spec.preset === 'gallery_bench' && (
        <group>
          <mesh position={[0, 0.23, -0.08]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.96, 0.44, 0.68]} />
            <meshStandardMaterial color={theme.woodPrimary} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.46, -0.08]} castShadow>
            <boxGeometry args={[w * 0.94, 0.06, 0.6]} />
            <meshStandardMaterial color={theme.fabricPrimary} roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.68, 0.32]} castShadow>
            <boxGeometry args={[w * 0.96, 0.48, 0.14]} />
            <meshStandardMaterial color={theme.woodSecondary} roughness={0.7} />
          </mesh>
        </group>
      )}
    </group>
  );
});

export const WallDecorationMesh = React.memo(function WallDecorationMesh({
  buildingId,
  decor,
  theme,
}: {
  buildingId: string;
  decor: InteriorWallDecoration;
  theme: InteriorThemeSpec;
}) {
  const [minX, minY, minZ, maxX, maxY, maxZ] = decor.boundsXYZ;
  const w = Math.max(0.04, maxX - minX);
  const h = Math.max(0.05, maxY - minY);
  const d = Math.max(0.05, maxZ - minZ);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const facesEast = cx < 0; // On West wall (-6.5..-6.45), front faces +X

  const artSpec = useMemo(
    () => getWallDecorArtSpec(buildingId, decor.id),
    [buildingId, decor.id],
  );
  const artTex = useMemo(() => getWallDecorTexture(artSpec), [artSpec]);

  return (
    <group position={[cx, cy, cz]}>
      {/* Dark wood/metal frame strictly inside 0.05 x 0.70 x 0.90 m decor zone */}
      <mesh castShadow>
        <boxGeometry args={[w * 0.8, h, d]} />
        <meshStandardMaterial color={theme.woodSecondary} roughness={0.65} />
      </mesh>
      {/* Framed plaque face oriented into the room */}
      <mesh
        position={[facesEast ? w * 0.42 : -w * 0.42, 0, 0]}
        rotation={[0, facesEast ? Math.PI / 2 : -Math.PI / 2, 0]}>
        <planeGeometry args={[d * 0.92, h * 0.9]} />
        <meshStandardMaterial map={artTex} roughness={0.42} metalness={0.08} />
      </mesh>
    </group>
  );
});
