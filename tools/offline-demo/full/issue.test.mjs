import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createState, now } from './state.mjs';
import { admin, mayUse } from './admin.mjs';
import { read } from './read.mjs';
import { mutate } from './mutation.mjs';
import { issue } from './issue.mjs';

const today = {seriesId:'1', documentDate:now.slice(0,10)};
const past = {seriesId:'1', documentDate:'2026-12-17', source:{kind:'issuance', id:'201'}};
const command = (extra = {}) => ({...today, requestId:randomUUID(), subject:'ทดสอบออกเลข', recipient:'ผู้รับ',
  signer:'position:1', recipientDepartmentIds:['2'], externalOrganization:'', confidential:true, ...extra});
const send = (ctx, input, op = input.source ? 'books/issue-backdated' : 'books/issue') => issue(ctx, op, {input});
async function json(response, status = 200) {
  assert.equal(response.status, status);
  return response.json();
}
const preview = (ctx, input) => json(send(ctx, input, 'books/preview'));

test('allocation retry: advisory preview, one public winner, visible detail, search, gate and replay', async () => {
  const ctx = context();
  const input = command({confidential:false});
  const estimate = await preview(ctx, today);
  assert.deepEqual(estimate, {...today, advisory:true, number:'DEMO/0251', numberYear:2569, mainNumber:251, subNumber:0});
  assert.deepEqual(await preview(ctx, today), estimate);
  assert.equal(ctx.state.reservations?.size ?? 0, 0);
  const results = await Promise.all([input, input, command({confidential:false})].map(async body => send(ctx, body)));
  const {document:first, replayed} = await json(results[0], 201);
  assert.equal(replayed, false);
  assert.equal(first.number, estimate.number);
  assert.equal(first.signerName, ctx.state.positions[0].name);
  assert.deepEqual(first.recipientDepartments, [ctx.state.departments[1]]);
  assert.equal(first.audit[0].event, 'issued');
  assert.equal(first.pdfPending, true);
  const replay = await json(results[1]);
  assert.equal(replay.replayed, true);
  assert.equal(replay.document.id, first.id);
  assert.equal(results[2].status, 409);
  assert.equal(send(ctx, command(past)).status, 409);
  assert.equal(send(ctx, {...input,subject:'changed'}).status, 409);
  assert.equal(send(ctx, {...input,...past}).status, 409);
  assert.deepEqual(await json(read(ctx,'books/detail',{id:first.id})), first);
  const home = await json(read(ctx,'books/overview'));
  assert.equal(home.pendingDocument.id, first.id);
  assert.deepEqual(home.documents[0], first);
  const found = await json(read(ctx,'search',{filters:{scope:'faculty', q:input.subject}}));
  assert.deepEqual(found.documents.map(d => d.id), [first.id]);
  assert.equal(ctx.state.audit.length, 1);
  assert.equal(ctx.state.retries.size, 1);
});

test('parallel main and suffix numbers stay unique, cancelled suffix and gaps are never offered', async () => {
  const ctx = context();
  const {state} = ctx;
  const list = await json(read(ctx,'books/sources',{date:past.documentDate}));
  assert.ok(list.sources.some(row => row.source.id === past.source.id));
  const before = await preview(ctx, today);
  const estimate = await preview(ctx, past);
  assert.equal(estimate.number, 'DEMO/0201.1');
  const race = async extra => Promise.all(Array.from({length:10}, async (_, i) => {
    const user = i % 2 ? context(state,'admin') : ctx;
    const input = command(extra);
    await Promise.resolve();
    const {document} = await json(send(user,input),201);
    assert.equal((await json(send(user,input))).document.id, document.id);
    return document;
  }));
  const suffixes = await race(past);
  assert.deepEqual(await preview(ctx, today), before);
  assert.equal(suffixes.at(-1).number, 'DEMO/0201.10');
  assert.equal(suffixes[0].issuedAt, now);
  assert.equal(suffixes[0].audit[0].event, 'issued_backdated');
  assert.deepEqual(await json(read(ctx,'books/detail',{id:suffixes[0].id})), suffixes[0]);
  const child = {...past, source:{kind:'issuance', id:suffixes[0].id}};
  state.books.at(-1).cancelled = true;
  assert.equal((await preview(ctx, child)).number, 'DEMO/0201.11');
  const mains = await race(today);
  const numbers = [...mains,...suffixes].map(b => b.number);
  assert.equal(new Set(numbers).size, numbers.length);
  assert.equal(state.audit.length, numbers.length);
  assert.equal(state.retries.size, numbers.length);
  assert.equal(state.reservations.size, numbers.length);
});

