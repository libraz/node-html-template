/**
 * ESCAPE value lookup
 *
 * Only Perl's ESCAPE spellings resolve; a value that happens to match an
 * inherited object property is as invalid as any other unknown word.
 */

import { describe, expect, it } from 'vitest';
import { compile } from '../../src/index.js';

const INHERITED = ['constructor', 'toString', 'valueOf', 'hasOwnProperty'];

describe('ESCAPE values', () => {
  it.each(INHERITED)('rejects ESCAPE=%s in a tag', (value) => {
    expect(() => compile(`<TMPL_VAR x ESCAPE=${value}>`)).toThrow(`invalid ESCAPE value '${value}'`);
  });

  it.each(INHERITED)('rejects defaultEscape %s', (value) => {
    expect(() => compile('<TMPL_VAR x>', { defaultEscape: value as never })).toThrow('Invalid defaultEscape');
  });
});
