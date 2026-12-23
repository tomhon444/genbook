/** Public configuration contract. Authority always comes from the server session. */
export type ConfigurationEntity = 'books' | 'series';
export type BookTypeConfiguration = { id: string; name: string; confidentiality: string; used: boolean };
export type BookConfiguration = {
  id: string; name: string; typeId: string; departmentId: string; alias: string; active: boolean; used: boolean;
};
export type SeriesConfiguration = {
  id: string; bookId: string; departmentId: string; name: string; prefix: string;
  yearMode: 'y' | 'b' | ''; active: boolean; used: boolean; parentActive: boolean;
};
export type ConfigurationItem = BookConfiguration | SeriesConfiguration;
export type ConfigurationImpact = {
  children: number; documents: number; reservations: number; managers: number; users: number;
  history: number; canDelete: boolean; lockedFields: string[];
};
export type ConfigurationList = { items: ConfigurationItem[]; total: number; page: number; pageSize: number; version: number; ready: boolean };
export type ConfigurationDetail = { item: ConfigurationItem; impact: ConfigurationImpact; version: number; ready: boolean };
export type ConfigurationReferences = {
  types: { id: string; name: string }[]; departments: { id: string; name: string }[];
  displayDepartments?: { id: string; name: string }[];
  books: { id: string; name: string; active: boolean }[];
};
export type BookConfigurationData = Omit<BookConfiguration, 'id' | 'used'>;
export type SeriesConfigurationData = Omit<SeriesConfiguration, 'id' | 'used' | 'parentActive'>;
export type ConfigurationChangeInput = {
  entity: ConfigurationEntity | 'types'; action: 'create' | 'update' | 'delete'; id?: string;
  data?: BookConfigurationData | SeriesConfigurationData | Pick<BookTypeConfiguration, 'name' | 'confidentiality'>; reason?: string; requestId: string;
  expectedVersion: number; confirmGlobalUsage?: boolean;
};
export type ConfigurationChangeResult = {
  entity: ConfigurationEntity; id: string; action: ConfigurationChangeInput['action'];
  changed: boolean; version: number; requestId: string;
};
export type ConfigurationHistoryEvent = {
  id: string; actorStaffId: string; action: ConfigurationChangeInput['action']; reason: string;
  before: ConfigurationItem | null; after: ConfigurationItem | null; changed: boolean; createdAt: string;
};
export type ConfigurationHistory = { events: ConfigurationHistoryEvent[]; total: number; page: number; pageSize: number };

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown, maximum = 4294967295) => typeof value === 'string' && /^\d{1,10}$/.test(value) && Number(value) > 0 && Number(value) <= maximum;
const text = (value: unknown, maximum: number, required = true) => typeof value === 'string' && value.length <= maximum && (!required || !!value.trim());
const fields = (value: Record<string, unknown>, names: string[]) => Object.keys(value).length === names.length && Object.keys(value).every(key => names.includes(key));

export function parseConfigurationChange(value: unknown): ConfigurationChangeInput | null {
  if (!record(value) || Object.keys(value).some(key => !['entity', 'action', 'id', 'data', 'reason', 'requestId', 'expectedVersion', 'confirmGlobalUsage'].includes(key))
    || !['books', 'series', 'types'].includes(String(value.entity)) || !['create', 'update', 'delete'].includes(String(value.action))
    || (Object.hasOwn(value, 'reason') && !text(value.reason, 500, false)) || typeof value.requestId !== 'string'
    || !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value.requestId)
    || typeof value.expectedVersion !== 'number' || !Number.isSafeInteger(value.expectedVersion) || value.expectedVersion < 0 || value.expectedVersion >= Number.MAX_SAFE_INTEGER
    || (value.confirmGlobalUsage !== undefined && typeof value.confirmGlobalUsage !== 'boolean')) return null;
  if (value.action === 'create' ? value.id !== undefined : !id(value.id, value.entity === 'books' ? 2147483647 : 4294967295)) return null;
  if (value.action === 'delete') {
    if (value.data !== undefined || value.confirmGlobalUsage !== undefined) return null;
  } else {
    const data = value.data;
    if (!record(data)) return null;
    if (value.entity === 'types') {
      if (!fields(data, ['name', 'confidentiality']) || !text(data.name, 50) || typeof data.confidentiality !== 'string' || data.confidentiality.length > 1
        || (value.action === 'create' && !['n', 'y'].includes(data.confidentiality)) || value.confirmGlobalUsage !== undefined) return null;
    } else if (typeof data.active !== 'boolean' || !text(data.name, value.entity === 'books' ? 100 : 200, value.action === 'create')) return null;
    else if (value.entity === 'books') {
      if (!fields(data, ['name', 'typeId', 'departmentId', 'alias', 'active']) || !(value.action === 'create' ? id(data.typeId, 2147483647) : text(data.typeId, 10, false))
        || !text(data.departmentId, 100, value.action === 'create') || (value.action === 'create' && data.departmentId === '*') || !text(data.alias, 200, false) || value.confirmGlobalUsage !== undefined) return null;
    } else if (!fields(data, ['bookId', 'departmentId', 'name', 'prefix', 'yearMode', 'active']) || !id(data.bookId, 2147483647)
      || !text(data.departmentId, 45, value.action === 'create') || !text(data.prefix, 30, value.action === 'create')
      || (value.action === 'create' && !/[0-9]/.test(String(data.prefix))) || !(value.action === 'create' ? ['y', 'b'] : ['y', 'b', '']).includes(String(data.yearMode))) return null;
  }
  // Keep UUID/version and payload unchanged for an exact retry.
  return { ...value, reason: typeof value.reason === 'string' ? value.reason.trim() : '' } as ConfigurationChangeInput;
}

export function configurationQuery(request: Request): { operation: 'list' | 'detail' | 'references' | 'history'; body: Record<string, unknown> } | null {
  const params = new URL(request.url).searchParams;
  const query: Record<string, string> = {};
  for (const [key, value] of params) {
    if (params.getAll(key).length !== 1 || !['operation', 'entity', 'id', 'q', 'page', 'pageSize', 'active', 'bookId'].includes(key) || value.length > 100) return null;
    query[key] = value;
  }
  if (!['list', 'detail', 'references', 'history'].includes(query.operation)) return null;
  const { operation, ...rest } = query;
  if (operation === 'references') return Object.keys(rest).length ? null : { operation, body: {} };
  if (!['books', 'series', 'types'].includes(rest.entity)) return null;
  if (operation === 'detail') return Object.keys(rest).length === 2 && id(rest.id) ? { operation, body: rest } : null;
  if (operation === 'history' && !id(rest.id)) return null;
  if (rest.page !== undefined && (!/^[1-9]\d{0,4}$/.test(rest.page) || Number(rest.page) > 10000)) return null;
  if (rest.pageSize !== undefined && !['20', '50', '100'].includes(rest.pageSize)) return null;
  const allowed = operation === 'list' ? ['entity', 'q', 'page', 'pageSize', 'active', 'bookId'] : ['entity', 'id', 'page', 'pageSize'];
  if (Object.keys(rest).some(key => !allowed.includes(key))) return null;
  if (rest.active !== undefined && !['all', 'active', 'inactive'].includes(rest.active)) return null;
  if (rest.bookId !== undefined && (rest.entity !== 'series' || !id(rest.bookId, 2147483647))) return null;
  const { entity, id: targetId, ...filters } = rest;
  return { operation: operation as 'list' | 'history', body: { entity, ...(targetId ? { id: targetId } : {}), filters } };
}
