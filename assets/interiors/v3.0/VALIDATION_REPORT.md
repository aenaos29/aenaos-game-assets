# S01 Migration Package — Validation & Discrepancy Report

**Generated:** `2026-12-02`  
**Source Workspace:** `EMMA vs AENAOS`  
**Audit Policy:** Preserved all source content verbatim; missing S01 artifacts and version discrepancies are reported directly without regeneration or silent alteration.

---

## 1. Verified Data & Entity Counts

### A. Canonical Hints (`hints/hintRegistry.ts` — `CANONICAL_HINT_CATALOGUE`)
| Hint ID | Preferred Environments | Allowed Position Types | Dialogue Variants |
| :--- | :--- | :--- | :---: |
| `HINT_A02_ARCHIVE_ACCESS` | `A02`, `EXTERIOR` | `SEATED`, `STANDING`, `MOVING` | `2` (`HINT_A02_V1`, `HINT_A02_V2`) |
| `HINT_A03_ASSAY_RECORD` | `A03`, `A04` | `SEATED`, `STANDING`, `MOVING` | `2` (`HINT_A03_V1`, `HINT_A03_V2`) |
| `HINT_A04_LEDGER_ARCHIVE` | `A04`, `A07` | `SEATED`, `STANDING` | `2` (`HINT_A04_V1`, `HINT_A04_V2`) |
| `HINT_A05_A06_CAMPUS_NOTES` | `A05`, `A06`, `EXTERIOR` | `SEATED`, `STANDING`, `MOVING` | `2` (`HINT_A05_A06_V1`, `HINT_A05_A06_V2`) |
| `HINT_A07_RECEIPT_TIMELINE` | `A07`, `EXTERIOR` | `SEATED`, `STANDING`, `MOVING` | `2` (`HINT_A07_V1`, `HINT_A07_V2`) |
| **Total** | **All 7 Campus Zones Covered** | — | **`10` variants across `5` hints** |

