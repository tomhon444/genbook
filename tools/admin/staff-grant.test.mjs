import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

class KeyboardEvent { constructor(key) { this.key = key; this.target = new HTMLElement(); } preventDefault() {} }
class HTMLElement { closest() { return null; } }
async function load(path, dependencies) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  const result = { exports: {} };
  new Function('require', 'module', 'exports', 'KeyboardEvent', 'HTMLElement', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, result, result.exports, KeyboardEvent, HTMLElement);
  return result.exports;
}
const permissions = await load('../../lib/genbookno/permissions.ts', {});
const button = await load('../../app/workspace/admin/staff-grant-button.tsx', {
  'react/jsx-runtime': jsxRuntime, '@/lib/genbookno/permissions': permissions,
});
const person = { staffId: 'STAFF-1', displayName: 'บุคลากร', departmentName: 'หน่วยงาน' };

function findGrid(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'grid') return node.props;
  for (const child of React.Children.toArray(node.props?.children)) {
    const result = findGrid(child);
    if (result) return result;
  }
}

for (const kind of ['manager', 'usage']) {
  let values;
  const controls = await load(`../../app/workspace/admin/${kind}-controls.tsx`, {
    react: { ...React, useState: () => [values.shift(), () => {}], useEffect() {}, useMemo: fn => fn() },
    'react/jsx-runtime': jsxRuntime,
    '@coreui/react': {},
    'ag-grid-community': { AllCommunityModule: {} }, 'ag-grid-react': { AgGridReact: 'grid' },
    '@/lib/grid': { gridTheme: () => ({}), gridLocale: {} },
    '@/lib/genbookno/permissions': permissions, './staff-grant-button': button,
    './personnel-identity': { default: () => null },
  });
  function grid({ hasPermission, globalUsage = false, stale = false, pending = false }) {
    const selected = [];
    values = ['STAFF', { q: 'STAFF', revision: 1 }, { key: stale ? 'old' : '00157:2:STAFF:1', staff: [{ ...person, hasPermission }], globalUsage }];
    const tree = controls.default({ series: { id: '00157', name: 'ชุดทดสอบ', globalUsage }, state: { ready: true, version: 2 }, pending,
      selection: null, onSelect: value => selected.push(value), onDenied() {}, onChanged() {}, onSuccess() {}, retry() {} });
    return { props: findGrid(tree), selected };
  }
  function action(props) { return props.columnDefs.find(column => column.colId === 'select').cellRenderer({ data: props.rowData[0] }); }

  test(`${kind}: existing grants show status with no duplicate action by mouse or keyboard`, () => {
    const { props, selected } = grid({ hasPermission: true });
    const html = renderToStaticMarkup(action(props));
    assert.match(html, /มีสิทธิ์แล้ว/);
    assert.doesNotMatch(html, /<button/);
    for (const key of ['Enter', ' ']) props.onCellKeyDown({ colDef: { colId: 'select' }, event: new KeyboardEvent(key), data: props.rowData[0] });
    assert.deepEqual(selected, []);
  });
  test(`${kind}: absent grants allow selection by mouse and keyboard`, () => {
    const { props, selected } = grid({ hasPermission: false });
    const cell = action(props);
    const rendered = cell.type(cell.props);
    assert.equal(rendered.type, 'button');
    assert.equal(rendered.props.disabled, false);
    rendered.props.onClick();
    for (const key of ['Enter', ' ']) props.onCellKeyDown({ colDef: { colId: 'select' }, event: new KeyboardEvent(key), data: props.rowData[0] });
    assert.equal(selected.length, 3);
    assert.ok(selected.every(selection => selection.action === 'grant' && selection.target.staffId === person.staffId));
  });
  test(`${kind}: missing permission status never enables grants`, () => {
    const { props, selected } = grid({ hasPermission: undefined });
    assert.doesNotMatch(renderToStaticMarkup(action(props)), /<button/);
    props.onCellKeyDown({ colDef: { colId: 'select' }, event: new KeyboardEvent('Enter'), data: props.rowData[0] });
    assert.deepEqual(selected, []);
  });
  test(`${kind}: a new permission version hides stale search results until reloaded`, () => {
    const { props } = grid({ hasPermission: false, stale: true });
    assert.deepEqual(props.rowData, []);
    assert.equal(props.loading, true);
  });
  if (kind === 'usage') test('general-use series show effective access without offering a redundant individual grant', () => {
    const { props, selected } = grid({ hasPermission: false, globalUsage: true });
    const html = renderToStaticMarkup(action(props));
    assert.match(html, /ใช้ได้ทั่วไป/);
    assert.doesNotMatch(html, /<button/);
    props.onCellKeyDown({ colDef: { colId: 'select' }, event: new KeyboardEvent('Enter'), data: props.rowData[0] });
    assert.deepEqual(selected, []);
  });
}
