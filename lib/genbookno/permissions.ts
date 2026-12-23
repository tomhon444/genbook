/** Public read models shared by the permissions UI and service API clients. */
export type PermissionsAccess = { canAccess: boolean; administrator: boolean };
export type PermissionsSeries = { id: string; name: string; prefix: string; globalUsage: boolean };
export type PermissionsSeriesResult = {
  administrator: boolean; series: PermissionsSeries[]; total: number; page: number; pageSize: number;
};
export type PermissionsMember = { staffId: string; displayName: string; departmentName: string; uniStaffId?: string | null };
export type PermissionsMembersResult = {
  series: PermissionsSeries; kind: 'managers' | 'users'; members: PermissionsMember[];
  total: number; page: number; pageSize: number;
};

export type ManagerState = { ready: boolean; version: number | null; reason?: string };
export type PermissionsCandidate = PermissionsMember & { hasPermission: boolean };
export type PermissionsStaffResult = { staff: PermissionsCandidate[] };
export type UsageStaffResult = PermissionsStaffResult & { globalUsage: boolean };

/** Unknown status must never enable a grant while the service is being updated. */
export function canGrantStaff(person: PermissionsCandidate, globalUsage = false) {
  return person.hasPermission === false && globalUsage === false;
}
export type ManagerChangeInput = {
  seriesId: string; targetStaffId: string; action: 'grant' | 'revoke'; reason?: string;
  requestId: string; expectedVersion: number;
};
export type ManagerChangeResult = Pick<ManagerChangeInput, 'seriesId' | 'targetStaffId' | 'action' | 'requestId'> & {
  changed: boolean; version: number;
};

export type UsageState = ManagerState;
export type UsageChangeInput = ManagerChangeInput;
export type UsageChangeResult = ManagerChangeResult & { globalUsage: boolean };

export type PermissionHistoryKind = 'managers' | 'users';
export type PermissionHistoryEvent = {
  id: string; actor: PermissionsMember; target: PermissionsMember;
  action: 'grant' | 'revoke'; reason: string;
  before: boolean; after: boolean; changed: boolean; createdAt: string;
  globalUsage?: boolean;
};
export type PermissionHistoryResult = {
  series: PermissionsSeries; kind: PermissionHistoryKind; events: PermissionHistoryEvent[];
  total: number; page: number; pageSize: number;
};

export function permissionHistoryQuery(request: Request) {
  const query = permissionsQuery(request, ['seriesId', 'kind', 'page', 'pageSize', 'personId', 'from', 'to']);
  if (!query || !/^\d{1,11}$/.test(query.seriesId ?? '') || Number(query.seriesId) < 1 || Number(query.seriesId) > 4294967295
    || !['managers', 'users'].includes(query.kind)) return null;
  if (query.personId !== undefined && !/^[A-Za-z0-9_-]{1,20}$/.test(query.personId)) return null;
  for (const field of ['from', 'to']) {
    const value = query[field];
    if (value === undefined) continue;
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  }
  if (query.from && query.to && query.from > query.to) return null;
  return query;
}

/** Usage mutations share the exact input vocabulary, but have a separate endpoint/ledger. */
export const parseUsageChange = (value: unknown): UsageChangeInput | null => parseManagerChange(value);

/** Exact mutation vocabulary; identity is supplied separately by the server. */
export function parseManagerChange(value: unknown): ManagerChangeInput | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const keys = ['seriesId', 'targetStaffId', 'action', 'reason', 'requestId', 'expectedVersion'];
  if (keys.filter(key => key !== 'reason').some(key => !Object.hasOwn(input, key)) || Object.keys(input).some(key => !keys.includes(key))
    || typeof input.seriesId !== 'string' || !/^\d{1,11}$/.test(input.seriesId) || Number(input.seriesId) < 1 || Number(input.seriesId) > 4294967295
    || typeof input.targetStaffId !== 'string' || !/^[A-Za-z0-9_-]{1,20}$/.test(input.targetStaffId)
    || typeof input.action !== 'string' || !['grant', 'revoke'].includes(input.action)
    || (Object.hasOwn(input, 'reason') && (typeof input.reason !== 'string' || input.reason.length > 500))
    || typeof input.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId)
    || typeof input.expectedVersion !== 'number' || !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 0 || input.expectedVersion >= Number.MAX_SAFE_INTEGER) return null;
  return {
    seriesId: input.seriesId, targetStaffId: input.targetStaffId, action: input.action as 'grant' | 'revoke',
    reason: typeof input.reason === 'string' ? input.reason.trim() : '', requestId: input.requestId, expectedVersion: input.expectedVersion,
  };
}

/** Reject unknown and repeated query fields before forwarding trusted identity. */
export function permissionsQuery(request: Request, fields: readonly string[]) {
  const params = new URL(request.url).searchParams;
  const values: Record<string, string> = {};
  for (const key of params.keys()) {
    if (!fields.includes(key) || params.getAll(key).length !== 1) return null;
    const value = params.get(key)!.trim();
    if (value.length > 100) return null;
    values[key] = value;
  }
  if (values.page !== undefined && (!/^[1-9]\d{0,4}$/.test(values.page) || Number(values.page) > 10000)) return null;
  if (values.pageSize !== undefined && !['20', '50', '100'].includes(values.pageSize)) return null;
  return values;
}
