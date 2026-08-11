import type { ThingsCommand, ThingsParams } from './types.ts';
import { BOOLEAN_PARAMS, COMMA_LIST_PARAMS, DATE_PARAMS, NEWLINE_LIST_PARAMS } from './types.ts';
import { validateDateParam } from './dates.ts';

function encodeParamValue(key: string, value: string | boolean): string {
  const str = typeof value === 'boolean' ? (value ? 'true' : 'false') : value;

  if (NEWLINE_LIST_PARAMS.has(key)) {
    return encodeURIComponent(str).replace(/%0A/gi, '%0a');
  }

  return encodeURIComponent(str);
}

export function buildThingsUrl(command: ThingsCommand | 'json', params: ThingsParams): string {
  const queryParts: string[] = [];

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }

    if (typeof value === 'string' && DATE_PARAMS.has(key)) {
      const dateError = validateDateParam(key, value);
      if (dateError) {
        throw new Error(dateError);
      }
    }

    if (value === '') {
      queryParts.push(`${encodeURIComponent(key)}=`);
      continue;
    }

    queryParts.push(`${encodeURIComponent(key)}=${encodeParamValue(key, value)}`);
  }

  const query = queryParts.join('&');
  return query.length > 0 ? `things:///${command}?${query}` : `things:///${command}`;
}

export function buildJsonUrl(jsonData: string): string {
  const minified = JSON.stringify(JSON.parse(jsonData));
  return buildThingsUrl('json', { data: minified });
}

export function buildJsonImportUrl(data: unknown, options: { reveal?: boolean; authToken?: string } = {}): string {
  const params: ThingsParams = { data: JSON.stringify(data) };
  if (options.reveal === true) {
    params.reveal = true;
  }
  if (options.authToken) {
    params['auth-token'] = options.authToken;
  }
  return buildThingsUrl('json', params);
}

export function validateParams(params: ThingsParams): string | null {
  for (const [key, value] of Object.entries(params)) {
    if (typeof value !== 'string') {
      continue;
    }
    if (DATE_PARAMS.has(key)) {
      const error = validateDateParam(key, value);
      if (error) {
        return error;
      }
    }
  }
  return null;
}

export function parseBooleanParam(value: string): boolean | null {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return null;
}

export { BOOLEAN_PARAMS, COMMA_LIST_PARAMS, DATE_PARAMS, NEWLINE_LIST_PARAMS };
