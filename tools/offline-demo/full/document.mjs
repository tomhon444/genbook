import { createHash } from 'node:crypto';
import { bookDetail, canRead } from './read.mjs';

const maxPdf = 2097152;
const hash = data => createHash('sha256').update(data).digest('hex');
const fail = (status, message) => Response.json({ message }, { status });
const invalid = () => fail(400, 'ข้อมูลไม่ถูกต้อง');
const missing = () => fail(404, 'ไม่พบรายการ');
const conflict = () => fail(409, 'สถานะหนังสือเปลี่ยนไป กรุณาโหลดข้อมูลล่าสุด');

function download(state, book) {
  if (!book.hasPdf) return missing();
  const pdf = state.pdfs.get(book.id);
  if (!pdf?.length) return fail(503, 'ไม่พบไฟล์ PDF ที่บันทึกไว้');
  return new Response(pdf, { headers: {
    'content-type': 'application/pdf', 'cache-control': 'no-store',
    'content-disposition': `attachment; filename="document-${book.id}.pdf"`,
    'x-content-type-options': 'nosniff', 'content-security-policy': 'sandbox', vary: 'Cookie',
  } });
}

// Web readPdfBody already runs the isolated parser. Recheck transport and framing here.
function attachment(state, book, base64) {
  const oversized = () => fail(413, 'PDF ต้องไม่เกิน 2 MiB');
  if (typeof base64 !== 'string' || !base64) return invalid();
  if (base64.length > 4 * Math.ceil(maxPdf / 3)) return oversized();
  const pdf = Buffer.from(base64, 'base64');
  if (pdf.length > maxPdf) return oversized();
  if (pdf.toString('base64') !== base64 || !/^%PDF-(1\.\d|2\.0)/.test(pdf.subarray(0, 8).toString('latin1'))
    || !pdf.includes('startxref') || !/%%EOF\s*$/.test(pdf.subarray(-1024).toString('latin1'))) return invalid();
  const previous = state.pdfs.get(book.id);
  if (book.hasPdf && !previous?.length) return fail(503, 'ไม่พบไฟล์ PDF ที่บันทึกไว้');
  return { event: previous ? 'pdf_replaced' : 'pdf_attached', pdf,
    changes: { hasPdf: true, pdfWaived: false },
    details: { sha256: hash(pdf), bytes: pdf.length,
      ...(previous && { previousSha256: hash(previous), previousBytes: previous.length }) } };
}

function snapshot({ subject, recipient, recipientDepartmentIds, externalOrganization, signer, confidential }) {
  return { subject, recipients: recipient.split('\n'), recipientDepartmentIds: [...recipientDepartmentIds],
    externalOrganization, signer, confidential };
}

const text = (s, max) => typeof s === 'string' && s.length <= max && s.trim() !== '';
function amend(state, book, input) {
  const { version, subject, recipient, signer, recipientDepartmentIds: ids, externalOrganization, confidential, ...extra } = input;
  if (version !== book.version || Object.keys(extra).length || !text(subject, 500) || !text(recipient, 3000)
    || typeof confidential !== 'boolean' || typeof signer !== 'string' || !Array.isArray(ids)
    || ids.length !== new Set(ids).size || typeof externalOrganization !== 'string'
    || (ids.length ? externalOrganization !== '' : !text(externalOrganization, 500))) return invalid();
  const recipients = recipient.split(/\r?\n/).map(s => s.trim());
  if (recipients.some(s => !text(s, 200))) return invalid();
  const series = state.series.get(book.seriesId);
  const parent = state.catalogBooks.get(series?.bookId);
  if (confidential && state.types.get(parent?.typeId)?.confidentiality === 'n') return invalid();
  const signerName = signer === book.signer ? book.signerName : state.staff.get(signer)?.displayName
    ?? state.positions.find(p => p.id === signer)?.name;
  if (signer && !signerName) return invalid();
  const departments = new Map([...book.recipientDepartments, ...state.departments].map(d => [d.id, d.name]));
  if (ids.some(id => !departments.has(id))) return invalid();
  const changes = { subject: subject.trim(), recipient: recipients.join('\n'), signer, signerName: signerName ?? '',
    recipientDepartmentIds: [...ids], recipientDepartments: ids.map(id => ({ id, name: departments.get(id) })),
    externalOrganization: externalOrganization.trim(), confidential };
  return { event: 'amended', changes, details: { before: snapshot(book), after: snapshot(changes) } };
}

function prepare(state, book, op, input) {
  switch (op) {
    case 'books/upload-pdf': return attachment(state, book, input.base64);
    case 'books/amend': return amend(state, book, input);
    case 'books/cancel': {
      if (!text(input.reason, 500)) return invalid();
      const reason = input.reason.trim();
      return { event: 'cancelled', changes: { cancelled: true, cancelReason: reason }, details: { reason } };
    }
    case 'books/no-pdf':
      if (!book.pdfPending || book.hasPdf || book.confidential || book.pdfWaived) return conflict();
      return { event: 'pdf_waived', changes: { pdfWaived: true } };
    default: return invalid();
  }
}

export function documentAction(ctx, op, body) {
  const { state, actor, now } = ctx;
  const index = state.books.findIndex(b => b.id === body?.id);
  const book = state.books[index];
  if (!canRead(ctx, book)) return missing();
  if (op === 'books/pdf') return download(state, book);
  if (actor.staffId !== book.staffId) return fail(403, 'เฉพาะเจ้าของหนังสือเท่านั้น');
  const input = op === 'books/upload-pdf' ? body : body.input;
  if (!Number.isSafeInteger(input?.version) || input.version < 1) return invalid();
  if (book.cancelled || input.version !== book.version) return conflict();
  const result = prepare(state, book, op, input);
  if (result instanceof Response) return result;

  const version = book.version + 1;
  const entry = { actorId: actor.staffId, createdAt: now, event: result.event,
    details: { previousVersion: book.version, version, ...result.details } };
  const next = { ...book, ...result.changes, version, audit: [...book.audit, entry] };
  next.pdfPending = !next.cancelled && !next.confidential && !next.hasPdf && !next.pdfWaived;
  // Prepare even the response before publishing. No await or mutation of shared records.
  const response = Response.json(bookDetail(ctx, next));
  const books = state.books.with(index, next);
  const audit = [...state.audit, { bookId: book.id, ...entry }];
  const pdfs = result.pdf ? new Map(state.pdfs).set(book.id, result.pdf) : state.pdfs;
  Object.assign(state, { books, audit, pdfs });
  return response;
}
