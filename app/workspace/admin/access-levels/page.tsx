import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { genbookno, GenbooknoError } from '@/lib/genbookno/client';
import type { PermissionsAccess } from '@/lib/genbookno/permissions';
import { requireWorkspaceSession } from '../../session';
import AdminNav from '../admin-nav';
import AdministratorPanel from './administrator-panel';
import '../permissions.css';

async function AuthorizedAdministrators() {
  const { identity } = await requireWorkspaceSession();
  let access: PermissionsAccess;
  try { access = await genbookno<PermissionsAccess>('permissions/access', identity.staffId); }
  catch (error) {
    if (error instanceof GenbooknoError && error.status === 401) redirect('/login?reason=session');
    return <section className="py-4"><h1 className="h3">ระดับสิทธิ์การใช้งาน</h1><p className="alert alert-warning" role="alert">ตรวจสอบสิทธิ์ไม่สำเร็จ กรุณาโหลดหน้าใหม่</p><Link href="/workspace" prefetch={false}>กลับหน้าหลัก</Link></section>;
  }
  if (!access.administrator) return <section className="py-4"><h1 className="h3">ระดับสิทธิ์การใช้งาน</h1><p className="alert alert-warning" role="alert">คุณไม่มีสิทธิ์เข้าหน้านี้</p><Link href="/workspace" prefetch={false}>กลับหน้าหลัก</Link></section>;
  return <><AdminNav administrator current="appointments" /><AdministratorPanel /></>;
}

export default function AccessLevelsPage() {
  return <Suspense fallback={<section className="py-4"><h1 className="h3">ระดับสิทธิ์การใช้งาน</h1><p role="status">กำลังตรวจสอบสิทธิ์…</p></section>}><AuthorizedAdministrators /></Suspense>;
}
