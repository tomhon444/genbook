import { isDeepStrictEqual } from 'node:util';
import { active, check, only } from './permissions.mjs';
import { bookDetail, canRead, read } from './read.mjs';
import { mutate } from './mutation.mjs';

const previewKeys = ['seriesId', 'documentDate', 'source'];
const issueKeys = [...previewKeys, 'requestId', 'subject', 'recipient', 'recipientDepartmentIds', 'externalOrganization', 'signer', 'confidential'];
const present = (text, limit) => typeof text === 'string' && text.trim() && text.length <= limit;

function fields(state, input) {
  const {subject, recipient, recipientDepartmentIds: ids, externalOrganization, signer, confidential} = input;
  check(present(subject, 500) && present(recipient, 3000) && recipient.split('\n').every(line => present(line, 200)));
  check(Array.isArray(ids) && new Set(ids).size === ids.length && typeof confidential === 'boolean');
  check(ids.length ? externalOrganization === '' : present(externalOrganization, 500));
  const recipientDepartments = ids.map(id => state.departments.find(d => d.id === id));
  check(recipientDepartments.every(Boolean));
  const position = state.positions.find(p => p.id === signer);
  check(position || signer === '' || (typeof signer === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(signer)));
  return {subject, recipient, recipientDepartmentIds:[...ids], recipientDepartments, externalOrganization,
    signer, signerName:position?.name ?? state.staff.get(signer)?.displayName ?? signer, confidential};
}

function resolveSource(ctx, {source, seriesId, documentDate}) {
  const legacy = source?.kind === 'legacy';
  only(source, legacy ? ['kind','id','snapshot'] : ['kind','id']);
  check(legacy || source.kind === 'issuance');
  const row = legacy
    ? ctx.state.legacy.find(b => b.sourceId === source.id && b.sourceSha256 === source.snapshot)
    : ctx.state.books.find(b => b.id === source.id);
  check(canRead(ctx, row) && !row.cancelled && row.seriesId === seriesId, 404);
  check(documentDate === row.documentDate && documentDate < ctx.now.slice(0,10));
  return row;
}

function candidate(ctx, input) {
  const {state, actor, now} = ctx;
  const {seriesId, documentDate} = input;
  check(ctx.mayUse(ctx, seriesId), 403);
  check(!state.books.some(b => b.staffId === actor.staffId && !b.cancelled && !b.confidential
    && b.pdfPending && !b.hasPdf && !b.pdfWaived), 409);
  const series = state.series.get(seriesId);
  const type = state.types.get(state.catalogBooks.get(series.bookId).typeId);
  check(!input.confidential || type?.confidentiality === 'y', 403);
  const source = Object.hasOwn(input,'source') ? resolveSource(ctx, input) : null;
  if (!source) check(documentDate === now.slice(0,10));
  const numberYear = source ? source.numberYear : series.year;
  const rows = [...state.books, ...state.legacy, ...(state.reservations?.values() ?? [])];
  let mainNumber = source ? source.mainNumber : 1;
  let subNumber = 0;
  for (const row of rows) {
    if (row.seriesId !== seriesId || row.numberYear !== numberYear) continue;
    if (!source) mainNumber = Math.max(mainNumber, row.mainNumber + 1);
    else if (row.mainNumber === mainNumber) subNumber = Math.max(subNumber, row.subNumber + 1);
  }
  const number = source ? `${source.number.replace(/\.\d+$/, '')}.${subNumber}`
    : `${series.prefix}/${String(mainNumber).padStart(4,'0')}`;
  return {seriesId, documentDate, numberYear, mainNumber, subNumber, number};
}

function allocate(ctx, input, op, key, number) {
  const {state, actor, now} = ctx;
  const {staffId, departmentId, displayName, departmentName} = actor;
  const editable = fields(state, input);
  const id = String(state.books.reduce((highest, row) => Math.max(highest, Number(row.id)), 0) + 1);
  check(/^\d{1,11}$/.test(id), 409);
  const slot = JSON.stringify([number.seriesId, number.numberYear, number.mainNumber, number.subNumber]);
  // T15: the reservation is irreversible even if the document transaction fails.
  state.reservations ??= new Map();
  check(!state.reservations.has(slot), 409);
  state.reservations.set(slot, {...number, staffId, requestId:input.requestId, createdAt:now, status:'reserved'});
  return mutate(ctx, draft => {
    const event = input.source ? 'issued_backdated' : 'issued';
    const audit = {actorId:staffId, event, createdAt:now, details:{number:number.number}};
    const book = {...number, ...editable, id, staffId, departmentId, ownerId:staffId, ownerName:displayName,
      ownerDepartmentId:departmentId, ownerDepartmentName:departmentName, issuedAt:now,
      issuanceKind:input.source ? 'backdated' : 'normal', ...(input.source && {source:{...input.source}}),
      allocationStatus:'allocated', cancelled:false, cancelReason:'', hasPdf:false, pdfWaived:false,
      pdfPending:!editable.confidential, version:1, audit:[audit]};
    draft.books.push(book);
    draft.audit.push({...audit, bookId:id, requestId:input.requestId});
    draft.retries.set(key, {op, input:structuredClone(input), id});
    draft.reservations.get(slot).status = 'allocated';
    return Response.json({document:bookDetail({...ctx, state:draft}, book), replayed:false}, {status:201});
  });
}

export function issue(ctx, op, body) {
  try {
    const {state} = ctx;
    const actor = state.staff.get(ctx.actor?.staffId);
    check(active(actor), 401);
    const current = {...ctx, actor};
    if (op === 'books/overview' || op === 'books/sources') return read(current, op, body);
    const input = body?.input;
    if (op === 'books/preview') {
      only(input, previewKeys);
      return Response.json({...candidate(current, input), advisory:true});
    }
    check(op === 'books/issue' || op === 'books/issue-backdated', 404);
    only(input, issueKeys);
    check(present(input.requestId, 100));
    const key = JSON.stringify([actor.staffId, input.requestId]);
    const previous = state.retries.get(key);
    if (previous) {
      check(previous.op === op && isDeepStrictEqual(previous.input, input), 409);
      const document = bookDetail(current, state.books.find(b => b.id === previous.id && b.staffId === actor.staffId));
      check(document, 404);
      return Response.json({document, replayed:true});
    }
    check((op === 'books/issue-backdated') === Object.hasOwn(input, 'source'));
    return allocate(current, input, op, key, candidate(current, input));
  } catch (error) {
    if (error instanceof Response) return error;
    throw error;
  }
}
