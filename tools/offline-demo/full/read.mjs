const invalid = () => Response.json({message: 'ข้อมูลไม่ถูกต้อง'}, {status: 400});
const missing = () => Response.json({message: 'ไม่พบรายการ'}, {status: 404});
const collator = new Intl.Collator('th', {numeric: true});
const mine = ({actor}, b) => actor.staffId === b.staffId;
const sameDepartment = ({actor}, b) => actor.departmentId === b.departmentId;

export function canRead(ctx, book) {
  return Boolean(ctx.actor?.staffId && book && (book.confidential === false || mine(ctx, book)));
}

function listing(ctx, b) {
  const {number, numberYear, documentDate, confidential, cancelled, pdfPending} = b;
  const readable = canRead(ctx, b);
  return {number, numberYear, documentDate, confidential, cancelled, pdfPending,
    ownerId: b.staffId, ownerName: ctx.state.staff.get(b.staffId)?.displayName ?? b.ownerName,
    subject: readable ? b.subject : '', canRead: readable};
}

export function bookRow(ctx, b) {
  if (!canRead(ctx, b) && !sameDepartment(ctx, b)) return null;
  const {state} = ctx;
  const series = state.series?.get(b.seriesId);
  const parent = state.catalogBooks?.get(series?.bookId);
  const type = state.types?.get(parent?.typeId)?.name ?? b.type ?? 'หนังสือสาธิต';
  return {...listing(ctx, b), kind: 'issuance', snapshot: '', id: b.id, type, pdfWaived: !!b.pdfWaived};
}

export function bookDetail(ctx, b) {
  if (!canRead(ctx, b)) return null;
  const {id, number, numberYear, subject, recipient, issuanceKind, seriesId, mainNumber, subNumber,
    recipientDepartmentIds, externalOrganization, signer, signerName, documentDate, issuedAt,
    confidential, cancelled, cancelReason, allocationStatus, hasPdf, pdfPending, pdfWaived,
    ownerDepartmentName, recipientDepartments, version, audit} = b;
  return {id, number, numberYear, subject, recipient, issuanceKind, seriesId, mainNumber, subNumber,
    recipientDepartmentIds, externalOrganization, signer, signerName, documentDate, issuedAt,
    confidential, cancelled, cancelReason, allocationStatus, hasPdf, pdfPending, pdfWaived,
    ownerId: b.staffId, ownerDepartmentId: b.departmentId,
    ownerName: ctx.state.staff.get(b.staffId)?.displayName ?? b.ownerName,
    ownerDepartmentName, recipientDepartments, version, audit};
}

const contains = (text, q) => text.toLowerCase().includes(q.toLowerCase());
const matches = (row, q) => !q || contains(row.number, q) || contains(row.subject, q);
const scopes = {mine, department: sameDepartment, faculty: (_, b) => b.confidential === false};

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const validPage = p => ['string', 'number'].includes(typeof p) && /^[1-9]\d{0,4}$/.test(p) && Number(p) <= 10000;
const limits = {scope:10, sort:20, direction:4, page:5, pageSize:3, q:200, number:100, subject:200,
  requester:64, type:100, year:4, from:10, to:10};
function search(ctx, filters) {
  if (typeof filters !== 'object' || Array.isArray(filters) || Object.entries(filters).some(([key, value]) =>
    !Object.hasOwn(limits, key) || typeof value !== 'string' || value.length > limits[key])) return invalid();
  const {scope = 'mine', sort = 'documentDate', direction = 'desc', q, number, subject,
    type, year, requester, from, to, page = '1', pageSize = '20'} = filters;
  if (!Object.hasOwn(scopes, scope) || !validPage(page) || !['20','50','100'].includes(pageSize)
    || !['number','documentDate','type','ownerId','subject'].includes(sort) || !['asc','desc'].includes(direction)
    || ('sort' in filters) !== ('direction' in filters) || (year && !/^\d{4}$/.test(year))
    || (from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to)) return invalid();

  // All filters, facets and sort keys below see only projected, permission-safe data.
  const rows = ctx.state.books.filter(b => scopes[scope](ctx, b)).map(b => bookRow(ctx, b));
  const types = [...new Set(rows.map(r => r.type))].sort(collator.compare);
  const years = [...new Set(rows.map(r => r.numberYear))].sort((a,b) => b - a);
  const filtered = rows.filter(r => matches(r, q) && (!number || contains(r.number, number))
    && (!subject || contains(r.subject, subject)) && (!requester || r.ownerId === requester)
    && (!type || type === r.type) && (!year || Number(year) === r.numberYear)
    && (!from || r.documentDate >= from) && (!to || r.documentDate <= to));
  filtered.sort((a, b) => {
    const byYear = sort === 'number' ? a.numberYear - b.numberYear : 0;
    return (byYear || collator.compare(a[sort], b[sort])) * (direction === 'asc' ? 1 : -1)
      || Number(b.id) - Number(a.id);
  });
  const end = Number(page) * Number(pageSize);
  return Response.json({documents: filtered.slice(end - Number(pageSize), end), total: filtered.length,
    page: Number(page), pageSize: Number(pageSize), hasMore: filtered.length > end, types, years});
}