test('legacy source keeps its own prefix/year and snapshot; recheck source, series and dates', async () => {
  const ctx = context();
  const {state} = ctx;
  const row = state.legacy[0];
  Object.assign(row,{numberYear:2568, documentDate:'2025-12-17', number:'OLD/0001'});
  const {sources:[source]} = await json(read(ctx,'books/sources',{date:row.documentDate}));
  const ref = {source:source.source, documentDate:row.documentDate};
  const input = command({...ref, signer:'', recipientDepartmentIds:[], externalOrganization:'องค์กร', confidential:false});
  assert.equal((await preview(ctx,{...today,...ref})).number, 'OLD/0001.1');
  assert.equal(send(ctx,{...input, source:{...input.source,snapshot:'0'.repeat(64)}}).status,404);
  assert.equal(send(ctx,{...input, documentDate:today.documentDate}).ok,false);
  assert.equal(send(ctx,command({source:null}),'books/issue-backdated').status,400);
  assert.equal(send(ctx,command({...past,source:{kind:'issuance',id:'127'}})).status,404);
  row.cancelled = true;
  assert.equal(send(ctx,input).status,404);
  row.cancelled = false;
  assert.equal(state.reservations?.size ?? 0,0);
  const {document} = await json(send(ctx,input),201);
  assert.equal(document.numberYear,2568);
  assert.equal(document.number,'OLD/0001.1');
  assert.equal(document.pdfPending,true);
  assert.equal(document.issuanceKind,'backdated');
});

test('live admin revoke defeats an open form but cannot duplicate committed requests', async () => {
  const ctx = context();
  const {state} = ctx;
  const original = command();
  const first = await json(send(ctx,original),201);
  const other = await json(send(context(state,'admin'),original),201);
  assert.notEqual(first.document.id,other.document.id);
  await preview(ctx,past);
  await json(admin(context(state,'admin'),'permissions/usage/change',{input:{requestId:randomUUID(), action:'revoke',
    expectedVersion:0, targetStaffId:'owner', seriesId:'1'}}));
  assert.equal(send(ctx,today,'books/preview').status,403);
  assert.equal(send(ctx,command()).status,403);
  assert.equal(send(ctx,command(past)).status,403);
  assert.equal((await json(send(ctx,original))).document.id,first.document.id);
  assert.equal(state.reservations.size,2);
});

function context(state = createState(), id = 'owner') {
  return { state, actor: state.staff.get(id), now, mayUse };
}

test('draft isolates binary and nested changes, publishes only synchronous success', () => {
  const ctx = context();
  const { state } = ctx;
  const id = state.pdfs.keys().next().value;
  const original = Buffer.from(state.pdfs.get(id));
  for (const result of [() => new Response(null, {status:409}), () => { throw Error('fault'); }, async () => Response.json({})]) {
    const response = mutate(ctx, draft => {
      draft.pdfs.get(id).fill(0);
      draft.usage.clear();
      return result();
    });
    assert.equal(response.ok, false);
    assert.deepEqual(state.pdfs.get(id), original);
    assert.ok(mayUse(ctx, '1'));
  }
  assert.equal(mutate(ctx, draft => { draft.usage.clear(); return Response.json({}); }).status, 200);
  assert.equal(mayUse(ctx, '1'), false);
  assert.deepEqual(state.pdfs.get(id), original);
});
