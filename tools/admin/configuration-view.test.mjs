import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

async function load(path, dependencies) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  const result = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => { assert.ok(Object.hasOwn(dependencies, name), `Unexpected import ${name}`); return dependencies[name]; }, result, result.exports);
  return result.exports;
}
let resource;
const historyModule = await load('../../app/workspace/admin/configuration/configuration-history.tsx', {
  react: React, 'react/jsx-runtime': jsxRuntime,
  'ag-grid-community': { AllCommunityModule: {} },
  'ag-grid-react': { AgGridReact: ({ rowData, columnDefs, loading, localeText }) => React.createElement('div', { 'data-grid': true }, loading ? 'กำลังโหลด' : rowData.length ? rowData.map(row => React.createElement('div', { key: row.id }, columnDefs.map(column => React.createElement('span', { key: column.field }, column.valueFormatter ? column.valueFormatter({ value: row[column.field] }) : row[column.field])))) : localeText.noRowsToShow) },
  '@/lib/grid': { gridLocale: {}, gridTheme: () => ({}) },
  '../permissions-resource': { initialFilters: { q: '', page: 1, pageSize: 20 }, usePermissionResource: () => ({ ...resource, retry() {} }), Feedback: ({ error }) => error ? React.createElement('p', { role: 'alert' }, error.message) : null, Pager: () => React.createElement('nav', null, 'หน้าประวัติ') },
});
const item = { id: '1', name: 'ชุดทดสอบ', bookId: '2', departmentId: 'D1', prefix: 'มอ 1', yearMode: 'y', active: true, used: true, parentActive: true };

test('configuration history preserves no-op, escaped reason and Bangkok business time', () => {
  resource = { data: { events: [{ id: '9007199254740993', actorStaffId: 'STAFF_1', action: 'update', reason: '<script>bad</script>', before: item, after: item, changed: false, createdAt: '2026-12-01T17:30:00Z' }], total: 1 }, pending: false };
  const html = renderToStaticMarkup(React.createElement(historyModule.default, { entity: 'series', id: '1', revision: 0, onDenied() {} }));
  assert.match(html, /ไม่มีการเปลี่ยนแปลง/); assert.match(html, /STAFF_1/); assert.match(html, /00:30:00/); assert.match(html, /2 ธ\.ค\./); assert.match(html, /&lt;script&gt;bad&lt;\/script&gt;/); assert.doesNotMatch(html, /<script>/);
});
test('configuration history distinguishes unavailable from a successful empty result', () => {
  const props = { entity: 'books', id: '1', revision: 0, onDenied() {} };
  resource = { error: { status: 503, message: 'โหลดประวัติไม่สำเร็จ' }, pending: false };
  const failed = renderToStaticMarkup(React.createElement(historyModule.default, props));
  assert.match(failed, /role="alert"/); assert.doesNotMatch(failed, /data-grid|หน้าประวัติ|ยังไม่มีประวัติ/);
  resource = { data: { events: [], total: 0 }, pending: false };
  assert.match(renderToStaticMarkup(React.createElement(historyModule.default, props)), /ยังไม่มีประวัติการเปลี่ยนข้อมูล/);
});
test('year modes describe calendar and fiscal years without changing their meaning', () => {
  assert.match(historyModule.configurationSummary(item), /ปีปฏิทิน/);
  assert.match(historyModule.configurationSummary({ ...item, yearMode: 'b' }), /ปีงบประมาณ/);
  assert.match(historyModule.configurationSummary({ ...item, yearMode: '' }), /ค่าเดิม \(ไม่ระบุ\)/);
  assert.doesNotMatch(historyModule.configurationSummary(item), /ค\.ศ\./);
});

async function editorFixture(fetchResult, original = item, books = [{ id: '2', name: 'หนังสือหลัก', active: true }], overrides = {}) {
  const slots = []; let cursor = 0; let changed = 0; let closed = 0; const successes = []; const calls = []; const busy = [];
  const hooks = {
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial; return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }]; },
    useRef(initial) { const index = cursor++; if (!(index in slots)) slots[index] = { current: initial }; return slots[index]; },
  };
  const core = Object.fromEntries(['CButton', 'CFormCheck', 'CFormInput', 'CFormSelect', 'CModalBody', 'CModalFooter'].map(name => [name, name]));
  const editorModule = await load('../../app/workspace/admin/configuration/configuration-editor.tsx', { react: hooks, 'react/jsx-runtime': jsxRuntime, '@coreui/react': core, './configuration-history': historyModule });
  const props = { entity: 'series', action: 'update', detail: { item: original, version: 4, ready: true, impact: { lockedFields: original.used ? ['bookId', 'departmentId', 'prefix', 'yearMode'] : [], children: 0, canDelete: false } }, references: { books, departments: [{ id: 'D1', name: 'หน่วยงาน' }], types: [] }, version: 4, ready: true, onClose() { closed++; }, onChanged() { changed++; }, onDenied() {}, onSuccess(value) { successes.push(value); }, onBusyChange(value) { busy.push(value); }, ...overrides };
  function render() { cursor = 0; return editorModule.default(props); }
  function find(tree, predicate) { if (!tree || typeof tree !== 'object') return null; if (Array.isArray(tree)) { for (const child of tree) { const result = find(child, predicate); if (result) return result; } return null; } if (predicate(tree)) return tree; return find(tree.props?.children, predicate); }
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => { calls.push(JSON.parse(options.body)); return fetchResult(calls.length, calls.at(-1)); };
  return { render, find, calls, successes, busy, props, get changed() { return changed; }, get closed() { return closed; }, restore() { globalThis.fetch = previousFetch; } };
}

