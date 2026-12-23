import Link from 'next/link';
import { redirect } from 'next/navigation';
import { genbookno, GenbooknoError } from '@/lib/genbookno/client';
import type { PermissionsAccess } from '@/lib/genbookno/permissions';
import { requireWorkspaceSession } from '../../session';

export async function configurationAccess() {
  const { identity } = await requireWorkspaceSession();
  try {
    const access = await genbookno<PermissionsAccess>('permissions/access', identity.staffId);
    if (access.administrator) return null;
    return <section className="py-4"><h1 className="h3">จัดการระบบ</h1><p className="alert alert-warning" role="alert">เฉพาะผู้ดูแลระบบเท่านั้นที่จัดการข้อมูลเลขที่หนังสือได้</p><Link href="/workspace/admin" prefetch={false}>กลับหน้าจัดการสิทธิ์</Link></section>;
  } catch (error) {
    if (error instanceof GenbooknoError && error.status === 401) redirect('/login?reason=session');
    return <section className="py-4"><h1 className="h3">จัดการระบบ</h1><p className="alert alert-warning" role="alert">ตรวจสอบสิทธิ์ไม่สำเร็จ กรุณาโหลดหน้าใหม่เพื่อลองอีกครั้ง</p><Link href="/workspace" prefetch={false}>กลับหน้าหลัก</Link></section>;
  }
}
