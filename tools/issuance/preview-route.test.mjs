import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
async function loadModule(relativePath, dependencies) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    name => Object.hasOwn(dependencies, name) ? dependencies[name] : require(name),
    loaded,
    loaded.exports,
  );
  return loaded.exports;
}

const client = await loadModule('../../lib/genbookno/client.ts', { 'server-only': {} });
const identity = { staffId: 'TRUSTED-STAFF' };
const number = { number: 'TEST/0042', numberYear: 2569, mainNumber: 42, subNumber: 0, documentDate: '2026-11-26', seriesId: '00157', advisory: true };

async function fixture({ origin = true, session = { identity }, upstreamError } = {}) {
  const calls = [];
  const auth = {
    isSameLocalOrigin: () => origin,
    getSession: async () => session,
    json: (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Cookie' } }),
  };
  const route = await loadModule('../../app/api/issuance/preview/route.ts', {
    '@/lib/auth/server': auth,
    '@/lib/genbookno/client': {
      ...client,
      genbookno: async (...args) => {
        calls.push(args);
        if (upstreamError) throw upstreamError;
        return number;
      },
    },
  });
  return { calls, post: body => route.POST(new Request('https://example.test/api/issuance/preview', { method: 'POST', body })) };
}

test('number preview rejects an untrusted origin before reaching the service', async () => {
  const f = await fixture({ origin: false });
  assert.equal((await f.post('{}')).status, 403);
  assert.equal(f.calls.length, 0);
});

test('number preview requires a session', async () => {
  const f = await fixture({ session: null });
  assert.equal((await f.post('{}')).status, 401);
  assert.equal(f.calls.length, 0);
});

test('number preview delegates through the trusted session and disables response caching', async () => {
  const f = await fixture();
  const input = { seriesId: '00157', documentDate: '2026-11-26', staffId: 'ATTACKER' };
  const response = await f.post(JSON.stringify(input));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('vary'), 'Cookie');
  assert.deepEqual(await response.json(), number);
  assert.deepEqual(f.calls, [['books/preview', identity.staffId, { input }]]);
});

test('number preview preserves the selected backdated source for service authorization', async () => {
  const f = await fixture();
  const input = { seriesId: '00157', documentDate: '2026-11-24', source: { kind: 'issuance', id: '123' } };
  assert.equal((await f.post(JSON.stringify(input))).status, 200);
  assert.deepEqual(f.calls[0], ['books/preview', identity.staffId, { input }]);
});

test('number preview refuses malformed, non-object and oversized JSON before the service', async () => {
  for (const body of ['{', 'null', '[]', 'true', '"text"', JSON.stringify({ subject: 'x'.repeat(16384) })]) {
    const f = await fixture();
    assert.equal((await f.post(body)).status, 400);
    assert.equal(f.calls.length, 0);
  }
});

test('number preview preserves safe service rejections without exposing internal errors', async () => {
  const rejected = await fixture({ upstreamError: new client.GenbooknoError(403, 'ไม่มีสิทธิ์ใช้ชุดเลขนี้') });
  const denial = await rejected.post('{}');
  assert.equal(denial.status, 403);
  assert.deepEqual(await denial.json(), { error: 'ไม่มีสิทธิ์ใช้ชุดเลขนี้' });
  const failed = await fixture({ upstreamError: new Error('SQL server password=secret') });
  const failure = await failed.post('{}');
  assert.equal(failure.status, 503);
  assert.equal(failure.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await failure.json(), { error: 'โหลดเลขที่คาดว่าจะได้รับไม่สำเร็จ กรุณาลองใหม่' });
});
