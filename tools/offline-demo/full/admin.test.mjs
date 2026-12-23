import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createState, now } from './state.mjs';
import { admin, initializeAdmin, mayUse, issueSeries } from './admin.mjs';

function setup() {
  const state = createState();
  initializeAdmin(state);
  const ctx = id => ({ state, actor: state.staff.get(id), now });
  const call = (id, op, body = {}) => admin(ctx(id), op, body);
  async function read(id, op, body) {
    const res = call(id, op, body);
    assert.equal(res.status, 200, op);
    return res.json();
  }
  return { state, ctx, call, read };
}
const command = (action, expectedVersion, fields) => ({ input: { requestId: randomUUID(), action, expectedVersion, ...fields } });
const usage = 'permissions/usage/change';

test('appointments: grant and revoke change live access and roster; audit survives removal', async () => {
  const { read, call, state } = setup();
  const list = view => read('admin', 'admin-appointments/list', { view });
  const change = 'admin-appointments/change';
  const peer = { targetStaffId: 'peer' };
  const grant = command('grant', 0, peer);
  assert.equal(call('manager', change, grant).status, 403);
  const q = state.staff.get('peer').displayName;
  assert.equal((await read('admin', 'admin-appointments/staff', { q })).staff[0].staffId, 'peer');
  await read('admin', change, grant);
  assert.equal((await read('peer', 'permissions/access')).administrator, true);
  assert.ok((await list('administrators')).items.some(p => p.displayName === q));
  assert.equal(call('admin', change, command('revoke', 1, peer)).status, 400);
  await read('admin', change, command('revoke', 1, { ...peer, reason: 'ครบวาระ' }));
  assert.equal((await read('peer', 'permissions/access')).canAccess, false);
  assert.equal(call('peer', 'admin-appointments/list', { view: 'history' }).status, 403);
  assert.equal((await list('history')).items[0].beforeAdministrator, true);
  assert.equal(call('admin', change, command('revoke', 2, { targetStaffId: 'admin', reason: 'test' })).status, 409);
});

test('manager grant exposes only managed series; loss of authority blocks replay', async () => {
  const { read, call, ctx, state } = setup();
  const seriesId = '1', targetStaffId = 'other';
  const op = 'permissions/managers/change';
  const q = state.staff.get(targetStaffId).displayName;
  assert.equal((await read('admin', 'permissions/staff', { seriesId, q })).staff[0].hasPermission, false);
  await read('admin', op, command('grant', 0, { seriesId, targetStaffId }));
  assert.equal(mayUse(ctx('other'), seriesId), false);
  assert.equal((await read('other', 'permissions/series', { filters: { q: 'DEMO' } })).total, 1);
  assert.equal(call('other', 'permissions/managers/state', { seriesId }).status, 403);
  const grant = command('grant', 0, { seriesId, targetStaffId: 'peer' });
  await read('other', usage, grant);
  assert.ok((await read('other', 'permissions/members', { seriesId, kind: 'users' })).members.some(p => p.staffId === 'peer'));
  assert.equal((await read('manager', 'permissions/usage/staff', { seriesId, q: 'peer' })).staff[0].hasPermission, true);
  await read('admin', op, command('revoke', 1, { seriesId, targetStaffId }));
  assert.equal(call('other', usage, grant).status, 403);
  assert.equal(call('other', 'permissions/history', { seriesId, kind: 'users' }).status, 403);
});
const target = { seriesId: '1', targetStaffId: 'owner' };
const config = 'configuration/change';

test('read/issue resolve the shared type; confidentiality and parent fields lock on use', async () => {
  const { state, call, read } = setup();
  const book = state.catalogBooks.get(state.series.get('1').bookId);
  const type = state.types.get(book.typeId);
  assert.equal(type.confidentiality, 'y');
  const update = (entity, { id, ...fields }, data) => command('update', 0, { entity, id, data: { ...fields, ...data } });
  assert.equal(call('admin', config, update('types', type, { confidentiality: 'n' })).status, 409);
  state.reservations = new Map([['test', { seriesId: '1' }]]);
  assert.equal(call('admin', config, update('books', book, { alias: 'new' })).status, 409);
  await read('admin', config, update('types', type, { name: 'renamed' }));
  assert.equal(state.types.get(book.typeId).name, 'renamed');
});

test('audit failure and malformed inputs leave revision, mapping and retry untouched', async () => {
  const { state, call, ctx, read } = setup();
  const request = command('revoke', 0, target);
  assert.equal(call('admin', usage, { input: { ...request.input, actor: 'manager' } }).status, 400);
  const audit = state.audit;
  state.audit = Object.freeze([]);
  assert.equal(call('admin', usage, request).status, 503);
  assert.equal(mayUse(ctx('owner'), '1'), true);
  state.audit = audit;
  assert.equal((await read('admin', usage, request)).version, 1);
  assert.equal(mayUse(ctx('owner'), '1'), false);
  assert.equal((await read('admin', 'permissions/history', { seriesId: '1', kind: 'users' })).total, 1);
});

