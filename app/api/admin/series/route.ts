import { getSession, json } from '@/lib/auth/server';
import { failure, genbookno } from '@/lib/genbookno/client';
import { permissionsQuery } from '@/lib/genbookno/permissions';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  const filters = permissionsQuery(request, ['q', 'page', 'pageSize']);
  if (!filters) return json({ error: 'ตัวกรองไม่ถูกต้อง' }, 400);
  try { return json(await genbookno('permissions/series', session.identity.staffId, { filters })); }
  catch (error) { return failure(error, 'โหลดชุดเลขไม่สำเร็จ กรุณาลองใหม่'); }
}
