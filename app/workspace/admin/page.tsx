import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GenbooknoError, genbookno } from '@/lib/genbookno/client';
import type { PermissionsAccess, PermissionsSeries, PermissionsSeriesResult } from '@/lib/genbookno/permissions';
import { requireWorkspaceSession } from '../session';
import PermissionsPanel from './permissions-panel';
import AdminNav from './admin-nav';
import './permissions.css';

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ seriesId?: string | string[]; view?: string | string[] }> }) {
  const { identity } = await requireWorkspaceSession();
  let access: PermissionsAccess;
  try { access = await genbookno<PermissionsAccess>('permissions/access', identity.staffId); }
  catch (error) {
    if (error instanceof GenbooknoError && error.status === 401) redirect('/login?reason=session');
    return <section className="py-4"><h1 className="h3">จัดการสิทธิ์ชุดเลข</h1><div className="alert alert-warning" role="alert">ตรวจสอบสิทธิ์ไม่สำเร็จ กรุณาลองใหม่</div><Link className="btn btn-outline-primary" href="/workspace/admin" prefetch={false}>ลองอีกครั้ง</Link></section>;
  }
  if (!access.canAccess) return <section className="py-4"><h1 className="h3">จัดการสิทธิ์ชุดเลข</h1><div className="alert alert-warning" role="alert">คุณไม่มีสิทธิ์เข้าพื้นที่จัดการสิทธิ์ชุดเลข</div><Link href="/workspace" prefetch={false}>กลับหน้าหลัก</Link></section>;
  const { seriesId, view } = await searchParams;
  const initialKind = view === 'users' ? 'users' : 'managers';
  let initialSeries: PermissionsSeries | undefined;
  if (typeof seriesId === 'string' && /^\d{1,11}$/.test(seriesId)) {
    try {
      const result = await genbookno<PermissionsSeriesResult>('permissions/series', identity.staffId, { filters: { q: seriesId, page: '1', pageSize: '20' } });
      initialSeries = result.series.find(item => Number(item.id) === Number(seriesId));
    } catch (error) {
      if (error instanceof GenbooknoError && error.status === 401) redirect('/login?reason=session');
      return <section className="py-4"><h1 className="h3">จัดการสิทธิ์ชุดเลข</h1><p className="alert alert-warning" role="alert">โหลดชุดเลขที่เลือกไม่สำเร็จ กรุณาลองใหม่</p><Link href="/workspace/admin" prefetch={false}>กลับรายการชุดเลข</Link></section>;
    }
  }
  return <><AdminNav administrator={access.administrator} current="permissions" /><PermissionsPanel key={`${initialSeries?.id ?? 'all'}:${initialKind}`} administrator={access.administrator} initialSeries={initialSeries} initialKind={initialKind} /></>;
}
