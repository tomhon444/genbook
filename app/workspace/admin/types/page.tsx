import { Suspense } from 'react';
import AdminNav from '../admin-nav';
import { configurationAccess } from '../configuration/access';
import TypePanel from './type-panel';
import '../permissions.css';

async function AuthorizedTypes() {
  const denied = await configurationAccess();
  if (denied) return denied;
  return <><AdminNav administrator current="types" /><TypePanel /></>;
}

export default function TypesPage() {
  return <Suspense fallback={<section className="py-4"><h1 className="h3">ประเภทหนังสือ</h1><p role="status">กำลังตรวจสอบสิทธิ์…</p></section>}><AuthorizedTypes /></Suspense>;
}
