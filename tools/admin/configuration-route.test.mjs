import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function load(path, dependencies) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const result = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected import ${name}`);
    return dependencies[name];
  }, result, result.exports);
  return result.exports;
}
const configuration = await load('../../lib/genbookno/configuration.ts', {});
const client = await load('../../lib/genbookno/client.ts', { 'server-only': {} });
const valid = {
  entity: 'series', action: 'create', data: { bookId: '1', departmentId: 'D1', name: 'ชุดใหม่', prefix: 'มอ 001', yearMode: 'y', active: true },
  reason: 'เพิ่มชุดสำหรับงานใหม่', requestId: '00000000-0000-4000-8000-000000000001', expectedVersion: 0,
};
async function fixture({ session = { identity: { staffId: 'TRUSTED' } }, origin = true, result = {}, error } = {}) {
  const calls = [];
  const route = await load('../../app/api/admin/configuration/route.ts', {
    '@/lib/auth/server': {
      getSession: async () => session, isSameLocalOrigin: () => origin,
      json: (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Cookie' } }),
    },
    '@/lib/genbookno/configuration': configuration,
    '@/lib/genbookno/client': { ...client, genbookno: async (...args) => { calls.push(args); if (error) throw error; return result; } },
  });
  return {
    calls,
    get: query => route.GET(new Request(`https://example.test/api/admin/configuration?${query}`)),
    post: body => route.POST(new Request('https://example.test/api/admin/configuration', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })),
  };
}
test('configuration authenticates reads/writes and checks mutation origin', async () => {
  const f = await fixture({ session: null });
  assert.equal((await f.get('operation=list&entity=books')).status, 401);
  assert.equal((await f.post(valid)).status, 401);
  assert.deepEqual(f.calls, []);
  const foreign = await fixture({ origin: false });
  assert.equal((await foreign.post(valid)).status, 403);
  assert.deepEqual(foreign.calls, []);
});
test('configuration forwards trusted actor, preserves retry and disables caching', async () => {
  const result = { entity: 'series', id: '00003', action: 'create', changed: true, version: 1, requestId: valid.requestId };
  const f = await fixture({ result });
  const response = await f.post(valid);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), result);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('vary'), 'Cookie');
  await f.post(valid);
  assert.deepEqual(f.calls, [ ['configuration/change', 'TRUSTED', { input: valid }], ['configuration/change', 'TRUSTED', { input: valid }] ]);
});
test('configuration rejects forged authority and invalid mutation vocabularies', async () => {
  for (const body of [
    { ...valid, staffId: 'FORGED' }, { ...valid, role: 'admin' }, { ...valid, departmentId: 'D2' },
    { ...valid, entity: 'types' }, { ...valid, action: 'reset-counter' }, { ...valid, reason: null }, { ...valid, reason: 1 },
    { ...valid, reason: 'x'.repeat(501) }, { ...valid, requestId: 'bad' }, { ...valid, expectedVersion: -1 },
    { ...valid, expectedVersion: '0' }, { ...valid, expectedVersion: 0.5 }, { ...valid, expectedVersion: Number.MAX_SAFE_INTEGER },
    { ...valid, data: { ...valid.data, counter: 3 } }, { ...valid, data: { ...valid.data, active: 'true' } },
    { ...valid, data: { ...valid.data, prefix: 'no digits' } }, { ...valid, data: { ...valid.data, yearMode: '' } },
    { ...valid, data: { ...valid.data, bookId: '0' } }, { ...valid, id: '1' },
    { ...valid, action: 'delete', id: '1' }, { ...valid, action: 'update', id: '4294967296' },
    { ...valid, confirmGlobalUsage: 'true' },
  ]) {
    const f = await fixture();
    assert.equal((await f.post(body)).status, 400, JSON.stringify(body));
    assert.deepEqual(f.calls, []);
  }
  for (const body of ['{', 'null', '[]', JSON.stringify({ ...valid, reason: 'x'.repeat(17000) })]) {
    const f = await fixture(); assert.equal((await f.post(body)).status, 400); assert.deepEqual(f.calls, []);
  }
});
test('configuration preserves legacy unchanged fields for service validation and status-only updates', async () => {
  const f = await fixture();
  const legacy = { ...valid, action: 'update', id: '00001', data: { ...valid.data, prefix: '', yearMode: '', active: false } };
  assert.equal((await f.post(legacy)).status, 200);
  assert.deepEqual(f.calls[0], ['configuration/change', 'TRUSTED', { input: legacy }]);
});
test('configuration supports safe delete and requires complete data for updates', async () => {
  const f = await fixture();
  const deletion = { entity: 'books', action: 'delete', id: '1', reason: valid.reason, requestId: valid.requestId, expectedVersion: 2 };
  assert.equal((await f.post(deletion)).status, 200);
  assert.deepEqual(f.calls[0][2].input, deletion);
  const invalid = await fixture();
  assert.equal((await invalid.post({ ...deletion, action: 'update' })).status, 400);
});

