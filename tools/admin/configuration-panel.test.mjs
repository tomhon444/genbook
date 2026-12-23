import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';

const source = await readFile(new URL('../../app/workspace/admin/configuration/configuration-panel.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });

function nodes(tree, predicate) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate));
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}

function fixture(entity = 'books', { canDelete = true } = {}) {
  const item = { id: '17', name: 'รายการทดสอบ', departmentId: 'D1', active: true, used: !canDelete, ...(entity === 'books' ? { typeId: '1', alias: 'ทดสอบ' } : { bookId: '2', prefix: 'มอ 1', yearMode: 'y', parentActive: true }) };
  const child = { id: '31', name: 'ชุดเลขลูกทดสอบ', bookId: item.id, departmentId: 'D1', prefix: 'มอ 31', yearMode: 'y', active: true, used: false, parentActive: true };
  const resources = {
    detail: { item, version: 4, ready: true, impact: { canDelete, lockedFields: canDelete ? [] : ['departmentId'], children: 21 } },
    references: { books: [{ id: '2', name: 'หนังสือหลัก', active: true }], departments: [{ id: 'D1', name: 'หน่วยงานทดสอบ' }], types: [{ id: '1', name: 'ประเภททดสอบ' }] },
  };
  const slots = [];
  let cursor = 0;
  const requests = [];
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], next => { slots[index] = typeof next === 'function' ? next(slots[index]) : next; }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useEffect() {}, useMemo: fn => fn(), useCallback: fn => fn,
  };
  const dependencies = {
    react: hooks, 'react/jsx-runtime': jsxRuntime, 'next/link': { default: 'a' },
    '@coreui/react': Object.fromEntries(['CButton', 'CFormInput', 'CFormSelect', 'CModal', 'CModalHeader', 'CModalTitle', 'CModalBody', 'CModalFooter'].map(name => [name, name])),
    'ag-grid-community': { AllCommunityModule: {} }, 'ag-grid-react': { AgGridReact: 'grid' },
    '@/lib/grid': { gridLocale: {}, gridTheme: () => ({}) },
    './configuration-editor': { default: 'editor' }, './configuration-detail': { default: 'detail' },
    './department-label': { departmentLabel: value => value },
    '../permissions-resource': {
      initialFilters: { q: '', page: 1, pageSize: 20 }, Feedback: 'feedback', Pager: 'pager',
      usePermissionResource(url, _onDenied, revision) {
        const response = { pending: false, retry() {} };
        if (!url) return response;
        const params = new URL(url, 'http://local.test').searchParams;
        requests.push({ params, revision });
        if (params.get('operation') === 'references') return { ...response, data: resources.references };
        if (params.get('operation') === 'detail') return { ...response, data: resources.detail };
        if (params.has('bookId')) return { ...response, data: { items: [child], total: 21, ready: true, version: 4 } };
        return { ...response, data: { items: [item], total: 61, ready: true, version: 4 } };
      },
    },
  };
  const loaded = { exports: {} };
  class Element {}
  new Function('require', 'module', 'exports', 'document', 'HTMLElement', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports, { activeElement: new Element() }, Element);
  function render() { cursor = 0; requests.length = 0; return loaded.exports.default({ entity }); }
  function click(label) {
    const button = nodes(render(), node => node.type === 'CButton' && React.Children.toArray(node.props.children).join('') === label)[0];
    assert.ok(button, `Missing button ${label}`);
    assert.ok(!button.props.disabled, `${label} unexpectedly disabled`);
    button.props.onClick();
  }
  function open() {
    const grid = nodes(render(), node => node.type === 'grid')[0];
    grid.props.columnDefs.find(column => column.field === 'name').cellRenderer({ data: item }).props.onClick();
  }
  function modal() {
    const found = nodes(render(), node => node.type === 'CModal');
    assert.equal(found.length, 1, 'one parent modal remains open');
    return found[0];
  }
  function editor() { return nodes(modal(), node => node.type === 'editor')[0]; }
  return { item, child, resources, requests, render, click, open, modal, editor };
}