### B. Spatial Environments, NPC Positions, Evidence Slots & Interaction Anchors (`witnesses/populationRegistry.ts`)
| Environment | Dimensions (m) | Seated (`SEAT_*`) | Standing (`STAND_*`) | Moving (`MOVE_*`) | Total NPC Slots | Max Compatible Simultaneous | Evidence Slots (`EV_*`) | Interaction Anchors (`IA_*`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `EXTERIOR` | `100 × 80` (`92.5 × 74` enclosed) | `12` | `4` | `2` | `18` | `18` | `22` | `40` |
| `A01` Justice Hall | `26 × 20 × 4.2` | `36` | `3` | `1` | `40` | `40` | `7` | `47` |
| `A02` Police Station | `20 × 16 × 3.2` | `8` | `1` | `1` | `10` | `10` | `19` | `29` |
| `A03` Aenaos Labs | `22 × 16 × 3.2` | `9` | `2` | `1` | `12` | `12` | `14` | `26` |
| `A04` Aenaos Offices | `20 × 16 × 3.2` | `10` | `2` | `1` | `13` | `13` | `16` | `29` |
| `A05` Auditorium | `24 × 18 × 3.6` | `19` | `2` | `1` | `22` | `22` | `15` | `37` |
| `A06` School of AI | `22 × 16 × 3.2` | `12` | `2` | `1` | `15` | `15` | `17` | `32` |
| `A07` UNION Café | `18 × 14 × 3.2` | `10` | `0` | `1` | `11` | `11` | `16` | `27` |
| **Totals** | **8 Environments** | **`116`** | **`16`** | **`9`** | **`141`** | **`141` (`100%`)** | **`126`** | **`267`** |

### C. A01 S01-Reserved Scenario Tags (`witnesses/populationRegistry.ts`)
- **Total `optionalReservedScenarioTag` entries in `A01`:** **`19`**
  - Bench / Stand / Clerk: `S01_JUDGE`, `S01_CLERK`, `S01_ACTIVE_WITNESS` (`3`)
  - Jury Box (2 tiers): `S01_JUROR_1` .. `S01_JUROR_9` (`9`)
  - Counsel & Clients: `S01_PLAINTIFF_LAWYER_LEX`, `S01_PLAINTIFF_CLIENT_EMMA`, `S01_DEFENDANT_CLIENT_AENAOS`, `S01_DEFENSE_LAWYER_ARTHUR` (`4`)
  - Lawyer Addressing Positions: `S01_LAWYER_NEAR_JUDGE`, `S01_LAWYER_NEAR_WITNESS`, `S01_LAWYER_NEAR_JURY` (`3`)

---

## 2. Mathematical Weight Totals
- **Canonical Evidence Mathematical Weights:** **N/A — `0` weights present in source repository.** All `126` `EvidenceMarker` slots have `assignedCanonicalEvidenceId: null`.
- **Canonical Argument / Objection / Jury Persuasion Weights:** **N/A — `0` weights present in source repository.**
- **Scoring & Spatial Constants Preserved:**
  - Exploration discovery bonus (`App.tsx`): `+100` pts per building (`7` buildings = `700` max).
  - Evidence marker collection (`App.tsx`): `+50` pts per slot.
  - Hint delivery (`App.tsx`): `+75` pts per unique `hintId`.
  - Player collision radius (`campusRegistry.ts`): `halfRadius = 0.30 m`, `minClearance = 0.10 m`, `effectiveRadius = 0.40 m`, `minPassageWidth = 0.80 m`.

---

## 3. Duplicate IDs & Invalid Reference Check
- **Duplicate NPC Position IDs (Global across all 8 environments):** `0`
- **Duplicate Interaction Anchor IDs (Global):** `0`
- **Duplicate Evidence Position IDs (Global):** `0`
- **Duplicate Hint IDs / Variant IDs (`hintRegistry.ts`):** `0`
- **Broken `parentFurnitureId`, `supportingFurnitureId`, or `interactionAnchorIds` References:** `0`
- **TypeScript / Build Check (`validate_html3d_project`):** `PASS` (`0` errors across both the untouched application and `migration/S01/`).

---

## 4. Version & Configuration Discrepancies (Reported Only — Not Modified)

1. **Interior Blueprint Version Conflict (`v0.1` Backup vs `v3.0` Active):**
   - `canonical-case/blueprints_v0_1_backup/A02..A07.json` use schema `aenaos-interior-blueprint-v0.1` with `13 × 10 m` footprints (`6` small walled rooms each, `3.0 m` height, `1.25 m` main entrance).
   - `canonical-case/blueprints/A02..A07.json` use schema `aenaos-interior-blueprint-v3.0` with expanded open-plan footprints (`A02: 20×16`, `A03: 22×16`, `A04: 20×16`, `A05: 24×18`, `A06: 22×16`, `A07: 18×14 m`).
   - *Active runtime (`interiorRegistry.ts`) uses `v3.0`; both versions are preserved in `canonical-case/`.*
2. **Config Title & GDD Title Discrepancy:**
   - `dependencies/constants.ts` (`CONFIG.title`) and `dependencies/playground_config.json` still specify `"Aetheria Campus"`.
   - `canonical-case/game.json`, `canonical-case/game_design_document.json`, and `gameplay/App.tsx` HUD specify `"EMMA vs AENAOS"`.
3. **Checkpoint Snapshot vs Current State Discrepancy:**
   - `canonical-case/pre_integration_checkpoint.json` records the pre-A01 snapshot (`80` seated, `19` standing, `8` moving = `107` NPC slots, `119` evidence slots, without `A01`).
   - Current state after `A01` courtroom implementation & standing-slot cleanup contains `116` seated, `16` standing, `9` moving = `141` NPC slots and `126` evidence slots.
4. **Camera Framing Baseline Warning (`VIS_A01`):**
   - `A01` exterior observation at `0.55×` zoom projects the rear northwest roofline at `~3.5%` top margin vs `5.0%` target (pre-existing Stage 1 baseline).

---

## 5. Missing Components (Not Present in Repository — Not Fabricated)

Per `gameplay/caseIntegration.ts` (`MISSING_S01_DATA_MANIFEST`) and full tree inspection of the source workspace, the following S01 case & courtroom artifacts **do not exist in this repository** and therefore could not be exported:

1. **Canonical S01 Case Narrative & Witness Data (`MISSING_S01_CASE_SCRIPT`):**
   - Missing: Canonical witness profiles/names, witness testimonies, interrogation questions, answers, contradictions, and logical inferences.
   - Present instead: `141` validated NPC slots (`WITNESS`-compatible slots + `19` `S01_*` scenario tags in `A01`), `CaseJournalModal.tsx` witness roster UI, and placeholder slot dialogue in `caseIntegration.ts`.
2. **Canonical S01 Evidence Definitions & Trial Weights (`MISSING_S01_EVIDENCE_WEIGHTS`):**
   - Missing: Canonical S01 evidence item IDs, descriptions, context links to arguments, and numerical trial weights.
   - Present instead: `126` validated physical `EvidenceMarker` placement slots (`assignedCanonicalEvidenceId: null`), `EvidenceMarkersLayer.tsx` collection runtime, and `CaseJournalModal.tsx` inventory UI.
3. **Courtroom Turn-Based Trial Mathematical Model (`MISSING_S01_COURTROOM_MODEL`):**
   - Missing: Turn-based courtroom state machine, objection rules & triggers, opening/closing speeches, argument scoring formulas, settlement rules/thresholds, and 9-juror persuasion/verdict math.
   - Present instead: Complete `26 × 20 × 4.2 m` 3D `A01` Justice Hall courtroom (`A01_justice_hall.json`), `CourtroomModal.tsx` readiness gate, and `3` lawyer addressing positions (`STAND_A01_ADDRESS_JUDGE`, `STAND_A01_ADDRESS_WITNESS`, `STAND_A01_ADDRESS_JURY`).
