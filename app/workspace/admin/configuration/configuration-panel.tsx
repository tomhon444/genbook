'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CButton, CFormInput, CFormSelect, CModal, CModalHeader, CModalTitle, CModalBody, CModalFooter } from '@coreui/react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef, type ICellRendererParams } from 'ag-grid-community';
import type { ConfigurationChangeInput, ConfigurationDetail, ConfigurationEntity, ConfigurationItem, ConfigurationList, ConfigurationReferences } from '@/lib/genbookno/configuration';
import { gridLocale, gridTheme } from '@/lib/grid';
import { Feedback, Pager, initialFilters, usePermissionResource, type Failure } from '../permissions-resource';
import ConfigurationEditor from './configuration-editor';
import ConfigurationDetailView from './configuration-detail';
import { departmentLabel } from './department-label';

const modules = [AllCommunityModule];
const theme = gridTheme();
const defaults = { sortable: false, resizable: true, wrapText: false, autoHeight: false, suppressMovable: true, suppressHeaderMenuButton: true, flex: 1, minWidth: 150 } satisfies ColDef;
export default function ConfigurationPanel({ entity }: { entity: ConfigurationEntity }) {
  const [filters, setFilters] = useState(initialFilters);
  const [draft, setDraft] = useState('');
  const [active, setActive] = useState('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<'detail' | 'children'>('detail');
  const [mutationPending, setMutationPending] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openerId = useRef<string | null>(null);
  const modal = useRef<HTMLDivElement | null>(null);
  const [action, setAction] = useState<ConfigurationChangeInput['action'] | null>(null);
  const [editorSnapshot, setEditorSnapshot] = useState<{ detail?: ConfigurationDetail; version: number; references: ConfigurationReferences; ready: boolean } | null>(null);
  const [denied, setDenied] = useState<Failure | null>(null);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [childrenFilters, setChildrenFilters] = useState(initialFilters);
  const onDenied = useCallback((failure: Failure) => setDenied(failure), []);
  const title = entity === 'books' ? 'ข้อมูลเลขที่หนังสือ' : 'เลขที่หนังสือ–หน่วยงาน';
  const list = usePermissionResource<ConfigurationList>(denied ? null : `/api/admin/configuration?${new URLSearchParams({ operation: 'list', entity, q: filters.q, page: String(filters.page), pageSize: String(filters.pageSize), active })}`, onDenied, revision);
  const detail = usePermissionResource<ConfigurationDetail>(selected && !denied ? `/api/admin/configuration?${new URLSearchParams({ operation: 'detail', entity, id: selected })}` : null, onDenied, revision);
  const references = usePermissionResource<ConfigurationReferences>(denied ? null : '/api/admin/configuration?operation=references', onDenied, revision);
  const children = usePermissionResource<ConfigurationList>(entity === 'books' && selected && tab === 'children' && !denied ? `/api/admin/configuration?${new URLSearchParams({ operation: 'list', entity: 'series', bookId: selected, page: String(childrenFilters.page), pageSize: String(childrenFilters.pageSize) })}` : null, onDenied, revision);
  const changed = useCallback(() => setRevision(value => value + 1), []);
  const choose = useCallback((item: ConfigurationItem) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openerId.current = `configuration-open-${entity}-${item.id}`;
    setSelected(item.id); setTab('detail'); setChildrenFilters(initialFilters); setAction(null); setEditorSnapshot(null); setMessage('');
  }, [entity]);
  const columns = useMemo<ColDef<ConfigurationItem>[]>(() => [
    { field: 'id', headerName: 'รหัส', minWidth: 100, maxWidth: 150 },
    { field: 'name', headerName: entity === 'books' ? 'หนังสือหลัก' : 'ชื่อชุดเลข', minWidth: 230, cellRenderer: ({ data }: ICellRendererParams<ConfigurationItem>) => data && <button id={`configuration-open-${entity}-${data.id}`} type="button" className="permissions-series-action" onClick={() => choose(data)} aria-label={`ดูรายละเอียด ${data.name || data.id}`}>{data.name || data.id}</button>, suppressKeyboardEvent: ({ event }) => event.key === 'Tab' && event.target instanceof HTMLButtonElement },
    { field: 'departmentId', headerName: 'หน่วยงาน', minWidth: 230,
      valueFormatter: ({ value }) => departmentLabel(value ?? '', references.data?.displayDepartments ?? references.data?.departments),
      tooltipValueGetter: ({ value }) => departmentLabel(value ?? '', references.data?.displayDepartments ?? references.data?.departments),
    },
    ...(entity === 'books' ? [{ colId: 'type', headerName: 'ประเภท', minWidth: 180, valueGetter: ({ data }: { data?: ConfigurationItem }) => data && 'typeId' in data ? references.data?.types.find(type => type.id === data.typeId)?.name || data.typeId : '' }] : [{ colId: 'prefix', headerName: 'คำนำหน้าเลข', minWidth: 180, valueGetter: ({ data }: { data?: ConfigurationItem }) => data && 'prefix' in data ? data.prefix : '' }]),
    { field: 'active', headerName: 'สถานะ', minWidth: 180, cellRenderer: ({ data }: ICellRendererParams<ConfigurationItem>) => data && <span className={`x-pill x-pill-${data.active && (!('parentActive' in data) || data.parentActive) ? 'ok' : 'stop'}`}>{!data.active ? 'ปิดใช้งาน' : 'parentActive' in data && !data.parentActive ? 'หนังสือหลักปิดใช้งาน' : 'เปิดใช้งาน'}</span> },
  ], [entity, references.data, choose]);
  const childColumns = useMemo<ColDef<ConfigurationItem>[]>(() => [
    { field: 'id', headerName: 'รหัสชุดเลข' }, { field: 'name', headerName: 'ชื่อชุดเลข', minWidth: 230 },
    { field: 'active', headerName: 'สถานะเฉพาะชุด', valueFormatter: ({ value }) => value ? 'เปิดใช้งาน' : 'ปิดใช้งาน' },
  ], []);
  function search(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setFilters({ ...filters, q: draft.trim(), page: 1 }); setSelected(null); }
  const modalOpen = selected !== null || action !== null;
  useEffect(() => {
    if (modalOpen) return;
    const target = opener.current?.isConnected ? opener.current : openerId.current ? document.getElementById(openerId.current) : null;
    if (target && !target.matches(':disabled')) { target.focus({ preventScroll: true }); opener.current = null; openerId.current = null; }
  }, [modalOpen, list.pending]);
  useEffect(() => {
    if (modalOpen) modal.current?.querySelector<HTMLElement>('.modal-body input:not(:disabled), .modal-footer button:not(:disabled)')?.focus();
  }, [modalOpen, action, tab]);
  if (denied) return <section className="py-4"><h1 className="h3">{title}</h1><p className="alert alert-warning" role="alert">{denied.status === 401 ? 'หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบอีกครั้ง' : 'คุณไม่มีสิทธิ์จัดการข้อมูลนี้ หรือสิทธิ์ของคุณเปลี่ยนแปลงแล้ว'}</p><Link href={denied.status === 401 ? '/login?reason=session' : '/workspace/admin'} prefetch={false}>{denied.status === 401 ? 'เข้าสู่ระบบอีกครั้ง' : 'กลับหน้าจัดการสิทธิ์'}</Link></section>;
  const current = detail.data;
  const ready = list.data?.ready === true && !list.pending && !list.error && !!references.data && !references.pending && !references.error;
  const detailReady = ready && current?.ready === true && !detail.pending && !detail.error;
  function openEditor(nextAction: ConfigurationChangeInput['action']) {
    if (!references.data || !list.data || (nextAction !== 'create' && !current)) return;
    setEditorSnapshot({ detail: nextAction === 'create' ? undefined : current, version: nextAction === 'create' ? list.data.version : current!.version, references: references.data, ready: nextAction === 'create' ? ready : detailReady });
    setAction(nextAction); setMessage('');
    if (nextAction === 'create') {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      openerId.current = `configuration-add-${entity}`;
      setSelected(null);
    }
  }
  function closeEditor() { setAction(null); setEditorSnapshot(null); }
  function closeModal() {
    if (mutationPending) return;
    if (action) { changed(); closeEditor(); }
    else setSelected(null);
  }
  return <section className="py-3"><header className="permissions-heading"><h1 className="h3">{title}</h1><p>{entity === 'books' ? 'จัดการหนังสือหลักและตรวจสอบชุดเลขลูกก่อนเปลี่ยนสถานะ' : 'จัดการชุดเลขของหน่วยงาน โดยรักษาเลขและประวัติที่เคยออกแล้ว'}</p></header>
    {message && <p className="alert alert-success" role="status">{message}</p>}
    <section className="x-grid permissions-panel" aria-labelledby="configuration-list-title"><div className="x-grid-head"><h2 id="configuration-list-title">{title}ทั้งหมด</h2><CButton id={`configuration-add-${entity}`} type="button" color="primary" disabled={!ready || action !== null} onClick={() => openEditor('create')}>เพิ่ม{entity === 'books' ? 'หนังสือหลัก' : 'ชุดเลข'}</CButton></div>
      <form className="permissions-search px-3 py-3" onSubmit={search} role="search" aria-label={`ค้นหา${title}`}><label htmlFor="configuration-search">ค้นหารหัสหรือชื่อ<CFormInput id="configuration-search" maxLength={100} value={draft} onChange={event => setDraft(event.target.value)} /></label><label htmlFor="configuration-active">สถานะ<CFormSelect id="configuration-active" value={active} onChange={event => { setActive(event.target.value); setFilters({ ...filters, page: 1 }); setSelected(null); }}><option value="all">ทั้งหมด</option><option value="active">เปิดใช้งาน</option><option value="inactive">ปิดใช้งาน</option></CFormSelect></label><CButton type="submit" color="secondary" variant="outline">ค้นหา</CButton></form>
      <Feedback error={list.error} retry={list.retry} /><Feedback error={references.error} retry={references.retry} />
      {!list.pending && list.data && !list.data.ready && <p className="alert alert-warning mx-3" role="status">ยังไม่พร้อมบันทึกข้อมูล ขณะนี้สามารถตรวจสอบรายการได้ กรุณาลองใหม่ภายหลัง</p>}
      {!list.error && <><div className="permissions-grid" aria-busy={list.pending}><AgGridReact<ConfigurationItem> modules={modules} theme={theme} domLayout="autoHeight" rowData={list.data?.items ?? []} columnDefs={columns} defaultColDef={defaults} rowHeight={72} loading={list.pending} suppressOverlays={['loading']} getRowId={({ data }) => data.id} localeText={{ ...gridLocale, noRowsToShow: 'ไม่พบข้อมูลตามเงื่อนไขค้นหา' }} enableCellTextSelection ensureDomOrder onCellKeyDown={event => { if ('colDef' in event && event.colDef.field === 'name' && event.event instanceof KeyboardEvent && ['Enter', ' '].includes(event.event.key) && event.event.target instanceof HTMLElement && !event.event.target.closest('button') && event.data && !list.pending) { event.event.preventDefault(); choose(event.data); } }} /></div><Pager filters={filters} total={list.data?.total ?? 0} count={list.data?.items.length ?? 0} pending={list.pending} label={title} onChange={setFilters} /></>}
    </section>
    {modalOpen && <CModal ref={modal} visible size="xl" alignment="center" scrollable backdrop="static" keyboard={false} onClose={closeModal} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); closeModal(); } }} aria-labelledby="configuration-detail-title" className="permissions-modal configuration-modal">
      <CModalHeader closeButton={false}><CModalTitle id="configuration-detail-title">{action === 'create' ? `เพิ่ม${entity === 'books' ? 'หนังสือหลัก' : 'ชุดเลข'}` : action === 'update' ? 'แก้ไข / เปิดปิดใช้งาน' : action === 'delete' ? 'ยืนยันลบรายการ' : 'รายละเอียด'}{selected ? ` · ${current?.item.name || selected}` : ''}</CModalTitle><button type="button" className="btn-close" aria-label="ปิดหน้าต่าง" disabled={mutationPending} onClick={closeModal} /></CModalHeader>
      {action && editorSnapshot ? <ConfigurationEditor key={`${entity}:${selected}:${action}`} entity={entity} action={action} detail={editorSnapshot.detail} references={editorSnapshot.references} version={editorSnapshot.version} ready={editorSnapshot.ready} onClose={closeEditor} onChanged={changed} onDenied={onDenied} onBusyChange={setMutationPending} onSuccess={value => { setMessage(value); if (action === 'delete') setSelected(null); }} /> : <>
        <CModalBody>
          {message && <p className="alert alert-success" role="status">{message}</p>}
          <div className="permissions-toolbar">
            <div className="permissions-tabs" role="group" aria-label="รายละเอียดรายการ">
              <CButton type="button" color={tab === 'detail' ? 'primary' : 'secondary'} variant="outline" aria-pressed={tab === 'detail'} onClick={() => setTab('detail')}>รายละเอียด</CButton>
              {entity === 'books' && <CButton type="button" color={tab === 'children' ? 'primary' : 'secondary'} variant="outline" aria-pressed={tab === 'children'} onClick={() => setTab('children')}>ชุดเลขลูก</CButton>}
            </div>
            <div className="permissions-actions" role="group" aria-label="จัดการรายการ">
              <CButton type="button" color="primary" variant="outline" disabled={!detailReady} onClick={() => openEditor('update')}>แก้ไข / เปิดปิดใช้งาน</CButton>
              <CButton type="button" color="danger" variant="outline" disabled={!detailReady || !current?.impact.canDelete} onClick={() => openEditor('delete')}>ลบรายการ</CButton>
            </div>
          </div>
          {tab === 'detail' ? <>
            <Feedback error={detail.error} retry={detail.retry} />
            {detail.pending && <p role="status">กำลังโหลดรายละเอียด…</p>}
            {current && <ConfigurationDetailView detail={current} references={references.data} />}
            {entity === 'series' && selected && <Link className="btn btn-outline-secondary mt-3" href={`/workspace/admin?seriesId=${encodeURIComponent(selected)}`} prefetch={false}>จัดการผู้จัดการและผู้ใช้เลข</Link>}
          </> : <section className="x-grid" aria-labelledby="configuration-children-title">
            <div className="x-grid-head"><h2 id="configuration-children-title" className="h5 mb-0">ชุดเลขลูก</h2><Link href="/workspace/admin/series" prefetch={false}>ไปหน้าจัดการชุดเลข</Link></div>
            <Feedback error={children.error} retry={children.retry} />
            {!children.error && <><div className="permissions-member-grid" aria-busy={children.pending}><AgGridReact<ConfigurationItem> modules={modules} theme={theme} rowData={children.data?.items ?? []} columnDefs={childColumns} defaultColDef={defaults} loading={children.pending} suppressOverlays={['loading']} rowHeight={48} getRowId={({ data }) => data.id} localeText={{ ...gridLocale, noRowsToShow: 'ยังไม่มีชุดเลขลูก' }} ensureDomOrder /></div><Pager filters={childrenFilters} total={children.data?.total ?? 0} count={children.data?.items.length ?? 0} pending={children.pending} label="ชุดเลขลูก" onChange={setChildrenFilters} /></>}
          </section>}
        </CModalBody>
        <CModalFooter><CButton type="button" color="secondary" variant="outline" onClick={closeModal}>ปิด</CButton></CModalFooter>
      </>}
    </CModal>}
  </section>;
}
