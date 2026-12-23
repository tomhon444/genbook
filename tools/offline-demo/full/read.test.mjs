import test from 'node:test';
import assert from 'node:assert/strict';
import { seed } from './seed.mjs';
import { read, canRead } from './read.mjs';

function fixture() {
  const state = seed();
  state.series = new Map([['1', { id: '1', name: 'ชุดสาธิต', active: true, prefix: 'DEMO', bookId: '1' }]]);
  state.usage = new Map([['1', new Set(['owner', 'manager', 'admin'])]]);
  const ctx = staffId => ({ state, actor: state.staff.get(staffId), now: '2026-12-18T10:00:00+07:00',
    mayUse: ({state, actor}, id) => state.series.get(id)?.active && state.usage.get(id)?.has(actor.staffId) });
  const get = async (user, op, body = {}) => {
    const response = read(ctx(user), op, body);
    assert.equal(response.status, 200);
    return response.json();
  };
  const search = (user, scope, filters) => get(user, 'search', {filters: {scope, ...filters}});
  return {state, ctx, get, search};
}

test('legacy history masks before matching; direct detail verifies snapshot and owner', async () => {
  const {state, get, ctx} = fixture();
  const {sourceId, sourceSha256: snapshot, subject, number} = state.legacy.find(b => b.confidential && b.staffId === 'owner');
  const key = {sourceId, snapshot};
  const first = await get('owner', 'history', {page:1});
  assert.equal(first.hasMore, true);
  const next = await get('owner', 'history', {page:2});
  assert.ok(next.documents.length && !next.documents.some(x => first.documents.some(y => y.sourceId === x.sourceId)));
  assert.equal((await get('owner', 'detail', key)).details.attachmentVerification, 'unverified');
  assert.equal(read(ctx('owner'), 'detail', {...key, snapshot:'0'.repeat(64)}).status, 404);
  for (const user of ['peer', 'other']) {
    assert.equal(read(ctx(user), 'detail', key).status, 404);
    assert.deepEqual((await get(user, 'history', {q:subject})).documents, []);
    const {documents} = await get(user, 'history', {q:number});
    if (user === 'other') assert.deepEqual(documents, []);
    else {
      assert.equal(documents[0].canRead, false);
      assert.equal(documents[0].subject, '');
      assert.equal(documents[0].details, null);
    }
  }
});

test('overview projects live counts, redacted latest, attachment gate and permitted sources', async () => {
  const {state, get, search, ctx} = fixture();
  const overview = () => get('owner', 'books/overview');
  const start = await overview();
  assert.equal(start.today, '2026-12-18');
  assert.equal(start.pendingDocument, null);
  assert.equal(start.series[0].prefix, 'DEMO');
  assert.equal(start.positions[0].id, 'position:1');
  assert.ok(start.departments.length);
  assert.ok(start.documents.every(d => d.ownerId === 'owner'));
  for (const scope of ['mine','department','faculty']) assert.equal(start.summary[scope], (await search('owner', scope)).total);
  const book = state.books.find(b => b.staffId === 'owner' && !b.confidential && b.hasPdf);
  assert.ok(Buffer.isBuffer(state.pdfs.get(book.id)));
  Object.assign(book, {hasPdf:false, pdfPending:true, issuedAt:ctx('owner').now});
  state.pdfs.delete(book.id);
  assert.equal((await overview()).pendingDocument.id, book.id);
  assert.equal((await overview()).summary.pdfPending, 1);
  Object.assign(book, {confidential:true, pdfPending:false});
  assert.equal((await overview()).pendingDocument, null);
  const latest = (await get('peer', 'books/overview')).departmentLatest;
  assert.equal(latest.id, book.id);
  assert.equal(latest.subject, '');
  assert.equal(latest.canRead, false);
  const date = '2026-12-17';
  const sources = page => get('owner', 'books/sources', {date, page});
  const first = await sources(1);
  assert.equal(first.hasMore, true);
  const all = [...first.sources];
  for (let page = 2; ; page++) {
    const result = await sources(page);
    all.push(...result.sources);
    if (!result.hasMore) break;
  }
  assert.ok(all.some(s => s.source.kind === 'issuance' && s.source.id === book.id));
  assert.ok(all.some(s => s.source.kind === 'legacy' && s.source.snapshot));
  const expected = [...state.books, ...state.legacy].filter(b => b.documentDate === date && (!b.confidential || b.staffId === 'owner'));
  assert.deepEqual(all.map(s => s.number).sort(), expected.map(b => b.number).sort());
  state.usage.get('1').delete('owner');
  assert.deepEqual((await overview()).series, []);
  assert.deepEqual((await sources(1)).sources, []);
  assert.equal(read(ctx('owner'), 'books/sources', {date:'2026-12-18'}).status, 400);
});

