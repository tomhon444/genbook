import { getSession, json } from '@/lib/auth/server';
import { failure, genbookno } from '@/lib/genbookno/client';
import { permissionsQuery } from '@/lib/genbookno/permissions';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  if (!permissionsQuery(request, [])) return json({ error: 'คำขอไม่ถูกต้อง' }, 400);
  try { return json(await genbookno('permissions/access', session.identity.staffId)); }
  catch (error) { return failure(error, 'ตรวจสอบสิทธิ์ไม่สำเร็จ กรุณาลองใหม่'); }
}
