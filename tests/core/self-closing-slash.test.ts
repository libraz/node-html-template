/**
 * Self-closing slash
 *
 * One slash before the closing `>` is the tag terminator and is dropped. Any
 * slash before it belongs to the unquoted value, as in Perl, where a name may
 * contain `/`.
 */

import { describe, expect, it } from 'vitest';
import { compile } from '../../src/index.js';

describe('self-closing slash', () => {
  it('drops a single slash glued to an unquoted name', () => {
    expect(compile('[<TMPL_VAR NAME=foo/>]').shape.names).toEqual(['foo']);
  });

  it('keeps every slash before the terminator in the name', () => {
    const template = compile('[<TMPL_VAR NAME=foo//>]');

    expect(template.shape.names).toEqual(['foo/']);
    expect(template.render({ 'foo/': 'V' })).toBe('[V]');
  });
});
