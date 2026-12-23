import { getSession, isSameLocalOrigin, json } from '@/lib/auth/server';
import { failure, genbookno, isBookId, readJson } from '@/lib/genbookno/client';
import type { BookDocument } from '@/lib/genbookno/types';

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  if (!isSameLocalOrigin(request)) return json({ error: 'ไม่สามารถยืนยันไฟล์จากช่องทางนี้ได้' }, 403);
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  const { id } = await context.params;
  if (!isBookId(id)) return json({ error: 'ไม่พบรายการ' }, 404);
  try {
    const input = await readJson(request);
    if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'ข้อมูลไม่ถูกต้อง' }, 400);
    const values = input as Record<string, unknown>;
    if (Object.keys(values).some(key => key !== 'version') || typeof values.version !== 'number' || !Number.isSafeInteger(values.version) || values.version < 1) return json({ error: 'ข้อมูลไม่ถูกต้อง' }, 400);
    return json(await genbookno<BookDocument>('books/no-pdf', session.identity.staffId, { id, input: { version: values.version } }));
  } catch (error) { return failure(error, 'ยังยืนยันว่าไม่มีไฟล์แนบไม่ได้ กรุณาเปิดรายการอีกครั้งเพื่อตรวจสอบ'); }
}
