'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CButton, CFormCheck, CFormInput, CFormLabel, CFormTextarea, CModal, CModalBody, CModalFooter, CModalHeader, CModalTitle } from '@coreui/react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef, type ICellRendererParams } from 'ag-grid-community';
import { gridLocale, gridTheme } from '@/lib/grid';
import type { AppointmentChange, AppointmentList, AppointmentPerson } from '@/lib/genbookno/admin-appointments';
import { Feedback, Pager, initialFilters, usePermissionResource, type Failure } from '../permissions-resource';
import { handleActionCellKey } from '../action-cell-keyboard';
import { PersonnelPhoto } from '../personnel-identity';

const modules = [AllCommunityModule];
const theme = gridTheme().withParams({ rowBorder: { width: 8, color: 'var(--x-surface-sunk)' } });
const defaults = { flex: 1, suppressMovable: true, resizable: false };
const compactGridWidth = 560;
const labels = { grant: 'แต่งตั้งผู้ดูแล', revoke: 'ถอนสิทธิ์ผู้ดูแล' };
function personName(person: AppointmentPerson) { return person.displayName || 'ไม่พบชื่อบุคลากร'; }
function departmentLabel(value?: string | null) { return value?.trim() || '—'; }
type Modal = { mode: 'grant'; version: number } | { mode: 'revoke'; version: number; person: AppointmentPerson };
function paged(filters: typeof initialFilters) { return `/api/admin/appointments?${new URLSearchParams({ operation: 'list', view: 'administrators', page: String(filters.page), pageSize: String(filters.pageSize) })}`; }

