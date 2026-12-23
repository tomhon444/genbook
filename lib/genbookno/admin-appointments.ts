export type AppointmentKind = 'grant' | 'revoke';
export type AppointmentPerson = { staffId: string; displayName: string | null; uniStaffId?: string | null; departmentName?: string | null };
export type AppointmentEvent = {
  id: string; action: AppointmentKind; targetStaffId: string; targetName: string | null; actorStaffId: string;
  reason: string; beforeAdministrator: boolean; afterAdministrator: boolean; createdAt: string;
};
export type AppointmentList<T> = { items: T[]; total: number; page: number; pageSize: number; ready: boolean; version: number | null };
export type AppointmentChange = { requestId: string; targetStaffId: string; expectedVersion: number } & (
  { action: 'grant'; reason?: string } | { action: 'revoke'; reason: string }
);

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const staff = /^[A-Za-z0-9_-]{1,20}$/;
const only = (object: object, keys: string[]) => Object.keys(object).every(key => keys.includes(key));

export function parseAppointmentChange(input: unknown): AppointmentChange | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const v = input as Record<string, unknown>;
  if (typeof v.requestId !== 'string' || !uuid.test(v.requestId)) return null;
  if (!only(v, ['requestId', 'action', 'targetStaffId', 'reason', 'expectedVersion'])) return null;
  if (v.action !== 'grant' && v.action !== 'revoke') return null;
  if (typeof v.targetStaffId !== 'string' || !staff.test(v.targetStaffId)) return null;
  if (v.reason !== undefined && (typeof v.reason !== 'string' || v.reason.length > 500)) return null;
  if (typeof v.expectedVersion !== 'number' || !Number.isSafeInteger(v.expectedVersion) || v.expectedVersion < 0 || v.expectedVersion >= Number.MAX_SAFE_INTEGER) return null;
  const base = { requestId: v.requestId, targetStaffId: v.targetStaffId, expectedVersion: v.expectedVersion };
  if (v.action === 'revoke') return v.reason?.trim() ? { ...base, action: 'revoke', reason: v.reason } : null;
  return { ...base, action: 'grant', ...(v.reason !== undefined && { reason: v.reason }) };
}

export function appointmentQuery(request: Request) {
  const params = new URL(request.url).searchParams;
  if ([...params.keys()].some(key => params.getAll(key).length !== 1)) return null;
  const operation = params.get('operation');
  if (operation === 'staff') {
    const q = params.get('q')?.trim();
    return q && q.length >= 2 && q.length <= 100 && [...params.keys()].every(key => key === 'operation' || key === 'q') ? { operation, body: { q } } : null;
  }
  if (operation !== 'list' || [...params.keys()].some(key => !['operation', 'view', 'page', 'pageSize'].includes(key))) return null;
  const view = params.get('view'), page = params.get('page'), pageSize = params.get('pageSize');
  if ((view !== 'administrators' && view !== 'history') || (page !== null && (!/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000)) || (pageSize !== null && !['20', '50', '100'].includes(pageSize))) return null;
  return { operation, body: { view, ...(page && { page }), ...(pageSize && { pageSize }) } };
}
