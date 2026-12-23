'use client';

import { useRef, useState, type FormEvent } from 'react';
import { CButton, CFormCheck, CFormInput, CFormSelect, CModalBody, CModalFooter } from '@coreui/react';
import type { BookConfigurationData, ConfigurationChangeInput, ConfigurationChangeResult, ConfigurationDetail, ConfigurationEntity, ConfigurationReferences, SeriesConfigurationData } from '@/lib/genbookno/configuration';
import type { Failure } from '../permissions-resource';
import { configurationSummary } from './configuration-history';

export default function ConfigurationEditor({ entity, detail, references, version, ready, action, onClose, onChanged, onDenied, onSuccess, onBusyChange }: {
  entity: ConfigurationEntity; detail?: ConfigurationDetail; references: ConfigurationReferences; version: number; ready: boolean; action: ConfigurationChangeInput['action'];
  onClose: () => void; onChanged: () => void; onDenied: (failure: Failure) => void; onSuccess: (message: string) => void; onBusyChange: (busy: boolean) => void;
}) {
  const item = detail?.item;
  const initial: BookConfigurationData | SeriesConfigurationData = entity === 'books'
    ? { name: item?.name ?? '', typeId: item && 'typeId' in item ? item.typeId : '', departmentId: item?.departmentId ?? '', alias: item && 'alias' in item ? item.alias : '', active: item?.active ?? true }
    : { name: item?.name ?? '', bookId: item && 'bookId' in item ? item.bookId : '', departmentId: item?.departmentId ?? '', prefix: item && 'prefix' in item ? item.prefix : '', yearMode: item && 'yearMode' in item ? item.yearMode : '', active: item?.active ?? true };
  const [data, setData] = useState(initial);
  const [confirmGlobal, setConfirmGlobal] = useState(false);
  const [review, setReview] = useState(action === 'delete');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submission = useRef<ConfigurationChangeInput | null>(null);
  const submitting = useRef(false);
  const initialVersion = useRef(version);
  const fieldLocked = (key: string) => !!detail?.impact.lockedFields.includes(key);
  const locked = pending || submitted || review;
  const globalChanged = entity === 'series' && action !== 'delete' && (data.departmentId === '*') !== (item?.departmentId === '*');
  const actionName = action === 'create' ? 'เพิ่มรายการ' : action === 'delete' ? 'ลบรายการ' : 'บันทึกการแก้ไข';
  function close() { if (!submitting.current) { if (uncertain || conflict) onChanged(); onClose(); } }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || conflict || !ready) return;
    if (globalChanged && !confirmGlobal) { setError('กรุณายืนยันผลกระทบต่อสิทธิ์ใช้เลข'); return; }
    if (!review) { setReview(true); setError(''); return; }
    if (!submission.current) submission.current = {
      entity, action, ...(item ? { id: item.id } : {}), ...(action !== 'delete' ? { data: data as BookConfigurationData | SeriesConfigurationData } : {}),
      requestId: crypto.randomUUID(), expectedVersion: initialVersion.current,
      ...(globalChanged ? { confirmGlobalUsage: true } : {}),
    };
    submitting.current = true; onBusyChange(true); setPending(true); setSubmitted(true); setError('');
    try {
      const response = await fetch('/api/admin/configuration', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(submission.current), signal: AbortSignal.timeout(15000) });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) { onDenied({ status: response.status, message: body.error || 'ไม่มีสิทธิ์เปลี่ยนข้อมูล' }); return; }
        if (response.status === 409) { setConflict(true); setUncertain(false); setError('ข้อมูลเปลี่ยนแปลงแล้ว กรุณาปิดหน้าต่าง โหลดข้อมูลล่าสุด และตรวจสอบก่อนยืนยันใหม่'); return; }
        setUncertain(response.status >= 500 || response.status === 429); setError(body.error || 'บันทึกไม่สำเร็จ กรุณาลองส่งคำขอเดิมอีกครั้ง'); return;
      }
      const result = body as ConfigurationChangeResult;
      if (result.requestId !== submission.current.requestId || result.entity !== entity || result.action !== action || typeof result.changed !== 'boolean' || !Number.isSafeInteger(result.version) || typeof result.id !== 'string' || (item && Number(result.id) !== Number(item.id))) throw new Error('Unexpected response');
      onSuccess(result.changed ? `${actionName}สำเร็จแล้ว` : 'ข้อมูลตรงกับคำขออยู่แล้ว ไม่มีการเปลี่ยนแปลงเพิ่มเติม'); onChanged(); onClose();
    } catch { setUncertain(true); setError('ยังยืนยันผลการบันทึกไม่ได้ กรุณาลองส่งคำขอเดิมอีกครั้ง หรือตรวจข้อมูลล่าสุด'); }
    finally { submitting.current = false; setPending(false); onBusyChange(false); }
  }
  const referenceOptions = (options: { id: string; name: string }[], current: string) => <><option value="">เลือกข้อมูล</option>{current && current !== '*' && !options.some(value => value.id === current) && <option value={current}>{current} (ข้อมูลเดิม)</option>}{options.map(value => <option key={value.id} value={value.id}>{value.name} · {value.id}</option>)}</>;
  return <form onSubmit={submit} aria-busy={pending}><CModalBody>
    {action === 'delete' ? <><p>ต้องการลบ <strong>{item?.name}</strong> รหัส {item?.id} หรือไม่?</p><p>ลบได้เฉพาะรายการที่ไม่เคยใช้และไม่มีข้อมูลอ้างอิงเท่านั้น</p></> : <>
      <div className="row g-3"><label className="col-12" htmlFor="config-name">ชื่อ <span className="text-danger">*</span><CFormInput id="config-name" required={action === 'create' || !!initial.name} maxLength={entity === 'books' ? 100 : 200} value={data.name} disabled={locked || fieldLocked('name')} onChange={event => setData({ ...data, name: event.target.value })} /></label>
      {entity === 'books' && 'typeId' in data ? <><label className="col-md-6" htmlFor="config-type">ประเภทหนังสือ <span className="text-danger">*</span><CFormSelect id="config-type" required={action === 'create' || ('typeId' in initial && !!initial.typeId)} value={data.typeId} disabled={locked || fieldLocked('typeId')} onChange={event => setData({ ...data, typeId: event.target.value })}>{referenceOptions(references.types, data.typeId)}</CFormSelect></label><label className="col-md-6" htmlFor="config-alias">ชื่อย่อ<CFormInput id="config-alias" maxLength={200} value={data.alias} disabled={locked || fieldLocked('alias')} onChange={event => setData({ ...data, alias: event.target.value })} /></label></> : 'bookId' in data ? <><label className="col-md-6" htmlFor="config-book">หนังสือหลัก <span className="text-danger">*</span><CFormSelect id="config-book" required={action === 'create' || ('bookId' in initial && !!initial.bookId)} value={data.bookId} disabled={locked || fieldLocked('bookId')} onChange={event => setData({ ...data, bookId: event.target.value })}>{referenceOptions(references.books.filter(book => book.active || (item && 'bookId' in item && book.id === item.bookId)).map(book => ({ ...book, name: book.active ? book.name : book.name + ' (ปิดใช้งาน)' })), data.bookId)}</CFormSelect></label><label className="col-md-6" htmlFor="config-prefix">คำนำหน้าเลข <span className="text-danger">*</span><CFormInput id="config-prefix" required={action === 'create' || ('prefix' in initial && !!initial.prefix)} maxLength={30} value={data.prefix} disabled={locked || fieldLocked('prefix')} onChange={event => setData({ ...data, prefix: event.target.value })} /></label><label className="col-md-6" htmlFor="config-year">รูปแบบปี<CFormSelect id="config-year" required={action === 'create' || !!data.yearMode} value={data.yearMode} disabled={locked || fieldLocked('yearMode')} onChange={event => setData({ ...data, yearMode: event.target.value as 'y' | 'b' | '' })}>{action === 'create' && <option value="">เลือกรูปแบบปี</option>}<option value="b">ปีงบประมาณ</option><option value="y">ปีปฏิทิน</option>{item && 'yearMode' in item && item.yearMode === '' && <option value="">ค่าเดิม (ไม่ระบุ)</option>}</CFormSelect></label></> : null}
      <label className="col-md-6" htmlFor="config-department">หน่วยงาน <span className="text-danger">*</span><CFormSelect id="config-department" required={action === 'create' || !!initial.departmentId} value={data.departmentId} disabled={locked || fieldLocked('departmentId')} onChange={event => { setData({ ...data, departmentId: event.target.value }); setConfirmGlobal(false); }}>{referenceOptions(references.departments, data.departmentId)}{(entity === 'series' || item?.departmentId === '*') && <option value="*">ทุกหน่วยงาน</option>}</CFormSelect></label>
      <div className="col-12"><CFormCheck id="config-active" label="เปิดใช้งาน" checked={data.active} disabled={locked} onChange={event => setData({ ...data, active: event.target.checked })} /></div></div>
      {detail?.impact.lockedFields.length ? <p className="mt-3 mb-0 text-body-secondary">รายการนี้มีการใช้งานแล้ว ช่องข้อมูลที่เปลี่ยนกติกาถูกล็อก หากต้องการเปลี่ยนกติกาให้สร้างชุดใหม่</p> : null}
      {entity === 'books' && !data.active && <p className="alert alert-warning mt-3">การปิดหนังสือหลักจะหยุดออกเลขใหม่ทุกชุดลูก {detail?.impact.children ?? 0} ชุด แต่ยังอ่านเอกสารเดิมได้ตามสิทธิ์ เมื่อเปิดกลับ ชุดที่ปิดไว้เฉพาะจะยังปิดอยู่</p>}
      {entity === 'series' && !data.active && <p className="alert alert-warning mt-3">ชุดนี้จะออกเลขใหม่ไม่ได้ แต่เอกสารและประวัติเดิมยังอ่านได้ตามสิทธิ์</p>}
      {globalChanged && <div className="alert alert-warning mt-3"><p>{data.departmentId === '*' ? 'ทุกหน่วยงานทำให้บุคลากรใช้ชุดเลขได้ตามกติกาเปิดใช้ทั่วไป แม้ไม่มีสิทธิ์รายบุคคล การถอนสิทธิ์รายบุคคลจะไม่ปิดช่องทางนี้' : 'เมื่อเปลี่ยนจากทุกหน่วยงาน บุคลากรที่ไม่มีสิทธิ์รายบุคคลจะใช้ชุดเลขไม่ได้'}</p><CFormCheck id="config-global-confirm" required label="ยืนยันผลกระทบต่อสิทธิ์ใช้เลข" checked={confirmGlobal} disabled={locked} onChange={event => setConfirmGlobal(event.target.checked)} /></div>}
      {review && <p className="mt-3" role="status">ตรวจสอบข้อมูลและผลกระทบข้างต้นก่อนยืนยัน การสร้างชุดใหม่ไม่ย้ายเอกสาร สิทธิ์ หรือตัวนับจากชุดเดิม</p>}
      {review && item && <p className="small text-body-secondary">ข้อมูลเดิม: {configurationSummary(item)}</p>}
    </>}
    {error && <p className="text-danger mt-3" role="alert">{error}</p>}{uncertain && <p>การลองอีกครั้งจะส่งข้อมูลและคำขอเดิม เพื่อป้องกันบันทึกซ้ำ</p>}
  </CModalBody><CModalFooter><CButton type="button" color="secondary" variant="outline" disabled={pending} onClick={close}>{conflict || uncertain ? 'ปิดแล้วตรวจข้อมูลล่าสุด' : 'ยกเลิก'}</CButton>{review && !submitted && action !== 'delete' && <CButton type="button" color="secondary" variant="outline" onClick={() => setReview(false)}>กลับไปแก้ข้อมูล</CButton>}{!conflict && <CButton type="submit" color={action === 'delete' ? 'danger' : 'primary'} variant={action === 'delete' ? 'outline' : undefined} disabled={pending || !ready}>{pending ? 'กำลังบันทึก…' : submitted ? 'ลองส่งคำขอเดิมอีกครั้ง' : review ? `ยืนยัน${actionName}` : 'ตรวจสอบก่อนบันทึก'}</CButton>}</CModalFooter></form>;
}