test('editor retains the inactive current parent with its status and excludes other inactive parents', async () => {
  const f = await editorFixture(() => { throw new Error('No save expected'); }, item, [
    { id: '2', name: 'หนังสือหลักเดิม', active: false },
    { id: '3', name: 'หนังสือหลักอื่นที่ปิด', active: false },
    { id: '4', name: 'หนังสือหลักที่เปิด', active: true },
  ]);
  try {
    const tree = f.render();
    const select = f.find(tree, node => node.props?.id === 'config-book');
    assert.ok(f.find(select, node => node.type === 'option' && node.props.value === '2' && node.props.children.join('') === 'หนังสือหลักเดิม (ปิดใช้งาน) · 2'));
    assert.equal(f.find(select, node => node.type === 'option' && node.props.value === '3'), null);
    assert.ok(f.find(select, node => node.type === 'option' && node.props.value === '4'));
  } finally { f.restore(); }
});

test('editor locks used fields and retries an uncertain save with the exact original command', async () => {
  const f = await editorFixture(() => Response.json({ error: 'ยังยืนยันผลไม่ได้' }, { status: 503 }));
  try {
    let tree = f.render();
    for (const id of ['config-prefix', 'config-year', 'config-book', 'config-department']) assert.equal(f.find(tree, node => node.props?.id === id).props.disabled, true);
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 0); assert.deepEqual(f.busy, []);
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    f.props.version = 99;
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 2); assert.deepEqual(f.calls[0], f.calls[1]); assert.equal(f.calls[0].expectedVersion, 4); assert.ok(f.calls[0].requestId); assert.equal(Object.hasOwn(f.calls[0], 'reason'), false); assert.equal(f.successes.length, 0); assert.equal(f.closed, 0);
    assert.deepEqual(f.busy, [true, false, true, false]);
  } finally { f.restore(); }
});
test('editor stops a stale version and requires reopening after loading current data', async () => {
  const f = await editorFixture(() => Response.json({ error: 'ข้อมูลเปลี่ยนแล้ว' }, { status: 409 }));
  try {
    let tree = f.render();
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 1); assert.equal(f.changed, 0); assert.equal(f.successes.length, 0);
    assert.equal(f.find(f.render(), node => node.type === 'CButton' && node.props.type === 'submit'), null);
  } finally { f.restore(); }
});
test('legacy blank values remain editable for an active-only update', async () => {
  const original = { ...item, name: '', prefix: '', departmentId: '', yearMode: '', used: false };
  const f = await editorFixture((_count, input) => Response.json({ entity: input.entity, id: '1', action: input.action, requestId: input.requestId, changed: true, version: 5 }), original);
  try {
    let tree = f.render();
    for (const id of ['config-name', 'config-prefix', 'config-department', 'config-year']) assert.equal(f.find(tree, node => node.props?.id === id).props.required, false);
    f.find(tree, node => node.props?.id === 'config-active').props.onChange({ target: { checked: false } });
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0].data.active, false); assert.equal(f.calls[0].data.name, ''); assert.equal(f.calls[0].data.prefix, ''); assert.equal(f.calls[0].data.yearMode, ''); assert.equal(f.closed, 1);
  } finally { f.restore(); }
});
test('changing general eligibility requires confirmation both to and from all departments', async () => {
  for (const [before, after] of [['D1', '*'], ['*', 'D1']]) {
    const f = await editorFixture(() => Response.json({ error: 'ไม่พร้อม' }, { status: 503 }), { ...item, departmentId: before, used: false });
    try {
      let tree = f.render(); f.find(tree, node => node.props?.id === 'config-department').props.onChange({ target: { value: after } });
      tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
      assert.equal(f.calls.length, 0); assert.ok(f.find(f.render(), node => node.props?.id === 'config-global-confirm'));
      f.find(f.render(), node => node.props?.id === 'config-global-confirm').props.onChange({ target: { checked: true } });
      tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
      tree = f.render(); await f.find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
      assert.equal(f.calls.length, 1); assert.equal(f.calls[0].confirmGlobalUsage, true);
    } finally { f.restore(); }
  }
});

