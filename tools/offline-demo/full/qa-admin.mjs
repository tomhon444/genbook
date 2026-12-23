import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

// Run only against the isolated demo. Leave the created configuration for the
// caller's reset test; unwind all temporary grants and return as admin.
export async function checkAdmin(page, helpers) {
  const start = new URL(page.url());
  assert.ok(['127.0.0.1', 'localhost'].includes(start.hostname));
  assert.equal(start.pathname, '/workspace');
  const visible = locator => locator.waitFor({ state: 'visible', timeout: 15000 });
  const exact = name => ({ name, exact: true });
  const button = (name, root = page) => root.getByRole('button', exact(name));
  const text = (root, value) => root.getByText(value, { exact: true });
  const dialog = page.getByRole('dialog');
  const nav = page.locator('nav.admin-nav');
  const identity = page.locator('.x-account-name');
  const menuNames = ['ระดับสิทธิ์การใช้งาน', 'ประเภทหนังสือ', 'เลขที่หนังสือ', 'เลขที่หนังสือ-หน่วยงาน', 'เลขที่หนังสือ-ผู้ใช้งาน'];
  const [appointments, types, books, series, users] = menuNames;
  const workspace = () => page.goto(start.href);
  async function checkDemo() {
    assert.equal(new URL(page.url()).origin, start.origin);
    await visible(page.getByText(/สาธิตออฟไลน์/).first());
    await visible(identity);
    const name = (await identity.innerText()).trim();
    assert.ok(name.length >= 2);
    return name;
  }
  async function switchTo(role) {
    if (page.url() !== start.href) await workspace();
    await helpers.login(role);
    return checkDemo();
  }
  async function enter(expected = menuNames) {
    await page.getByRole('link', exact('ข้อมูลหลัก')).click();
    await visible(nav);
    assert.deepEqual(await nav.getByRole('link').allTextContents(), expected);
  }
  async function menu(name) {
    await nav.getByRole('link', exact(name)).click();
    await visible(nav.getByRole('link', exact(name)).and(page.locator('[aria-current="page"]')));
  }
  async function search(id, value) {
    const field = page.locator(`#${id}:visible`);
    await field.fill(value);
    await field.press('Enter');
  }
  async function close() {
    await button('ปิด', dialog).click();
    await dialog.waitFor({ state: 'hidden' });
  }

  const admin = await checkDemo();
  const manager = await switchTo('manager');
  const peer = await switchTo('peer');
  assert.equal(new Set([admin, manager, peer]).size, 3);
  assert.equal(await switchTo('admin'), admin);
  await enter();

  // Appointments: the same person must gain and lose protected page access.
  await menu(appointments);
  const roster = page.locator('.appointment-roster[aria-busy="false"]');
  await visible(text(roster, admin));
  assert.equal(await text(roster, peer).count(), 0);
  await button('แต่งตั้งผู้ดูแล').click();
  await search('appointment-staff-search', peer);
  await dialog.getByRole('radio', exact(peer)).check();
  await visible(text(dialog.locator('#appointment-selection'), peer));
  await button('ยืนยันแต่งตั้งผู้ดูแล', dialog).click();
  await visible(text(roster, peer));
  await page.reload();
  await visible(text(roster, peer));
  const protectedUrl = page.url();
  assert.equal(await switchTo('peer'), peer);
  await enter();
  await menu(appointments);
  await visible(text(roster, peer));
  await switchTo('admin');
  await enter();
  await menu(appointments);
  await button(`ถอนสิทธิ์ ${peer}`, roster).click();
  const confirmRevoke = button('ยืนยันถอนสิทธิ์ผู้ดูแล', dialog);
  await visible(confirmRevoke);
  assert.ok(await confirmRevoke.isDisabled(), 'Revocation needs a reason');
  await page.locator('#appointment-reason').fill('สิ้นสุดการปฏิบัติหน้าที่แทนผู้ดูแลระบบ');
  await confirmRevoke.click();
  await visible(text(page, 'ถอนสิทธิ์ผู้ดูแลแล้ว'));
  await page.reload();
  await visible(text(roster, admin));
  assert.equal(await text(roster, peer).count(), 0);
  await switchTo('peer');
  await page.goto(protectedUrl);
  await visible(text(page, 'คุณไม่มีสิทธิ์เข้าหน้านี้'));
  assert.equal(await nav.count(), 0);
  await switchTo('admin');
  await enter();

  const tag = randomUUID().slice(0, 6);
  const draft = `บันทึกโครงการ ${tag}`;
  const type = `บันทึกประสานงาน ${tag}`;
  const book = `หนังสือโครงการอบรม ${tag}`;
  const alias = `อบรม-${tag}`;
  const unit = `ชุดเลขฝ่ายจัดอบรม ${tag}`;
  const prefix = `อว 901/${tag}`;

  // Type: create a confidential draft, then reclassify it before first use.
  await menu(types);
  await button('เพิ่มประเภทหนังสือ').click();
  async function saveType(name, level, label) {
    await page.locator('#type-name').fill(name);
    await page.locator('#type-confidentiality').selectOption(level);
    await button('บันทึก', dialog).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.reload();
    await visible(page.locator('.permissions-member-grid[aria-busy="false"] .ag-row').first());
    await search('type-search', name);
    const row = page.locator('.ag-row').filter({ has: text(page, name) });
    await visible(text(row, label));
    return (await row.locator('[col-id="id"]').innerText()).trim();
  }
  const typeId = await saveType(draft, 'y', 'มีความลับ');
  await button(`แก้ไข ${draft}`).click();
  assert.equal(await saveType(type, 'n', 'ไม่มีความลับ'), typeId);

  async function saveConfig(create) {
    await button('ตรวจสอบก่อนบันทึก', dialog).click();
    await button(create ? 'ยืนยันเพิ่มรายการ' : 'ยืนยันบันทึกการแก้ไข', dialog).click();
    const receipt = create ? 'เพิ่มรายการสำเร็จแล้ว' : 'บันทึกการแก้ไขสำเร็จแล้ว';
    await visible(text(page.locator('#main-content'), receipt));
    if (!create) await visible(text(dialog, receipt));
    await page.reload();
  }
  async function detail(name, ...values) {
    await visible(page.locator('button[id^="configuration-add-"]:enabled:visible'));
    await search('configuration-search', name);
    const open = button(`ดูรายละเอียด ${name}`);
    const id = (await open.getAttribute('id')).split('-').at(-1);
    assert.match(id, /^\d+$/);
    await open.click();
    const info = dialog.locator('[aria-labelledby="configuration-information-title"]');
    for (const value of [name, ...values]) await visible(text(info, value));
    return id;
  }
  async function edit(active) {
    await button('แก้ไข / เปิดปิดใช้งาน', dialog).click();
    await page.locator('#config-active').setChecked(active);
  }

  // Book: read back the type reference, alias and both sides of a status change.
  await menu(books);
  await button('เพิ่มหนังสือหลัก').click();
  await page.locator('#config-name').fill(book);
  await page.locator('#config-type').selectOption(typeId);
  const department = page.locator('#config-department');
  const [deptId] = await department.selectOption({ index: 1 });
  assert.ok(deptId && deptId !== '*');
  await page.locator('#config-alias').fill(alias);
  await page.locator('#config-active').check();
  await saveConfig(true);
  const bookId = await detail(book, type, alias, 'เปิดใช้งาน');
  await edit(false);
  await saveConfig(false);
  assert.equal(await detail(book, 'ปิดใช้งาน'), bookId);
  await edit(true);
  await saveConfig(false);
  assert.equal(await detail(book, 'เปิดใช้งาน'), bookId);
  await close();

  // Department series: verify fiscal-year mode, binding and parent child list.
  await menu(series);
  await button('เพิ่มชุดเลข').click();
  await page.locator('#config-name').fill(unit);
  await page.locator('#config-book').selectOption(bookId);
  await department.selectOption(deptId);
  await page.locator('#config-prefix').fill(prefix);
  await page.locator('#config-year').selectOption('b');
  await page.locator('#config-active').uncheck();
  await saveConfig(true);
  const seriesId = await detail(unit, book, prefix, 'ปีงบประมาณ', 'ปิดใช้งาน');
  await edit(true);
  assert.equal(await department.inputValue(), deptId);
  await saveConfig(false);
  assert.equal(await detail(unit, book, prefix, 'เปิดใช้งาน'), seriesId);
  const manage = dialog.getByRole('link', exact('จัดการผู้จัดการและผู้ใช้เลข'));
  const managerPath = `/workspace/admin?seriesId=${seriesId}`;
  assert.equal(await manage.getAttribute('href'), managerPath);
  await close();
  await menu(books);
  await detail(book, 'เปิดใช้งาน');
  await button('ชุดเลขลูก', dialog).click();
  const child = dialog.locator('.ag-row').filter({ has: text(page, unit) });
  await visible(text(child.locator('[col-id="id"]'), seriesId));
  // AG Grid renders this boolean as a checkbox rather than formatted text.
  await visible(child.locator('[col-id="active"]').getByRole('checkbox', { checked: true }));
  await close();

  // Separate authority: admin assigns a manager, who grants and revokes usage.
  const members = dialog.locator('.permissions-member-grid[aria-busy="false"]');
  async function emptyMembers(message) {
    await visible(text(members, message).and(members.locator('.ag-overlay-no-rows-center')));
    assert.equal(await members.locator('.ag-row').count(), 0);
  }
  const managerUrl = new URL(managerPath, start).href;
  async function grant(kind, name, action, receipt) {
    await button('มอบสิทธิ์', dialog).click();
    await search(`${kind}-staff-search`, name);
    await button(`${action}ให้ ${name}`, dialog).click();
    await button(`ยืนยัน${action}`, dialog).click();
    await visible(text(dialog, receipt));
  }
  async function revoke(action, target, receipt) {
    await button('ถอนสิทธิ์', dialog).click();
    await button(target, dialog).click();
    await button(`ยืนยัน${action}`, dialog).click();
    await visible(text(dialog, receipt));
  }
  async function issuance(role, allowed) {
    await switchTo(role);
    await page.getByRole('link', exact('หน้าออกเลขเอกสาร')).click();
    await visible(page.locator('#seriesId'));
    const option = page.locator(`#seriesId option[value="${seriesId}"]`);
    assert.equal(await option.count(), allowed ? 1 : 0, `${role}: issuance access for ${unit}`);
    if (allowed) assert.ok((await option.innerText()).includes(prefix));
  }
  async function openUsage() {
    assert.equal(await switchTo('manager'), manager);
    await enter([users]);
    await menu(users);
    await page.waitForURL(url => url.searchParams.get('view') === 'users');
    await visible(page.locator('[id^="permissions-open-series-"]').first());
    await search('permissions-series-search', unit);
    await button(`ดูสิทธิ์ชุดเลข ${seriesId} ${unit}`).click();
    await visible(dialog.locator('button[aria-pressed="true"]').filter({ hasText: 'ผู้ใช้เลข' }));
  }
  await menu(users);
  await visible(page.locator('#permissions-series-search'));
  await page.goto(managerUrl);
  await visible(dialog.locator('#permissions-members-heading').filter({ hasText: unit }));
  await grant('manager', manager, 'มอบสิทธิ์ผู้จัดการ', 'มอบสิทธิ์ผู้จัดการสำเร็จแล้ว');
  await page.reload();
  await visible(text(members, manager));
  await issuance('manager', false);
  await issuance('peer', false);
  await openUsage();
  await grant('usage', peer, 'มอบสิทธิ์ใช้เลข', 'มอบสิทธิ์ใช้เลขรายบุคคลสำเร็จแล้ว');
  await openUsage();
  await visible(text(members, peer));
  await issuance('peer', true);
  await openUsage();
  await visible(text(members, peer));
  await revoke('ถอนสิทธิ์ใช้เลข', `ถอนสิทธิ์ใช้เลขรายบุคคล ${peer}`, 'ถอนสิทธิ์ใช้เลขรายบุคคลสำเร็จแล้ว');
  await issuance('peer', false);
  await openUsage();
  await emptyMembers('ไม่พบสิทธิ์ใช้เลขรายบุคคล');
  await switchTo('admin');
  await page.goto(managerUrl);
  await visible(text(members, manager));
  await revoke('ถอนสิทธิ์ผู้จัดการ', `ถอนสิทธิ์ผู้จัดการ ${manager}`, 'ถอนสิทธิ์ผู้จัดการสำเร็จแล้ว');
  await page.reload();
  await emptyMembers('ไม่พบผู้จัดการชุดเลข');
  await workspace();
  assert.equal(await checkDemo(), admin);
}
