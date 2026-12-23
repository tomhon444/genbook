import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../app/api/search/route.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function fixture(session = { identity: { staffId: 'TRUSTED-STAFF' } }) {
  const calls = [];
  const result = { documents: [], total: 0, page: 1, pageSize: 20, hasMore: false, types: [], years: [] };
  const dependencies = {
    '@/lib/auth/server': {
      getSession: async () => session,
      json: (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Cookie' } }),
    },
    '@/lib/genbookno/client': {
      genbookno: async (...args) => { calls.push(args); return result; },
      failure: () => Response.json({ error: 'service failure' }, { status: 503 }),
    },
  };
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports);
  return { calls, result, get: query => loaded.exports.GET(new Request(`https://example.test/api/search?${query}`)) };
}

test('faculty search requires a session before contacting the service', async () => {
  const f = fixture(null);
  assert.equal((await f.get('scope=faculty')).status, 401);
  assert.deepEqual(f.calls, []);
});

test('faculty search forwards scope and filters with the trusted session identity', async () => {
  const f = fixture();
  const response = await f.get('scope=faculty&q=meeting&year=2569&page=2&pageSize=50&sort=number&direction=asc');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('vary'), 'Cookie');
  assert.deepEqual(await response.json(), f.result);
  assert.deepEqual(f.calls, [['search', 'TRUSTED-STAFF', { filters: { scope: 'faculty', q: 'meeting', year: '2569', page: '2', pageSize: '50', sort: 'number', direction: 'asc' } }]]);
});

test('duplicated faculty scope is rejected before contacting the service', async () => {
  const f = fixture();
  assert.equal((await f.get('scope=faculty&scope=mine')).status, 400);
  assert.deepEqual(f.calls, []);
});
