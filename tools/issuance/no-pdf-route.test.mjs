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
const waived = { id: '123', number: 'TEST/0042', ownerId: identity.staffId, hasPdf: false, pdfWaived: true, pdfPending: false, version: 4 };

async function fixture({ origin = true, session = { identity }, upstreamError } = {}) {
  const calls = [];
  const route = await loadModule('../../app/api/issuance/[id]/no-pdf/route.ts', {
    '@/lib/auth/server': {
      isSameLocalOrigin: () => origin,
      getSession: async () => session,
      json: (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Cookie' } }),
    },
    '@/lib/genbookno/client': {
      ...client,
      genbookno: async (...args) => {
        calls.push(args);
        if (upstreamError) throw upstreamError;
        return waived;
      },
    },
  });
  return {
    calls,
    post: (body, id = '123') => route.POST(
      new Request(`https://example.test/api/issuance/${encodeURIComponent(id)}/no-pdf`, { method: 'POST', body }),
      { params: Promise.resolve({ id }) },
    ),
  };
}

test('no-PDF declaration rejects untrusted origins before service mutation', async () => {
  const f = await fixture({ origin: false });
  assert.equal((await f.post('{"version":3}')).status, 403);
  assert.equal(f.calls.length, 0);
});

test('no-PDF declaration requires a session', async () => {
  const f = await fixture({ session: null });
  assert.equal((await f.post('{"version":3}')).status, 401);
  assert.equal(f.calls.length, 0);
});

test('no-PDF declaration refuses malformed IDs without service mutation', async () => {
  for (const id of ['', '../123', '1 OR 1=1', '123456789012', 'abc']) {
    const f = await fixture();
    assert.equal((await f.post('{"version":3}', id)).status, 404);
    assert.equal(f.calls.length, 0);
  }
});

test('no-PDF declaration persists through the service using trusted identity, ID and version', async () => {
  const f = await fixture();
  const response = await f.post('{"version":3}');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('vary'), 'Cookie');
  assert.deepEqual(await response.json(), waived);
  assert.deepEqual(f.calls, [['books/no-pdf', identity.staffId, { id: '123', input: { version: 3 } }]]);
});

test('no-PDF declaration refuses malformed, non-object and oversized JSON', async () => {
  for (const body of ['{', 'null', '[]', 'true', '"text"', JSON.stringify({ version: 3, value: 'x'.repeat(16384) })]) {
    const f = await fixture();
    assert.equal((await f.post(body)).status, 400);
    assert.equal(f.calls.length, 0);
  }
});

test('no-PDF declaration accepts only a positive safe integer version', async () => {
  for (const input of [{}, { version: 0 }, { version: -1 }, { version: 1.5 }, { version: '3' }, { version: null }, { version: Number.MAX_SAFE_INTEGER + 1 }]) {
    const f = await fixture();
    assert.equal((await f.post(JSON.stringify(input))).status, 400);
    assert.equal(f.calls.length, 0);
  }
});

test('no-PDF declaration rejects identity and attachment status supplied by the browser', async () => {
  for (const input of [{ version: 3, staffId: 'OTHER-STAFF' }, { version: 3, id: '456' }, { version: 3, pdfPending: false }, { version: 3, hasPdf: true }]) {
    const f = await fixture();
    assert.equal((await f.post(JSON.stringify(input))).status, 400);
    assert.equal(f.calls.length, 0);
  }
});

test('no-PDF declaration preserves authorization/version errors and hides internal errors', async () => {
  for (const [status, message] of [[403, 'ไม่มีสิทธิ์แก้ไขหนังสือนี้'], [404, 'ไม่พบรายการ'], [409, 'ข้อมูลเปลี่ยนแล้ว กรุณาเปิดรายการอีกครั้ง']]) {
    const f = await fixture({ upstreamError: new client.GenbooknoError(status, message) });
    const response = await f.post('{"version":3}');
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { error: message });
  }
  const f = await fixture({ upstreamError: new Error('SQL password=secret') });
  const response = await f.post('{"version":3}');
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { error } = await response.json();
  assert.match(error, /[\u0e00-\u0e7f]/);
  assert.doesNotMatch(error, /SQL|password|secret/);
});
