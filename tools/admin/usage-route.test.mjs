import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function load(relativePath, dependencies) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const result = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected import ${name}`);
    return dependencies[name];
  }, result, result.exports);
  return result.exports;
}
const client = await load('../../lib/genbookno/client.ts', { 'server-only': {} });
const permissions = await load('../../lib/genbookno/permissions.ts', {});
const valid = { seriesId: '00157', targetStaffId: 'STAFF-1', action: 'grant', reason: 'Cross department access', requestId: '00000000-0000-4000-8000-000000000001', expectedVersion: 0 };

async function fixture(endpoint, { session = { identity: { staffId: 'CURRENT-MANAGER' } }, origin = true, result = {}, error } = {}) {
  const calls = [];
  const routes = await load(`../../app/api/admin/${endpoint}/route.ts`, {
    '@/lib/auth/server': {
      getSession: async () => session, isSameLocalOrigin: () => origin,
      json: (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Cookie' } }),
    },
    '@/lib/genbookno/permissions': permissions,
    '@/lib/genbookno/client': { ...client, genbookno: async (...args) => { calls.push(args); if (error) throw error; return result; } },
  });
  return { calls,
    get: query => routes.GET(new Request(`https://example.test/api/admin/${endpoint}?${query}`)),
    post: input => routes.POST(new Request(`https://example.test/api/admin/${endpoint}`, { method: 'POST', body: typeof input === 'string' ? input : JSON.stringify(input) })),
  };
}

test('usage writes require same origin and session, reject forged authority and malformed inputs', async () => {
  for (const [options, status] of [[{ origin: false }, 403], [{ session: null }, 401]]) {
    const f = await fixture('usage', options);
    assert.equal((await f.post(valid)).status, status);
    assert.deepEqual(f.calls, []);
  }
  for (const input of [
    { ...valid, staffId: 'FORGED' }, { ...valid, role: 'admin' }, { ...valid, departmentId: 'D1' },
    { ...valid, action: 'appoint-admin' }, { ...valid, seriesId: '0' }, { ...valid, seriesId: '4294967296' },
    { ...valid, targetStaffId: 'x'.repeat(21) }, { ...valid, reason: null }, { ...valid, reason: 1 }, { ...valid, reason: 'x'.repeat(501) },
    { ...valid, requestId: 'bad' }, { ...valid, expectedVersion: -1 }, { ...valid, expectedVersion: '0' },
    { ...valid, expectedVersion: Number.MAX_SAFE_INTEGER }, '{', '[]', 'null', JSON.stringify({ ...valid, reason: 'x'.repeat(17000) }),
  ]) {
    const f = await fixture('usage');
    assert.equal((await f.post(input)).status, 400);
    assert.deepEqual(f.calls, []);
  }
});

test('usage forwarding trusts session actor, preserves exact retries and global eligibility outcome', async () => {
  const result = { ...valid, changed: true, version: 1, globalUsage: true };
  const f = await fixture('usage', { result });
  const response = await f.post(valid);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), result);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('vary'), 'Cookie');
  await f.post(valid);
  assert.deepEqual(f.calls, Array(2).fill(['permissions/usage/change', 'CURRENT-MANAGER', { input: valid }]));
});

test('usage changes accept omitted and empty reasons with the same normalized retry payload', async () => {
  const { reason, ...withoutReason } = valid;
  assert.ok(reason);
  const f = await fixture('usage');
  for (const input of [withoutReason, { ...withoutReason, reason: '' }, { ...withoutReason, reason: '  ' }]) {
    assert.equal((await f.post(input)).status, 200);
  }
  assert.equal(f.calls.length, 3);
  for (const call of f.calls) assert.deepEqual(call, ['permissions/usage/change', 'CURRENT-MANAGER', { input: { ...withoutReason, reason: '' } }]);
});

test('usage forwards service authorization/conflict/readiness errors and sanitizes unexpected failure', async () => {
  for (const endpoint of ['usage', 'usage-state', 'usage-staff']) {
    for (const status of [401, 403, 409, 429, 503]) {
      const f = await fixture(endpoint, { error: new client.GenbooknoError(status, 'ไม่สามารถดำเนินการได้') });
      const r = endpoint === 'usage' ? await f.post(valid) : await f.get(endpoint === 'usage-state' ? 'seriesId=00157' : 'seriesId=00157&q=STAFF');
      assert.equal(r.status, status);
      assert.equal(r.headers.get('cache-control'), 'no-store');
    }
  }
  const f = await fixture('usage', { error: new Error('SQL PRIVATE-CREDENTIAL') });
  const r = await f.post(valid);
  assert.equal(r.status, 503);
  assert.doesNotMatch(await r.text(), /SQL|PRIVATE-CREDENTIAL/);
});

for (const [endpoint, query, path, body] of [
  ['usage-state', 'seriesId=00157', 'permissions/usage/state', { seriesId: '00157' }],
  ['usage-staff', 'seriesId=00157&q=STAFF', 'permissions/usage/staff', { seriesId: '00157', q: 'STAFF' }],
]) {
  test(`${endpoint}: scopes request to series, authenticates, rejects extra/duplicate parameters`, async () => {
    const missing = await fixture(endpoint, { session: null });
    assert.equal((await missing.get(query)).status, 401);
    assert.deepEqual(missing.calls, []);
    const f = await fixture(endpoint, { result: { ready: false } });
    const r = await f.get(query);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.headers.get('vary'), 'Cookie');
    assert.deepEqual(f.calls, [[path, 'CURRENT-MANAGER', body]]);
    for (const invalid of ['', 'seriesId=0', 'seriesId=4294967296', `${query}&staffId=FORGED`, `${query}&role=admin`, `${query}&seriesId=2`, `${query}&unexpected=1`, ...(endpoint === 'usage-staff' ? ['q=STAFF', 'seriesId=1&q=a', `${query}&q=OTHER`, `seriesId=1&q=${'x'.repeat(101)}`] : [])]) {
      const rejected = await fixture(endpoint);
      assert.equal((await rejected.get(invalid)).status, 400);
      assert.deepEqual(rejected.calls, []);
    }
  });
}
