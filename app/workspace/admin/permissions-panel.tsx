'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CButton, CFormInput, CModal, CModalBody, CModalFooter, CModalHeader, CModalTitle } from '@coreui/react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef, type ICellRendererParams } from 'ag-grid-community';
import { gridLocale, gridTheme } from '@/lib/grid';
import type { ManagerState, UsageState, PermissionsMember, PermissionsMembersResult, PermissionsSeries, PermissionsSeriesResult } from '@/lib/genbookno/permissions';
import ManagerControls, { type ManagerSelection } from './manager-controls';
import UsageControls, { type UsageSelection } from './usage-controls';
import PersonnelIdentity from './personnel-identity';
import { Feedback, Pager, initialFilters, usePermissionResource, type Failure } from './permissions-resource';

const modules = [AllCommunityModule];
const theme = gridTheme();
const defaults = { sortable: false, resizable: true, suppressMovable: true, suppressHeaderMenuButton: true, wrapText: true, autoHeight: true, minWidth: 140, flex: 1 } satisfies ColDef;
function Search({ id, label, onSearch }: { id: string; label: string; onSearch: (q: string) => void }) {
  const [draft, setDraft] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSearch(draft.trim()); }
  return <form className="permissions-search" onSubmit={submit} role="search" aria-label={label}>
    <label htmlFor={id}>{label}<CFormInput id={id} value={draft} maxLength={100} onChange={event => setDraft(event.target.value)} autoComplete="off" /></label>
    <CButton type="submit" color="secondary" variant="outline">ค้นหา</CButton>
  </form>;
}

