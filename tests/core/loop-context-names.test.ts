/**
 * Loop context variable names
 *
 * The runtime sets these per iteration and the type generator leaves them out
 * of row types, both from one list; every name on it must really be set.
 */

import { describe, expect, it } from 'vitest';
import { compile } from '../../src/index.js';
import { LOOP_CONTEXT_VARS } from '../../src/runtime/RenderState.js';

describe('LOOP_CONTEXT_VARS', () => {
  it.each(LOOP_CONTEXT_VARS)('%s is set on every iteration', (name) => {
    const template = compile(`<TMPL_LOOP NAME="items">[<TMPL_VAR NAME="${name}" DEFAULT="unset">]</TMPL_LOOP>`);
    const output = template.render({ items: [{}, {}, {}] }, { loopContextVars: true });

    expect(output).not.toContain('unset');
  });
});
