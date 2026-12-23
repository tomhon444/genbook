'use client';

import { useMemo, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef } from 'ag-grid-community';
import { gridLocale, gridTheme } from '@/lib/grid';
import type { ConfigurationEntity, ConfigurationHistory, ConfigurationHistoryEvent, ConfigurationItem } from '@/lib/genbookno/configuration';
import { Feedback, Pager, initialFilters, usePermissionResource, type Failure } from '../permissions-resource';

const modules = [AllCommunityModule];
const theme = gridTheme();
const dateTime = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'medium' });
const labels: Record<string, string> = { id: 'รหัส', name: 'ชื่อ', typeId: 'ประเภท', departmentId: 'หน่วยงาน', alias: 'ชื่อย่อ', active: 'สถานะ', bookId: 'หนังสือหลัก', prefix: 'คำนำหน้าเลข', yearMode: 'รูปแบบปี' };
export function configurationSummary(item: ConfigurationItem | null) {
  if (!item) return 'ไม่มีรายการ';
  return Object.entries(item).filter(([key]) => key in labels).map(([key, value]) => `${labels[key]}: ${key === 'active' ? value ? 'เปิดใช้งาน' : 'ปิดใช้งาน' : key === 'yearMode' ? value === 'b' ? 'ปีงบประมาณ' : value === 'y' ? 'ปีปฏิทิน' : 'ค่าเดิม (ไม่ระบุ)' : String(value)}`).join(' · ');
}

export default function ConfigurationHistoryPanel({ entity, id, revision, onDenied }: { entity: ConfigurationEntity; id: string; revision: number; onDenied: (failure: Failure) => void }) {
  const [filters, setFilters] = useState(initialFilters);
  const url = `/api/admin/configuration?${new URLSearchParams({ operation: 'history', entity, id, page: String(filters.page), pageSize: String(filters.pageSize) })}`;
  const history = usePermissionResource<ConfigurationHistory>(url, onDenied, revision);
  const columns = useMemo<ColDef<ConfigurationHistoryEvent>[]>(() => [
    { field: 'createdAt', headerName: 'วัน–เวลา (กรุงเทพฯ)', minWidth: 210, valueFormatter: ({ value }) => value ? dateTime.format(new Date(value)) : '—' },
    { field: 'actorStaffId', headerName: 'ผู้ดำเนินการ', minWidth: 160 },
    { field: 'action', headerName: 'คำขอ', minWidth: 120, valueFormatter: ({ value }) => ({ create: 'เพิ่ม', update: 'แก้ไข', delete: 'ลบ' })[value as string] ?? value },
    { field: 'changed', headerName: 'ผล', minWidth: 190, valueFormatter: ({ value }) => value ? 'บันทึกการเปลี่ยนแปลงแล้ว' : 'ไม่มีการเปลี่ยนแปลง' },
    { field: 'before', headerName: 'ก่อนเปลี่ยน', minWidth: 350, valueFormatter: ({ value }) => configurationSummary(value) },
    { field: 'after', headerName: 'หลังเปลี่ยน', minWidth: 350, valueFormatter: ({ value }) => configurationSummary(value) },
    { field: 'reason', headerName: 'เหตุผล', minWidth: 250 },
  ], []);
  return <section className="x-grid permissions-panel" aria-labelledby="configuration-history-title"><div className="x-grid-head"><h2 id="configuration-history-title">ประวัติการเปลี่ยนข้อมูล</h2><button className="btn btn-outline-secondary" type="button" disabled={history.pending} onClick={history.retry}>โหลดประวัติใหม่</button></div>
    <Feedback error={history.error} retry={history.retry} />
    {!history.error && <><div className="permissions-grid" aria-busy={history.pending}><AgGridReact<ConfigurationHistoryEvent> modules={modules} theme={theme} domLayout="autoHeight" rowData={history.data?.events ?? []} columnDefs={columns} defaultColDef={{ sortable: false, resizable: true, wrapText: true, autoHeight: true, flex: 1 }} rowHeight={72} loading={history.pending} suppressOverlays={['loading']} getRowId={({ data }) => data.id} localeText={{ ...gridLocale, noRowsToShow: 'ยังไม่มีประวัติการเปลี่ยนข้อมูลที่บันทึกไว้' }} enableCellTextSelection ensureDomOrder /></div><Pager filters={filters} total={history.data?.total ?? 0} count={history.data?.events.length ?? 0} pending={history.pending} label="ประวัติ" onChange={setFilters} /></>}
  </section>;
}