export default function PermissionsPanel({ administrator, initialSeries, initialKind = 'managers' }: { administrator: boolean; initialSeries?: PermissionsSeries; initialKind?: 'managers' | 'users' }) {
  const [seriesFilters, setSeriesFilters] = useState({ ...initialFilters, q: initialSeries?.id ?? '' });
  const [selected, setSelected] = useState<PermissionsSeries | null>(initialSeries ?? null);
  const [kind, setKind] = useState<'managers' | 'users'>(initialKind);
  const [mode, setMode] = useState<'grant' | 'revoke' | null>(null);
  const [mutationPending, setMutationPending] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openerSeriesId = useRef<string | null>(null);
  const modal = useRef<HTMLDivElement | null>(null);
  const [memberFilters, setMemberFilters] = useState(initialFilters);
  const [managerSelection, setManagerSelection] = useState<ManagerSelection | null>(null);
  const [usageSelection, setUsageSelection] = useState<UsageSelection | null>(null);
  const [managerMessage, setManagerMessage] = useState('');
  const [denied, setDenied] = useState<Failure | null>(null);
  const onDenied = useCallback((failure: Failure) => { setDenied(failure); window.dispatchEvent(new Event('permissions-access-changed')); }, []);
  useEffect(() => {
    const deny = (event: Event) => {
      const status: unknown = event instanceof CustomEvent ? event.detail?.status : undefined;
      if (status === 401 || status === 403) setDenied({ status, message: 'สิทธิ์การเข้าถึงเปลี่ยนแปลงแล้ว' });
    };
    window.addEventListener('permissions-access-denied', deny);
    return () => window.removeEventListener('permissions-access-denied', deny);
  }, []);
  const seriesUrl = denied ? null : `/api/admin/series?${new URLSearchParams({ q: seriesFilters.q, page: String(seriesFilters.page), pageSize: String(seriesFilters.pageSize) })}`;
  const membersUrl = selected && !denied ? `/api/admin/members?${new URLSearchParams({ seriesId: selected.id, kind, q: memberFilters.q, page: String(memberFilters.page), pageSize: String(memberFilters.pageSize) })}` : null;
  const series = usePermissionResource<PermissionsSeriesResult>(seriesUrl, onDenied);
  const members = usePermissionResource<PermissionsMembersResult>(membersUrl, onDenied);
  const managerUrl = administrator && selected && kind === 'managers' && !denied ? `/api/admin/manager-state?${new URLSearchParams({ seriesId: selected.id })}` : null;
  const managerState = usePermissionResource<ManagerState>(managerUrl, onDenied);
  // Administrator read access does not imply authority to change usage grants.
  const onUsageStateDenied = useCallback((failure: Failure) => {
    if (failure.status === 401) onDenied(failure);
  }, [onDenied]);
  const usageUrl = selected && kind === 'users' && !denied ? `/api/admin/usage-state?${new URLSearchParams({ seriesId: selected.id })}` : null;
  const usageState = usePermissionResource<UsageState>(usageUrl, onUsageStateDenied);
  const canChangeManagers = administrator && kind === 'managers' && managerState.data?.ready === true && !managerState.pending && !managerState.error;
  const canChangeUsage = kind === 'users' && usageState.data?.ready === true && !usageState.pending && !usageState.error;
  const retryMembers = members.retry;
  const retrySeries = series.retry;
  const retryUsage = usageState.retry;
  const usageChanged = useCallback(() => { retryMembers(); retrySeries(); retryUsage(); }, [retryMembers, retrySeries, retryUsage]);
  const onUsageDenied = useCallback((failure: Failure) => {
    setUsageSelection(null);
    if (failure.status === 401) onDenied(failure);
    else { usageChanged(); window.dispatchEvent(new Event('permissions-access-changed')); }
  }, [onDenied, usageChanged]);
  const selectSeries = useCallback((item: PermissionsSeries) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openerSeriesId.current = item.id;
    setSelected(item); setMemberFilters(initialFilters); setKind(initialKind); setMode(null); setManagerSelection(null); setUsageSelection(null); setManagerMessage('');
  }, [initialKind]);
  const managerChanged = () => { members.retry(); series.retry(); managerState.retry(); };
  const confirming = managerSelection !== null || usageSelection !== null;
  const canChange = kind === 'managers' ? canChangeManagers : canChangeUsage;
  useEffect(() => {
    if (!selected) {
      const target = opener.current?.isConnected ? opener.current : openerSeriesId.current ? document.getElementById(`permissions-open-series-${openerSeriesId.current}`) : null;
      if (target) { target.focus({ preventScroll: true }); opener.current = null; openerSeriesId.current = null; }
      return;
    }
  }, [selected, series.pending]);
  useEffect(() => {
    if (selected) modal.current?.querySelector<HTMLElement>('.modal-body input:not(:disabled), .modal-footer button:not(:disabled)')?.focus();
  }, [selected, mode, confirming]);
  function closeModal() {
    if (mutationPending) return;
    if (confirming) {
      if (kind === 'managers') managerChanged(); else usageChanged();
      setManagerSelection(null); setUsageSelection(null);
    } else if (mode) {
      setMode(null); setMemberFilters(initialFilters);
    } else setSelected(null);
  }
  const seriesColumns = useMemo<ColDef<PermissionsSeries>[]>(() => [
    { field: 'id', headerName: 'รหัสชุดเลข', minWidth: 140, maxWidth: 180 },
    { field: 'name', headerName: 'ชุดเลข', minWidth: 220,
      cellRenderer: ({ data }: ICellRendererParams<PermissionsSeries>) => data && <button id={`permissions-open-series-${data.id}`} className="permissions-series-action" type="button" onClick={() => selectSeries(data)} aria-label={`ดูสิทธิ์ชุดเลข ${data.id} ${data.name}`}>{data.name || data.id}</button>,
      suppressKeyboardEvent: ({ event }) => event.key === 'Tab' && event.target instanceof HTMLButtonElement,
    },
    { field: 'prefix', headerName: 'คำนำหน้าเลข', minWidth: 200 },
    { field: 'globalUsage', headerName: 'การใช้เลข', minWidth: 170, valueFormatter: ({ value }) => value ? 'เปิดใช้ทั่วไปตามกติกาเดิม' : 'ตามสิทธิ์ที่ได้รับ' },
  ], [selectSeries]);
  const memberColumns = useMemo<ColDef<PermissionsMember>[]>(() => [
    { field: 'displayName', headerName: 'บุคลากร / หน่วยงาน', minWidth: 260, wrapText: false, autoHeight: false,
      cellRenderer: ({ data }: ICellRendererParams<PermissionsMember>) => data && <PersonnelIdentity person={data} /> },
    ...(mode === 'revoke' && administrator && kind === 'managers' ? [{ colId: 'actions', headerName: 'จัดการ', minWidth: 160, maxWidth: 180, flex: 0, pinned: 'right' as const,
      cellRenderer: ({ data }: ICellRendererParams<PermissionsMember>) => data && <button type="button" className="btn btn-outline-danger btn-sm" disabled={!canChangeManagers || managerSelection !== null || members.pending} onClick={() => setManagerSelection({ target: data, action: 'revoke' })} aria-label={`ถอนสิทธิ์ผู้จัดการ ${data.displayName || 'ไม่พบชื่อบุคลากร'}`}>ถอนสิทธิ์ผู้จัดการ</button>,
      suppressKeyboardEvent: ({ event }: { event: KeyboardEvent }) => event.key === 'Tab' && event.target instanceof HTMLButtonElement,
    }] : []),
    ...(mode === 'revoke' && kind === 'users' && !usageState.pending && !usageState.error ? [{ colId: 'usageActions', headerName: 'จัดการ', minWidth: 180, maxWidth: 200, flex: 0, pinned: 'right' as const,
      cellRenderer: ({ data }: ICellRendererParams<PermissionsMember>) => data && <button type="button" className="btn btn-outline-danger btn-sm" disabled={!canChangeUsage || usageSelection !== null || members.pending} onClick={() => setUsageSelection({ target: data, action: 'revoke' })} aria-label={`ถอนสิทธิ์ใช้เลขรายบุคคล ${data.displayName || 'ไม่พบชื่อบุคลากร'}`}>ถอนสิทธิ์ใช้เลข</button>,
      suppressKeyboardEvent: ({ event }: { event: KeyboardEvent }) => event.key === 'Tab' && event.target instanceof HTMLButtonElement,
    }] : []),
  ], [mode, administrator, kind, canChangeManagers, managerSelection, members.pending, canChangeUsage, usageSelection, usageState.pending, usageState.error]);

  if (denied) return <section className="py-4"><h1 className="h3">จัดการสิทธิ์ชุดเลข</h1><div className="alert alert-warning" role="alert">{denied.status === 401 ? 'หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบอีกครั้ง' : 'คุณไม่มีสิทธิ์ดูข้อมูลนี้ หรือสิทธิ์ของคุณเปลี่ยนแปลงแล้ว'}</div><Link className="btn btn-outline-primary" href={denied.status === 401 ? '/login?reason=session' : '/workspace'} prefetch={false}>{denied.status === 401 ? 'เข้าสู่ระบบอีกครั้ง' : 'กลับหน้าหลัก'}</Link></section>;

  return <section className="py-3" aria-label="จัดการสิทธิ์ชุดเลข">
    <header className="permissions-heading"><h1 className="h3">จัดการสิทธิ์ชุดเลข</h1><p className="mb-0">{administrator ? 'ตรวจสอบผู้จัดการและผู้ใช้เลขของแต่ละชุดเลข' : 'ตรวจสอบผู้จัดการและผู้ใช้เลขเฉพาะชุดที่คุณดูแล'} เลือกชื่อชุดเลขเพื่อดูรายชื่อ</p></header>
    <section className="x-grid permissions-panel" aria-labelledby="permissions-series-heading">
      <div className="x-grid-head"><h2 id="permissions-series-heading">ชุดเลขที่ดูแล</h2><Search id="permissions-series-search" label="ค้นหารหัส ชื่อ หรือคำนำหน้าชุดเลข" onSearch={q => { setSeriesFilters({ ...seriesFilters, q, page: 1 }); setSelected(null); setManagerSelection(null); setUsageSelection(null); }} /></div>
      <Feedback error={series.error} retry={series.retry} />
      <div className="permissions-grid" aria-busy={series.pending}>
        <AgGridReact<PermissionsSeries> modules={modules} theme={theme} domLayout="autoHeight" rowData={series.data?.series ?? []} columnDefs={seriesColumns} defaultColDef={defaults} rowHeight={72} loading={series.pending} suppressOverlays={['loading']} getRowId={({ data }) => data.id} localeText={{ ...gridLocale, noRowsToShow: 'ไม่พบชุดเลขที่ดูแล' }} enableCellTextSelection ensureDomOrder
          onCellKeyDown={event => {
            if ('colDef' in event && event.colDef.field === 'name' && event.event instanceof KeyboardEvent && event.event.key === 'Enter' && event.event.target instanceof HTMLElement && !event.event.target.closest('button') && event.data && !series.pending) selectSeries(event.data);
          }}
        />
      </div>
      <Pager filters={seriesFilters} total={series.data?.total ?? 0} count={series.data?.series.length ?? 0} pending={series.pending} label="ชุดเลข" onChange={filters => { setSeriesFilters(filters); setSelected(null); setManagerSelection(null); setUsageSelection(null); }} />
    </section>
    {selected && <CModal ref={modal} visible size="xl" alignment="center" scrollable backdrop="static" keyboard={false} onClose={closeModal} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); closeModal(); } }} aria-labelledby="permissions-members-heading" className="permissions-modal">
      <CModalHeader closeButton={false}><CModalTitle id="permissions-members-heading">{confirming ? `ยืนยัน${(managerSelection ?? usageSelection)?.action === 'grant' ? 'มอบ' : 'ถอน'}สิทธิ์${kind === 'managers' ? 'ผู้จัดการชุดเลข' : 'ใช้เลข'}` : mode ? `${mode === 'grant' ? 'มอบ' : 'ถอน'}สิทธิ์${kind === 'managers' ? 'ผู้จัดการชุดเลข' : 'ใช้เลข'}` : 'จัดการสิทธิ์ชุดเลข'} · {selected.name}</CModalTitle><button type="button" className="btn-close" aria-label="ปิดหน้าต่าง" disabled={mutationPending} onClick={closeModal} /></CModalHeader>
      {managerMessage && <p className="px-3 pt-3 mb-0 text-success" role="status">{managerMessage}</p>}
      {mode !== 'grant' && !confirming && <CModalBody>
      <p className="text-body-secondary">{selected.globalUsage ? 'ชุดนี้เปิดใช้ทั่วไปตามกติกาเดิม รายชื่อด้านล่างเป็นสิทธิ์รายบุคคลที่บันทึกไว้' : 'รายชื่อผู้จัดการและสิทธิ์ใช้เลขรายบุคคลที่บันทึกไว้'}</p>
      <div className="permissions-toolbar">
        <div className="permissions-tabs" role="group" aria-label="ประเภทรายชื่อ">{(['managers', 'users'] as const).map(value => <CButton type="button" key={value} color={kind === value ? 'primary' : 'secondary'} variant="outline" aria-pressed={kind === value} onClick={() => { setKind(value); setMode(null); setMemberFilters(initialFilters); setManagerSelection(null); setUsageSelection(null); setManagerMessage(''); }}>{value === 'managers' ? 'ผู้จัดการชุดเลข' : 'ผู้ใช้เลข'}</CButton>)}</div>
        {(administrator || kind === 'users' && !usageState.error) && <div className="permissions-actions" role="group" aria-label="จัดการสิทธิ์">
          <CButton type="button" color="primary" variant="outline" disabled={!canChange} onClick={() => { setMode('grant'); setManagerMessage(''); }}>มอบสิทธิ์</CButton>
          <CButton type="button" color="danger" variant="outline" disabled={!canChange} aria-pressed={mode === 'revoke'} onClick={() => { setMode('revoke'); setMemberFilters(initialFilters); setManagerMessage(''); }}>ถอนสิทธิ์</CButton>
        </div>}
      </div>
      {(kind === 'managers' ? managerState.pending : usageState.pending) && <p role="status">กำลังตรวจสิทธิ์การจัดการ…</p>}
      {kind === 'managers' && administrator && <Feedback error={managerState.error} retry={managerState.retry} />}
      {kind === 'users' && usageState.error?.status === 403 ? <p className="text-body-secondary">เฉพาะผู้จัดการชุดเลขนี้เท่านั้นที่มอบและถอนสิทธิ์ใช้เลขได้</p> : kind === 'users' && <Feedback error={usageState.error} retry={usageState.retry} />}
      {(kind === 'managers' ? managerState.data : usageState.data)?.ready === false && <p className="alert alert-warning" role="status">{(kind === 'managers' ? managerState.data : usageState.data)?.reason || 'ยังไม่เปิดการบันทึกสิทธิ์'}</p>}
      {mode === 'revoke' && <p className="mb-2">เลือกบุคลากรที่ต้องการถอนสิทธิ์จากรายชื่อด้านล่าง</p>}
      <section className="x-grid" aria-label={mode === 'revoke' ? 'เลือกบุคลากรเพื่อถอนสิทธิ์' : 'ผู้มีสิทธิ์ชุดเลข'}>
      <div className="x-grid-head"><Search key={`${selected.id}:${kind}:${mode}`} id="permissions-members-search" label="ค้นหาบุคลากร" onSearch={q => setMemberFilters({ ...memberFilters, q, page: 1 })} /></div>
      <Feedback error={members.error} retry={members.retry} />
      <div className="permissions-member-grid" aria-busy={members.pending}>
        <AgGridReact<PermissionsMember> modules={modules} theme={theme} rowData={members.data?.members ?? []} columnDefs={memberColumns} defaultColDef={{ ...defaults, wrapText: false, autoHeight: false }} rowHeight={64} loading={members.pending} suppressOverlays={['loading']} getRowId={({ data }) => data.staffId} localeText={{ ...gridLocale, noRowsToShow: kind === 'managers' ? 'ไม่พบผู้จัดการชุดเลข' : 'ไม่พบสิทธิ์ใช้เลขรายบุคคล' }} enableCellTextSelection ensureDomOrder
          onCellKeyDown={event => {
            if ('colDef' in event && event.colDef.colId === 'actions' && event.event instanceof KeyboardEvent
              && ['Enter', ' '].includes(event.event.key) && event.event.target instanceof HTMLElement
              && !event.event.target.closest('button') && mode === 'revoke' && event.data && canChangeManagers && managerSelection === null && !members.pending) {
              event.event.preventDefault();
              setManagerSelection({ target: event.data, action: 'revoke' });
            }
            if ('colDef' in event && event.colDef.colId === 'usageActions' && event.event instanceof KeyboardEvent
              && ['Enter', ' '].includes(event.event.key) && event.event.target instanceof HTMLElement
              && !event.event.target.closest('button') && mode === 'revoke' && event.data && canChangeUsage && usageSelection === null && !members.pending) {
              event.event.preventDefault();
              setUsageSelection({ target: event.data, action: 'revoke' });
            }
          }}
        />
      </div>
      <Pager filters={memberFilters} total={members.data?.total ?? 0} count={members.data?.members.length ?? 0} pending={members.pending} label="บุคลากร" onChange={setMemberFilters} />
      </section>
      </CModalBody>}
      {(mode === 'grant' || confirming) && <>
        {administrator && kind === 'managers' && <ManagerControls key={selected.id} series={selected} state={managerState.data} pending={managerState.pending} error={managerState.error} retry={managerState.retry} selection={managerSelection} onSelect={setManagerSelection} onDenied={onDenied} onSuccess={setManagerMessage} onChanged={managerChanged} onBusyChange={setMutationPending} />}
        {kind === 'users' && <UsageControls key={selected.id} series={members.data?.series ?? selected} state={usageState.data} pending={usageState.pending} error={usageState.error} retry={usageState.retry} selection={usageSelection} onSelect={setUsageSelection} onDenied={onUsageDenied} onSuccess={setManagerMessage} onChanged={usageChanged} onBusyChange={setMutationPending} />}
      </>}
      {!confirming && <CModalFooter><CButton type="button" color="secondary" variant="outline" onClick={closeModal}>{mode ? 'กลับไปรายชื่อ' : 'ปิด'}</CButton></CModalFooter>}
    </CModal>}
  </section>;
}
