export type ThingsCommand =
  'add' | 'add-project' | 'update' | 'update-project' | 'show' | 'search' | 'version' | 'json';

export type ParamValue = string | boolean | undefined;

export type ThingsParams = Record<string, ParamValue>;

/** Params that use newline-separated values in the URL. */
export const NEWLINE_LIST_PARAMS = new Set(['titles', 'checklist-items', 'to-dos']);

/** Params that use comma-separated values in the URL. */
export const COMMA_LIST_PARAMS = new Set(['tags', 'add-tags']);

/** ISO8601 date-time params validated before encoding. */
export const DATE_PARAMS = new Set(['creation-date', 'completion-date']);

/** Boolean params encoded as "true" / "false" strings. */
export const BOOLEAN_PARAMS = new Set(['completed', 'canceled', 'reveal']);
