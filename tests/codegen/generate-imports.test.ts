/**
 * Runtime type imports in a generated module
 *
 * The import line names exactly the runtime types some property uses. An
 * interface or parameter that merely contains such a name must not pull the
 * type in: an unused import fails a consumer compiling with noUnusedLocals.
 */

import { describe, expect, it } from 'vitest';
import { generateModule } from '../../src/codegen/index.js';

describe('generateModule imports', () => {
  it('imports nothing for an interface named after a runtime type', () => {
    const output = generateModule([{ name: 'RowSourceData', source: '<TMPL_IF x>y</TMPL_IF>' }]);

    expect(output).not.toContain('import type');
  });

  it('imports nothing for a condition-only parameter named after a runtime type', () => {
    const output = generateModule([{ name: 'Page', source: '<TMPL_IF ScalarSource>y</TMPL_IF>' }]);

    expect(output).not.toContain('import type');
  });

  it('imports each runtime type a property uses', () => {
    const output = generateModule([
      { name: 'Page', source: '<TMPL_VAR title><TMPL_LOOP items><TMPL_VAR v></TMPL_LOOP>' }
    ]);

    expect(output).toContain("import type { RowSource, ScalarSource } from '@libraz/html-template';");
  });
});
