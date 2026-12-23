import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createState, now } from './state.mjs';
import { mayUse } from './admin.mjs';
import { read } from './read.mjs';
import { documentAction } from './document.mjs';

const hash = data => createHash('sha256').update(data).digest('hex');
function fixture() {
  const state = createState();
  const ctx = { state, now, mayUse, actor: state.staff.get('owner') };
  const book = state.books.find(b => b.staffId === 'owner' && b.hasPdf && !b.confidential);
  const { id } = book;
  const sample = state.pdfs.get(id);
  const act = (op, body = {}, who = 'owner') => documentAction(
    { ...ctx, actor: state.staff.get(who) }, `books/${op}`, { id, ...body });
  const upload = (version, pdf = sample) => act('upload-pdf', { version, base64: pdf.toString('base64') });
  const detail = () => read(ctx, 'books/detail', { id }).json();
  const pending = async () => (await read(ctx, 'books/overview')).json().then(o => o.pendingDocument);
  function removeAttachment() {
    state.pdfs.delete(id);
    Object.assign(book, { hasPdf: false, pdfPending: true, version: 1, audit: book.audit.slice(0, 1) });
  }
  return { state, book, sample, act, upload, detail, pending, removeAttachment };
}

test('document lifecycle: binary seed, attach, replace, stale write, audit and read-back', async () => {
  const { book, sample, act, upload, detail, pending, removeAttachment } = fixture();
  const initial = act('pdf', {}, 'other');
  assert.equal(initial.headers.get('content-type'), 'application/pdf');
  assert.deepEqual(Buffer.from(await initial.arrayBuffer()), sample);
  removeAttachment();
  assert.equal(act('pdf').status, 404);
  assert.equal((await pending()).id, book.id);
  const attached = await upload(1).json();
  assert.equal(attached.audit.at(-1).event, 'pdf_attached');
  assert.equal(attached.version, 2);
  assert.equal(attached.hasPdf, true);
  assert.equal(await pending(), null);
  const uploaded = Buffer.concat([sample, Buffer.from('\n')]);
  const replaced = await upload(2, uploaded).json();
  const stale = upload(2);
  assert.equal(stale.status, 409);
  assert.deepEqual(await detail(), replaced);
  assert.deepEqual(replaced.audit.at(-1), { actorId: 'owner', createdAt: now, event: 'pdf_replaced',
    details: { previousVersion: 2, version: 3, previousSha256: hash(sample), previousBytes: sample.length,
      sha256: hash(uploaded), bytes: uploaded.length } });
  const downloaded = Buffer.from(await act('pdf').arrayBuffer());
  assert.deepEqual(downloaded, uploaded);
});

test('rejects malformed transport, bad PDF and oversized replacement without partial writes', async () => {
  const { state, act, upload, sample, book } = fixture();
  const before = structuredClone(state);
  assert.equal(act('upload-pdf', { version: 2, base64: sample.toString('base64') + '!' }).status, 400);
  assert.equal(upload(2, Buffer.from('%PDF-1.4\ninvalid\n%%EOF')).status, 400);
  assert.equal(upload(2, Buffer.alloc(2097153)).status, 413);
  assert.deepEqual(structuredClone(state), before);
  const padded = Buffer.concat([sample.subarray(0, -6), Buffer.alloc(2097152 - sample.length, 32), sample.subarray(-6)]);
  assert.equal(upload(2, padded).status, 200);
  assert.equal(state.pdfs.get(book.id).length, 2097152);
  assert.deepEqual(Buffer.from(await act('pdf').arrayBuffer()), padded);
});

const fields = { subject: 'สาธิตแก้ไขลับ', recipient: 'คุณ ก\nคุณ ข', recipientDepartmentIds: [],
  externalOrganization: 'ภายนอก', signer: 'peer', confidential: true };

