'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { CButton, CFormInput } from '@coreui/react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef, type ICellRendererParams } from 'ag-grid-community';
import { gridLocale, gridTheme } from '@/lib/grid';
import type { PermissionHistoryEvent, PermissionHistoryKind, PermissionHistoryResult, PermissionsMember, PermissionsSeries } from '@/lib/genbookno/permissions';
import { Feedback, Pager, initialFilters, usePermissionResource, type Failure } from './permissions-resource';

const modules = [AllCommunityModule];
const theme = gridTheme();
const defaults: ColDef = { sortable: false, resizable: true, suppressMovable: true, suppressHeaderMenuButton: true, wrapText: true, autoHeight: true, minWidth: 140, flex: 1 };
const dateTime = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'medium' });

function Person({ person }: { person: PermissionsMember }) {
  return <div className="d-flex flex-column py-2"><span>{person.displayName || person.staffId}</span><small className="text-body-secondary">{person.staffId}{person.departmentName ? ` · ${person.departmentName}` : ''}</small></div>;
}

export default function PermissionHistory({ series, onDenied, revision }: {
  series: PermissionsSeries; onDenied: (failure: Failure) => void; revision: number;
}) {
  const [kind, setKind] = useState<PermissionHistoryKind>('managers');
  const [filters, setFilters] = useState(initialFilters);
  const [draft, setDraft] = useState({ personId: '', from: '', to: '' });
  const [applied, setApplied] = useState(draft);
  const [filterError, setFilterError] = useState('');
  const params = new URLSearchParams({ seriesId: series.id, kind, page: String(filters.page), pageSize: String(filters.pageSize) });
  for (const [key, value] of Object.entries(applied)) if (value) params.set(key, value);
  const url = `/api/admin/history?${params}`;
  const history = usePermissionResource<PermissionHistoryResult>(url, onDenied, revision);
  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) { setFilterError('วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น'); return; }
    setFilterError('');
    setApplied({ ...draft, personId: draft.personId.trim() });
    setFilters(initialFilters);
    history.retry();
  }
  const columns = useMemo<ColDef<PermissionHistoryEvent>[]>(() => [
    { field: 'createdAt', headerName: 'วัน–เวลา (กรุงเทพฯ)', minWidth: 210, valueFormatter: ({ value }) => value ? dateTime.format(new Date(value)) : '—' },
    { colId: 'actor', headerName: 'ผู้ดำเนินการ', minWidth: 240, cellRenderer: ({ data }: ICellRendererParams<PermissionHistoryEvent>) => data && <Person person={data.actor} /> },
    { colId: 'target', headerName: 'ผู้ถูกเปลี่ยนสิทธิ์', minWidth: 240, cellRenderer: ({ data }: ICellRendererParams<PermissionHistoryEvent>) => data && <Person person={data.target} /> },
    { field: 'action', headerName: 'คำขอ', minWidth: 140, valueFormatter: ({ value }) => value === 'grant' ? 'มอบสิทธิ์' : 'ถอนสิทธิ์' },
    { field: 'changed', headerName: 'ผลการบันทึก', minWidth: 190, cellRenderer: ({ data }: ICellRendererParams<PermissionHistoryEvent>) => data && <span className={`x-pill x-pill-${data.changed ? 'ok' : 'neutral'}`}>{data.changed ? 'เปลี่ยนสิทธิ์แล้ว' : 'ไม่มีการเปลี่ยนแปลง'}</span> },
    { field: 'before', headerName: 'ก่อนเปลี่ยน', minWidth: 140, valueFormatter: ({ value }) => value ? 'มีสิทธิ์' : 'ไม่มีสิทธิ์' },
    { field: 'after', headerName: 'หลังเปลี่ยน', minWidth: 140, valueFormatter: ({ value }) => value ? 'มีสิทธิ์' : 'ไม่มีสิทธิ์' },
    { field: 'reason', headerName: 'เหตุผล', minWidth: 320 },
    ...(kind === 'users' ? [{ field: 'globalUsage' as const, headerName: 'การใช้เลขขณะบันทึก', minWidth: 220, valueFormatter: ({ value }: { value: boolean | undefined }) => value ? 'เปิดใช้ทั่วไปตามกติกาเดิม' : 'ตามสิทธิ์ที่ได้รับ' }] : []),
  ], [kind]);

  return <section className="x-grid permissions-panel" aria-labelledby="permissions-history-heading">
    <div className="x-grid-head"><div><h2 id="permissions-history-heading">ประวัติการเปลี่ยนสิทธิ์</h2><p className="mb-0 mt-1">ชุดเลข {series.id} · {series.name} · เรียงจากรายการล่าสุด</p></div><CButton color="secondary" variant="outline" type="button" disabled={history.pending} onClick={history.retry}>โหลดประวัติใหม่</CButton></div>
    <div className="px-3 pt-3"><div className="permissions-tabs" role="group" aria-label="ประเภทประวัติ">{(['managers', 'users'] as const).map(value => <CButton type="button" key={value} color={kind === value ? 'primary' : 'secondary'} variant="outline" aria-pressed={kind === value} onClick={() => { setKind(value); setFilters(initialFilters); }}>{value === 'managers' ? 'ผู้จัดการชุดเลข' : 'ผู้ใช้เลข'}</CButton>)}</div></div>
    <form className="permissions-search px-3 pb-3" onSubmit={applyFilters} role="search" aria-label="กรองประวัติการเปลี่ยนสิทธิ์">
      <label htmlFor="history-person">รหัสผู้ดำเนินการหรือผู้ถูกเปลี่ยนสิทธิ์<CFormInput id="history-person" value={draft.personId} maxLength={20} pattern={'[A-Za-z0-9_\\-]+'} onChange={event => setDraft({ ...draft, personId: event.target.value })} autoComplete="off" /></label>
      <label htmlFor="history-from">ตั้งแต่วันที่ (ค.ศ.)<CFormInput id="history-from" type="date" min="1000-01-01" max="9999-12-31" value={draft.from} onChange={event => setDraft({ ...draft, from: event.target.value })} /></label>
      <label htmlFor="history-to">ถึงวันที่ (ค.ศ.)<CFormInput id="history-to" type="date" min={draft.from || '1000-01-01'} max="9999-12-31" value={draft.to} onChange={event => setDraft({ ...draft, to: event.target.value })} /></label>
      <CButton type="submit" color="secondary" variant="outline">ค้นหาประวัติ</CButton>
      <CButton type="button" color="secondary" variant="ghost" onClick={() => { const empty = { personId: '', from: '', to: '' }; setDraft(empty); setApplied(empty); setFilters(initialFilters); setFilterError(''); }}>ล้างตัวกรอง</CButton>
    </form>
    {filterError && <p className="text-danger px-3" role="alert">{filterError}</p>}
    <p className="permissions-note pt-0">แสดงคำขอที่บันทึกผ่านระบบจัดการสิทธิ์นี้ ชื่อและหน่วยงานเป็นข้อมูลปัจจุบัน รายการที่สิทธิ์คงเดิมจะแสดงว่าไม่มีการเปลี่ยนแปลง</p>
    <Feedback error={history.error} retry={history.retry} />
    {!history.error && <>
      <div className="permissions-grid" aria-busy={history.pending}>
        <AgGridReact<PermissionHistoryEvent> modules={modules} theme={theme} domLayout="autoHeight" rowData={history.data?.events ?? []} columnDefs={columns} defaultColDef={defaults} rowHeight={72} loading={history.pending} suppressOverlays={['loading']} getRowId={({ data }) => `${kind}:${data.id}`} localeText={{ ...gridLocale, noRowsToShow: 'ยังไม่มีประวัติที่บันทึกไว้สำหรับสิทธิ์ประเภทนี้' }} enableCellTextSelection ensureDomOrder />
      </div>
      <Pager filters={filters} total={history.data?.total ?? 0} count={history.data?.events.length ?? 0} pending={history.pending} label="ประวัติการเปลี่ยนสิทธิ์" onChange={setFilters} />
    </>}
  </section>;
}
