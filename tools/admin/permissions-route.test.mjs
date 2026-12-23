import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function loadModule(relativePath, dependencies) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports);
  return loaded.exports;
}

const client = await loadModule('../../lib/genbookno/client.ts', { 'server-only': {} });
const query = await loadModule('../../lib/genbookno/permissions.ts', {});
const identity = { staffId: 'TRUSTED-STAFF' };
const cases = [
  { endpoint: 'history', query: 'seriesId=00157&kind=users&page=2&pageSize=50', result: { series: { id: '00157' }, kind: 'users', events: [], total: 0, page: 2, pageSize: 50 }, args: [{ seriesId: '00157', kind: 'users', filters: { page: '2', pageSize: '50' } }] },
  { endpoint: 'access', query: '', result: { canAccess: true, administrator: false }, args: [] },
  { endpoint: 'series', query: 'q=%20PREFIX%20&page=2&pageSize=50', result: { series: [], total: 0, page: 2, pageSize: 50, administrator: false }, args: [{ filters: { q: 'PREFIX', page: '2', pageSize: '50' } }] },
  { endpoint: 'members', query: 'seriesId=00157&kind=users&q=STAFF&page=1&pageSize=20', result: { series: { id: '00157' }, kind: 'users', members: [], total: 0, page: 1, pageSize: 20 }, args: [{ seriesId: '00157', kind: 'users', filters: { q: 'STAFF', page: '1', pageSize: '20' } }] },
];

async function fixture(endpoint, { session = { identity }, result, upstreamError } = {}) {
  const calls = [];
  const auth = {
    getSession: async () => session,
    json: (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Cookie' } }),
  };
  const route = await loadModule(`../../app/api/admin/${endpoint}/route.ts`, {
    '@/lib/auth/server': auth,
    '@/lib/genbookno/permissions': query,
    '@/lib/genbookno/client': {
      ...client,
      genbookno: async (...args) => {
        calls.push(args);
        if (upstreamError) throw upstreamError;
        return result;
      },
    },
  });
  return { calls, get: search => route.GET(new Request(`https://example.test/api/admin/${endpoint}?${search}`)) };
}

for (const c of cases) {
  test(`${c.endpoint}: requires a session and prevents cached authentication responses`, async () => {
    const f = await fixture(c.endpoint, { session: null });
    const response = await f.get(c.query);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('vary'), 'Cookie');
    assert.deepEqual(f.calls, []);
  });

  test(`${c.endpoint}: forwards the trusted session and documented filters only`, async () => {
    const f = await fixture(c.endpoint, { result: c.result });
    const response = await f.get(c.query);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), c.result);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('vary'), 'Cookie');
    assert.deepEqual(f.calls, [[`permissions/${c.endpoint}`, identity.staffId, ...c.args]]);
  });

  test(`${c.endpoint}: refuses browser-supplied identity, role and unknown fields`, async () => {
    for (const extra of ['staffId=ATTACKER', 'role=admin', 'departmentId=D1', 'unexpected=1']) {
      const f = await fixture(c.endpoint);
      const response = await f.get(`${c.query}&${extra}`);
      assert.equal(response.status, 400);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(f.calls, []);
    }
  });

  test(`${c.endpoint}: propagates current service denial and hides internal failures`, async () => {
    for (const status of [401, 403, 429, 503]) {
      const f = await fixture(c.endpoint, { upstreamError: new client.GenbooknoError(status, 'ไม่มีสิทธิ์หรือบริการยังไม่พร้อม') });
      const response = await f.get(c.query);
      assert.equal(response.status, status);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('vary'), 'Cookie');
      assert.deepEqual(await response.json(), { error: 'ไม่มีสิทธิ์หรือบริการยังไม่พร้อม' });
    }
    const failed = await fixture(c.endpoint, { upstreamError: new Error('database secret=DO-NOT-EXPOSE') });
    const response = await failed.get(c.query);
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /DO-NOT-EXPOSE|database/);
  });
}

