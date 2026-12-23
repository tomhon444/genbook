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
const valid = { seriesId: '00157', targetStaffId: 'STAFF-1', action: 'grant', reason: 'Assigned responsibility', requestId: '00000000-0000-4000-8000-000000000001', expectedVersion: 0 };

async function fixture(endpoint, { session = { identity: { staffId: 'TRUSTED-ACTOR' } }, origin = true, result = {}, error } = {}) {
  const calls = [];
  const routes = await load(`../../app/api/admin/${endpoint}/route.ts`, {
    '@/lib/auth/server': {
      getSession: async () => session,
      isSameLocalOrigin: () => origin,
      json: (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Cookie' } }),
    },
    '@/lib/genbookno/permissions': permissions,
    '@/lib/genbookno/client': { ...client, genbookno: async (...args) => { calls.push(args); if (error) throw error; return result; } },
  });
  return {
    calls,
    get: query => routes.GET(new Request(`https://example.test/api/admin/${endpoint}?${query}`)),
    post: input => routes.POST(new Request(`https://example.test/api/admin/${endpoint}`, { method: 'POST', body: typeof input === 'string' ? input : JSON.stringify(input) })),
  };
}

test('manager changes require same-origin requests and verified sessions before service calls', async () => {
  for (const [options, status] of [[{ origin: false }, 403], [{ session: null }, 401]]) {
    const f = await fixture('managers', options);
    const response = await f.post(valid);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(f.calls, []);
  }
});

test('manager changes forward only strict input and the server session actor', async () => {
  const result = { seriesId: '00157', targetStaffId: 'STAFF-1', action: 'grant', changed: true, requestId: valid.requestId, version: 1 };
  const f = await fixture('managers', { result });
  const response = await f.post(valid);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), result);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('vary'), 'Cookie');
  assert.deepEqual(f.calls, [['permissions/managers/change', 'TRUSTED-ACTOR', { input: valid }]]);
});

test('manager changes reject forged identity, additional fields and invalid mutation data', async () => {
  const invalid = [
    { ...valid, staffId: 'ATTACKER' }, { ...valid, role: 'admin' }, { ...valid, departmentId: 'D1' },
    { ...valid, action: 'appoint-admin' }, { ...valid, seriesId: 'invalid' }, { ...valid, targetStaffId: 'x'.repeat(21) },
    { ...valid, reason: null }, { ...valid, reason: 1 }, { ...valid, reason: 'x'.repeat(501) }, { ...valid, requestId: 'not-a-uuid' },
    { ...valid, expectedVersion: -1 }, { ...valid, expectedVersion: '0' }, { ...valid, expectedVersion: 0.5 },
    { ...valid, expectedVersion: Number.MAX_SAFE_INTEGER + 1 }, { ...valid, targetStaffId: null },
    { ...valid, expectedVersion: Number.MAX_SAFE_INTEGER }, { ...valid, seriesId: '0' }, { ...valid, seriesId: '4294967296' },
  ];
  for (const input of invalid) {
    const f = await fixture('managers');
    assert.equal((await f.post(input)).status, 400);
    assert.deepEqual(f.calls, []);
  }
  for (const input of ['{', '[]', 'null', 'true', JSON.stringify({ ...valid, reason: 'x'.repeat(17000) })]) {
    const f = await fixture('managers');
    assert.equal((await f.post(input)).status, 400);
    assert.deepEqual(f.calls, []);
  }
});

test('manager changes preserve conflict and authorization responses without leaking internal errors', async () => {
  for (const status of [401, 403, 409, 429, 503]) {
    const f = await fixture('managers', { error: new client.GenbooknoError(status, 'Request cannot proceed') });
    const response = await f.post(valid);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  const f = await fixture('managers', { error: new Error('SQL secret DO-NOT-EXPOSE') });
  const response = await f.post(valid);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /DO-NOT-EXPOSE|SQL/);
});

test('manager retry forwarding preserves the original request ID, version and payload', async () => {
  const f = await fixture('managers', { result: { changed: true, version: 1 } });
  await f.post(valid);
  await f.post(valid);
  assert.deepEqual(f.calls[0], f.calls[1]);
});

test('manager changes accept omitted and empty reasons with the same normalized retry payload', async () => {
  const { reason, ...withoutReason } = valid;
  assert.ok(reason);
  const f = await fixture('managers');
  for (const input of [withoutReason, { ...withoutReason, reason: '' }, { ...withoutReason, reason: '  ' }]) {
    assert.equal((await f.post(input)).status, 200);
  }
  assert.equal(f.calls.length, 3);
  for (const call of f.calls) assert.deepEqual(call, ['permissions/managers/change', 'TRUSTED-ACTOR', { input: { ...withoutReason, reason: '' } }]);
});

for (const [endpoint, query, servicePath, body] of [
  ['manager-state', 'seriesId=00157', 'permissions/managers/state', { seriesId: '00157' }],
  ['staff', 'seriesId=00157&q=STAFF', 'permissions/staff', { seriesId: '00157', q: 'STAFF' }],
]) {
  test(`${endpoint}: authenticates, forwards validated fields and disables caching`, async () => {
    const unauthenticated = await fixture(endpoint, { session: null });
    assert.equal((await unauthenticated.get(query)).status, 401);
    assert.deepEqual(unauthenticated.calls, []);
    const f = await fixture(endpoint, { result: { ready: false } });
    const response = await f.get(query);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('vary'), 'Cookie');
    assert.deepEqual(f.calls, [[servicePath, 'TRUSTED-ACTOR', body]]);
  });

  test(`${endpoint}: refuses duplicate and extra identity fields`, async () => {
    for (const suffix of ['&staffId=ATTACKER', '&role=admin', `&${query}`, '&unexpected=1']) {
      const f = await fixture(endpoint);
      assert.equal((await f.get(query + suffix)).status, 400);
      assert.deepEqual(f.calls, []);
    }
  });
}

test('state and staff queries reject missing, malformed or overly broad inputs', async () => {
  for (const [endpoint, values] of [['manager-state', ['', 'seriesId=nope', 'seriesId=0', 'seriesId=4294967296']], ['staff', ['', 'q=STAFF', 'seriesId=0&q=STAFF', 'seriesId=4294967296&q=STAFF', 'seriesId=1&q=a', `seriesId=1&q=${'x'.repeat(101)}`]]]) {
    for (const value of values) {
      const f = await fixture(endpoint);
      assert.equal((await f.get(value)).status, 400);
      assert.deepEqual(f.calls, []);
    }
  }
});
