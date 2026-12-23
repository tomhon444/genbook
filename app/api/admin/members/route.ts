import { getSession, json } from '@/lib/auth/server';
import { failure, genbookno } from '@/lib/genbookno/client';
import { permissionsQuery } from '@/lib/genbookno/permissions';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  const query = permissionsQuery(request, ['seriesId', 'kind', 'q', 'page', 'pageSize']);
  if (!query || !/^\d{1,11}$/.test(query.seriesId ?? '') || !['managers', 'users'].includes(query.kind)) {
    return json({ error: 'ตัวกรองไม่ถูกต้อง' }, 400);
  }
  const { seriesId, kind, ...filters } = query;
  try { return json(await genbookno('permissions/members', session.identity.staffId, { seriesId, kind, filters })); }
  catch (error) { return failure(error, 'โหลดรายชื่อไม่สำเร็จ กรุณาลองใหม่'); }
}
