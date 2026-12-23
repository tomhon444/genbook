import { getSession, json } from '@/lib/auth/server';
import { failure, genbookno } from '@/lib/genbookno/client';
import { permissionsQuery } from '@/lib/genbookno/permissions';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  const query = permissionsQuery(request, ['seriesId']);
  if (!query || !/^\d{1,11}$/.test(query.seriesId ?? '') || Number(query.seriesId) < 1 || Number(query.seriesId) > 4294967295) return json({ error: 'ข้อมูลชุดเลขไม่ถูกต้อง' }, 400);
  try { return json(await genbookno('permissions/managers/state', session.identity.staffId, query)); }
  catch (error) { return failure(error, 'ตรวจสอบความพร้อมไม่สำเร็จ กรุณาลองใหม่'); }
}
