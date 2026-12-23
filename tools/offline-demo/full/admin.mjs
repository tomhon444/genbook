import { check, permissions, active } from './permissions.mjs';
import { configuration, initializeCatalog } from './configuration.mjs';

export function initializeAdmin(state) {
  if (state.adminVersions) return;
  state.adminVersions = new Map();
  state.adminRequests = new Map();
  state.usage = new Map([['1', new Set(['owner', 'admin', 'manager'])]]);
  initializeCatalog(state);
}

export function mayUse({ state, actor }, seriesId) {
  const series = state.series.get(seriesId);
  return Boolean(active(state.staff.get(actor?.staffId)) && series?.active && state.catalogBooks.get(series.bookId)?.active
    && (series.departmentId === '*' || state.usage.get(seriesId)?.has(actor.staffId)));
}

export function issueSeries(ctx) {
  return [...ctx.state.series.values()].filter(s => mayUse(ctx, s.id))
    .map(({ id, name, prefix }) => ({ id, label: name, prefix }));
}

export function admin(ctx, op, body = {}) {
  try {
    check(active(ctx.state.staff.get(ctx.actor?.staffId)), 401);
    check(body && typeof body === 'object' && !Array.isArray(body));
    const handler = op.startsWith('configuration/') ? configuration : permissions;
    return Response.json(handler(ctx, op, body));
  } catch (error) {
    if (error instanceof Response) return error;
    throw error;
  }
}
