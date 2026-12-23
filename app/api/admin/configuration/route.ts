import { getSession, isSameLocalOrigin, json } from '@/lib/auth/server';
import { failure, genbookno, readJson } from '@/lib/genbookno/client';
import { configurationQuery, parseConfigurationChange } from '@/lib/genbookno/configuration';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  const query = configurationQuery(request);
  if (!query) return json({ error: 'ตัวกรองไม่ถูกต้อง' }, 400);
  try { return json(await genbookno(`configuration/${query.operation}`, session.identity.staffId, query.body)); }
  catch (error) { return failure(error, 'โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่'); }
}

export async function POST(request: Request) {
  if (!isSameLocalOrigin(request)) return json({ error: 'ไม่สามารถบันทึกจากช่องทางนี้ได้' }, 403);
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  try {
    const input = parseConfigurationChange(await readJson(request));
    if (!input) return json({ error: 'ข้อมูลการเปลี่ยนแปลงไม่ถูกต้อง' }, 400);
    return json(await genbookno('configuration/change', session.identity.staffId, { input }));
  } catch (error) { return failure(error, 'บันทึกผลไม่สำเร็จ กรุณาลองใหม่ด้วยคำขอเดิม'); }
}
