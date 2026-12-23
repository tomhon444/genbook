import type { BookDocument } from './types';

async function readDocument(response: Response): Promise<BookDocument> {
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'บันทึกว่าไม่มีไฟล์แนบไม่สำเร็จ กรุณาเปิดรายการอีกครั้ง');
  return body;
}

/** The service checks ownership, current version and records the declaration. */
export async function declareNoAttachment(id: string, version?: number): Promise<BookDocument> {
  const url = `/api/issuance/${encodeURIComponent(id)}`;
  if (version === undefined) {
    const document = await readDocument(await fetch(url, { cache: 'no-store' }));
    if (document.pdfWaived) return document;
    version = document.version;
  }
  return readDocument(await fetch(`${url}/no-pdf`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version }),
  }));
}