test('series and members: reject duplicate and out-of-bounds filters before forwarding', async () => {
  for (const endpoint of ['series', 'members']) {
    const base = endpoint === 'members' ? 'seriesId=00157&kind=managers&' : '';
    for (const invalid of ['q=a&q=b', 'page=0', 'page=-1', 'page=10001', 'page=1&page=2', 'pageSize=500', `q=${'x'.repeat(101)}`]) {
      const f = await fixture(endpoint);
      assert.equal((await f.get(base + invalid)).status, 400, `${endpoint}: ${invalid.slice(0, 30)}`);
      assert.deepEqual(f.calls, []);
    }
  }
});

test('members: requires one valid series and membership kind', async () => {
  for (const invalid of ['', 'seriesId=00157', 'seriesId=00157&kind=admin', 'seriesId=abc&kind=users', 'seriesId=00157&seriesId=00158&kind=users', 'seriesId=00157&kind=users&kind=managers']) {
    const f = await fixture('members');
    assert.equal((await f.get(invalid)).status, 400);
    assert.deepEqual(f.calls, []);
  }
});

test('history: rejects malformed scope, repeated fields and unsupported filters', async () => {
  for (const invalid of ['', 'seriesId=00157', 'seriesId=00157&kind=admin', 'seriesId=abc&kind=users',
    'seriesId=0&kind=users', 'seriesId=4294967296&kind=users',
    'seriesId=00157&seriesId=00158&kind=users', 'seriesId=00157&kind=users&kind=managers',
    ...['q=staff', 'page=0', 'page=10001', 'pageSize=500', 'page=1&page=2', 'personId=', 'personId=bad%25', 'personId=A&personId=B',
      'from=2026-02-30', 'to=2025-02-29', 'from=2026-13-01', 'from=2026-12-02&to=2026-12-01', 'from=2026-1-01', 'from=0999-01-01', 'to=bad'].map(extra => `seriesId=00157&kind=users&${extra}`)]) {
    const f = await fixture('history');
    assert.equal((await f.get(invalid)).status, 400, invalid);
    assert.deepEqual(f.calls, []);
  }
});

test('history: forwards exact person and Bangkok business date bounds with pagination', async () => {
  const f = await fixture('history', { result: { events: [] } });
  const response = await f.get('seriesId=00157&kind=users&personId=STAFF_1&from=2024-02-29&to=2026-12-01&page=2&pageSize=100');
  assert.equal(response.status, 200);
  assert.deepEqual(f.calls, [['permissions/history', identity.staffId, { seriesId: '00157', kind: 'users', filters: {
    personId: 'STAFF_1', from: '2024-02-29', to: '2026-12-01', page: '2', pageSize: '100',
  } }]]);
});

test('history: preserves recorded no-op, before/after and precise event identity', async () => {
  const event = { id: '9007199254740993', actor: { staffId: 'A', displayName: 'ผู้ดูแล', departmentName: 'D' },
    target: { staffId: 'T', displayName: 'บุคลากร', departmentName: 'D' }, action: 'grant', reason: 'ตรวจสิทธิ์เดิม',
    before: true, after: true, changed: false, createdAt: '2026-12-01T03:00:00.000Z' };
  const result = { series: { id: '00157' }, kind: 'managers', events: [event], total: 1, page: 1, pageSize: 20 };
  const f = await fixture('history', { result });
  assert.deepEqual(await (await f.get('seriesId=00157&kind=managers')).json(), result);
});

test('access: reports an authenticated ordinary user as having no management access', async () => {
  const f = await fixture('access', { result: { canAccess: false, administrator: false } });
  const response = await f.get('');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { canAccess: false, administrator: false });
});

test('access: checks the service on each request instead of retaining previous authority', async () => {
  const result = { canAccess: true, administrator: false };
  const f = await fixture('access', { result });
  assert.equal((await (await f.get('')).json()).canAccess, true);
  result.canAccess = false;
  assert.equal((await (await f.get('')).json()).canAccess, false);
  assert.equal(f.calls.length, 2);
});
