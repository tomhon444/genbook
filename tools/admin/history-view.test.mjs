import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

const source = await readFile(new URL('../../app/workspace/admin/permission-history.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
});
let resource;
const dependencies = {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  '@coreui/react': {
    CButton: props => React.createElement('button', Object.fromEntries(Object.entries(props).filter(([key]) => !['color', 'variant'].includes(key)))),
    CFormInput: props => React.createElement('input', props),
  },
  'ag-grid-community': { AllCommunityModule: {} },
  'ag-grid-react': {
    // Render the public cell contract; browser acceptance still checks AG Grid itself.
    AgGridReact: ({ columnDefs, rowData, localeText, loading }) => React.createElement('div', { 'data-testid': 'history-grid' },
      loading ? 'กำลังโหลด' : rowData.length ? rowData.map(data => React.createElement('div', { key: data.id },
        columnDefs.map(column => React.createElement('div', { key: column.field || column.colId },
          column.cellRenderer ? column.cellRenderer({ data }) : column.valueFormatter
            ? column.valueFormatter({ data, value: data[column.field] }) : data[column.field])))) : localeText.noRowsToShow),
  },
  '@/lib/grid': { gridTheme: () => ({}), gridLocale: {} },
  './permissions-resource': {
    initialFilters: { q: '', page: 1, pageSize: 20 },
    usePermissionResource: () => ({ ...resource, retry() {} }),
    Feedback: ({ error }) => error ? React.createElement('p', { role: 'alert' }, error.message) : null,
    Pager: () => React.createElement('nav', null, 'หน้าประวัติ'),
  },
};
const loaded = { exports: {} };
new Function('require', 'module', 'exports', outputText)(name => {
  assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`);
  return dependencies[name];
}, loaded, loaded.exports);
const series = { id: '00157', name: 'ชุดทดสอบ' };
function render(value) {
  resource = value;
  return renderToStaticMarkup(React.createElement(loaded.exports.default, { series, revision: 0, onDenied() {} }));
}

test('history shows a recorded no-op truthfully, preserves staff IDs and displays Bangkok time', () => {
  const html = render({ data: { events: [{ id: '9007199254740993',
    actor: { staffId: 'A1', displayName: 'ชื่อปัจจุบัน', departmentName: 'หน่วยงาน' },
    target: { staffId: 'T1', displayName: '', departmentName: '' }, action: 'grant',
    before: true, after: true, changed: false, reason: '<script>untrusted</script>', createdAt: '2026-12-01T17:30:00.000Z' }], total: 1 }, pending: false });
  assert.match(html, /ไม่มีการเปลี่ยนแปลง/);
  assert.doesNotMatch(html, /เปลี่ยนสิทธิ์แล้ว/);
  assert.match(html, /A1/);
  assert.match(html, /T1/);
  assert.match(html, /00:30:00/);
  assert.match(html, /2 ธ\.ค\./);
  assert.match(html, /&lt;script&gt;untrusted&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test('history readiness failure is an error, without an empty-history grid or misleading pager', () => {
  const html = render({ error: { status: 503, message: 'ประวัติยังไม่พร้อมใช้งาน' }, pending: false });
  assert.match(html, /role="alert"/);
  assert.match(html, /ประวัติยังไม่พร้อมใช้งาน/);
  assert.doesNotMatch(html, /data-testid="history-grid"|หน้าประวัติ|ยังไม่มีประวัติที่บันทึกไว้/);
});

test('a successful empty history is distinct from pending and unavailable states', () => {
  const empty = render({ data: { events: [], total: 0 }, pending: false });
  assert.match(empty, /ยังไม่มีประวัติที่บันทึกไว้/);
  const pending = render({ pending: true });
  assert.match(pending, /aria-busy="true"/);
  assert.match(pending, /กำลังโหลด/);
  assert.doesNotMatch(pending, /ยังไม่มีประวัติที่บันทึกไว้/);
});

test('the personnel filter has a valid browser pattern that accepts stable IDs and rejects other characters', () => {
  const html = render({ data: { events: [], total: 0 }, pending: false });
  const pattern = html.match(/id="history-person"[^>]*pattern="([^"]+)"/)?.[1];
  assert.ok(pattern);
  const browserPattern = new RegExp(`^(?:${pattern})$`, 'v');
  assert.ok(browserPattern.test('STAFF_1-2'));
  assert.equal(browserPattern.test('STAFF:1'), false);
  assert.equal(browserPattern.test('STAFF 1'), false);
});