export default function AdministratorPanel() {
  const [adminsPage, setAdminsPage] = useState(initialFilters);
  const [compact, setCompact] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const [target, setTarget] = useState<AppointmentPerson | null>(null);
  const [staffDraft, setStaffDraft] = useState('');
  const [staffQuery, setStaffQuery] = useState('');
  const [reason, setReason] = useState('');
  const [requestError, setRequestError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState<AppointmentChange | null>(null);
  const [pending, setPending] = useState(false);
  const [denied, setDenied] = useState<Failure | null>(null);
  const origin = useRef<HTMLElement | null>(null);
  const running = useRef(false);
  const onDenied = useCallback((failure: Failure) => { setDenied(failure); window.dispatchEvent(new Event('permissions-access-changed')); }, []);
  const admins = usePermissionResource<AppointmentList<AppointmentPerson>>(denied ? null : paged(adminsPage), onDenied);
  const version = admins.data?.version;
  const candidates = usePermissionResource<{ staff: AppointmentPerson[] }>(staffQuery && modal?.mode === 'grant' && !denied ? `/api/admin/appointments?${new URLSearchParams({ operation: 'staff', q: staffQuery })}` : null, onDenied);
  const writeVersion = admins.data?.ready === true && typeof version === 'number' ? version : null;
  const readOnly = Boolean(admins.data) && writeVersion === null;

  const open = useCallback((next: Modal) => {
    origin.current = document.activeElement as HTMLElement | null;
    setModal(next); setTarget(null); setStaffDraft(''); setStaffQuery(''); setReason(''); setRequestError(''); setNotice(''); setRetry(null);
  }, []);
  useEffect(() => {
    if (modal || !origin.current) return;
    const original = origin.current;
    origin.current = null;
    if (original.isConnected && !original.matches(':disabled')) original.focus({ preventScroll: true });
    else document.getElementById('appointment-heading')?.focus({ preventScroll: true });
  }, [modal]);

  const adminColumns = useMemo<ColDef<AppointmentPerson>[]>(() => [
    {
      field: 'displayName', headerName: 'ผู้ดูแลระบบ', minWidth: compact ? 120 : 192, autoHeight: true,
      cellRenderer: ({ data }: ICellRendererParams<AppointmentPerson>) => data && <span className="permissions-person">
        <PersonnelPhoto key={data.uniStaffId ?? ''} uniStaffId={data.uniStaffId} />
        <span className="permissions-person-text">
          <span className="permissions-person-name">{personName(data)}</span>
          {compact && <span className="permissions-person-department"><span className="visually-hidden">ชื่อหน่วยงาน: </span>{departmentLabel(data.departmentName)}</span>}
        </span>
      </span>,
    },
    {
      field: 'departmentName', headerName: 'ชื่อหน่วยงาน', minWidth: 176, flex: 1.4, hide: compact, autoHeight: true, sortable: false,
      valueFormatter: ({ value }) => departmentLabel(value),
      cellRenderer: ({ valueFormatted }: ICellRendererParams<AppointmentPerson>) => <span className="appointment-department">{valueFormatted}</span>,
    },
    { colId: 'action', headerName: 'จัดการ', flex: 0, width: 108, sortable: false, cellClass: 'appointment-action', headerClass: 'appointment-action-heading', cellRenderer: ({ data }: ICellRendererParams<AppointmentPerson>) => data && <CButton type="button" size="sm" color="danger" variant="outline" disabled={writeVersion === null} aria-label={`ถอนสิทธิ์ ${personName(data)}`} aria-describedby={readOnly ? 'appointment-read-only' : undefined} onClick={() => { if (writeVersion !== null) open({ mode: 'revoke', person: data, version: writeVersion }); }}>ถอนสิทธิ์</CButton>, suppressKeyboardEvent: handleActionCellKey },
  ], [compact, writeVersion, readOnly, open]);


  function close() { if (!running.current) setModal(null); }
  function search() {
    const q = staffDraft.trim();
    if (q.length < 2) return;
    setTarget(null);
    if (q === staffQuery) candidates.retry();
    else setStaffQuery(q);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!modal || writeVersion === null || running.current) return;
    const person = modal.mode === 'revoke' ? modal.person : target;
    if (!retry && (!person || (modal.mode === 'revoke' && !reason.trim()))) return;
    running.current = true; setPending(true); setRequestError('');
    let input = retry;
    try {
      if (!input && person) {
        const base = { requestId: crypto.randomUUID(), targetStaffId: person.staffId, expectedVersion: modal.version };
        input = modal.mode === 'grant' ? { ...base, action: 'grant' } : { ...base, action: 'revoke', reason };
      }
      if (!input) return;
      const response = await fetch('/api/admin/appointments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
      const body = await response.json();
      if (!response.ok) {
        const message = typeof body.error === 'string' ? body.error : 'บันทึกไม่สำเร็จ';
        if (response.status === 401 || response.status === 403) { onDenied({ status: response.status, message }); return; }
        if (response.status === 409) { setModal(null); setNotice(message); admins.retry(); return; }
        setRetry(response.status >= 500 ? input : null); setRequestError(message); return;
      }
      setModal(null); setRetry(null); setNotice(`${labels[input.action]}แล้ว`);
      setAdminsPage(previous => ({ ...previous, page: 1 }));
      admins.retry(); window.dispatchEvent(new Event('permissions-access-changed'));
    } catch { setRetry(input); setRequestError(input ? 'ยังยืนยันผลไม่ได้ กรุณาลองบันทึกรายการเดิมอีกครั้ง' : 'ไม่สามารถสร้างรายการได้ กรุณาเปิดระบบผ่าน HTTPS หรือ localhost'); }
    finally { running.current = false; setPending(false); }
  }

  if (denied) return <p className="alert alert-warning" role="alert">{denied.message}</p>;
  return <section className="permissions-page" aria-labelledby="appointment-heading">
    <header className="permissions-heading d-flex justify-content-between align-items-center gap-3 flex-wrap">
      <div><h1 id="appointment-heading" className="h3" tabIndex={-1}>ระดับสิทธิ์การใช้งาน</h1><p className="mb-0">หน้านี้จัดการเฉพาะผู้ดูแลระบบ การเปลี่ยนสิทธิ์มีผลทันทีเมื่อบันทึกสำเร็จ</p></div>
      <CButton type="button" color="primary" disabled={writeVersion === null} aria-describedby={readOnly ? 'appointment-read-only' : undefined} onClick={() => { if (writeVersion !== null) open({ mode: 'grant', version: writeVersion }); }}>แต่งตั้งผู้ดูแล</CButton>
    </header>
    {readOnly && <p id="appointment-read-only" role="status" className="alert alert-warning">ดูรายชื่อได้ แต่ยังไม่เปิดให้เปลี่ยนสิทธิ์</p>}
    {notice && <p role="status" className="alert alert-info">{notice}</p>}
    <section className="x-grid mb-4" aria-labelledby="appointment-admins">
      <header className="x-grid-head"><h2 id="appointment-admins" className="h5 mb-0">ผู้ดูแลปัจจุบัน</h2></header>
      <Feedback error={admins.error} retry={admins.retry} />
      {!admins.error && <><div className="permissions-member-grid appointment-roster" aria-busy={admins.pending}><AgGridReact modules={modules} theme={theme} rowData={admins.data?.items ?? []} columnDefs={adminColumns} defaultColDef={defaults} rowHeight={72} onGridSizeChanged={({ clientWidth }) => { if (clientWidth > 0) setCompact(clientWidth < compactGridWidth); }} getRowId={({ data }) => data.staffId} loading={admins.pending} suppressOverlays={['loading']} localeText={{ ...gridLocale, noRowsToShow: 'ไม่พบผู้ดูแลระบบ' }} ensureDomOrder /></div>
        <Pager filters={adminsPage} total={admins.data?.total ?? 0} count={admins.data?.items.length ?? 0} pending={admins.pending} label="ผู้ดูแล" onChange={setAdminsPage} /></>}
    </section>

    <CModal className="permissions-modal" visible={modal !== null} onClose={close} transition={false} backdrop={pending ? 'static' : true} keyboard={!pending} scrollable aria-labelledby="appointment-modal-title">
      {modal && <form onSubmit={save}>
        <CModalHeader closeButton={false}><CModalTitle id="appointment-modal-title">{labels[modal.mode]}</CModalTitle></CModalHeader>
        <CModalBody>

            {modal.mode === 'revoke' && <p>ถอนสิทธิ์ผู้ดูแลของ <strong>{personName(modal.person)}</strong> โดยไม่เปลี่ยนสิทธิ์ชุดเลข</p>}
            {modal.mode === 'grant' && <section className="mb-4" aria-labelledby="appointment-staff-heading">
              <h3 id="appointment-staff-heading" className="h6 mb-2">เลือกบุคลากร</h3>
              <CFormLabel htmlFor="appointment-staff-search" className="visually-hidden">ชื่อหรือรหัสบุคลากร</CFormLabel>
              <div id="appointment-search-row" className="input-group">
                <CFormInput id="appointment-staff-search" placeholder="พิมพ์ชื่อหรือรหัสบุคลากร" value={staffDraft} maxLength={100} disabled={pending || !!retry} onChange={event => { setStaffDraft(event.target.value); setStaffQuery(''); setTarget(null); }} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); search(); } }} />
                <CButton type="button" color="secondary" variant="outline" disabled={pending || !!retry || staffDraft.trim().length < 2} onClick={search}>ค้นหา</CButton>
              </div>
              <Feedback error={candidates.error} retry={candidates.retry} />
              {candidates.pending && <p className="mt-2 mb-0" role="status">กำลังค้นหา…</p>}
              {candidates.data && (candidates.data.staff.length ? <fieldset className="mt-3" disabled={pending || !!retry}>
                <legend className="h6 mb-2">ผลการค้นหา</legend>
                <div className="list-group">
                  {candidates.data.staff.map((person, index) => <div key={person.staffId} className={`list-group-item${target?.staffId === person.staffId ? ' bg-body-tertiary' : ''}`}>
                    <CFormCheck className="d-flex align-items-center gap-2 mb-0" type="radio" name="appointment-person" id={`appointment-person-${index}`} value={person.staffId} label={<span className="d-inline-flex align-items-center gap-2"><PersonnelPhoto key={person.uniStaffId ?? ''} uniStaffId={person.uniStaffId} /><span>{personName(person)}</span></span>} checked={target?.staffId === person.staffId} onChange={event => { if (event.target.checked) setTarget(person); }} />
                  </div>)}
                </div>
              </fieldset> : <p className="text-body-secondary mt-3 mb-0" role="status">ไม่พบบุคลากรที่ใช้งานอยู่ ลองค้นด้วยชื่อหรือรหัสอื่น</p>)}
            </section>}
            {modal.mode === 'grant' && target && <p id="appointment-selection" className="mb-2" role="status">เลือกแล้ว: <strong>{personName(target)}</strong></p>}
            {modal.mode === 'revoke' && <CFormTextarea id="appointment-reason" label="เหตุผล" rows={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} required disabled={pending || !!retry} />}
            {requestError && <p role="alert" className="alert alert-warning mt-3 mb-0">{requestError}</p>}
        </CModalBody>
        <CModalFooter>
          <CButton type="button" color="secondary" variant="outline" disabled={pending} onClick={close}>ปิด</CButton>
          <CButton type="submit" color={modal.mode === 'revoke' ? 'danger' : 'primary'} disabled={pending || writeVersion === null || (!retry && (modal.mode === 'grant' ? !target : !reason.trim()))}>{pending ? 'กำลังบันทึก…' : retry ? 'ลองบันทึกรายการเดิม' : `ยืนยัน${labels[modal.mode]}`}</CButton>
        </CModalFooter>
      </form>}
    </CModal>
  </section>;
}
