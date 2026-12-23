import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function load(relativePath, dependencies = {}) {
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
const mutations = await load('../../lib/genbookno/admin-appointments.ts');
const configuration = await load('../../lib/genbookno/configuration.ts');
const requestId = '00000000-0000-4000-8000-000000000001';
async function fixture(endpoint, { session = { identity: { staffId: 'TEST-ACTOR' } }, origin = true } = {}) {
  const calls = [];
  const route = await load(`../../app/api/admin/${endpoint}/route.ts`, {
    '@/lib/auth/server': { getSession: async () => session, isSameLocalOrigin: () => origin, json: (body, status = 200) => Response.json(body, { status }) },
    '@/lib/genbookno/client': { ...client, genbookno: async (...args) => { calls.push(args); return { ok: true }; } },
    '@/lib/genbookno/admin-appointments': mutations, '@/lib/genbookno/configuration': configuration,
  });
  const url = `https://example.test/api/admin/${endpoint}`;
  return { calls, get: params => route.GET(new Request(`${url}?${params}`)), post: input => route.POST(new Request(url, { method: 'POST', body: JSON.stringify(input) })) };
}

test('appointment changes derive the actor from the session and keep the retry payload unchanged', async () => {
  const input = { action: 'grant', targetStaffId: 'STAFF-17', reason: 'Synthetic reason', expectedVersion: 0, requestId };
  for (const [options, status] of [[{ session: null }, 401], [{ origin: false }, 403]]) {
    const f = await fixture('appointments', options);
    assert.equal((await f.post(input)).status, status);
    assert.deepEqual(f.calls, []);
  }
  const f = await fixture('appointments');
  assert.equal((await f.post(input)).status, 200);
  assert.equal((await f.post(input)).status, 200);
  for (const changed of [{ ...input, staffId: 'OWNER' }, { ...input, expectedVersion: '3' }, { ...input, action: 'approve' }, { operation: 'approve', id: '17', expectedVersion: 3, requestId }]) assert.equal((await f.post(changed)).status, 400);
  assert.deepEqual(f.calls, Array.from({ length: 2 }, () => ['admin-appointments/change', 'TEST-ACTOR', { input }]));
});

test('appointments accept a grant without a reason, but reject a reason-free revocation', async () => {
  const f = await fixture('appointments');
  const input = { action: 'grant', targetStaffId: 'STAFF-17', expectedVersion: 0, requestId };
  assert.equal((await f.post(input)).status, 200);
  assert.equal((await f.post({ ...input, action: 'revoke' })).status, 400);
  assert.deepEqual(f.calls, [['admin-appointments/change', 'TEST-ACTOR', { input }]]);
});

test('appointments queries reject duplicate parameters and ignore no actor fields', async () => {
  const f = await fixture('appointments');
  assert.equal((await f.get('operation=list&view=history&page=2&pageSize=20')).status, 200);
  for (const query of ['operation=list&view=requests&staffId=OWNER', 'operation=list&operation=staff&view=requests', 'operation=change', 'operation=staff&q=a']) assert.equal((await f.get(query)).status, 400);
  assert.equal((await f.get('operation=list&view=requests')).status, 400);
  assert.deepEqual(f.calls, [['admin-appointments/list', 'TEST-ACTOR', { view: 'history', page: '2', pageSize: '20' }]]);
});

test('configuration proxy sends valid type changes and rejects noncanonical create flags', async () => {
  const f = await fixture('configuration');
  const input = { entity: 'types', action: 'create', data: { name: 'Synthetic type', confidentiality: 'n' }, expectedVersion: 2, requestId };
  assert.equal((await f.get('operation=list&entity=types')).status, 200);
  assert.equal((await f.post(input)).status, 200);
  assert.equal((await f.post({ ...input, data: { ...input.data, confidentiality: '?' } })).status, 400);
  assert.deepEqual(f.calls, [['configuration/list', 'TEST-ACTOR', { entity: 'types', filters: {} }], ['configuration/change', 'TEST-ACTOR', { input: { ...input, reason: '' } }]]);
});
