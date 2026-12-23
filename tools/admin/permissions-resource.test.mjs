import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../app/workspace/admin/permissions-resource.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
});

test('admin reads do not restart on window focus but can be retried explicitly', () => {
  const window = new EventTarget();
  window.setTimeout = setTimeout;
  window.clearTimeout = clearTimeout;
  let revisionUpdates = 0;
  const cleanups = [];
  const hooks = {
    useState: initial => [initial, () => { if (typeof initial === 'number') revisionUpdates++; }],
    useEffect: effect => { cleanups.push(effect()); },
    useCallback: callback => callback,
  };
  const loaded = { exports: {} };
  const fetch = () => new Promise(() => {});
  new Function('require', 'module', 'exports', 'window', 'fetch', outputText)(name => name === 'react' ? hooks : {}, loaded, loaded.exports, window, fetch);
  try {
    const result = loaded.exports.usePermissionResource('/api/admin/configuration', () => {});
    assert.equal(result.pending, true);
    window.dispatchEvent(new Event('focus'));
    assert.equal(revisionUpdates, 0);
    result.retry();
    assert.equal(revisionUpdates, 1);
  } finally { for (const cleanup of cleanups) cleanup?.(); }
});
