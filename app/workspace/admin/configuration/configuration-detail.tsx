'use client';

import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, type ColDef } from 'ag-grid-community';
import type { ConfigurationDetail, ConfigurationReferences } from '@/lib/genbookno/configuration';
import { gridLocale, gridTheme } from '@/lib/grid';
import { departmentLabel } from './department-label';

const modules = [AllCommunityModule];
const theme = gridTheme();
const impactLabels = { children: 'ชุดเลขลูก', documents: 'เอกสาร', reservations: 'รายการกันเลข', managers: 'สิทธิ์ผู้จัดการ', users: 'สิทธิ์ผู้ใช้เลข', history: 'ประวัติ' };
const impactColumns: ColDef<{ label: string; count: number }>[] = [
  { field: 'label', headerName: 'ข้อมูลอ้างอิง', flex: 1, minWidth: 140 },
  { field: 'count', headerName: 'จำนวนรายการ', type: 'rightAligned', width: 120, minWidth: 110, valueFormatter: ({ value }) => Number(value).toLocaleString('th-TH') },
];
const defaults: ColDef = { sortable: false, resizable: true, suppressMovable: true, suppressHeaderMenuButton: true };

export default function ConfigurationDetailView({ detail, references }: { detail: ConfigurationDetail; references?: ConfigurationReferences }) {
  const { item, impact } = detail;
  const department = departmentLabel(item.departmentId, references?.displayDepartments ?? references?.departments);
  const fields = [
    ['ชื่อ', item.name || '—'],
    ...('alias' in item ? [
      ['ชื่อย่อ', item.alias || '—'],
      ['หน่วยงาน', department],
      ['ประเภท', references?.types.find(value => value.id === item.typeId)?.name || item.typeId || '—'],
    ] : [
      ['คำนำหน้าเลข', item.prefix || '—'],
      ['หน่วยงาน', department],
      ['หนังสือหลัก', references?.books.find(value => value.id === item.bookId)?.name || item.bookId || '—'],
      ['รูปแบบปี', item.yearMode === 'y' ? 'ปีปฏิทิน' : item.yearMode === 'b' ? 'ปีงบประมาณ' : 'ค่าเดิม (ไม่ระบุ)'],
    ]),
  ];
  const counts = Object.entries(impactLabels).map(([key, label]) => ({ label, count: impact[key as keyof typeof impactLabels] }));

  return <div className="configuration-detail">
    <div className="row g-3 g-xl-4">
      <section className="col-12 col-lg-7" aria-labelledby="configuration-information-title">
        <h3 id="configuration-information-title" className="h5 mb-3">{'alias' in item ? 'ข้อมูลหนังสือหลัก' : 'ข้อมูลชุดเลข'}</h3>
        <dl className="mb-0">
          {fields.map(([label, value]) => <div className="row g-1 mb-2" key={label}>
            <dt className="col-12 col-sm-4 fw-normal text-body-secondary">{label}</dt>
            <dd className={`col-12 col-sm-8 mb-0 ${label === 'หน่วยงาน' ? 'text-truncate' : 'text-break'}`} title={value}>{value}</dd>
          </div>)}
          <div className="row g-1 mb-2">
            <dt className="col-12 col-sm-4 fw-normal text-body-secondary">สถานะเฉพาะรายการ</dt>
            <dd className="col-12 col-sm-8 mb-0"><span className={`x-pill x-pill-${item.active ? 'ok' : 'stop'}`}>{item.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}</span>
              {'parentActive' in item && !item.parentActive && <p className="small text-body-secondary mt-2 mb-0">หนังสือหลักปิดใช้งาน ชุดนี้จึงออกเลขใหม่ไม่ได้</p>}
            </dd>
          </div>
          <div className="row g-1">
            <dt className="col-12 col-sm-4 fw-normal text-body-secondary">การใช้งาน</dt>
            <dd className="col-12 col-sm-8 mb-0">{item.used ? 'มีการใช้งานแล้ว' : 'ยังไม่เคยใช้'}</dd>
          </div>
        </dl>
      </section>
      <section className="col-12 col-lg-5" aria-labelledby="configuration-impact-title">
        <h3 id="configuration-impact-title" className="h5 mb-3">ข้อมูลอ้างอิงและผลกระทบ</h3>
        <div className="x-grid shadow-none">
          <AgGridReact modules={modules} theme={theme} rowData={counts} columnDefs={impactColumns} defaultColDef={defaults} domLayout="autoHeight" rowHeight={48} headerHeight={40} getRowId={({ data }) => data.label} localeText={gridLocale} enableCellTextSelection ensureDomOrder />
        </div>
      </section>
    </div>
    <p className="border-top pt-3 mt-4 mb-0 text-body-secondary">{impact.canDelete ? 'ยังไม่มีข้อมูลอ้างอิงที่ขัดขวางการลบ ระบบจะตรวจซ้ำก่อนบันทึก' : 'มีการใช้งานหรือข้อมูลอ้างอิง จึงลบไม่ได้ ใช้การปิดใช้งานแทน'}</p>
  </div>;
}
