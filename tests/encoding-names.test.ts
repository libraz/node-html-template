/**
 * Encoding name lookup
 *
 * Alias lookup must only see the aliases themselves: a name that happens to
 * match an inherited object property is still an unknown encoding.
 */

import { describe, expect, it } from 'vitest';
import { normalizeEncodingName } from '../src/utils/encoding.js';

describe('normalizeEncodingName', () => {
  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])('rejects %s', (name) => {
    expect(() => normalizeEncodingName(name)).toThrow(`Unsupported template encoding '${name}'`);
  });
});
