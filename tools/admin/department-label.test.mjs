import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

async function load(path, dependencies = {}) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports);
  return loaded.exports;
}
const labels = await load('../../app/workspace/admin/configuration/department-label.ts');
const { departmentLabel } = labels;
const departments = [{ id: '101', name: 'ฝ่ายบริหาร' }, { id: '202', name: 'ฝ่ายวิชาการ' }, { id: '303', name: '' }];

test('resolves single and comma-separated numeric department IDs in their original order', () => {
  assert.equal(departmentLabel('101', departments), 'ฝ่ายบริหาร');
  assert.equal(departmentLabel('202,101', departments), 'ฝ่ายวิชาการ, ฝ่ายบริหาร');
});

test('trims whitespace and omits empty separators', () => {
  assert.equal(departmentLabel(' , 101, ,202, ', departments), 'ฝ่ายบริหาร, ฝ่ายวิชาการ');
  assert.equal(departmentLabel('\t101\n', departments), 'ฝ่ายบริหาร');
});

test('shows a missing-name label instead of IDs and rejects numeric names', () => {
  assert.equal(departmentLabel('101,999,303', departments), 'ฝ่ายบริหาร, ไม่พบชื่อหน่วยงาน, ไม่พบชื่อหน่วยงาน');
  assert.equal(departmentLabel('248'), 'ไม่พบชื่อหน่วยงาน');
  assert.equal(departmentLabel('248', [{ id: '248', name: ' 248 ' }]), 'ไม่พบชื่อหน่วยงาน');
});

test('wildcard and empty values retain their established labels', () => {
  assert.equal(departmentLabel('*', departments), 'ทุกหน่วยงาน');
  assert.equal(departmentLabel(' *, 101 ', departments), 'ทุกหน่วยงาน, ฝ่ายบริหาร');
  for (const value of ['', ' ', ', ,']) assert.equal(departmentLabel(value, departments), '—');
});

const references = { departments, books: [], types: [] };
const baseDependencies = {
  react: React, 'react/jsx-runtime': jsxRuntime,
  'ag-grid-community': { AllCommunityModule: {} },
  'ag-grid-react': { AgGridReact: () => React.createElement('div', { 'data-grid': true }) },
  '@/lib/grid': { gridLocale: {}, gridTheme: () => ({}) },
  './department-label': labels,
};
const { default: Detail } = await load('../../app/workspace/admin/configuration/configuration-detail.tsx', baseDependencies);
const baseItem = { id: '1', name: 'ทดสอบ', departmentId: '101,202', active: true, used: false };
const impact = { children: 0, documents: 0, reservations: 0, managers: 0, users: 0, history: 0, canDelete: true, lockedFields: [] };

test('detail displays department names for both books and series and falls back without references', () => {
  for (const item of [
    { ...baseItem, alias: 'ย่อ', typeId: '1' },
    { ...baseItem, bookId: '1', prefix: 'ก', yearMode: 'y', parentActive: true },
  ]) {
    const detail = { item, impact, version: 1, ready: true };
    const named = renderToStaticMarkup(React.createElement(Detail, { detail, references }));
    assert.match(named, /ฝ่ายบริหาร, ฝ่ายวิชาการ/);
    assert.doesNotMatch(named, />101,202</);
    const unresolved = renderToStaticMarkup(React.createElement(Detail, { detail }));
    assert.match(unresolved, /ไม่พบชื่อหน่วยงาน, ไม่พบชื่อหน่วยงาน/);
  }
});

test('department display escapes directory names and unknown identifiers in detail markup', () => {
  const detail = { item: { ...baseItem, alias: '', typeId: '', departmentId: '101,<img src=x>' }, impact };
  const html = renderToStaticMarkup(React.createElement(Detail, { detail,
    references: { ...references, departments: [{ id: '101', name: '<script>bad</script>' }] } }));
  assert.match(html, /&lt;script&gt;bad&lt;\/script&gt;, ไม่พบชื่อหน่วยงาน/);
  assert.doesNotMatch(html, /<script>|<img/);
});

test('both configuration listings resolve department names through the grid formatter', async () => {
  let captured;
  const { default: Panel } = await load('../../app/workspace/admin/configuration/configuration-panel.tsx', {
    ...baseDependencies,
    'next/link': { default: props => React.createElement('a', null, props.children) },
    '@coreui/react': {
      CButton: props => React.createElement('button', null, props.children),
      CFormInput: () => React.createElement('input'),
      CFormSelect: props => React.createElement('select', null, props.children),
    },
    'ag-grid-react': { AgGridReact: props => { captured = props; return React.createElement('div'); } },
    '../permissions-resource': {
      initialFilters: { q: '', page: 1, pageSize: 20 },
      usePermissionResource: url => ({ data: url?.includes('operation=references') ? { ...references, displayDepartments: [...departments, { id: '248', name: 'หน่วยงานเดิม' }] } : url?.includes('operation=list') ? { items: [], total: 0, ready: true } : undefined, pending: false, retry() {} }),
      Feedback: () => null, Pager: () => null,
    },
    './configuration-editor': { default: () => null },
    './configuration-detail': { default: Detail },
  });
  for (const entity of ['books', 'series']) {
    renderToStaticMarkup(React.createElement(Panel, { entity }));
    const column = captured.columnDefs.find(column => column.field === 'departmentId');
    assert.equal(column.valueFormatter({ value: '101,202' }), 'ฝ่ายบริหาร, ฝ่ายวิชาการ');
    assert.equal(column.valueFormatter({ value: '248' }), 'หน่วยงานเดิม');
    assert.equal(column.tooltipValueGetter({ value: '999' }), 'ไม่พบชื่อหน่วยงาน');
    assert.equal(column.valueFormatter({ value: null }), '—');
  }
});
