import { randomBytes, timingSafeEqual } from 'node:crypto';
import { accounts, now, reset } from './state.mjs';
import { admin, mayUse } from './admin.mjs';
import { read } from './read.mjs';

const fail = (status, message) => Response.json({ message }, { status });
const invalid = () => fail(400, 'ข้อมูลไม่ถูกต้อง');
const unsupported = () => fail(404, 'เดโมไม่รองรับรายการนี้');
const validPort = port => /^[1-9]\d{0,4}$/.test(port) && Number(port) <= 65535;
function trusted(request) {
  const { GENBOOK_DEMO_PORT: port, GENBOOK_DEMO_WEB_PORT: web, GENBOOK_DEMO_SECRET: secret } = process.env;
  const url = new URL(request.url);
  const bearer = request.headers.get('authorization') ?? '';
  return validPort(port) && validPort(web) && /^[a-f0-9]{64}$/.test(secret)
    && url.origin === `http://127.0.0.1:${port}` && !url.search && !url.hash
    && request.headers.get('host') === url.host && request.headers.get('origin') === `http://127.0.0.1:${web}`
    && /^Bearer [a-f0-9]{64}$/.test(bearer) && timingSafeEqual(Buffer.from(bearer), Buffer.from(`Bearer ${secret}`));
}

import { issue } from './issue.mjs';
import { documentAction } from './document.mjs';
const handlers = { read, issue, document: documentAction, admin };
function route(ctx, op, body) {
  if (['books/overview', 'books/detail', 'books/sources', 'search', 'history', 'detail'].includes(op)) return handlers.read(ctx, op, body);
  if (['books/preview', 'books/issue', 'books/issue-backdated'].includes(op)) return handlers.issue(ctx, op, body);
  if (['books/amend', 'books/cancel', 'books/no-pdf', 'books/pdf', 'books/upload-pdf'].includes(op)) return handlers.document(ctx, op, body);
  if (op === 'permissions/access') {
    const { state, actor } = ctx;
    const administrator = state.administrators.has(actor.staffId);
    const manager = [...state.managers.values()].some(ids => ids.has(actor.staffId));
    return Response.json({ administrator, canAccess: administrator || manager });
  }
  if (/^(permissions|configuration|admin-appointments)\//.test(op)) return handlers.admin(ctx, op, body);
  return unsupported();
}

export async function dispatch(state, request) {
  if (!trusted(request)) return fail(403, 'ช่องทางไม่ถูกต้อง');
  if (request.method !== 'POST') return fail(405, 'วิธีเรียกไม่ถูกต้อง');
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
  const generation = state.generation;
  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid();
  // No await between session validation and mutation, including reset.
  const expired = () => fail(401, 'กรุณาเข้าสู่ระบบอีกครั้ง');
  if (state.generation !== generation) return expired();
  const op = new URL(request.url).pathname.slice(1);
  const { token, ...body } = input;
  delete body.staffId;
  if (op === 'login') {
    if (!accounts.some(([id]) => id === body.account) || !state.staff.has(body.account)) return invalid();
    if (token) state.sessions.delete(token);
    const next = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
    state.sessions.set(next, { generation, staffId: body.account, expiresAt });
    return Response.json({ token: next, expiresAt });
  }
  const session = state.sessions.get(token);
  const actor = session && state.staff.get(session.staffId);
  if (!actor || session.generation !== generation || session.expiresAt <= Date.now()) {
    state.sessions.delete(token);
    return expired();
  }
  if (op === 'session') {
    const { staffId, displayName, departmentId, departmentName } = actor;
    return Response.json({ generation, identity: { staffId, displayName, departmentId, departmentName }, expiresAt: session.expiresAt });
  }
  if (op === 'logout') state.sessions.delete(token);
  else if (op === 'reset') {
    if (body.confirmed !== true) return invalid();
    reset(state);
  } else return route({ state, actor, now, mayUse }, op, body);
  return Response.json({ ok: true });
}
