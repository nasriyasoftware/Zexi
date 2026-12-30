import type { EnvelopeKind, EnvelopeTokenizationResult } from "./types";

/**
 * Envelope kinds whose bodies require deferred token injection.
 *
 * These kinds contain data that the renderer inserts into the token stream
 * after the envelope structure has been tokenized. Fully materialized kinds
 * such as `bigint`, `undefined`, and `hole` are tokenized immediately and
 * do not belong in this list.
 *
 * The literal tuple also supplies the deferred-kind union used by
 * {@link EnvelopeTokenizationResult}.
 */
export const DEFERRED_BODY_ENVELOPES_VALUES = [
    'set',
    'map',
    'error'
] as const;

/**
 * Lookup set for envelope kinds that require deferred body injection.
 *
 * Used during tokenization and layout resolution to identify envelopes whose
 * bodies are completed by the renderer.
 */
export const DEFERRED_BODY_ENVELOPES = new Set<EnvelopeKind>(DEFERRED_BODY_ENVELOPES_VALUES);
