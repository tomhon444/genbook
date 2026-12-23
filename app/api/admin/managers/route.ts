import { getSession, isSameLocalOrigin, json } from '@/lib/auth/server';
import { failure, genbookno, readJson } from '@/lib/genbookno/client';
import { parseManagerChange } from '@/lib/genbookno/permissions';

export async function POST(request: Request) {
  if (!isSameLocalOrigin(request)) return json({ error: 'ไม่สามารถเปลี่ยนสิทธิ์จากช่องทางนี้ได้' }, 403);
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  try {
    const input = parseManagerChange(await readJson(request));
    if (!input) return json({ error: 'ข้อมูลการเปลี่ยนผู้จัดการไม่ถูกต้อง' }, 400);
    return json(await genbookno('permissions/managers/change', session.identity.staffId, { input }));
  } catch (error) { return failure(error, 'บันทึกผลไม่สำเร็จ กรุณาลองใหม่ด้วยคำขอเดิม'); }
}