function historical(ctx, b, full = false) {
  return {...listing(ctx, b), sourceId: b.sourceId, sourceSha256: b.sourceSha256,
    ownerDepartmentId: b.departmentId, ownerDepartmentName: b.ownerDepartmentName,
    details: full && canRead(ctx, b) ? b.details : null};
}

function paged(key, rows, page) {
  const end = Number(page) * 20;
  return Response.json({[key]: rows.slice(end - 20, end), page: Number(page), hasMore: rows.length > end});
}

function history(ctx, {q = '', page = 1}) {
  if (!validPage(page) || typeof q !== 'string' || q.length > 200) return invalid();
  const rows = ctx.state.legacy.filter(b => canRead(ctx, b) || sameDepartment(ctx, b))
    .map(b => historical(ctx, b)).filter(row => matches(row, q.trim()))
    .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || Number(b.sourceId) - Number(a.sourceId));
  return paged('documents', rows, page);
}

const today = ctx => ctx.now.slice(0, 10); // demo clock is a Bangkok ISO string
const newest = (a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt) || Number(b.id) - Number(a.id);
const summaryRow = ({id, number, numberYear, subject, documentDate}) => ({id, number, numberYear, subject, documentDate});

function overview(ctx) {
  const {state} = ctx;
  const own = state.books.filter(b => mine(ctx, b)).sort(newest);
  const department = state.books.filter(b => sameDepartment(ctx, b)).sort(newest);
  const latest = department.length ? bookRow(ctx, department[0]) : null;
  const active = own.filter(b => !b.confidential && !b.cancelled);
  const pending = active.filter(b => b.pdfPending && !b.hasPdf && !b.pdfWaived);
  const series = [...state.series.values()].filter(s => ctx.mayUse(ctx, s.id))
    .map(({id, name, prefix}) => ({id, label: name, prefix}));
  return Response.json({today: today(ctx), series, departments: state.departments, positions: state.positions,
    documents: own.map(b => bookDetail(ctx, b)), sharedDocuments: [], readOnly: false,
    summary: {mine: own.length, department: department.length, faculty: state.books.filter(b => scopes.faculty(ctx, b)).length,
      pdfPending: pending.length, pdfComplete: active.filter(b => b.hasPdf).length},
    departmentLatest: latest && {...summaryRow(latest), ownerId: latest.ownerId, canRead: latest.canRead},
    pendingDocument: pending.length ? summaryRow(pending[0]) : null});
}

function sources(ctx, {date, page = 1}) {
  if (!validPage(page) || !validDate(date) || date >= today(ctx)) return invalid();
  const rows = [...ctx.state.books, ...ctx.state.legacy]
    .filter(b => b.documentDate === date && !b.cancelled && canRead(ctx, b) && ctx.mayUse(ctx, b.seriesId))
    .sort((a,b) => b.mainNumber - a.mainNumber || b.subNumber - a.subNumber)
    .map(({id, sourceId, sourceSha256, seriesId, number, numberYear, subject, documentDate}) => ({
      source: id ? {kind:'issuance', id} : {kind:'legacy', snapshot:sourceSha256, id:sourceId},
      seriesId, number, numberYear, subject, documentDate,
    }));
  return paged('sources', rows, page);
}

export function read(ctx, op, body = {}) {
  const {state} = ctx;
  switch (op) {
    case 'books/overview': return overview(ctx);
    case 'books/sources': return sources(ctx, body);
    case 'history': return history(ctx, body);
    case 'detail': {
      const book = state.legacy.find(b => b.sourceId === body.sourceId && b.sourceSha256 === body.snapshot);
      return canRead(ctx, book) ? Response.json(historical(ctx, book, true)) : missing();
    }
    case 'books/detail': {
      const detail = bookDetail(ctx, state.books.find(b => b.id === body.id));
      return detail ? Response.json(detail) : missing();
    }
    case 'search': return search(ctx, body.filters ?? {});
    default: return invalid();
  }
}
