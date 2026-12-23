import { getSession, json } from '@/lib/auth/server';
import { failure, genbookno } from '@/lib/genbookno/client';
import { permissionsQuery } from '@/lib/genbookno/permissions';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  const query = permissionsQuery(request, ['seriesId', 'q']);
  if (!query || !/^\d{1,11}$/.test(query.seriesId ?? '') || Number(query.seriesId) < 1 || Number(query.seriesId) > 4294967295
    || (query.q?.length ?? 0) < 2) return json({ error: 'กรุณาระบุชุดเลขและคำค้นบุคลากรอย่างน้อย 2 ตัวอักษร' }, 400);
  try { return json(await genbookno('permissions/usage/staff', session.identity.staffId, query)); }
  catch (error) { return failure(error, 'ค้นหาบุคลากรไม่สำเร็จ กรุณาลองใหม่'); }
}
