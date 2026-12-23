import { Suspense } from 'react';
import AdminNav from '../admin-nav';
import { configurationAccess } from '../configuration/access';
import ConfigurationPanel from '../configuration/configuration-panel';
import '../permissions.css';

async function AuthorizedBooks() {
  const denied = await configurationAccess();
  if (denied) return denied;
  return <><AdminNav administrator current="books" /><ConfigurationPanel entity="books" /></>;
}

export default function BooksPage() {
  return <Suspense fallback={<section className="py-4"><h1 className="h3">ข้อมูลเลขที่หนังสือ</h1><p role="status">กำลังตรวจสอบสิทธิ์และโหลดข้อมูล…</p></section>}><AuthorizedBooks /></Suspense>;
}
