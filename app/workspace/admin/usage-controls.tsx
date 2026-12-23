'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CButton, CFormInput, CModalBody, CModalFooter } from '@coreui/react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef, type ICellRendererParams } from 'ag-grid-community';
import { gridLocale, gridTheme } from '@/lib/grid';
import { canGrantStaff, type PermissionsCandidate, type UsageStaffResult, type UsageChangeInput, type UsageChangeResult, type UsageState, type PermissionsMember, type PermissionsSeries } from '@/lib/genbookno/permissions';
import StaffGrantButton from './staff-grant-button';
import PersonnelIdentity from './personnel-identity';

const modules = [AllCommunityModule];
const theme = gridTheme();
type Failure = { status: number; message: string };
export type UsageSelection = { target: PermissionsMember; action: 'grant' | 'revoke' };
type Callbacks = { onChanged: () => void; onDenied: (failure: Failure) => void; onSuccess: (message: string) => void; onBusyChange: (busy: boolean) => void };

function UsageConfirmation({ series, selection, version, ready, onClose, onChanged, onDenied, onSuccess, onBusyChange }: Callbacks & {
  series: PermissionsSeries; selection: UsageSelection; version: number | null; ready: boolean; onClose: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // Retrying an uncertain response preserves the exact original request and version.
  const submission = useRef<UsageChangeInput | null>(null);
  const submitting = useRef(false);
  const firstVersion = useRef(version);
  const actionLabel = selection.action === 'grant' ? 'มอบสิทธิ์ใช้เลข' : 'ถอนสิทธิ์ใช้เลข';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || conflict) return;
    if (!submission.current && (!ready || firstVersion.current === null)) return;
    if (!submission.current) submission.current = {
      seriesId: series.id, targetStaffId: selection.target.staffId, action: selection.action,
      requestId: crypto.randomUUID(), expectedVersion: firstVersion.current!,
    };
    submitting.current = true;
    onBusyChange(true);
    setSubmitted(true);
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/admin/usage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify(submission.current), signal: AbortSignal.timeout(15000),
      });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) { onDenied({ status: response.status, message: body.error || 'ไม่มีสิทธิ์เปลี่ยนผู้ใช้เลข' }); return; }
        if (response.status === 409) {
          setConflict(true);
          setUncertain(false);
          setError('ข้อมูลสิทธิ์เปลี่ยนแปลงแล้ว กรุณาปิดหน้าต่าง ตรวจรายชื่อและยืนยันใหม่');
          onChanged();
          return;
        }
        setUncertain(response.status >= 500 || response.status === 429);
        setError(typeof body.error === 'string' ? body.error : 'บันทึกผลไม่สำเร็จ กรุณาลองใหม่ด้วยคำขอเดิม');
        return;
      }
      const result = body as UsageChangeResult;
      if (result.requestId !== submission.current.requestId || result.seriesId !== series.id
        || result.targetStaffId !== selection.target.staffId || result.action !== selection.action
        || typeof result.globalUsage !== 'boolean' || typeof result.changed !== 'boolean' || !Number.isSafeInteger(result.version) || result.version < 0) throw new Error('Unexpected mutation response');
      onSuccess((result.changed ? `${actionLabel}รายบุคคลสำเร็จแล้ว` : 'ตรวจสอบแล้ว สิทธิ์รายบุคคลตรงกับคำขออยู่แล้ว ไม่มีการเปลี่ยนสิทธิ์เพิ่มเติม') + (result.globalUsage ? ' ชุดนี้ยังเปิดใช้ทั่วไปตามกติกาเดิม' : ''));
      onChanged();
      onClose();
    } catch {
      setUncertain(true);
      setError('ยังยืนยันผลการบันทึกไม่ได้ กรุณาลองส่งคำขอเดิมอีกครั้ง หรือตรวจข้อมูลล่าสุดก่อนดำเนินการต่อ');
    } finally { submitting.current = false; setPending(false); onBusyChange(false); }
  }
  function close() { if (!submitting.current) { if (uncertain || conflict) onChanged(); onClose(); } }
  return <form onSubmit={submit} noValidate aria-busy={pending}>
    <CModalBody>
      <p>การดำเนินการ <strong>{actionLabel}</strong></p>
      <PersonnelIdentity person={selection.target} />
      <p className="mt-3">ชุดเลข <strong>{series.id} · {series.name}</strong></p>
      {selection.action === 'revoke' && <p>{series.globalUsage ? 'ถอนเฉพาะสิทธิ์รายบุคคลที่บันทึกไว้ บุคลากรยังใช้ชุดเลขนี้ได้ตามกติกาเปิดใช้ทั่วไป' : 'ผู้ถูกถอนจะใช้ชุดเลขนี้ออกเลขใหม่ไม่ได้ในคำขอถัดไป โดยหนังสือและเลขที่ออกแล้วคงเดิม'}</p>}
      <p className="small text-body-secondary">การเปลี่ยนสิทธิ์ใช้เลขไม่เพิ่มสิทธิ์อ่านหนังสือลับหรือแก้หนังสือของผู้อื่น</p>
      {error && <p className="text-danger mt-3 mb-0" role="alert">{error}</p>}
      {uncertain && <p className="mt-2 mb-0">การลองอีกครั้งจะใช้คำขอเดิม เพื่อป้องกันการบันทึกซ้ำ</p>}
    </CModalBody>
    <CModalFooter>
      <CButton type="button" color="secondary" variant="outline" disabled={pending} onClick={close}>{uncertain || conflict ? 'ตรวจข้อมูลล่าสุดแล้วปิด' : 'ยกเลิก'}</CButton>
      {!conflict && <CButton type="submit" color={selection.action === 'revoke' ? 'danger' : 'primary'} variant={selection.action === 'revoke' ? 'outline' : undefined} disabled={pending || (!submitted && !ready)}>{pending ? 'กำลังบันทึก…' : submitted ? 'ลองส่งคำขอเดิมอีกครั้ง' : `ยืนยัน${actionLabel}`}</CButton>}
    </CModalFooter>
  </form>;
}

