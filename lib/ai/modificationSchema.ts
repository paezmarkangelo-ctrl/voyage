/**
 * The JSON Schema handed to Gemini via `responseJsonSchema` for a
 * modification request — see `modifyItinerary.ts`. Mirrors the flat-shape
 * approach `itinerarySchema.ts` already proved works within Gemini's
 * supported schema subset: every operation type shares one object shape with
 * every field optional, and `validateModificationPlan.ts` — not the schema —
 * enforces which fields a given `type` actually requires. A schema-constrained
 * response proves the shape is right, not that the ids are real or the plan
 * is sensible; the hand-written validator still runs on every response.
 */
export const MODIFICATION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    scope: {
      type: 'object',
      description: 'Which day numbers this request concerns. Include every day any operation touches.',
      properties: {
        days: { type: 'array', items: { type: 'integer', minimum: 1 } },
      },
      required: ['days'],
      additionalProperties: false,
    },
    operations: {
      type: 'array',
      description:
        'The concrete changes to make, using catalogue ids only. Leave empty if the request is purely a constraint (timing/budget) or is unsupported.',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['add_activity', 'remove_activity', 'replace_activity', 'move_activity'],
          },
          day: {
            type: 'integer',
            description: 'Required for add_activity, remove_activity, and replace_activity.',
            minimum: 1,
          },
          activityId: {
            type: 'string',
            description: 'Required for add_activity, remove_activity, and move_activity.',
          },
          removeActivityId: { type: 'string', description: 'Required for replace_activity.' },
          addActivityId: { type: 'string', description: 'Required for replace_activity.' },
          fromDay: { type: 'integer', description: 'Required for move_activity.', minimum: 1 },
          toDay: { type: 'integer', description: 'Required for move_activity.', minimum: 1 },
        },
        required: ['type'],
        additionalProperties: false,
      },
    },
    constraints: {
      type: 'object',
      description: 'Mechanical, whole-scope constraints. Omit any field not requested.',
      properties: {
        notBeforeClock: {
          type: 'string',
          description: '24h "HH:MM". No activity in scope should start earlier than this.',
        },
        notAfterClock: {
          type: 'string',
          description: '24h "HH:MM". No activity in scope should still be running after this.',
        },
        budget: {
          type: 'integer',
          description: 'A new per-person PHP budget target, only when the traveller stated one.',
        },
      },
      additionalProperties: false,
    },
    unsupported: {
      type: 'string',
      description:
        'Set only when the request cannot be safely interpreted or satisfied from the supplied catalogue — e.g. it names something Voyage has no data for, or is too vague to act on. A short reason. Leave operations and constraints empty when this is set.',
    },
  },
  required: ['operations'],
  additionalProperties: false,
} as const
