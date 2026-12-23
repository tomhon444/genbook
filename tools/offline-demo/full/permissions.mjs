import { isDeepStrictEqual } from 'node:util';

const messages = { 400: 'ข้อมูลไม่ถูกต้อง', 401: 'กรุณาเข้าสู่ระบบอีกครั้ง', 403: 'ไม่มีสิทธิ์ดำเนินการ', 404: 'ไม่พบรายการ', 409: 'ข้อมูลเปลี่ยนแปลง กรุณาโหลดใหม่และตรวจสอบอีกครั้ง', 503: 'บันทึกประวัติไม่ได้' };
export function check(condition, status = 400) {
  if (!condition) throw Response.json({ message: messages[status] }, { status });
}
export function only(obj, keys) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every(k => keys.includes(k)));
}
export const active = person => Boolean(person && person.active !== false);
export function matches(q = '', ...values) {
  check(typeof q === 'string' && q.length <= 100);
  return values.some(v => String(v ?? '').toLowerCase().includes(q.trim().toLowerCase()));
}
export function page(key, rows, filters = {}) {
  const { page = '1', pageSize = '20', q = '' } = filters;
  check(typeof q === 'string' && q.length <= 100 && /^[1-9]\d{0,4}$/.test(page) && Number(page) <= 10000 && ['20', '50', '100'].includes(pageSize));
  return { [key]: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page: Number(page), pageSize: Number(pageSize) };
}
export const ready = (state, scope) => ({ ready: true, version: state.adminVersions.get(scope) ?? 0 });

// Callers authorize before replay. Prepare a validated change without touching live data.
export function change({ state, actor, now }, scope, input, fields, prepare) {
  only(input, ['requestId', 'action', 'expectedVersion', 'reason', ...fields]);
  const { requestId, action, expectedVersion, reason = '' } = input;
  check(typeof requestId === 'string' && /^[a-f\d]{8}-[a-f\d]{4}-[1-5][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(requestId));
  check(Number.isSafeInteger(expectedVersion) && expectedVersion >= 0 && expectedVersion < Number.MAX_SAFE_INTEGER);
  check(typeof reason === 'string' && reason.length <= 500);
  const actorStaffId = actor.staffId;
  const request = { scope, actorStaffId, input: { ...input, reason: reason.trim() } };
  const retry = state.adminRequests.get(requestId);
  if (retry) {
    check(isDeepStrictEqual(request, retry.request), 409);
    return retry.result;
  }
  check(ready(state, scope).version === expectedVersion, 409);
  const { result, event, apply } = prepare();
  const version = expectedVersion + Number(result.changed);
  const receipt = { ...result, action, version, requestId };
  const entry = structuredClone({ ...event, scope, id: String(state.audit.length + 1), actorStaffId, actorId: actorStaffId,
    action, requestId, changed: result.changed, reason: reason.trim(), createdAt: now });
  const saved = structuredClone({ request, result: receipt });
  try { state.audit.push(entry); } catch { check(false, 503); }
  apply();
  state.adminVersions.set(scope, version);
  state.adminRequests.set(requestId, saved);
  return receipt;
}

const staffId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(value);
function person(state, id) {
  const { displayName = id, departmentName = '' } = state.staff.get(id) ?? {};
  return { staffId: id, displayName, departmentName };
}
function history(state, scope, filters) {
  only(filters, ['personId', 'from', 'to', 'page', 'pageSize']);
  const { personId, from, to } = filters;
  check(personId === undefined || staffId(personId));
  for (const day of [from, to]) {
    if (day === undefined) continue;
    check(typeof day === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day));
  }
  check(!from || !to || from <= to);
  const events = state.audit.filter(e => e.scope === scope && (!personId || [e.actorStaffId, e.targetStaffId].includes(personId))
    && (!from || e.createdAt.slice(0, 10) >= from) && (!to || e.createdAt.slice(0, 10) <= to)).reverse();
  return page('events', events.map(({ id, action, actorStaffId, targetStaffId, reason, before, after, changed, createdAt, globalUsage }) => ({
    id, action, actor: person(state, actorStaffId), target: person(state, targetStaffId), reason, before, after, changed, createdAt, globalUsage,
  })), filters);
}

function candidates(state, q) {
  check(typeof q === 'string' && q.trim().length >= 2 && q.length <= 100);
  return [...state.staff.values()].filter(p => active(p) && matches(q, p.staffId, p.displayName))
    .map(p => person(state, p.staffId));
}

