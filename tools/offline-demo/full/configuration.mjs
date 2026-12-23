import { check, only, page, matches, change, ready } from './permissions.mjs';
import { isDeepStrictEqual } from 'node:util';

const indexed = rows => new Map(rows.map(row => [row.id, row]));
export function initializeCatalog(state) {
  state.departments ??= [...new Map([...state.staff.values()].map(p => [p.departmentId,
    { id: p.departmentId, name: p.departmentName }])).values()];
  state.types = indexed([
    { id: '1', name: 'หนังสือสาธิต', confidentiality: 'y' },
    { id: '2', name: 'หนังสือทั่วไป', confidentiality: 'n' },
  ]);
  state.catalogBooks = indexed([
    { id: '1', name: 'หนังสือสาธิต', typeId: '1', departmentId: '1', alias: 'สาธิต', active: true },
    { id: '2', name: 'หนังสือสำรอง', typeId: '1', departmentId: '2', alias: '', active: false },
  ]);
  state.series = indexed([
    { id: '1', bookId: '1', name: 'ชุดเลขสาธิต', departmentId: '1', prefix: 'DEMO', yearMode: 'y', year: 2569, active: true },
    { id: '2', bookId: '1', name: 'ชุดเลขสำรอง', departmentId: '2', prefix: 'DEMO2', yearMode: 'y', year: 2569, active: false },
  ]);
  state.nextCatalogId = { types: 3, books: 3, series: 3 };
}

const scope = 'configuration';
const validId = (id, entity) => typeof id === 'string' && /^\d{1,10}$/.test(id) && Number(id) > 0
  && Number(id) <= (entity === 'books' ? 2147483647 : 4294967295);
function catalog(state, entity) {
  check(['types', 'books', 'series'].includes(entity));
  return { types: state.types, books: state.catalogBooks, series: state.series }[entity];
}
const history = (state, entity, id) => state.audit.filter(e => e.scope === scope && e.entity === entity && e.targetId === id);
const locks = { types: ['confidentiality'], books: ['name', 'typeId', 'departmentId', 'alias'], series: ['bookId', 'departmentId', 'prefix', 'yearMode'] };

function detail(state, entity, row) {
  const { id } = row;
  const children = entity === 'types' ? [...state.catalogBooks.values()].filter(b => b.typeId === id)
    : entity === 'books' ? [...state.series.values()].filter(s => s.bookId === id) : [];
  const seriesIds = new Set(entity === 'series' ? [id] : entity === 'books' ? children.map(s => s.id) : []);
  const count = rows => [...(rows?.values() ?? [])].filter(r => seriesIds.has(r.seriesId)).length;
  const documents = count(state.books) + count(state.legacy);
  const reservations = count(state.reservations);
  const used = entity === 'types' ? children.length > 0 : documents + reservations > 0;
  const related = map => [...seriesIds].reduce((n, key) => n + (map.get(key)?.size ?? 0), 0);
  const counts = { children: children.length, documents, reservations, managers: related(state.managers), users: related(state.usage),
    history: history(state, entity, id).length + state.audit.filter(e => seriesIds.has(e.seriesId) && ['users:', 'managers:'].some(p => e.scope === p + e.seriesId)).length };
  const canDelete = Object.values(counts).every(n => n === 0);
  const item = { ...row, used };
  delete item.year;
  if (entity === 'series') item.parentActive = state.catalogBooks.get(row.bookId)?.active === true;
  return { item, impact: { ...counts, canDelete, lockedFields: used ? locks[entity] : [] } };
}