test('confidential scope: project before matching, ordering, counting and opening', async () => {
  const {state, ctx, search} = fixture();
  const secret = state.books.find(b => b.staffId === 'owner' && b.confidential);
  const {id, number, subject} = secret;
  const owner = read(ctx('owner'), 'books/detail', {id});
  assert.equal(owner.status, 200);
  const detail = await owner.json();
  assert.equal(detail.subject, subject);
  assert.ok(detail.audit.length && !('sourceId' in detail) && !('staffId' in detail));
  for (const user of ['peer', 'other', 'admin', 'manager']) {
    assert.equal(canRead(ctx(user), secret), false);
    const denied = read(ctx(user), 'books/detail', {id});
    assert.equal(denied.status, 404);
    assert.ok(!(await denied.text()).includes(subject));
    assert.equal((await search(user, 'department', {q: subject})).total, 0);
  }
  const peer = (await search('peer', 'department', {q: number})).documents.find(d => d.id === id);
  assert.equal(peer.subject, '');
  assert.equal(peer.canRead, false);
  assert.equal(peer.ownerId, 'owner');
  assert.ok(!('audit' in peer));
  assert.equal((await search('other', 'department', {q: number})).total, 0);
  assert.equal((await search('owner', 'faculty', {q: subject})).total, 0);
  assert.equal((await search('owner', 'mine', {q: subject})).total, 1);
  const sorted = () => search('peer', 'department', {sort:'subject', direction:'asc', pageSize:'100'});
  const before = await sorted();
  secret.subject = 'ZZZZ';
  assert.deepEqual(await sorted(), before);
});

test('all three scopes paginate issuance rows after sorting, with stable facets', async () => {
  const {search, state} = fixture();
  for (const scope of ['mine', 'department', 'faculty']) {
    const filters = {sort:'number', direction:'asc'};
    const first = await search('owner', scope, filters);
    const next = await search('owner', scope, {...filters, page:'2'});
    assert.equal(first.documents.length, 20);
    assert.equal(first.hasMore, true);
    assert.equal(next.page, 2);
    assert.equal(next.pageSize, 20);
    assert.ok(next.documents[0].number > first.documents.at(-1).number);
    assert.deepEqual(first.years, [2569]);
    assert.equal(first.types.length, 1);
    const expected = state.books.filter(b => scope === 'faculty' ? !b.confidential :
      scope === 'mine' ? b.staffId === 'owner' : b.departmentId === '1');
    assert.equal(first.total, expected.length);
    const all = await search('owner', scope, {...filters, pageSize:'100'});
    assert.deepEqual(all.documents.map(d => d.id), expected.map(b => b.id));
    assert.ok(all.documents.every(d => d.kind === 'issuance' && d.snapshot === ''));
    if (scope === 'faculty') assert.equal(all.documents.filter(d => d.confidential).length, 0);
    const empty = await search('owner', scope, {page:'10000'});
    assert.deepEqual(empty.documents, []);
    assert.equal(empty.total, first.total);
  }
});

test('inclusive filters, literal text, validation and public detail across departments', async () => {
  const {search, get, ctx} = fixture();
  const day = '2026-12-17';
  const row = (await search('other', 'faculty', {requester:'owner', from:day, to:day})).documents[0];
  const filters = {year:'2569', from:day, to:day, type:row.type, requester:'owner', subject:row.subject, number:row.number};
  assert.equal((await search('other', 'faculty', filters)).total, 1);
  for (const changed of [{year:'2568'}, {type:'x'}, {requester:'own'}, {subject:'%'}, {number:'_'}, {q:'%'}, {to:'2026-12-18', from:'2026-12-18'}]) {
    assert.equal((await search('other', 'faculty', {...filters, ...changed})).total, 0);
  }
  const detail = await get('other', 'books/detail', {id: row.id});
  assert.equal(detail.subject, row.subject);
  for (const filters of [{scope:'constructor'}, {page:'0'}, {pageSize:'10'}, {sort:'audit', direction:'asc'},
    {direction:'bad'}, {from:'2026-02-30'}, {to:day, from:'2026-12-18'}, {year:'abc'}, {q:'x'.repeat(201)}, {unknown:'1'}, {q:[]}]) {
    assert.equal(read(ctx('owner'), 'search', {filters}).status, 400);
  }
});