test('configuration accepts reason-free create, update and delete for both entities and normalizes retries', async () => {
  for (const entity of ['books', 'series']) {
    for (const action of ['create', 'update', 'delete']) {
      const input = { entity, action, requestId: valid.requestId, expectedVersion: 0,
        ...(action !== 'create' ? { id: '1' } : {}),
        ...(action !== 'delete' ? { data: entity === 'series' ? valid.data : { name: 'หนังสือ', typeId: '1', departmentId: 'D1', alias: '', active: true } } : {}),
      };
      const f = await fixture();
      for (const body of [input, { ...input, reason: '' }, { ...input, reason: '  ' }]) assert.equal((await f.post(body)).status, 200);
      assert.equal(f.calls.length, 3);
      for (const call of f.calls) assert.deepEqual(call, ['configuration/change', 'TRUSTED', { input: { ...input, reason: '' } }]);
    }
  }
});
for (const [query, endpoint, body] of [
  ['operation=references', 'references', {}],
  ['operation=list&entity=books&q=example&page=2&pageSize=50&active=inactive', 'list', { entity: 'books', filters: { q: 'example', page: '2', pageSize: '50', active: 'inactive' } }],
  ['operation=list&entity=series&bookId=1', 'list', { entity: 'series', filters: { bookId: '1' } }],
  ['operation=detail&entity=series&id=00001', 'detail', { entity: 'series', id: '00001' }],
  ['operation=history&entity=books&id=1&page=1&pageSize=20', 'history', { entity: 'books', id: '1', filters: { page: '1', pageSize: '20' } }],
]) test(`configuration read ${endpoint} forwards strict scope`, async () => {
  const f = await fixture(); const response = await f.get(query);
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(f.calls, [[`configuration/${endpoint}`, 'TRUSTED', body]]);
});
test('configuration rejects unknown/duplicate query keys, unsupported scope and pagination', async () => {
  for (const query of ['', 'operation=references&entity=books', 'operation=list&entity=books&staffId=FORGED',
    'operation=list&entity=books&entity=series', 'operation=list&entity=books&page=0', 'operation=list&entity=books&pageSize=21',
    'operation=list&entity=books&bookId=1', 'operation=list&entity=series&active=yes', 'operation=detail&entity=books',
    'operation=detail&entity=books&id=0', 'operation=history&entity=series&id=1&q=hidden', 'operation=reset&entity=books']) {
    const f = await fixture(); assert.equal((await f.get(query)).status, 400, query); assert.deepEqual(f.calls, []);
  }
});
test('configuration preserves service denials/conflicts and sanitizes unexpected failures', async () => {
  for (const status of [400, 401, 403, 404, 409, 503]) {
    const f = await fixture({ error: new client.GenbooknoError(status, 'cannot proceed') });
    assert.equal((await f.post(valid)).status, status);
    assert.equal((await f.get('operation=list&entity=books')).status, status);
  }
  const f = await fixture({ error: new Error('PRIVATE SQL PASSWORD') });
  const response = await f.post(valid);
  assert.equal(response.status, 503); assert.doesNotMatch(await response.text(), /PRIVATE|SQL|PASSWORD/);
});
