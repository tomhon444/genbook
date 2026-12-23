import { Suspense } from 'react';
import AdminNav from '../admin-nav';
import { configurationAccess } from '../configuration/access';
import ConfigurationPanel from '../configuration/configuration-panel';
import '../permissions.css';

async function AuthorizedSeries() {
  const denied = await configurationAccess();
  if (denied) return denied;
  return <><AdminNav administrator current="series" /><ConfigurationPanel entity="series" /></>;
}

export default function SeriesPage() {
  return <Suspense fallback={<section className="py-4"><h1 className="h3">เลขที่หนังสือ–หน่วยงาน</h1><p role="status">กำลังตรวจสอบสิทธิ์และโหลดข้อมูล…</p></section>}><AuthorizedSeries /></Suspense>;
}
