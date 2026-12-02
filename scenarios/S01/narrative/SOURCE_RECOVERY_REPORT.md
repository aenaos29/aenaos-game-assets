# S01 recovered case package — provisional

Source: project-files(4).zip, scenarioData.ts evaluated after TypeScript compilation; legacy_engine contains unchanged source files. case_full.json is the complete recovered runtime dataset; split JSON files are lossless subsets, not a second authoritative dataset. W11/W12 question and argument fields match the supplied FINAL prompts exactly. No duplicate IDs in rooms, witnesses, questions, arguments, evidence or jury profiles; question/argument references and witness question lists checked; no inconsistent signed weights within shared inference IDs.

12 witnesses (10 active), 216 questions and arguments (180 active each), 108 unique inferences (90 active, absolute weight 50). Evidence base absolute weight 20, context inventory 10 (8 active, 2 archival), speech ceiling 20. Nominal inventory 100, not an achievable score guarantee.

BLOCKER: recovered evidence signs E02 +2, E03 -2, E08 +1.8, E10 -2 agree with S01_improved but must be reconciled against the later locked model before integration. No sign changes made. Legacy gameRules include older wording (one settlement before closings) while engine includes later settlement windows; do not treat prose as authoritative without checking locked model. Legacy side keys prosecution/defense preserved; use civil labels in UI.

Integration: bind active witnesses to validated WITNESS slots by room (police_station A02, lab A03, office A04, lounge A05, school A06, cafe A07); bind ten evidence IDs to compatible reachable slots in their original rooms; persist mapping by run seed; do not treat all 119 candidate slots as canonical evidence. Check slot capacity before binding, no spatial changes or invented records. Adapt the legacy engine behind the existing caseIntegration.ts interface only after locked model reconciliation. Preserve hidden data from player UI. Do not clear missing-data diagnostics until implementation and verification.

Verification scope: TypeScript compilation of legacy data/engine succeeded; dataset checks only. No gameplay, simulation, or current Testbed integration executed. No repository changes.
