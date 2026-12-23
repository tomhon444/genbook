import { getSession, isSameLocalOrigin, json } from '@/lib/auth/server';
import { failure, genbookno, readJson } from '@/lib/genbookno/client';
import { parseUsageChange } from '@/lib/genbookno/permissions';

export async function POST(request: Request) {
  if (!isSameLocalOrigin(request)) return json({ error: 'ไม่สามารถเปลี่ยนสิทธิ์จากช่องทางนี้ได้' }, 403);
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  try {
    const input = parseUsageChange(await readJson(request));
    if (!input) return json({ error: 'ข้อมูลการเปลี่ยนสิทธิ์ใช้เลขไม่ถูกต้อง' }, 400);
    return json(await genbookno('permissions/usage/change', session.identity.staffId, { input }));
  } catch (error) { return failure(error, 'บันทึกผลไม่สำเร็จ กรุณาลองใหม่ด้วยคำขอเดิม'); }
}