function validate(state, input, previous) {
  const { entity, data, confirmGlobalUsage } = input;
  const text = (key, max, required = true) => check(typeof data[key] === 'string' && data[key].length <= max
    && (!required || data[key].trim() || data[key] === previous?.[key]));
  only(data, entity === 'types' ? ['name', 'confidentiality'] : entity === 'books' ? [...locks.books, 'active'] : [...locks.series, 'name', 'active']);
  text('name', { types: 50, books: 100, series: 200 }[entity]);
  check(confirmGlobalUsage === undefined || (entity === 'series' && typeof confirmGlobalUsage === 'boolean'));
  if (entity === 'types') {
    text('confidentiality', 1, false);
    check(['y', 'n'].includes(data.confidentiality) || data.confidentiality === previous?.confidentiality);
    return;
  }
  check(typeof data.active === 'boolean');
  text('departmentId', entity === 'books' ? 100 : 45);
  const global = entity === 'series' && data.departmentId === '*';
  check(global || state.departments.some(d => d.id === data.departmentId) || data.departmentId === previous?.departmentId, 409);
  if (entity === 'books') {
    text('alias', 200, false);
    check(validId(data.typeId, 'books'));
    check(state.types.has(data.typeId), 409);
  } else {
    check(validId(data.bookId, 'books'));
    check(state.catalogBooks.get(data.bookId)?.active || data.bookId === previous?.bookId, 409);
    text('prefix', 30);
    check(/\d/.test(data.prefix) || data.prefix === previous?.prefix);
    check(['y', 'b'].includes(data.yearMode) || (data.yearMode === '' && previous?.yearMode === ''));
    if (global !== (previous?.departmentId === '*')) check(confirmGlobalUsage === true);
  }
}

function prepare(state, input) {
  const { entity, action, data } = input;
  const rows = catalog(state, entity);
  check(['create', 'update', 'delete'].includes(action));
  const create = action === 'create';
  check(create ? input.id === undefined : validId(input.id, entity));
  const id = create ? String(state.nextCatalogId[entity]) : input.id;
  const old = rows.get(id);
  check(create ? !old : old, create ? 409 : 404);
  const current = old && detail(state, entity, old);
  let next = null;
  if (action === 'delete') {
    check(data === undefined && input.confirmGlobalUsage === undefined);
    check(current.impact.canDelete, 409);
  } else {
    validate(state, input, old);
    for (const key of current?.impact.lockedFields ?? []) check(old[key] === data[key], 409);
    next = { id, ...data };
    // Current simulated business date is December 2026, after the fiscal rollover.
    if (entity === 'series') next.year = data.yearMode === 'b' ? 2570 : 2569;
  }
  const before = current?.item ?? null;
  const after = next && detail(state, entity, next).item;
  return { result: { entity, id, changed: !isDeepStrictEqual(before, after) }, event: { entity, targetId: id, before, after },
    apply() {
      if (create) state.nextCatalogId[entity]++;
      if (next) rows.set(id, next);
      else {
        rows.delete(id);
        if (entity === 'series') {
          state.managers.delete(id);
          state.usage.delete(id);
        }
      }
    } };
}

export function configuration(ctx, op, body) {
  const { state, actor } = ctx;
  check(state.administrators.has(actor.staffId), 403);
  if (op === 'configuration/references') {
    only(body, []);
    return { types: [...state.types.values()].map(({ id, name }) => ({ id, name })), departments: state.departments,
      books: [...state.catalogBooks.values()].map(({ id, name, active }) => ({ id, name, active })) };
  }
  if (op === 'configuration/change') {
    only(body, ['input']);
    return change(ctx, scope, body.input, ['entity', 'data', 'id', 'confirmGlobalUsage'], () => prepare(state, body.input));
  }
  check(['configuration/list', 'configuration/detail', 'configuration/history'].includes(op), 404);
  const { entity, id, filters = {} } = body;
  const rows = catalog(state, entity);
  if (op === 'configuration/list') {
    only(body, ['entity', 'filters']);
    only(filters, ['q', 'active', 'page', 'pageSize', 'bookId']);
    const { q, active = 'all', bookId } = filters;
    check(['all', 'active', 'inactive'].includes(active));
    check(bookId === undefined || (entity === 'series' && validId(bookId, 'books')));
    const items = [...rows.values()].filter(r => (!bookId || r.bookId === bookId)
      && (active === 'all' || r.active === (active === 'active')) && matches(q, r.id, r.name, r.alias, r.prefix))
      .map(row => detail(state, entity, row).item);
    return { ...page('items', items, filters), ...ready(state, scope) };
  }
  check(validId(id, entity));
  if (op === 'configuration/history') {
    only(body, ['entity', 'id', 'filters']);
    only(filters, ['page', 'pageSize']);
    const events = history(state, entity, id).reverse().map(({ id, actorStaffId, action, before, after, reason, changed, createdAt }) =>
      ({ id, actorStaffId, action, before, after, reason, changed, createdAt }));
    return page('events', events, filters);
  }
  only(body, ['entity', 'id']);
  check(rows.has(id), 404);
  return { ...detail(state, entity, rows.get(id)), ...ready(state, scope) };
}