test('amendments expose only editable fields and immediately change detail and PDF access', async () => {
  const { act, detail, book, sample, state } = fixture();
  const amend = patch => act('amend', { input: { version: 2, ...fields, ...patch } });
  for (const patch of [{ subject: ' ' }, { recipient: 'ก'.repeat(201) }, { signer: 'position:99' },
    { recipientDepartmentIds: ['1'] }, { externalOrganization: '' }, { confidential: 'true' }, { number: '999' }]) {
    assert.equal(amend(patch).status, 400);
  }
  const updated = await amend({}).json();
  assert.equal(updated.version, 3);
  assert.equal(updated.number, book.number);
  assert.equal(updated.signerName, state.staff.get('peer').displayName);
  assert.deepEqual(updated.recipientDepartments, []);
  assert.deepEqual(await detail(), updated);
  const { event, details } = updated.audit.at(-1);
  assert.equal(event, 'amended');
  assert.equal(details.before.subject, book.subject);
  assert.equal(details.after.subject, fields.subject);
  assert.deepEqual(details.after.recipients, ['คุณ ก', 'คุณ ข']);
  assert.equal(amend({}).status, 409);
  for (const who of ['peer', 'other', 'admin']) {
    const secretPdf = act('pdf', {}, who);
    assert.equal(secretPdf.ok, false);
    assert.equal(read({ state, actor: state.staff.get(who) }, 'books/detail', { id: book.id }).status, 404);
  }
  assert.deepEqual(Buffer.from(await act('pdf').arrayBuffer()), sample);
});

test('confidentiality and waiver recompute the overview gate; attachment supersedes waiver', async () => {
  const { act, pending, book, removeAttachment, upload } = fixture();
  removeAttachment();
  const waive = version => act('no-pdf', { input: { version } });
  assert.ok(act('amend', { input: { ...fields, version: 1 } }).ok);
  assert.equal(await pending(), null);
  assert.equal(waive(2).status, 409);
  const amended = await act('amend', { input: { ...fields, version: 2, confidential: false,
    signer: 'position:1', recipientDepartmentIds: ['1'], externalOrganization: '' } }).json();
  assert.equal(amended.recipientDepartments[0].id, '1');
  assert.equal((await pending()).id, book.id);
  assert.equal(waive(2).status, 409);
  const waived = await waive(3).json();
  assert.equal(waived.audit.at(-1).event, 'pdf_waived');
  assert.equal(waived.pdfWaived, true);
  assert.equal(await pending(), null);
  assert.equal(waive(4).status, 409);
  assert.equal((await upload(4).json()).pdfWaived, false);
  assert.equal(waive(5).status, 409);
});

test('cancellation retains the allocation, audit reason and file; no subsequent writes', async () => {
  const { act, detail, state, book, sample } = fixture();
  const reason = 'ยกเลิกรายการทดสอบ';
  const cancel = (version, reason) => act('cancel', { input: { version, reason } });
  assert.equal(cancel(1, reason).status, 409);
  for (const bad of [' ', 'ก'.repeat(501), null]) assert.equal(cancel(2, bad).status, 400);
  const cancelled = await cancel(2, reason).json();
  assert.equal(cancelled.cancelled, true);
  assert.equal(cancelled.cancelReason, reason);
  assert.equal(cancelled.allocationStatus, 'allocated');
  assert.equal(cancelled.version, 3);
  assert.equal(cancelled.audit.at(-1).event, 'cancelled');
  const audit = cancelled.audit.map(e => e.details.reason);
  assert.ok(audit.includes(reason));
  assert.equal(state.audit.at(-1).details.reason, reason);
  assert.deepEqual(state.books.filter(b => b.number === book.number).map(b => b.id), [book.id]);
  for (const op of ['cancel', 'amend', 'no-pdf', 'upload-pdf']) {
    assert.equal(act(op, { input: { version: 3, ...fields, reason }, version: 3, base64: sample.toString('base64') }).status, 409);
  }
  assert.deepEqual(await detail(), cancelled);
  assert.deepEqual(Buffer.from(await act('pdf').arrayBuffer()), sample);
});

test('nonowners cannot mutate even public documents; concurrent resolutions commit once', async () => {
  const { act, state, sample, removeAttachment, pending, detail } = fixture();
  removeAttachment();
  const body = { input: { version: 1, ...fields, reason: 'ยกเลิก' }, version: 1, base64: sample.toString('base64') };
  for (const op of ['cancel', 'amend', 'no-pdf', 'upload-pdf']) {
    for (const who of ['peer', 'admin', 'other']) assert.equal(act(op, body, who).status, 403);
  }
  assert.equal(state.audit.length, 0);
  const results = await Promise.all(['cancel', 'upload-pdf'].map(async op => act(op,
    op === 'cancel' ? { input: { version: 1, reason: 'ยกเลิก' } } : body).status));
  assert.deepEqual(results, [200, 409]);
  assert.equal(state.audit.length, 1);
  assert.equal((await detail()).pdfPending, false);
  assert.equal(await pending(), null);
});
