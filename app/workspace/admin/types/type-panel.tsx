'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CButton, CFormInput, CFormSelect, CModal, CModalBody, CModalFooter, CModalHeader, CModalTitle } from '@coreui/react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef, type ICellRendererParams } from 'ag-grid-community';
import { gridLocale, gridTheme } from '@/lib/grid';
import type { BookTypeConfiguration, ConfigurationChangeInput, ConfigurationList } from '@/lib/genbookno/configuration';
import { Feedback, Pager, initialFilters, usePermissionResource, type Failure } from '../permissions-resource';
import { handleActionCellKey } from '../action-cell-keyboard';

const theme = gridTheme();
const modules = [AllCommunityModule];
const label = (value: string) => value === 'y' ? 'มีความลับ' : value === 'n' ? 'ไม่มีความลับ' : 'ค่าเดิมไม่ระบุ';
type Editor = { action: ConfigurationChangeInput['action']; item?: BookTypeConfiguration; version: number };

export default function TypePanel() {
  const [filters, setFilters] = useState(initialFilters);
  const [draft, setDraft] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [name, setName] = useState('');
  const [confidentiality, setConfidentiality] = useState('n');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<ConfigurationChangeInput | null>(null);
  const [denied, setDenied] = useState<Failure | null>(null);
  const origin = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const running = useRef(false);
  const onDenied = useCallback((failure: Failure) => { setDenied(failure); window.dispatchEvent(new Event('permissions-access-changed')); }, []);
  const list = usePermissionResource<Omit<ConfigurationList, 'items'> & { items: BookTypeConfiguration[] }>(denied ? null : `/api/admin/configuration?${new URLSearchParams({ operation: 'list', entity: 'types', q: filters.q, page: String(filters.page), pageSize: String(filters.pageSize) })}`, onDenied);
  const version = list.data?.ready ? list.data.version : undefined;
  const open = useCallback((action: Editor['action'], item?: BookTypeConfiguration) => {
    if (version === undefined) return;
    origin.current = document.activeElement as HTMLElement | null;
    setEditor({ action, item, version }); setName(item?.name ?? ''); setConfidentiality(item?.confidentiality ?? 'n'); setMessage(''); setError(''); setRetry(null);
  }, [version]);
  const columns = useMemo<ColDef<BookTypeConfiguration>[]>(() => [
    { field: 'id', headerName: 'รหัส', width: 100, flex: 0 },
    { field: 'name', headerName: 'ประเภทหนังสือ', minWidth: 180 },
    { field: 'confidentiality', headerName: 'ลักษณะหนังสือ', minWidth: 145, valueFormatter: ({ value }) => label(value) },
    { field: 'used', headerName: 'การอ้างอิง', minWidth: 145, valueFormatter: ({ value }) => value ? 'มีหนังสืออ้างอิง' : 'ยังไม่มีการอ้างอิง' },
    { colId: 'actions', headerName: 'จัดการ', minWidth: 190, sortable: false, cellRenderer: ({ data }: ICellRendererParams<BookTypeConfiguration>) => data && <div className="d-flex gap-2 align-items-center h-100"><CButton size="sm" color="secondary" variant="outline" disabled={version === undefined} onClick={() => open('update', data)} aria-label={`แก้ไข ${data.name || data.id}`}>แก้ไข</CButton><CButton size="sm" color="danger" variant="outline" disabled={version === undefined || data.used} onClick={() => open('delete', data)} aria-label={`ลบ ${data.name || data.id}`}>ลบ</CButton></div>, suppressKeyboardEvent: handleActionCellKey },
  ], [open, version]);
  function close() { if (!running.current) setEditor(null); }
  useEffect(() => {
    if (editor || !origin.current) return;
    const original = origin.current;
    origin.current = null;
    if (original?.isConnected && !original.matches(':disabled')) original.focus({ preventScroll: true });
    else if (addButton.current && !addButton.current.disabled) addButton.current.focus({ preventScroll: true });
    else document.getElementById('book-types-heading')?.focus({ preventScroll: true });
  }, [editor]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || running.current || (editor.action !== 'delete' && !name.trim() && !retry)) return;
    const { action, item } = editor;
    const input: ConfigurationChangeInput = retry ?? { entity: 'types', action, ...(item ? { id: item.id } : {}), ...(action === 'delete' ? {} : { data: { name, confidentiality } }), expectedVersion: editor.version, requestId: crypto.randomUUID() };
    running.current = true; setPending(true); setError('');
    try {
      const response = await fetch('/api/admin/configuration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
      const body = await response.json();
      if (!response.ok) {
        const text = typeof body.error === 'string' ? body.error : 'บันทึกไม่สำเร็จ';
        if (response.status === 401 || response.status === 403) { onDenied({ status: response.status, message: text }); return; }
        if (response.status === 409 || response.status === 404) { setEditor(null); setMessage(text); list.retry(); return; }
        setRetry(response.status >= 500 ? input : null); setError(text); return;
      }
      setEditor(null); setRetry(null); setMessage('บันทึกประเภทหนังสือแล้ว'); setFilters(previous => ({ ...previous, page: action === 'delete' && list.data?.items.length === 1 ? Math.max(1, previous.page - 1) : previous.page })); list.retry();
    } catch { setRetry(input); setError('ยังยืนยันผลการบันทึกไม่ได้ กรุณาลองคำขอเดิมอีกครั้ง'); }
    finally { running.current = false; setPending(false); }
  }
  if (denied) return <p className="alert alert-warning" role="alert">{denied.message}</p>;
  return <section className="permissions-page" aria-labelledby="book-types-heading">
    <header className="permissions-heading d-flex align-items-center justify-content-between flex-wrap gap-3"><h1 id="book-types-heading" className="h3" tabIndex={-1}>ประเภทหนังสือ</h1><CButton ref={addButton} type="button" color="primary" disabled={version === undefined} onClick={() => open('create')}>เพิ่มประเภทหนังสือ</CButton></header>
    {list.data && !list.data.ready && <p className="alert alert-warning" role="status">ดูข้อมูลได้ แต่ระบบยังไม่พร้อมบันทึกการเปลี่ยนแปลง</p>}
    {message && <p className="alert alert-info" role="status">{message}</p>}
    <form className="permissions-search mb-3" role="search" aria-label="ค้นหาประเภทหนังสือ" onSubmit={event => { event.preventDefault(); setFilters({ ...filters, q: draft.trim(), page: 1 }); }}><label htmlFor="type-search">ชื่อหรือรหัสประเภท<CFormInput id="type-search" value={draft} maxLength={100} onChange={event => setDraft(event.target.value)} /></label><CButton type="submit" color="secondary" variant="outline">ค้นหา</CButton></form>
    <Feedback error={list.error} retry={list.retry} />
    {!list.error && <div className="x-grid"><div className="permissions-member-grid" aria-busy={list.pending}><AgGridReact modules={modules} theme={theme} rowData={list.data?.items ?? []} columnDefs={columns} defaultColDef={{ flex: 1, suppressMovable: true }} rowHeight={52} getRowId={({ data }) => data.id} loading={list.pending} suppressOverlays={['loading']} localeText={{ ...gridLocale, noRowsToShow: 'ไม่พบประเภทหนังสือ' }} ensureDomOrder /></div><Pager filters={filters} total={list.data?.total ?? 0} count={list.data?.items.length ?? 0} pending={list.pending} label="ประเภทหนังสือ" onChange={setFilters} /></div>}
    <CModal visible={editor !== null} onClose={close} transition={false} backdrop={pending ? 'static' : true} keyboard={!pending} aria-labelledby="type-editor-heading">
      {editor && <form onSubmit={save}><CModalHeader closeButton={false}><CModalTitle id="type-editor-heading">{editor.action === 'delete' ? 'ยืนยันลบประเภทหนังสือ' : editor.action === 'update' ? 'แก้ไขประเภทหนังสือ' : 'เพิ่มประเภทหนังสือ'}</CModalTitle></CModalHeader>
        <CModalBody>{editor.action === 'delete' ? <p>ลบประเภท <strong>{editor.item?.name || editor.item?.id}</strong> ใช่หรือไม่?</p> : <><CFormInput id="type-name" label="ชื่อประเภทหนังสือ" value={name} onChange={event => setName(event.target.value)} disabled={pending || !!retry} maxLength={50} required /><CFormSelect className="mt-3" id="type-confidentiality" label="ลักษณะหนังสือ" value={confidentiality} disabled={pending || !!retry || !!editor.item?.used} onChange={event => setConfidentiality(event.target.value)}>{editor.item && !['n', 'y'].includes(editor.item.confidentiality) && <option value={editor.item.confidentiality}>{label(editor.item.confidentiality)}</option>}<option value="n">ไม่มีความลับ</option><option value="y">มีความลับ</option></CFormSelect>{editor.item?.used && <p className="text-body-secondary mt-2">มีหนังสืออ้างอิงอยู่ จึงเปลี่ยนลักษณะไม่ได้ หากเปลี่ยนชื่อ ชื่อที่แสดงในรายการเดิมจะเปลี่ยนตาม</p>}</>}{error && <p className="alert alert-warning mt-3 mb-0" role="alert">{error}</p>}</CModalBody>
        <CModalFooter><CButton type="button" color="secondary" variant="outline" disabled={pending} onClick={close}>ปิด</CButton><CButton type="submit" color={editor.action === 'delete' ? 'danger' : 'primary'} variant={editor.action === 'delete' ? 'outline' : undefined} disabled={pending}>{pending ? 'กำลังบันทึก…' : retry ? 'ลองคำขอเดิม' : editor.action === 'delete' ? 'ยืนยันลบ' : 'บันทึก'}</CButton></CModalFooter></form>}
    </CModal>
  </section>;
}