test('editor returns a modal content form with no reason field for create, update or delete', async () => {
  for (const action of ['create', 'update', 'delete']) {
    const f = await editorFixture(() => { throw new Error('No save expected'); }, item, undefined, { action, ...(action === 'create' ? { detail: undefined } : {}) });
    try {
      const tree = f.render();
      assert.equal(tree.type, 'form');
      assert.ok(f.find(tree, node => node.type === 'CModalBody'));
      assert.ok(f.find(tree, node => node.type === 'CModalFooter'));
      assert.equal(f.find(tree, node => ['CModal', 'CModalHeader', 'CModalTitle', 'CFormTextarea'].includes(node.type)), null);
      assert.equal(f.find(tree, node => node.props?.id === 'config-reason' || node.props?.htmlFor === 'config-reason'), null);
    } finally { f.restore(); }
  }
});

test('create reviews before submitting, permits returning to edit, and omits the reason from the command', async () => {
  const f = await editorFixture((_count, input) => Response.json({ entity: input.entity, id: '3', action: input.action, requestId: input.requestId, changed: true, version: 5 }), item, undefined, { action: 'create', detail: undefined });
  try {
    for (const [id, value] of [['config-name', 'ชุดใหม่'], ['config-book', '2'], ['config-prefix', 'มอ 3'], ['config-year', 'y'], ['config-department', 'D1']]) {
      f.find(f.render(), node => node.props?.id === id).props.onChange({ target: { value } });
    }
    let tree = f.render();
    await tree.props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 0); assert.deepEqual(f.busy, []);
    tree = f.render();
    assert.ok(f.find(tree, node => node.props?.role === 'status'));
    assert.equal(f.find(tree, node => node.props?.id === 'config-name').props.disabled, true);
    f.find(tree, node => node.type === 'CButton' && node.props.children === 'กลับไปแก้ข้อมูล').props.onClick();
    tree = f.render();
    assert.equal(f.find(tree, node => node.props?.id === 'config-name').props.disabled, false);
    assert.equal(f.find(tree, node => node.props?.id === 'config-name').props.value, 'ชุดใหม่');
    await tree.props.onSubmit({ preventDefault() {} });
    await f.render().props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0].action, 'create');
    assert.equal(f.calls[0].data.name, 'ชุดใหม่'); assert.equal(Object.hasOwn(f.calls[0], 'reason'), false);
    assert.equal(f.closed, 1); assert.deepEqual(f.busy, [true, false]);
  } finally { f.restore(); }
});

test('delete starts at confirmation and submits directly without reason or editable data', async () => {
  const f = await editorFixture((_count, input) => Response.json({ entity: input.entity, id: '1', action: input.action, requestId: input.requestId, changed: true, version: 5 }), { ...item, used: false }, undefined, { action: 'delete' });
  try {
    const tree = f.render();
    assert.equal(f.find(tree, node => node.props?.id === 'config-name'), null);
    assert.equal(f.find(tree, node => node.type === 'CButton' && node.props.type === 'submit').props.children, 'ยืนยันลบรายการ');
    await tree.props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0].action, 'delete'); assert.equal(f.calls[0].id, '1');
    assert.equal(Object.hasOwn(f.calls[0], 'data'), false); assert.equal(Object.hasOwn(f.calls[0], 'reason'), false);
    assert.equal(f.closed, 1); assert.equal(f.changed, 1); assert.deepEqual(f.busy, [true, false]);
  } finally { f.restore(); }
});

test('mutation locks parent immediately and rejects duplicate submits and cancel before rerender', async () => {
  let finish;
  const f = await editorFixture(() => new Promise(resolve => { finish = resolve; }));
  try {
    await f.render().props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 0); assert.deepEqual(f.busy, []);
    const review = f.render();
    const request = review.props.onSubmit({ preventDefault() {} });
    assert.deepEqual(f.busy, [true]);
    await review.props.onSubmit({ preventDefault() {} });
    f.find(review, node => node.type === 'CButton' && node.props.children === 'ยกเลิก').props.onClick();
    assert.equal(f.closed, 0); assert.equal(f.calls.length, 1);
    const pending = f.render();
    assert.equal(pending.props['aria-busy'], true);
    assert.equal(f.find(pending, node => node.type === 'CButton' && node.props.type === 'submit').props.disabled, true);
    await pending.props.onSubmit({ preventDefault() {} });
    assert.equal(f.calls.length, 1);
    finish(Response.json({ error: 'still unavailable' }, { status: 503 }));
    await request;
    assert.deepEqual(f.busy, [true, false]);
    assert.equal(f.closed, 0); assert.equal(f.successes.length, 0);
  } finally { f.restore(); }
});