for (const entity of ['books', 'series']) {
  test(`${entity}: the list does not use a loading overlay over the grid`, () => {
    const f = fixture(entity);
    const grid = nodes(f.render(), node => node.type === 'grid')[0];
    assert.ok(grid.props.suppressOverlays?.includes('loading'));
  });

  test(`${entity}: opening the name shows detail in one parent modal with contextual actions`, () => {
    const f = fixture(entity);
    assert.equal(nodes(f.render(), node => node.type === 'CModal').length, 0);
    f.open();
    const modal = f.modal();
    assert.equal(modal.props.keyboard, false);
    assert.equal(modal.props.backdrop, 'static');
    assert.equal(nodes(modal, node => node.type === 'detail')[0].props.detail.item, f.item);
    const toolbar = nodes(modal, node => node.props?.className === 'permissions-toolbar')[0];
    const groups = React.Children.toArray(toolbar.props.children);
    assert.deepEqual(groups.map(group => group.props.className), ['permissions-tabs', 'permissions-actions']);
    assert.deepEqual(nodes(groups[1], node => node.type === 'CButton').map(button => button.props.children), ['แก้ไข / เปิดปิดใช้งาน', 'ลบรายการ']);
    assert.equal(nodes(groups[0], node => node.type === 'CButton' && node.props.children === 'ชุดเลขลูก').length, entity === 'books' ? 1 : 0);
    if (entity === 'series') assert.equal(nodes(modal, node => node.type === 'a' && node.props.href === '/workspace/admin?seriesId=17').length, 1);
  });

  test(`${entity}: edit replaces detail within the modal and retains its original snapshot across refresh`, () => {
    const f = fixture(entity); f.open(); f.click('แก้ไข / เปิดปิดใช้งาน');
    const original = f.editor();
    assert.equal(original.props.action, 'update'); assert.equal(original.props.version, 4);
    assert.equal(nodes(f.modal(), node => node.type === 'detail').length, 0);
    const snapshot = original.props.detail;
    const references = original.props.references;
    f.resources.detail = { ...snapshot, item: { ...snapshot.item, name: 'ข้อมูลล่าสุด' }, version: 9 };
    f.resources.references = { ...references, departments: [] };
    original.props.onChanged();
    const refreshed = f.editor();
    assert.equal(refreshed.props.detail, snapshot); assert.equal(refreshed.props.version, 4);
    assert.equal(refreshed.props.references, references);
    refreshed.props.onClose();
    assert.equal(nodes(f.modal(), node => node.type === 'editor').length, 0);
    assert.equal(nodes(f.modal(), node => node.type === 'detail')[0].props.detail.version, 9);
  });

  test(`${entity}: pending editor saves block header, Escape and modal close until returning to detail`, () => {
    const f = fixture(entity); f.open(); f.click('แก้ไข / เปิดปิดใช้งาน');
    const editor = f.editor(); editor.props.onBusyChange(true);
    const pending = f.modal();
    const headerClose = nodes(pending, node => node.props?.['aria-label'] === 'ปิดหน้าต่าง')[0];
    assert.equal(headerClose.props.disabled, true);
    headerClose.props.onClick();
    pending.props.onKeyDown({ key: 'Escape', stopPropagation() {} });
    pending.props.onClose();
    assert.equal(f.editor().props.action, 'update');
    editor.props.onBusyChange(false);
    const unlocked = f.modal();
    assert.equal(nodes(unlocked, node => node.props?.['aria-label'] === 'ปิดหน้าต่าง')[0].props.disabled, false);
    unlocked.props.onKeyDown({ key: 'Escape', stopPropagation() {} });
    assert.equal(nodes(f.modal(), node => node.type === 'editor').length, 0);
    assert.equal(nodes(f.modal(), node => node.type === 'detail').length, 1);
    f.click('ปิด'); assert.equal(nodes(f.render(), node => node.type === 'CModal').length, 0);
  });

  test(`${entity}: create closes back to list and successful delete clears the selected modal`, () => {
    const f = fixture(entity);
    f.click(entity === 'books' ? 'เพิ่มหนังสือหลัก' : 'เพิ่มชุดเลข');
    const create = f.editor();
    assert.equal(create.props.action, 'create'); assert.equal(create.props.detail, undefined);
    create.props.onClose(); assert.equal(nodes(f.render(), node => node.type === 'CModal').length, 0);
    f.open(); f.click('ลบรายการ');
    const remove = f.editor();
    assert.equal(remove.props.action, 'delete');
    remove.props.onSuccess('ลบรายการสำเร็จแล้ว'); remove.props.onChanged(); remove.props.onClose();
    const closed = f.render();
    assert.equal(nodes(closed, node => node.type === 'CModal').length, 0);
    assert.equal(nodes(closed, node => node.props?.role === 'status' && node.props.children === 'ลบรายการสำเร็จแล้ว').length, 1);
  });

  test(`${entity}: used records cannot be deleted and list search and paging survive detail navigation`, () => {
    const f = fixture(entity, { canDelete: false });
    nodes(f.render(), node => node.props?.id === 'configuration-search')[0].props.onChange({ target: { value: 'รายการ' } });
    nodes(f.render(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    nodes(f.render(), node => node.type === 'pager')[0].props.onChange({ q: 'รายการ', page: 3, pageSize: 20 });
    f.open();
    const detail = f.modal();
    assert.equal(nodes(detail, node => node.type === 'CButton' && node.props.children === 'ลบรายการ')[0].props.disabled, true);
    f.click('ปิด');
    const list = f.render();
    assert.equal(nodes(list, node => node.props?.id === 'configuration-search')[0].props.value, 'รายการ');
    assert.deepEqual(nodes(list, node => node.type === 'pager')[0].props.filters, { q: 'รายการ', page: 3, pageSize: 20 });
    const grid = nodes(list, node => node.type === 'grid')[0];
    assert.equal(grid.props.getRowId({ data: f.item }), '17');
    assert.deepEqual(grid.props.rowData, [f.item]);
  });
}

test('book child tab scopes the request and paging to the selected book while preserving the toolbar', () => {
  const f = fixture('books'); f.open(); f.render();
  assert.equal(f.requests.some(request => request.params.has('bookId')), false);
  f.click('ชุดเลขลูก');
  let modal = f.modal();
  assert.equal(nodes(modal, node => node.type === 'detail').length, 0);
  assert.deepEqual(nodes(modal, node => node.type === 'grid')[0].props.rowData, [f.child]);
  let query = f.requests.find(request => request.params.has('bookId')).params;
  assert.equal(query.get('bookId'), '17'); assert.equal(query.get('entity'), 'series'); assert.equal(query.get('page'), '1');
  assert.equal(nodes(modal, node => node.props?.className === 'permissions-toolbar').length, 1);
  nodes(modal, node => node.type === 'pager')[0].props.onChange({ q: '', page: 2, pageSize: 20 });
  modal = f.modal(); query = f.requests.find(request => request.params.has('bookId')).params;
  assert.equal(query.get('bookId'), '17'); assert.equal(query.get('page'), '2'); assert.equal(query.get('pageSize'), '20');
  f.click('รายละเอียด'); modal = f.modal();
  assert.equal(nodes(modal, node => node.type === 'detail').length, 1);
  assert.equal(f.requests.some(request => request.params.has('bookId')), false);
  f.click('ปิด'); f.open(); f.click('ชุดเลขลูก'); f.render();
  assert.equal(f.requests.find(request => request.params.has('bookId')).params.get('page'), '1');
});
