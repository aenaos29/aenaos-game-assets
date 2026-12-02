/**
 * @fileoverview Hint System Data Architecture — Separated from NPC Presentation.
 * Each canonical Hint ID carries invariant case/contextual information and multiple
 * equivalent dialogue variants so any compatible Hinter NPC can deliver it without
 * altering canonical evidence, duplicating rewards, or contradicting case facts.
 * (Prepared for future activation; inactive in this spatial architecture update.)
 */

export interface HintDialogueVariant {
  readonly variantId: string;
  readonly speakerTone: 'formal' | 'observational' | 'casual' | 'technical';
  readonly lines: readonly string[];
}

export interface HintDeliveryCondition {
  readonly requiredAccessibleAnchor: true;
  readonly allowedPositionTypes: readonly ('SEATED' | 'STANDING' | 'MOVING')[];
  readonly preferredEnvironments: readonly string[];
}

export interface HintEntry {
  readonly hintId: string;
  readonly canonicalInformation: string;
  readonly context: string;
  readonly preservesCanonicalEvidence: true;
  readonly idempotentReward: true;
  readonly deliveryCondition: HintDeliveryCondition;
  readonly dialogueVariants: readonly HintDialogueVariant[];
}

/**
 * Canonical Hint Catalogue (data preparation only — inactive at runtime).
 * Preserves existing campus/investigation context without modifying case weights.
 */
export const CANONICAL_HINT_CATALOGUE: readonly HintEntry[] = [
  {
    hintId: 'HINT_A02_ARCHIVE_ACCESS',
    canonicalInformation:
      'Case intake records in Aetheria Police Station are stored in the North Evidence Alcove and Commander Archive.',
    context: 'A02 Police Station — Investigation Navigation',
    preservesCanonicalEvidence: true,
    idempotentReward: true,
    deliveryCondition: {
      requiredAccessibleAnchor: true,
      allowedPositionTypes: ['SEATED', 'STANDING', 'MOVING'],
      preferredEnvironments: ['A02', 'EXTERIOR'],
    },
    dialogueVariants: [
      {
        variantId: 'HINT_A02_V1',
        speakerTone: 'formal',
        lines: [
          'Intake logs are filed along the north evidence shelves and inside the Commander’s office.',
        ],
      },
      {
        variantId: 'HINT_A02_V2',
        speakerTone: 'observational',
        lines: [
          'If you need the precinct intake records, check the shelving alcove straight north of the main hall.',
        ],
      },
    ],
  },
  {
    hintId: 'HINT_A03_ASSAY_RECORD',
    canonicalInformation:
      'Material assay readings are logged inside Aenaos Labs’ Cleanroom Assay Lab and the central Compute Station.',
    context: 'A03 Aenaos Labs — Technical Records',
    preservesCanonicalEvidence: true,
    idempotentReward: true,
    deliveryCondition: {
      requiredAccessibleAnchor: true,
      allowedPositionTypes: ['SEATED', 'STANDING', 'MOVING'],
      preferredEnvironments: ['A03', 'A04'],
    },
    dialogueVariants: [
      {
        variantId: 'HINT_A03_V1',
        speakerTone: 'technical',
        lines: [
          'Sample assays are archived on the north-west cleanroom bench, and telemetry mirrors to the compute cluster.',
        ],
      },
      {
        variantId: 'HINT_A03_V2',
        speakerTone: 'casual',
        lines: [
          'Try the cleanroom bench on the left side of the lab—or ask around the central compute island.',
        ],
      },
    ],
  },
  {
    hintId: 'HINT_A04_LEDGER_ARCHIVE',
    canonicalInformation:
      'Administrative sign-offs are kept in the Director Suite and the North-East Records Archive at Aenaos Offices.',
    context: 'A04 Aenaos Offices — Administrative Audit',
    preservesCanonicalEvidence: true,
    idempotentReward: true,
    deliveryCondition: {
      requiredAccessibleAnchor: true,
      allowedPositionTypes: ['SEATED', 'STANDING'],
      preferredEnvironments: ['A04', 'A07'],
    },
    dialogueVariants: [
      {
        variantId: 'HINT_A04_V1',
        speakerTone: 'formal',
        lines: [
          'Signed ledgers are held on the Director’s desk and cross-indexed in the north-east archive room.',
        ],
      },
      {
        variantId: 'HINT_A04_V2',
        speakerTone: 'observational',
        lines: [
          'Everything administrative passes through the Director’s desk or the north-east archive shelving.',
        ],
      },
    ],
  },
  {
    hintId: 'HINT_A05_A06_CAMPUS_NOTES',
    canonicalInformation:
      'Public lecture remarks are documented on the Auditorium lectern, while theoretical references sit in the School of AI Library.',
    context: 'A05 Auditorium & A06 School of AI — Corroboration',
    preservesCanonicalEvidence: true,
    idempotentReward: true,
    deliveryCondition: {
      requiredAccessibleAnchor: true,
      allowedPositionTypes: ['SEATED', 'STANDING', 'MOVING'],
      preferredEnvironments: ['A05', 'A06', 'EXTERIOR'],
    },
    dialogueVariants: [
      {
        variantId: 'HINT_A05_A06_V1',
        speakerTone: 'formal',
        lines: [
          'The lecture transcript remains at the Auditorium lectern; supporting theses are shelved in the School of AI library.',
        ],
      },
      {
        variantId: 'HINT_A05_A06_V2',
        speakerTone: 'casual',
        lines: [
          'Check the stage lectern in the Auditorium, and don’t skip the archive room at the School of AI.',
        ],
      },
    ],
  },
  {
    hintId: 'HINT_A07_RECEIPT_TIMELINE',
    canonicalInformation:
      'Timestamped service receipts from the campus break period remain on the UNION Café espresso counter.',
    context: 'A07 UNION Café — Timeline Corroboration',
    preservesCanonicalEvidence: true,
    idempotentReward: true,
    deliveryCondition: {
      requiredAccessibleAnchor: true,
      allowedPositionTypes: ['SEATED', 'STANDING', 'MOVING'],
      preferredEnvironments: ['A07', 'EXTERIOR'],
    },
    dialogueVariants: [
      {
        variantId: 'HINT_A07_V1',
        speakerTone: 'casual',
        lines: [
          'The register tape and order slips are kept right on the espresso counter in the café.',
        ],
      },
      {
        variantId: 'HINT_A07_V2',
        speakerTone: 'observational',
        lines: [
          'If you need to verify when people were on break, inspect the receipt log on UNION Café’s bar.',
        ],
      },
    ],
  },
];

/** Records Hint ID delivery idempotently without duplicate progress/rewards. */
export function recordHintDelivered(
  deliveredHintIds: readonly string[],
  hintId: string,
): {nextDelivered: readonly string[]; newlyRecorded: boolean} {
  if (deliveredHintIds.includes(hintId)) {
    return {nextDelivered: deliveredHintIds, newlyRecorded: false};
  }
  return {
    nextDelivered: [...deliveredHintIds, hintId],
    newlyRecorded: true,
  };
}
