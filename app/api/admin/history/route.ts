import { getSession, json } from '@/lib/auth/server';
import { failure, genbookno } from '@/lib/genbookno/client';
import { permissionHistoryQuery } from '@/lib/genbookno/permissions';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  const query = permissionHistoryQuery(request);
  if (!query) {
    return json({ error: 'ตัวกรองประวัติไม่ถูกต้อง' }, 400);
  }
  const { seriesId, kind, ...filters } = query;
  try { return json(await genbookno('permissions/history', session.identity.staffId, { seriesId, kind, filters })); }
  catch (error) { return failure(error, 'โหลดประวัติการเปลี่ยนสิทธิ์ไม่สำเร็จ กรุณาลองใหม่'); }
}
