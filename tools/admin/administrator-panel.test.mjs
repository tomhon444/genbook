import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import * as coreui from '@coreui/react';
import { renderToStaticMarkup } from 'react-dom/server';

const source = await readFile(new URL('../../app/workspace/admin/access-levels/administrator-panel.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
});
let resource;
let listPending = false;
const requested = [];
const photoSource = await readFile(new URL('../../app/workspace/admin/personnel-identity.tsx', import.meta.url), 'utf8');
const photoModule = { exports: {} };
const photoDependencies = { react: React, 'react/jsx-runtime': jsxRuntime, 'next/image': { default: ({ src, alt }) => React.createElement('img', { src, alt }) } };
new Function('require', 'module', 'exports', ts.transpileModule(photoSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText)(name => photoDependencies[name], photoModule, photoModule.exports);
const dependencies = {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  '@coreui/react': coreui,
  'ag-grid-community': { AllCommunityModule: {} },
  'ag-grid-react': { AgGridReact: ({ rowData, columnDefs, loading, suppressOverlays }) => {
    const columns = columnDefs.filter(column => !column.hide);
    return React.createElement(React.Fragment, null,
      loading && !suppressOverlays?.includes('loading') && React.createElement('span', null, 'Blocking grid overlay'),
      columns.map(column => React.createElement('span', { role: 'columnheader', 'aria-sort': column.sortable === false ? undefined : 'none', key: column.field ?? column.colId }, column.headerName)),
      rowData.map(data => React.createElement('div', { key: data.staffId }, columns.map(column => {
        const value = data[column.field];
        const valueFormatted = column.valueFormatter?.({ data, value });
        return React.createElement('span', { role: 'gridcell', key: column.field ?? column.colId }, column.cellRenderer ? column.cellRenderer({ data, value, valueFormatted }) : valueFormatted ?? value);
      }))));
  } },
  '@/lib/grid': { gridTheme: () => ({ withParams: () => ({}) }), gridLocale: {} },
  '../action-cell-keyboard': { handleActionCellKey: () => false },
  '../personnel-identity': photoModule.exports,
  '../permissions-resource': {
    initialFilters: { q: '', page: 1, pageSize: 20 },
    usePermissionResource: url => {
      if (url) requested.push(url);
      return { data: !listPending && url?.includes('view=administrators') ? resource : undefined, pending: listPending && !!url, retry() {} };
    },
    Feedback: () => null,
    Pager: ({ pending }) => pending ? React.createElement('span', { role: 'status' }, 'กำลังโหลด…') : null,
  },
};
const loaded = { exports: {} };
new Function('require', 'module', 'exports', outputText)(name => {
  assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`);
  return dependencies[name];
}, loaded, loaded.exports);

function render(version, ready, items = []) {
  resource = { items, total: items.length, version, ready };
  return renderToStaticMarkup(React.createElement(loaded.exports.default));
}

const button = /<button\b[^>]*>แต่งตั้งผู้ดูแล<\/button>/;
test('read-only administrator list disables opening the appointment form', () => {
  const html = render(null, false);
  const control = html.match(button)?.[0];
  assert.ok(control, 'The appointment button should remain visible in read-only mode');
  assert.match(control, /\bdisabled=""/);
  assert.match(control, /aria-describedby="appointment-read-only"/);
  assert.match(html, /id="appointment-read-only"[^>]*>ดูรายชื่อได้ แต่ยังไม่เปิดให้เปลี่ยนสิทธิ์/);
});

test('ready administrator list enables the same button at revision zero', () => {
  const html = render(0, true);
  const control = html.match(button)?.[0];
  assert.ok(control);
  assert.doesNotMatch(control, /\bdisabled=""/);
  assert.doesNotMatch(html, /id="appointment-read-only"/);
});

test('the ready administrator page does not display permission history', () => {
  const html = render(0, true);
  assert.match(html, /ผู้ดูแลปัจจุบัน/);
  assert.doesNotMatch(html, /ประวัติการเปลี่ยนสิทธิ์/);
});

test('the ready administrator page requests only the administrator list', () => {
  requested.length = 0;
  render(0, true);
  assert.deepEqual(requested, ['/api/admin/appointments?operation=list&view=administrators&page=1&pageSize=20']);
});

test('pending administrator list reports loading without covering the grid', () => {
  listPending = true;
  try {
    const html = render(null, false);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /role="status">กำลังโหลด…/);
    assert.doesNotMatch(html, /Blocking grid overlay/);
  } finally { listPending = false; }
});

test('the row action is visible in read-only mode but enabled only when writes are ready', () => {
  const items = [{ staffId: 'STAFF-TEST', displayName: 'ผู้ดูแลทดสอบ' }];
  const pattern = /<button\b[^>]*>ถอนสิทธิ์<\/button>/;
  const readOnly = render(null, false, items).match(pattern)?.[0];
  assert.ok(readOnly);
  assert.match(readOnly, /\bdisabled=""/);
  assert.match(readOnly, /aria-describedby="appointment-read-only"/);
  const enabled = render(0, true, items).match(pattern)?.[0];
  assert.ok(enabled);
  assert.doesNotMatch(enabled, /\bdisabled=""/);
});

test('administrator rows show the name but do not display personnel codes', () => {
  const html = render(0, true, [{ staffId: 'STAFF-PRIVATE', displayName: 'ผู้ดูแลทดสอบ' }, { staffId: 'STAFF-UNNAMED', displayName: null }]);
  assert.match(html, /aria-label="ถอนสิทธิ์ ผู้ดูแลทดสอบ"/);
  assert.match(html, /ไม่พบชื่อบุคลากร/);
  assert.doesNotMatch(html, /รหัสบุคลากร|STAFF-PRIVATE|STAFF-UNNAMED/);
});

test('the administrator roster displays departments in their own column with a missing-value fallback', () => {
  const html = render(0, true, [
    { staffId: 'STAFF-TEST', displayName: 'ผู้ดูแลทดสอบ', departmentName: 'สำนักทดสอบ' },
    { staffId: 'STAFF-OTHER', displayName: 'ผู้ดูแลอีกคน', departmentName: null },
  ]);
  assert.match(html, /role="columnheader">ชื่อหน่วยงาน<\/span>/);
  assert.match(html, /role="gridcell">(?:<span[^>]*>)?สำนักทดสอบ/);
  assert.match(html, /role="gridcell">(?:<span[^>]*>)?—/);
});

test('administrator rows show the university photo and a placeholder for missing identifiers', () => {
  const html = render(null, false, [
    { staffId: 'STAFF-TEST', displayName: 'ผู้ดูแลทดสอบ', uniStaffId: 'UNI/TEST' },
    { staffId: 'STAFF-OTHER', displayName: 'ผู้ดูแลไม่มีรูป', uniStaffId: null },
  ]);
  assert.match(html, /<img[^>]*src="https:\/\/apis\.eng\.psu\.ac\.th\/personnel\/v1\/photo\/UNI%2FTEST\.jpg"/);
  assert.match(html, /<img[^>]*src="\/red-wyvern-ui-kit\/img\/user-placeholder\.svg"/);
});

test('an open appointment form cannot submit after write readiness is lost', async () => {
  const slots = [];
  let cursor = 0;
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], value => { slots[index] = value; }];
    },
    useRef: initial => ({ current: initial }),
    useCallback: callback => callback,
    useMemo: callback => callback(),
    useEffect() {},
  };
  const fixture = { exports: {} };
  const person = { staffId: 'STAFF-TEST', displayName: 'บุคลากรทดสอบ', uniStaffId: 'UNI/TEST' };
  const calls = [];
  new Function('require', 'module', 'exports', 'document', 'fetch', outputText)(name => {
    if (name === 'react') return hooks;
    if (name === '../permissions-resource') return {
      ...dependencies[name],
      usePermissionResource: url => url?.includes('operation=staff') ? { data: { staff: [person] } } : dependencies[name].usePermissionResource(url),
    };
    return dependencies[name];
  }, fixture, fixture.exports, { activeElement: null }, (...args) => { calls.push(args); });
  const tree = () => { cursor = 0; return fixture.exports.default(); };
  function find(node, matches) {
    if (Array.isArray(node)) return node.map(child => find(child, matches)).find(Boolean);
    if (React.isValidElement(node)) return matches(node) ? node : find(node.props.children, matches);
  }
  resource = { items: [], total: 0, ready: true, version: 0 };
  find(tree(), node => node.type === coreui.CButton && node.props.children === 'แต่งตั้งผู้ดูแล').props.onClick();
  const search = find(tree(), node => node.props.id === 'appointment-staff-search');
  assert.ok(search, 'The normal form should open when writes are ready');
  const searchRow = find(tree(), node => node.props.id === 'appointment-search-row');
  assert.ok(searchRow, 'Search input and action should be grouped together');
  search.props.onChange({ target: { value: 'STAFF-TEST' } });
  find(tree(), node => node.type === coreui.CButton && node.props.children === 'ค้นหา').props.onClick();
  const option = find(tree(), node => node.type === coreui.CFormCheck && node.props.value === person.staffId);
  assert.ok(option, 'Search results should offer direct radio selection');
  const candidateLabel = renderToStaticMarkup(option.props.label);
  assert.match(candidateLabel, /<img[^>]*src="https:\/\/apis\.eng\.psu\.ac\.th\/personnel\/v1\/photo\/UNI%2FTEST\.jpg"/);
  assert.match(candidateLabel, /บุคลากรทดสอบ/);
  assert.doesNotMatch(candidateLabel, /STAFF-TEST/);
  option.props.onChange({ target: { checked: true } });
  const selection = find(tree(), node => node.props.id === 'appointment-selection');
  assert.match(renderToStaticMarkup(selection), /บุคลากรทดสอบ/);
  assert.doesNotMatch(renderToStaticMarkup(selection), /STAFF-TEST/);
  assert.equal(find(tree(), node => node.props.id === 'appointment-reason'), undefined, 'Appointment should not ask for a reason');
  resource = { ...resource, ready: false, version: null };
  const form = find(tree(), node => node.type === 'form');
  const footer = find(form, node => node.type === coreui.CModalFooter);
  assert.equal(find(footer, node => node.props.id === 'appointment-preview'), undefined);
  assert.equal(find(form, node => node.props.type === 'submit').props.disabled, true);
  await form.props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, []);
});