test('configuration: create type, edit, bind book, attach series, toggle parent and child, confirm global', async () => {
  const { ctx, read, call, state } = setup();
  const get = (op, body) => read('admin', `configuration/${op}`, body);
  const save = (entity, version, data, id, extra) => read('admin', config, command(id ? 'update' : 'create', version,
    { entity, data, ...(id && { id }), ...extra }));
  assert.equal(call('manager', 'configuration/references').status, 403);
  const { id: typeId } = await save('types', 0, { name: 'draft', confidentiality: 'y' });
  await save('types', 1, { name: 'sample', confidentiality: 'n' }, typeId);
  const refs = await get('references');
  assert.ok(refs.types.some(t => t.name === 'sample' && t.id === typeId));
  const departmentId = refs.departments[0].id;
  const book = { typeId, departmentId, name: 'project', alias: 'test', active: true };
  const { id: bookId } = await save('books', 2, book);
  const series = { bookId, departmentId, name: 'demoX', prefix: 'TEST 123', yearMode: 'b', active: false };
  const { id } = await save('series', 3, series);
  const detail = () => get('detail', { entity: 'series', id });
  assert.equal((await detail()).item.active, false);
  assert.equal((await get('list', { entity: 'series', filters: { bookId, active: 'inactive' } })).items[0].id, id);
  assert.equal(call('admin', 'permissions/usage/state', { seriesId: id }).status, 403);
  await read('admin', 'permissions/managers/change', command('grant', 0, { seriesId: id, targetStaffId: 'manager' }));
  await read('manager', usage, command('grant', 0, { seriesId: id, targetStaffId: 'peer' }));
  const peer = ctx('peer');
  assert.equal(mayUse(peer, id), false);
  await save('series', 4, { ...series, active: true }, id);
  assert.ok(issueSeries(peer).some(s => s.id === id && s.prefix === series.prefix));
  await save('books', 5, { ...book, active: false }, bookId);
  assert.equal(mayUse(peer, id), false);
  assert.equal((await detail()).item.active, true);
  assert.equal((await detail()).item.parentActive, false);
  await save('books', 6, book, bookId);
  const data = { ...series, departmentId: '*', active: true };
  assert.equal(call('admin', config, command('update', 7, { entity: 'series', id, data })).ok, false);
  await save('series', 7, data, id, { confirmGlobalUsage: true });
  assert.equal(mayUse(ctx('other'), id), true);
  assert.equal((await read('manager', usage, command('revoke', 1, { seriesId: id, targetStaffId: 'peer' }))).globalUsage, true);
  assert.equal(mayUse(peer, id), true);
  assert.equal((await get('history', { entity: 'series', id })).events[0].before.departmentId, departmentId);
  assert.equal(state.series.get('1').year, 2569);
});

test('references lock used fields and deletion; unused seed deletion replays and retains audit', async () => {
  const { read, call, state } = setup();
  state.books.push({ seriesId: '1' });
  const entity = 'series';
  const { items } = await read('admin', 'configuration/list', { entity });
  const { used, parentActive, id, ...data } = items.find(s => s.id === '1');
  assert.equal(used, true);
  assert.equal(parentActive, true);
  assert.equal(call('admin', config, command('update', 0, { entity, id, data: { ...data, prefix: 'BAD1' } })).status, 409);
  assert.equal(call('admin', config, command('delete', 0, { entity, id })).status, 409);
  const unused = items.find(s => !s.used);
  const del = command('delete', 0, { entity, id: unused.id });
  const receipt = await read('admin', config, del);
  assert.deepEqual(await read('admin', config, del), receipt);
  assert.equal(state.series.has(unused.id), false);
  assert.equal((await read('admin', 'configuration/history', { entity, id: unused.id })).total, 1);
});

test('admin revocation: live access, independent versions, exact retry, actor history', async () => {
  const { ctx, read, call, state } = setup();
  const owner = ctx('owner');
  assert.equal(issueSeries(owner).find(x => x.id === '1').prefix, 'DEMO');
  for (const id of ['admin', 'manager', 'owner', 'peer', 'other']) {
    assert.equal(mayUse(ctx(id), '1'), !['peer', 'other'].includes(id));
  }
  const revoke = command('revoke', 0, target);
  const ordinaryAdmin = call('peer', usage, revoke);
  assert.equal(ordinaryAdmin.ok, false);
  const result = await read('admin', usage, revoke);
  assert.equal(result.version, 1);
  assert.deepEqual(await read('admin', usage, revoke), result);
  assert.equal(call('admin', usage, command('grant', 0, target)).status, 409);
  assert.equal(call('admin', usage, { input: { ...revoke.input, action: 'grant' } }).status, 409);
  initializeAdmin(state);
  assert.equal(mayUse(owner, '1'), false);
  assert.equal(issueSeries(owner).some(x => x.id === '1'), false);
  assert.equal((await read('admin', 'permissions/managers/state', { seriesId: '1' })).version, 0);
  const history = await read('manager', 'permissions/history', { seriesId: '1', kind: 'users', filters: { personId: 'owner' } });
  assert.equal(history.total, 1);
  assert.equal(history.events[0].actor.staffId, 'admin');
  assert.equal(call('manager', usage, command('grant', 1, target)).ok, true);
  assert.equal(mayUse(owner, '1'), true);
});
