import { getSession, isSameLocalOrigin, json } from '@/lib/auth/server';
import { failure, genbookno, readJson } from '@/lib/genbookno/client';
import type { NumberPreview } from '@/lib/genbookno/types';

export async function POST(request: Request) {
  if (!isSameLocalOrigin(request)) return json({ error: 'ไม่สามารถขอดูเลขจากช่องทางนี้ได้' }, 403);
  const session = await getSession();
  if (!session) return json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, 401);
  try {
    const input = await readJson(request);
    if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'ข้อมูลไม่ถูกต้อง' }, 400);
    return json(await genbookno<NumberPreview>('books/preview', session.identity.staffId, { input }));
  } catch (error) { return failure(error, 'โหลดเลขที่คาดว่าจะได้รับไม่สำเร็จ กรุณาลองใหม่'); }
}
