import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { buffer } from 'node:stream/consumers';

// Fresh demo, owner signed in. Leave the owner signed in and the changes intact.
export async function checkBooks(page, helpers) {
  const base = new URL(page.url());
  assert.equal(base.hostname, '127.0.0.1');
  assert.equal(base.pathname, '/workspace');
  const url = path => new URL(path, base.origin).href;
  const goto = path => page.goto(url(path));
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const text = (root, value) => root.getByText(value, { exact: true }).waitFor();
  const article = page.locator('article.document-record-paper');
  const result = page.locator('.document-detail');
  const token = randomUUID().slice(0, 8);
  const normal = `สาธิตออกเลข ${token}`;
  const edited = `สาธิตแก้ไขลับ ${token}`;
  const past = `สาธิตย้อนหลัง ${token}`;
  const reason = `ยกเลิกรายการทดสอบ ${token}`;

  async function workspace() {
    await page.waitForURL(u => u.origin === base.origin && u.pathname === '/workspace');
    await page.getByText('สาธิตออฟไลน์', { exact: false }).first().waitFor();
    await page.getByRole('heading', { name: 'เลขหนังสือ', exact: true }).waitFor();
    await page.locator('.x-account-name').filter({ hasText: /\S/ }).waitFor({ state: 'attached' });
    return (await page.locator('.x-account-name').textContent()).trim();
  }
  async function switchTo(role) {
    const [logout] = await Promise.all([
      page.waitForResponse(r => r.url() === url('/api/auth/logout') && r.request().method() === 'POST'),
      button('ออกจากระบบ').click(),
    ]);
    assert.ok(logout.ok());
    // The session broadcast can supersede the button's first login navigation.
    await page.locator('#account').waitFor();
    await page.waitForURL(u => u.origin === base.origin && u.pathname === '/login');
    await helpers.login(role);
    return workspace();
  }
  async function get(path) {
    const response = await page.request.get(url(path), { maxRedirects: 0 });
    assert.equal(response.status(), 200, path);
    return response;
  }
  async function json(path) { return (await get(path)).json(); }
  async function popup(color, expected) {
    const dialog = page.locator(`dialog.popup-alert--${color}[open]`);
    await dialog.waitFor();
    if (expected) assert.ok((await dialog.innerText()).includes(expected), expected);
    await button('ปิดการแจ้งเตือน', dialog).click();
    await dialog.waitFor({ state: 'hidden' });
  }
  async function audit(label) {
    const item = article.locator('.audit-timeline li').filter({ has: page.getByText(label, { exact: true }) });
    await item.waitFor();
    assert.match(await item.innerText(), /ผู้ดำเนินการ \S+ · .+Asia\/Bangkok/);
    assert.ok(Number.isFinite(Date.parse(await item.locator('time').getAttribute('datetime'))));
    return item;
  }
  async function tab(scope) {
    await page.locator(`#home-tab-${scope}`).click();
    const panel = page.locator(`#home-panel-${scope}`);
    await panel.locator('.search-pagination').waitFor();
    return panel;
  }
  async function query(scope, action, params) {
    const [response] = await Promise.all([
      page.waitForResponse(r => {
        const u = new URL(r.url());
        return u.origin === base.origin && u.pathname === '/api/search' &&
          Object.entries({ scope, ...params }).every(([key, value]) => u.searchParams.get(key) === value);
      }), action(),
    ]);
    assert.equal(response.status(), 200);
    const data = await response.json();
    const panel = page.locator(`#home-panel-${scope}`);
    await panel.locator('.search-section[aria-busy="false"] .search-pagination').waitFor();
    if (!data.total) {
      await text(panel, 'ไม่พบหนังสือที่คุณอ่านได้ในหน้านี้');
      await text(panel, 'ไม่มีรายการ');
      assert.deepEqual(data.documents, []);
    } else {
      await panel.locator('.search-grid .document-number').first().waitFor();
      assert.ok((await panel.locator('.x-listfoot-info').innerText()).includes(`จาก ${data.total.toLocaleString('th-TH')} รายการ`));
    }
    return data;
  }
  async function search(scope, q, expectedId) {
    const panel = await tab(scope);
    await panel.locator(`#search-q-${scope}`).fill(q);
    const data = await query(scope, () => button('ค้นหาหนังสือ', panel).click(), { q });
    if (!expectedId) { assert.equal(data.total, 0, `${scope}: ${q}`); return; }
    const match = data.documents.find(d => d.id === expectedId && d.kind === 'issuance');
    assert.ok(match, `${scope}: missing ${expectedId}`);
    const row = panel.locator(`.ag-row[row-id="issuance::${expectedId}"]`);
    await text(row, match.number);
    return { row, match };
  }
  async function openBook(book, scope = 'mine') {
    const { row } = await search(scope, book.subject, book.id);
    await row.locator('button.search-number-link').click();
    await page.waitForURL(u => u.pathname === `/workspace/documents/issuance/${book.id}`);
    await text(article, 'หนังสือจากระบบใหม่');
    await text(article.locator('header'), book.subject);
    assert.equal(await article.locator('h1').innerText(), book.number);
  }
  async function download(id) {
    const link = article.getByRole('link', { name: 'ดาวน์โหลด PDF' });
    assert.equal(await link.getAttribute('href'), `/api/issuance/${id}/pdf`);
    const [file] = await Promise.all([page.waitForEvent('download'), link.click()]);
    try {
      assert.equal(file.suggestedFilename(), `document-${id}.pdf`);
      const bytes = await buffer(await file.createReadStream());
      assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
      assert.ok(bytes.includes('%%EOF'));
      return bytes;
    } finally { await file.delete(); }
  }

  const owner = await workspace();
  const overview = await json('/api/issuance');
  assert.equal(overview.pendingDocument, null);
  const seed = overview.documents.find(d => d.hasPdf && !d.cancelled && !d.confidential);
  const source = overview.documents.find(d => d.issuanceKind === 'normal' && !d.cancelled &&
    d.documentDate < overview.today && overview.series.some(s => s.id === d.seriesId));
  assert.ok(seed && source, 'Need a public owner PDF and an earlier eligible normal book');
  const mine = await tab('mine');
  const second = await query('mine', () => button('ผลค้นหาหนังสือหน้าถัดไป', mine).click(), { page: '2' });
  assert.equal(second.page, 2);
  await mine.locator('[aria-current="page"][aria-label="หน้าที่ 2"]').waitFor();
  const sorted = await query('mine', () => mine.locator('.ag-header-cell[col-id="subject"] .ag-header-cell-label').click(), { sort: 'subject', direction: 'asc' });
  assert.equal(sorted.page, 1);
  await mine.locator('.ag-header-cell[col-id="subject"][aria-sort="ascending"]').waitFor();
  await button('ตัวกรอง', mine).click();
  await mine.getByLabel('ปีเลข (พ.ศ.)', { exact: true }).selectOption(String(seed.numberYear));
  const filtered = await query('mine', () => button('ใช้ตัวกรอง', mine).click(), { year: String(seed.numberYear) });
  assert.ok(filtered.documents.length && filtered.documents.every(d => d.numberYear === seed.numberYear));
  await openBook(seed);
  const sample = await download(seed.id);
  assert.deepEqual(sample, await (await get(`/api/issuance/${seed.id}/pdf`)).body());

  // Current search is issuance-only per T15. The old history page redirects to home.
  const legacy = (await json('/api/history?q=&page=1')).documents.find(d => d.canRead !== false);
  assert.ok(legacy, 'Need a readable historical record');
  assert.match(legacy.sourceSha256, /^[a-f0-9]{64}$/);
  assert.match(legacy.sourceId, /^\d{1,11}$/);
  await goto(`/workspace/documents/legacy/${legacy.sourceId}?snapshot=${legacy.sourceSha256}`);
  await text(article, 'ประวัติจากระบบเดิม · อ่านอย่างเดียว');
  assert.equal(await article.locator('h1').innerText(), legacy.number);
  assert.equal(await article.locator('.document-record-subject').innerText(), legacy.subject);
  assert.equal(await article.locator('.document-editor, #attachment-pdf, .pdf-download').count(), 0);

  async function preview(backdated) {
    await goto('/workspace');
    await workspace();
    await page.locator('a.search-issue-action').click();
    await page.locator('#seriesId').selectOption(source.seriesId);
    if (backdated) {
      await page.getByRole('radio', { name: 'ย้อนหลัง', exact: true }).check();
      await page.locator('#source-date').fill(source.documentDate);
      await button('ค้นหาต้นทาง').click();
      const options = page.locator('#source-document');
      await options.waitFor();
      const label = `${source.number} · ปี ${source.numberYear} · ${source.subject}`;
      while (!(await options.locator('option').allTextContents()).includes(label)) {
        const next = button('ต้นทางหน้าถัดไป');
        assert.ok(await next.isVisible() && await next.isEnabled(), `Missing source: ${label}`);
        const previous = await page.locator('.issuance-pager span').innerText();
        await next.click();
        await page.locator('.issuance-pager span').filter({ hasNotText: new RegExp(`^${previous}$`) }).waitFor();
        await options.waitFor();
      }
      await options.selectOption({ label });
    }
    const estimate = page.locator('.issuance-summary-head strong').filter({ hasText: /\d/ });
    await estimate.waitFor();
    return estimate.innerText();
  }
  async function issue(subject, backdated) {
    const number = await preview(backdated);
    await page.locator('#externalOrganization').fill('หน่วยงานสาธิต');
    await page.locator('#subject').fill(subject);
    await page.locator('input[name="recipient"]').fill('ผู้รับสาธิต');
    await button('ยืนยันขอเลข').click();
    await popup('success', number);
    await text(result, subject);
    await text(result, backdated ? 'ย้อนหลัง · เลขย่อย' : 'วันที่ปัจจุบัน');
    assert.equal(await page.locator('#document-result-heading').innerText(), number);
    const gate = page.locator('.issuance-pdf-alert');
    await text(gate, number);
    assert.equal(await page.locator('.issuance-submit').count(), 0);
    await gate.getByRole('link', { name: 'แนบไฟล์ PDF' }).click();
    await text(article.locator('header'), subject);
    await audit(backdated ? 'บันทึกและออกเลขย้อนหลัง' : 'บันทึกและออกเลขหนังสือ');
    const id = new URL(page.url()).pathname.split('/').pop();
    const book = await json(`/api/issuance/${id}`);
    assert.equal(book.subject, subject);
    assert.equal(book.number, number);
    assert.equal(book.seriesId, source.seriesId);
    assert.equal(book.documentDate, backdated ? source.documentDate : overview.today);
    assert.equal(book.pdfPending, true);
    if (backdated) {
      assert.equal(book.numberYear, source.numberYear);
      assert.equal(book.mainNumber, source.mainNumber);
      assert.ok(book.subNumber > source.subNumber);
    } else assert.equal(book.subNumber, 0);
    return book;
  }

  const issued = await issue(normal, false);
  const path = `/api/issuance/${issued.id}`;
  async function upload(bytes) {
    await article.locator('#attachment-pdf').setInputFiles({ name: 'demo.pdf', mimeType: 'application/pdf', buffer: bytes });
    await button('บันทึก PDF', article).click();
  }
  await upload(Buffer.alloc(2097153));
  await popup('danger', '2 MiB');
  const [invalid] = await Promise.all([
    page.waitForResponse(r => r.url() === url(`${path}/pdf`) && r.request().method() === 'PUT'),
    upload(Buffer.from('%PDF-1.4\ninvalid\n%%EOF')),
  ]);
  assert.equal(invalid.status(), 400);
  await popup('danger');
  assert.equal((await json(path)).version, issued.version);
  const replacement = Buffer.concat([sample, Buffer.from('\n')]);
  for (const [bytes, label] of [[sample, 'แนบ PDF'], [replacement, 'เปลี่ยน PDF']]) {
    await upload(bytes);
    // Detail remounts the attachment widget on version change, removing its transient alert.
    await audit(label);
    await page.reload();
    const entry = await audit(label);
    await entry.locator('summary').click();
    await text(entry, createHash('sha256').update(bytes).digest('hex'));
    assert.deepEqual(await download(issued.id), bytes);
  }
  assert.equal((await json('/api/issuance')).pendingDocument, null);
  await goto('/workspace');
  for (const scope of ['mine', 'department', 'faculty']) await search(scope, normal, issued.id);
  await openBook(issued);
  await button('แก้ไขข้อมูล').click();
  await page.getByLabel('แก้ไขเรื่อง', { exact: true }).fill(edited);
  await page.getByLabel('แก้ไขเป็นหนังสือลับ').check();
  await button('บันทึกการแก้ไข').click();
  await popup('success', 'บันทึกการแก้ไขสำเร็จ');
  await page.reload();
  await text(article.locator('header'), edited);
  await text(article.locator('header'), 'ลับ');
  const amendment = await audit('แก้ไขข้อมูลหนังสือ');
  await amendment.locator('summary').click();
  await text(amendment, normal);
  await text(amendment, edited);
  assert.deepEqual(await download(issued.id), replacement);
  await goto('/workspace');
  await search('faculty', edited);
  await openBook({ ...issued, subject: edited });

  for (const role of ['peer', 'other']) {
    assert.notEqual(await switchTo(role), owner);
    await search('mine', edited);
    await search('department', edited);
    await search('faculty', edited);
    if (role === 'peer') {
      const { row, match } = await search('department', issued.number, issued.id);
      assert.equal(match.subject, '');
      assert.equal(match.canRead, false);
      await row.getByText('หนังสือลับ · สงวนชื่อเรื่อง', { exact: false }).waitFor();
      assert.equal(await row.locator('button').count(), 0);
    } else {
      const panel = await tab('department');
      await panel.locator('#search-q-department').fill(issued.number);
      const data = await query('department', () => button('ค้นหาหนังสือ', panel).click(), { q: issued.number });
      assert.ok(!data.documents.some(d => d.id === issued.id));
    }
    for (const endpoint of [path, `${path}/pdf`]) {
      const denied = await page.request.get(url(endpoint), { maxRedirects: 0 });
      assert.ok([403, 404].includes(denied.status()), `${role}: ${endpoint}`);
      assert.ok(!(await denied.text()).includes(edited));
    }
    await goto(`/workspace/documents/issuance/${issued.id}`);
    await text(page, 'ไม่พบรายการ หรือคุณไม่มีสิทธิ์อ่านหนังสือนี้');
    assert.equal(await article.count(), 0);
    await goto('/workspace');
    await openBook(seed, 'faculty');
    assert.equal(await article.locator('.document-editor, #attachment-pdf').count(), 0);
    assert.deepEqual(await download(seed.id), sample);
  }
  assert.equal(await switchTo('owner'), owner);
  const back = await issue(past, true);
  assert.notEqual(back.number, issued.number);
  await button('ไม่มีไฟล์แนบ', article).click();
  await audit('ยืนยันว่าไม่มีไฟล์แนบ');
  await page.reload();
  await text(article, 'ไม่มีไฟล์แนบ');
  assert.equal((await json('/api/issuance')).pendingDocument, null);
  await button('ยกเลิกเลขหนังสือ').click();
  await page.getByLabel('เหตุผลการขอยกเลิก').fill(reason);
  const [message] = await Promise.all([
    page.waitForEvent('dialog').then(async dialog => {
      const message = dialog.message();
      if (dialog.type() === 'confirm' && message.includes(back.number)) await dialog.accept();
      else await dialog.dismiss();
      return message;
    }), button('ยืนยันยกเลิกเลข').click(),
  ]);
  assert.ok(message.includes(back.number));
  await popup('success', 'ยกเลิกเลขหนังสือแล้ว');
  await goto('/workspace');
  await openBook(back);
  await text(article, 'หนังสือนี้ถูกยกเลิกแล้ว');
  assert.ok((await article.locator('.document-editor').innerText()).includes(reason));
  await audit('cancelled');
  assert.equal(await article.locator('.document-editor button, #attachment-pdf').count(), 0);
  const cancelled = await json(`/api/issuance/${back.id}`);
  assert.equal(cancelled.cancelled, true);
  assert.equal(cancelled.cancelReason, reason);
  assert.equal(cancelled.number, back.number);
  assert.notEqual(await preview(true), back.number, 'Cancelled suffix offered again');
  await goto('/workspace');
  await workspace();
}
