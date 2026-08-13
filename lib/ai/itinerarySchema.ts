/**
 * The JSON Schema handed to Gemini via `responseJsonSchema` — see
 * `generateAIItinerary.ts`, where it is paired with
 * `responseMimeType: 'application/json'` to force a structured response. This
 * is the entire surface the model can write through. It cannot return prose,
 * markdown, or a free-form object; the schema only has room for a day number
 * and a list of strings.
 *
 * A schema-constrained response proves the *shape* is right, not that the
 * *ids* are real or the *plan* makes sense — the hand-written checks in
 * `validateAIPlan.ts` still run on every response regardless.
 *
 * Gemini's `responseJsonSchema` supports a specific subset of JSON Schema
 * (see the SDK's own doc comment on `GenerateContentConfig.responseJsonSchema`
 * in `@google/genai`): `type`, `properties`, `required`, `items`,
 * `additionalProperties`, `minimum`, `description`, among others — everything
 * this schema uses.
 */
export const AI_PLAN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    days: {
      type: 'array',
      description: 'One entry per day of the trip, in order, day 1 first.',
      items: {
        type: 'object',
        properties: {
          day: {
            type: 'integer',
            description: '1-indexed day number.',
            minimum: 1,
          },
          activityIds: {
            type: 'array',
            description:
              'Catalogue ids chosen for this day, from the supplied list only. Order roughly by intended sequence, but the server does the actual scheduling.',
            items: { type: 'string' },
          },
        },
        required: ['day', 'activityIds'],
        additionalProperties: false,
      },
    },
  },
  required: ['days'],
  additionalProperties: false,
} as const
