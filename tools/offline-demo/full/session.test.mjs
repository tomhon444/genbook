import assert from 'node:assert/strict';
import test from 'node:test';
import { createState } from './state.mjs';
import { dispatch } from './service.mjs';

const secret = 'a'.repeat(64);
Object.assign(process.env, { GENBOOK_DEMO_SECRET: secret, GENBOOK_DEMO_PORT: '34210', GENBOOK_DEMO_WEB_PORT: '34211' });
const host = '127.0.0.1:34210';
function send(state, op, body, headers = {}) {
  return dispatch(state, new Request(`http://${host}/${op}`, {
    method: 'POST', headers: { host, origin: 'http://127.0.0.1:34211', authorization: `Bearer ${secret}`,
      'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
  }));
}
async function login(state, account, token) {
  const response = await send(state, 'login', { account, token });
  assert.equal(response.status, 200);
  return (await response.json()).token;
}
const counts = state => ({ bookCount: state.books.length, pdfCount: state.pdfs.size });

test('reset revokes all tabs', async () => {
  const state = createState();
  const generation = state.generation;
  const initial = counts(state);
  const owner = await login(state, 'owner');
  const peer = await login(state, 'peer');
  state.books.push({ id: '999' });
  state.pdfs.set('999', Buffer.from('sample'));
  state.audit.push({ event: 'sample' });
  state.retries.set('key', 1);
  state.administrators.add('peer');
  const beforeSwitch = counts(state);
  const token = await login(state, 'admin', owner);
  const afterSwitch = counts(state);
  assert.equal(afterSwitch.bookCount, beforeSwitch.bookCount);
  assert.equal((await send(state, 'session', { token: owner })).status, 401);
  const wrongOrigin = await send(state, 'reset', { token, confirmed: true }, { origin: 'http://127.0.0.1:34212' });
  assert.equal(wrongOrigin.status, 403);
  for (const confirmed of [false, 'true', undefined]) assert.equal((await send(state, 'reset', { token, confirmed })).status, 400);
  assert.deepEqual(counts(state), beforeSwitch);
  assert.equal((await send(state, 'reset', { token, confirmed: true })).status, 200);
  const oldTab = await send(state, 'session', { token: peer });
  assert.equal(oldTab.status, 401);
  assert.equal((await send(state, 'session', { token })).status, 401);
  const afterReset = counts(state);
  assert.deepEqual(afterReset, initial);
  assert.equal(state.pdfs.has('999'), false);
  assert.notEqual(state.generation, generation);
  assert.equal(state.retries.size, 0);
  assert.equal(state.audit.length, 0);
  assert.ok(!state.administrators.has('peer'));
});

test('loopback credentials, session actor, access, expiry and unknown operations', async () => {
  const state = createState();
  for (const headers of [{ host: 'localhost:34210' }, { authorization: '' }, { origin: '' }]) {
    assert.equal((await send(state, 'login', { account: 'owner' }, headers)).status, 403);
  }
  assert.equal((await send(state, 'login', { account: 'toString' })).status, 400);
  for (const account of ['owner', 'peer', 'other', 'admin', 'manager']) {
    const token = await login(state, account);
    const session = await (await send(state, 'session', { token })).json();
    assert.equal(session.identity.staffId, account);
    assert.ok(!session.token);
    assert.equal(session.generation, state.generation);
    const access = await (await send(state, 'permissions/access', { token, staffId: 'admin' })).json();
    assert.deepEqual(access, { canAccess: ['manager', 'admin'].includes(account), administrator: account === 'admin' });
    assert.equal((await send(state, 'unsupported', { token })).status, 404);
    assert.equal((await send(state, 'logout', { token })).status, 200);
    assert.equal((await send(state, 'permissions/access', { token })).status, 401);
  }
  const token = await login(state, 'owner');
  state.sessions.get(token).expiresAt = 0;
  assert.equal((await send(state, 'reset', { token, confirmed: true })).status, 401);
  assert.ok(state.managers.get('1').has('admin'));
});
