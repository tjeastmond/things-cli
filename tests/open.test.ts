import { describe, expect, test } from 'bun:test';
import { buildOpenCommand } from '../src/things/open.ts';

describe('buildOpenCommand', () => {
  const url = 'things:///add?title=Buy%20milk';

  test('uses open -g for background dispatch (default)', () => {
    expect(buildOpenCommand(url, {})).toEqual(['open', '-g', url]);
  });

  test('uses open -g when background is explicitly true', () => {
    expect(buildOpenCommand(url, { background: true })).toEqual(['open', '-g', url]);
  });

  test('uses plain open when background is false', () => {
    expect(buildOpenCommand(url, { background: false })).toEqual(['open', url]);
  });
});
