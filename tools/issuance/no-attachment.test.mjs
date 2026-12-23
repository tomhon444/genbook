import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../lib/genbookno/no-attachment.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const loaded = { exports: {} };
new Function('exports', outputText)(loaded.exports);
const { declareNoAttachment } = loaded.exports;

const pendingDocument = { id: '123', version: 3, hasPdf: false, pdfPending: true, pdfWaived: false };
const waivedDocument = { ...pendingDocument, version: 4, pdfPending: false, pdfWaived: true };

test('no-attachment helper posts the displayed version and returns the persisted document', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (...args) => {
    calls.push(args);
    return Response.json(waivedDocument);
  });
  assert.deepEqual(await declareNoAttachment('123', 3), waivedDocument);
  assert.deepEqual(calls, [[
    '/api/issuance/123/no-pdf',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"version":3}' },
  ]]);
});

test('no-attachment helper loads the current banner document version before declaring', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (...args) => {
    calls.push(args);
    return Response.json(calls.length === 1 ? pendingDocument : waivedDocument);
  });
  assert.deepEqual(await declareNoAttachment('123'), waivedDocument);
  assert.deepEqual(calls, [
    ['/api/issuance/123', { cache: 'no-store' }],
    ['/api/issuance/123/no-pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"version":3}' }],
  ]);
});

test('no-attachment helper recovers an already committed waiver without declaring twice', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (...args) => {
    calls.push(args);
    return Response.json(waivedDocument);
  });
  assert.deepEqual(await declareNoAttachment('123'), waivedDocument);
  assert.deepEqual(calls, [['/api/issuance/123', { cache: 'no-store' }]]);
});

test('no-attachment helper refuses to mutate when loading the document is denied', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (...args) => {
    calls.push(args);
    return Response.json({ error: 'ไม่พบรายการ' }, { status: 404 });
  });
  await assert.rejects(declareNoAttachment('123'), /ไม่พบรายการ/);
  assert.deepEqual(calls, [['/api/issuance/123', { cache: 'no-store' }]]);
});

test('no-attachment helper surfaces version conflicts and leaves the existing document pending', async t => {
  const document = { ...pendingDocument };
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (...args) => {
    calls.push(args);
    return calls.length === 1
      ? Response.json(document)
      : Response.json({ error: 'ข้อมูลเปลี่ยนแล้ว กรุณาเปิดรายการอีกครั้ง' }, { status: 409 });
  });
  await assert.rejects(declareNoAttachment('123'), /ข้อมูลเปลี่ยนแล้ว/);
  assert.equal(calls.length, 2);
  assert.deepEqual(document, pendingDocument);
});

test('no-attachment helper rejects service failures without returning a cleared state', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }));
  await assert.rejects(declareNoAttachment('123', 3), /บันทึกว่าไม่มีไฟล์แนบไม่สำเร็จ/);
});

test('no-attachment helper preserves network uncertainty as a failure', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(declareNoAttachment('123', 3), /Failed to fetch/);
});