export default function UsageControls({ series, state, pending, error, retry, selection, onSelect, onChanged, onDenied, onSuccess, onBusyChange }: Callbacks & {
  series: PermissionsSeries; state?: UsageState; pending: boolean; error?: Failure; retry: () => void;
  selection: UsageSelection | null; onSelect: (selection: UsageSelection | null) => void;
}) {
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState<{ q: string; revision: number } | null>(null);
  const [searchResult, setSearchResult] = useState<{ key: string; staff?: PermissionsCandidate[]; globalUsage?: boolean; error?: string }>({ key: '' });
  const key = search ? `${series.id}:${state?.version}:${search.q}:${search.revision}` : '';
  const ready = state?.ready === true && state.version !== null && !pending && !error;
  const current = searchResult.key === key ? searchResult : undefined;
  useEffect(() => {
    if (!search || !ready) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/admin/usage-staff?${new URLSearchParams({ seriesId: series.id, q: search.q })}`, { cache: 'no-store', signal: controller.signal });
        const body = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) onDenied({ status: response.status, message: body.error || 'ไม่มีสิทธิ์ค้นหาบุคลากร' });
          setSearchResult({ key, error: typeof body.error === 'string' ? body.error : 'ค้นหาบุคลากรไม่สำเร็จ กรุณาลองใหม่' });
        } else {
          const result = body as UsageStaffResult;
          if (typeof result.globalUsage !== 'boolean') throw new Error('Missing current usage status');
          setSearchResult({ key, staff: result.staff, globalUsage: result.globalUsage });
        }
      } catch { if (!controller.signal.aborted) setSearchResult({ key, error: 'ติดต่อระบบบุคลากรไม่ได้ กรุณาลองใหม่' }); }
    })();
    return () => controller.abort();
  }, [search, key, ready, onDenied, series.id]);
  const columns = useMemo<ColDef<PermissionsCandidate>[]>(() => [
    { field: 'displayName', headerName: 'ชื่อบุคลากร', minWidth: 260, flex: 1, cellRenderer: ({ data }: ICellRendererParams<PermissionsCandidate>) => data && <PersonnelIdentity person={data} /> },
    { colId: 'select', headerName: 'สิทธิ์ / จัดการ', minWidth: 180, cellRenderer: ({ data }: ICellRendererParams<PermissionsCandidate>) => data && <StaffGrantButton person={data} globalUsage={current?.globalUsage === true} disabled={!ready || selection !== null || current?.globalUsage === undefined} label="มอบสิทธิ์ใช้เลข" onGrant={() => onSelect({ target: data, action: 'grant' })} />, suppressKeyboardEvent: ({ event }) => event.key === 'Tab' && event.target instanceof HTMLButtonElement },
  ], [onSelect, ready, selection, current?.globalUsage]);
  function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || draft.trim().length < 2) return;
    setSearch(previous => ({ q: draft.trim(), revision: (previous?.revision ?? 0) + 1 }));
  }
  if (selection) return <UsageConfirmation key={`${series.id}:${selection.action}:${selection.target.staffId}`} series={series} selection={selection} version={state?.version ?? null} ready={ready}
    onClose={() => onSelect(null)} onDenied={onDenied} onChanged={onChanged} onSuccess={onSuccess} onBusyChange={onBusyChange} />;
  return <CModalBody>
    {pending && <p role="status">กำลังตรวจความพร้อมในการบันทึก…</p>}
    {error && <div role={error.status === 403 ? 'status' : 'alert'}><p className={error.status === 403 ? 'text-body-secondary' : 'text-danger'}>{error.status === 403 ? 'เฉพาะผู้จัดการชุดเลขนี้เท่านั้นที่มอบและถอนสิทธิ์ใช้เลขได้' : error.message}</p><CButton type="button" color="secondary" variant="outline" onClick={retry}>ตรวจสอบอีกครั้ง</CButton></div>}
    {!pending && state && !state.ready && <p className="alert alert-warning mb-0" role="status">{state.reason || 'ยังไม่เปิดการบันทึกสิทธิ์ กรุณารอการเตรียมฐานข้อมูลที่ได้รับอนุมัติ'}</p>}
    {ready && <>
      {series.globalUsage && <p className="alert alert-info">ชุดนี้เปิดใช้ทั่วไปตามกติกาเดิม การถอนสิทธิ์รายบุคคลไม่ได้ปิดการใช้เลขตามกติกานั้น</p>}
      <form className="permissions-search" onSubmit={find} role="search" aria-label="ค้นหาบุคลากรเพื่อมอบสิทธิ์ใช้เลข">
        <label htmlFor="usage-staff-search">ค้นหาบุคลากร<CFormInput id="usage-staff-search" value={draft} minLength={2} maxLength={100} required onChange={event => setDraft(event.target.value)} disabled={selection !== null} autoComplete="off" /></label>
        <CButton type="submit" color="secondary" variant="outline" disabled={draft.trim().length < 2 || selection !== null}>ค้นหาบุคลากร</CButton>
      </form>
      {search && <section className="x-grid manager-staff-results mt-3" aria-label="ผลค้นหาบุคลากร">
        {current?.error ? <p className="text-danger p-3 mb-0" role="alert">{current.error}</p> : <div className="manager-staff-grid" aria-busy={!current}>
          <AgGridReact<PermissionsCandidate> modules={modules} theme={theme} rowData={current?.staff ?? []} columnDefs={columns} defaultColDef={{ sortable: false, resizable: true, wrapText: false, autoHeight: false, suppressMovable: true }} rowHeight={64} loading={!current} localeText={{ ...gridLocale, noRowsToShow: 'ไม่พบบุคลากรที่เข้าเงื่อนไข' }} getRowId={({ data }) => data.staffId} enableCellTextSelection ensureDomOrder
            onCellKeyDown={event => {
              if ('colDef' in event && event.colDef.colId === 'select' && event.event instanceof KeyboardEvent
                && ['Enter', ' '].includes(event.event.key) && event.event.target instanceof HTMLElement
                && !event.event.target.closest('button') && event.data && current?.globalUsage === false && canGrantStaff(event.data, current.globalUsage) && ready && selection === null && current?.staff) {
                event.event.preventDefault();
                onSelect({ target: event.data, action: 'grant' });
              }
            }}
          />
        </div>}
        <p className="small text-body-secondary px-3 py-2 mb-0">แสดงผลค้นหาที่เข้าเงื่อนไขครั้งละไม่เกิน 20 คน ระบุชื่อให้เจาะจงขึ้นหากยังไม่พบบุคคลที่ต้องการ</p>
      </section>}
    </>}
  </CModalBody>;
}

