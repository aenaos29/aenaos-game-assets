# S01 Migration Handoff — Aetheria Engine Integration Instructions

## 1. Purpose & Scope
This `migration/S01/` folder is a self-contained, independent snapshot of all existing **EMMA vs AENAOS** case data, spatial registries, blueprints (`A01`–`A07`), hints, NPC runtime, evidence collection runtime, collision/navigation math, and courtroom readiness components extracted from the source workspace without modifying the live application.

---

## 2. Folder Organization

| Folder | Contents |
| :--- | :--- |
| `canonical-case/` | `game_design_document.json`, `game.json`, `pre_integration_checkpoint.json`, v3.0 interior blueprints (`A01`–`A07`), and preserved legacy `v0.1` backup blueprints (`blueprints_v0_1_backup/`) |
| `witnesses/` | `populationTypes.ts` (schemas for `SeatAnchor`, `StandingPosition`, `MovingPositionRoute`, `InteractionAnchor`, `NpcPopulationAssignment`, `optionalReservedScenarioTag`) & `populationRegistry.ts` (`141` physical NPC slots including `A01` `S01_*` courtroom tags) |
| `hints/` | `hintRegistry.ts` (`CANONICAL_HINT_CATALOGUE` with `5` canonical hints, `10` dialogue variants, delivery conditions, and idempotent `recordHintDelivered`) |
| `evidence/` | `campusRegistry.ts`, `interiorRegistry.ts`, `interiorFurnishings.ts` (world bounds, 7 buildings, furniture assemblies, and `EvidenceMarker` support structures) |
| `mathematical-model/` | `collision.ts` (oriented SAT/signed-distance collision math) & `spatialAnalysis.ts` (capacity, full-occupancy reachability, cycle validation, integrity math). *See `VALIDATION_REPORT.md` for missing S01 courtroom mathematical weights.* |
| `gameplay/` | `App.tsx`, `Game.tsx`, `caseIntegration.ts` (seeded population assignment, save/resume state, idempotent hint/evidence handlers), `CaseJournalModal.tsx`, `CourtroomModal.tsx`, `navigation.ts`, `diagnostics.ts`, `globalDiagnostics.ts` |
| `npc-runtime/` | `npcPopulationTest.ts`, `NpcPopulationLayer.tsx`, `AndroidNpcAvatar.tsx`, `PlayerAvatar.tsx`, `HumanoidCharacter.tsx` |
| `evidence-runtime/` | `EvidenceMarkersLayer.tsx`, `SpatialDebugOverlay3D.tsx`, `TopDownSpatialMap.tsx`, `DiagnosticsPanel.tsx` |
| `dependencies/` | `constants.ts`, `types.ts`, `input.ts`, `utils.ts`, `playground_config.json`, `utils/*`, and `components/*` (`CampusBuildings`, `CampusEnvironment`, `CampusTextures`, `InteriorFurnishings`, `InteriorScene`, `AnimalCharacter`) |

---

## 3. Step-by-Step Integration Into the Target Aetheria Engine

### Step 1: Preserve Authoritative Spatial Registries
1. Mount `evidence/campusRegistry.ts`, `evidence/interiorRegistry.ts`, `canonical-case/blueprints/A01..A07.json`, `mathematical-model/collision.ts`, and `gameplay/navigation.ts` directly into your target engine's `spatial/` directory.
2. **Hybrid 2D/3D Exterior Compatibility:** Keep `SPATIAL_OBSTACLES`, `CAMPUS_BUILDINGS`, `PROTECTED_ROUTES`, `EXTERIOR_DOORWAYS`, and `populationRegistry.ts` coordinates unchanged. Only swap the exterior visual `<mesh>` components in `dependencies/components/CampusBuildings.tsx` and `CampusEnvironment.tsx` with 2D billboard cards if migrating to the hybrid 2D-exterior renderer; keep `<RigidBody>`/`<CuboidCollider>`/`<CylinderCollider>` intact.

### Step 2: Integrate Seeded Population, Hints & Evidence Collection
1. Use `gameplay/caseIntegration.ts`:
   - `createNewIntegratedRunState(seed, analyses)` calls `generateSeededAssignments(seed, analyses)` using `createSeededRng(seed)`.
   - All `5` hints in `hints/hintRegistry.ts` (`CANONICAL_HINT_CATALOGUE`) are guaranteed placement on reachable `HINTER` slots matching `deliveryCondition`.
   - `S01`-reserved slots in `A01` (`optionalReservedScenarioTag` starting with `S01_`) are excluded from `RANDOM` assignment so courtroom actors (`LEX`, `EMMA`, `ARTHUR`, `AENAOS`, `JUDGE`, `CLERK`, `WITNESS`, `J1`–`J9`, and the 3 lawyer addressing positions) remain cleanly reserved.
2. Bind `evidence-runtime/EvidenceMarkersLayer.tsx` to `plan.evidenceMarkers` (`126` candidate slots across `EXTERIOR` and `A01`–`A07`). All slots have `assignedCanonicalEvidenceId: null` and `compatibleEvidenceCategories`.
3. Use `applyHintDeliveryIdempotent()` and `collectEvidenceMarkerIdempotent()` to guarantee repeated interactions never duplicate progress or rewards.

### Step 3: Bind External S01 Canonical Case Package (Once Supplied)
1. **Witnesses & Dialogues:** Map external S01 witness records onto `NpcPopulationAssignment` entries where `npcCategory === 'WITNESS'` (campus witnesses) and bind `S01_JUDGE`, `S01_CLERK`, `S01_ACTIVE_WITNESS`, `S01_PLAINTIFF_LAWYER_LEX`, `S01_PLAINTIFF_CLIENT_EMMA`, `S01_DEFENDANT_CLIENT_AENAOS`, `S01_DEFENSE_LAWYER_ARTHUR`, and `S01_JUROR_1..9` in `A01` using `optionalReservedScenarioTag`.
2. **Evidence Items & Weights:** Assign canonical S01 evidence IDs and numerical weights to compatible `EvidenceMarker` slots filtered by `compatibleEvidenceCategories` and `environmentId`.
3. **Courtroom Turn-Based Trial Math:** Connect the locked S01 mathematical model (objections, Q&A scoring, opening/closing speeches, settlement thresholds, and 9-juror persuasion weights) into `gameplay/CourtroomModal.tsx` (or a translucent HUD overlay over `A01` in `Game.tsx`) while preserving free player movement to `STAND_A01_ADDRESS_JUDGE`, `STAND_A01_ADDRESS_WITNESS`, and `STAND_A01_ADDRESS_JURY`.

### Step 4: Verify Diagnostics After Integration
Run `mathematical-model/spatialAnalysis.ts` (`runAllSpatialAnalyses`) and `gameplay/globalDiagnostics.ts` (`runComprehensiveGlobalDiagnostic`) at 100% occupancy to confirm zero regressions in physical clearances, patrol cycles, or referential integrity.