function appointments(ctx, op, body) {
  const { state } = ctx;
  const scope = 'appointments';
  const ids = state.administrators;
  if (op === 'admin-appointments/staff') {
    only(body, ['q']);
    return { staff: candidates(state, body.q).filter(p => !ids.has(p.staffId)) };
  }
  if (op === 'admin-appointments/list') {
    only(body, ['view', 'page', 'pageSize']);
    check(['administrators', 'history'].includes(body.view));
    const items = body.view === 'administrators' ? [...ids].map(id => person(state, id))
      : state.audit.filter(e => e.scope === scope).reverse().map(({ id, action, targetStaffId, actorStaffId, reason, before, after, createdAt }) => ({
        id, action, targetStaffId, actorStaffId, reason, createdAt, targetName: person(state, targetStaffId).displayName,
        beforeAdministrator: before, afterAdministrator: after,
      }));
    return { ...ready(state, scope), ...page('items', items, body) };
  }
  check(op === 'admin-appointments/change', 404);
  only(body, ['input']);
  return change(ctx, scope, body.input, ['targetStaffId'], () => {
    const { action, targetStaffId, reason } = body.input;
    check(staffId(targetStaffId) && ['grant', 'revoke'].includes(action));
    const before = ids.has(targetStaffId), after = action === 'grant';
    if (after) check(active(state.staff.get(targetStaffId)));
    else {
      check(reason?.trim());
      check([...ids].some(id => id !== targetStaffId && active(state.staff.get(id))), 409);
    }
    return { result: { targetStaffId, changed: before !== after }, event: { targetStaffId, before, after },
      apply: () => after ? ids.add(targetStaffId) : ids.delete(targetStaffId) };
  });
}

export function permissions(ctx, op, body) {
  const { state, actor } = ctx;
  const administrator = state.administrators.has(actor.staffId);
  const manages = id => state.managers.get(id)?.has(actor.staffId);
  const canAccess = administrator || [...state.series.keys()].some(manages);
  if (op === 'permissions/access') {
    only(body, []);
    return { administrator, canAccess };
  }
  if (op.startsWith('admin-appointments/')) {
    check(administrator, 403);
    return appointments(ctx, op, body);
  }
  const { filters = {} } = body;
  if (op === 'permissions/series') {
    check(canAccess, 403);
    only(body, ['filters']);
    only(filters, ['q', 'page', 'pageSize']);
    const rows = [...state.series.values()].filter(s => (administrator || manages(s.id)) && matches(filters.q, s.name, s.id, s.prefix))
      .map(({ id, name, prefix, departmentId }) => ({ id, name, prefix, globalUsage: departmentId === '*' }));
    return { administrator, ...page('series', rows, filters) };
  }
  check(['permissions/members', 'permissions/history', 'permissions/usage/state', 'permissions/managers/state',
    'permissions/staff', 'permissions/usage/staff', 'permissions/usage/change', 'permissions/managers/change'].includes(op), 404);
  const seriesId = op.endsWith('/change') ? body.input?.seriesId : body.seriesId;
  const manager = state.managers.get(seriesId)?.has(actor.staffId);
  const readMembers = ['permissions/members', 'permissions/history'].includes(op);
  const usage = op.startsWith('permissions/usage/');
  check(readMembers ? administrator || manager : usage ? manager : administrator, 403);
  check(typeof seriesId === 'string' && /^\d{1,11}$/.test(seriesId) && Number(seriesId) > 0 && Number(seriesId) <= 4294967295);
  const row = state.series.get(seriesId);
  check(row, 404);
  const globalUsage = row.departmentId === '*';
  const series = { id: seriesId, name: row.name, prefix: row.prefix, globalUsage };
  const kind = readMembers ? body.kind : usage ? 'users' : 'managers';
  check(['users', 'managers'].includes(kind));
  const scope = `${kind}:${seriesId}`;
  const mapping = kind === 'users' ? state.usage : state.managers;
  const ids = mapping.get(seriesId) ?? new Set();
  if (readMembers) {
    only(body, ['seriesId', 'kind', 'filters']);
    if (op === 'permissions/history') return { series, kind, ...history(state, scope, filters) };
    only(filters, ['q', 'page', 'pageSize']);
    const rows = [...ids].map(id => person(state, id)).filter(p => matches(filters.q, p.displayName, p.departmentName, p.staffId));
    return { series, kind, ...page('members', rows, filters) };
  }
  if (op.endsWith('/staff')) {
    only(body, ['seriesId', 'q']);
    const staff = candidates(state, body.q).map(p => ({ ...p, hasPermission: ids.has(p.staffId) }));
    return { staff, ...(usage && { globalUsage }) };
  }
  if (op.endsWith('/state')) {
    only(body, ['seriesId']);
    return ready(state, scope);
  }
  if (['permissions/usage/change', 'permissions/managers/change'].includes(op)) {
    only(body, ['input']);
    return change(ctx, scope, body.input, ['seriesId', 'targetStaffId'], () => {
      const { action, targetStaffId } = body.input;
      check(staffId(targetStaffId) && ['grant', 'revoke'].includes(action));
      const before = ids.has(targetStaffId), after = action === 'grant';
      if (after) {
        check(active(state.staff.get(targetStaffId)));
        check(!usage || !globalUsage, 409);
      }
      const result = { targetStaffId, seriesId, changed: before !== after, ...(usage && { globalUsage }) };
      return { result, event: { ...result, before, after }, apply() {
        if (after) ids.add(targetStaffId); else ids.delete(targetStaffId);
        mapping.set(seriesId, ids);
      } };
    });
  }
  check(false, 404);
}
