import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';

const source = await readFile(new URL('../../app/workspace/admin/permissions-panel.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
const series = { id: '17', name: 'ชุดเลขทดสอบ', globalUsage: false };
const person = { staffId: 'INTERNAL-1', displayName: 'บุคลากรทดสอบ', departmentName: 'หน่วยงาน' };

function nodes(tree, predicate) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate));
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}

function fixture({ administrator = true, canChangeUsage = true } = {}) {
  const slots = [];
  let cursor = 0;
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
    '@coreui/react': Object.fromEntries(['CButton', 'CFormInput', 'CModal', 'CModalBody', 'CModalFooter', 'CModalHeader', 'CModalTitle'].map(name => [name, name])),
    'ag-grid-community': { AllCommunityModule: {} }, 'ag-grid-react': { AgGridReact: 'grid' },
    '@/lib/grid': { gridLocale: {}, gridTheme: () => ({}) },
    './manager-controls': { default: 'manager-controls' }, './usage-controls': { default: 'usage-controls' },
    './personnel-identity': { default: 'personnel' },
    './permissions-resource': {
      initialFilters: { q: '', page: 1, pageSize: 20 }, Feedback: 'feedback', Pager: 'pager',
      usePermissionResource(url) {
        const response = { pending: false, retry() {} };
        if (url?.startsWith('/api/admin/series?')) return { ...response, data: { series: [series], total: 1 } };
        if (url?.startsWith('/api/admin/members?')) return { ...response, data: { members: [person], total: 1, series } };
        if (url?.startsWith('/api/admin/usage-state?') && !canChangeUsage) return { ...response, error: { status: 403, message: 'denied' } };
        return { ...response, data: url ? { ready: true, version: 3 } : undefined };
      },
    },
  };
  const loaded = { exports: {} };
  class Element {}
  new Function('require', 'module', 'exports', 'document', 'HTMLElement', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports, { activeElement: new Element() }, Element);
  function render() { cursor = 0; return loaded.exports.default({ administrator }); }
  function click(label) {
    const button = nodes(render(), node => node.type === 'CButton' && node.props.children === label)[0];
    assert.ok(button, `Missing button ${label}`);
    assert.ok(!button.props.disabled, `${label} unexpectedly disabled`);
    button.props.onClick();
  }
  function open() {
    const grid = nodes(render(), node => node.type === 'grid')[0];
    const column = grid.props.columnDefs.find(column => column.field === 'name');
    column.cellRenderer({ data: series }).props.onClick();
  }
  return { render, click, open };
}

test('opening a series puts members in one modal and groups actions to the right of role selectors', () => {
  const f = fixture();
  assert.equal(nodes(f.render(), node => node.type === 'CModal').length, 0);
  f.open();
  const tree = f.render();
  const modal = nodes(tree, node => node.type === 'CModal');
  assert.equal(modal.length, 1);
  const toolbar = nodes(modal[0], node => node.props?.className === 'permissions-toolbar')[0];
  const groups = React.Children.toArray(toolbar.props.children);
  assert.equal(groups[0].props.className, 'permissions-tabs');
  assert.equal(groups[1].props.className, 'permissions-actions');
  const grid = nodes(modal[0], node => node.type === 'grid')[0];
  assert.deepEqual(grid.props.columnDefs.map(column => column.field), ['displayName']);
  const identity = grid.props.columnDefs[0].cellRenderer({ data: person });
  assert.equal(identity.type, 'personnel');
  assert.equal(grid.props.rowHeight, 64);
  assert.equal(grid.props.defaultColDef.autoHeight, false);
});

test('grant confirmation stays in the same modal and pending saves block header and Escape dismissal', () => {
  const f = fixture(); f.open(); f.click('มอบสิทธิ์');
  let controls = nodes(f.render(), node => node.type === 'manager-controls')[0];
  assert.equal(controls.props.selection, null);
  controls.props.onSelect({ target: person, action: 'grant' });
  controls = nodes(f.render(), node => node.type === 'manager-controls')[0];
  controls.props.onBusyChange(true);
  let tree = f.render();
  const close = nodes(tree, node => node.props?.['aria-label'] === 'ปิดหน้าต่าง')[0];
  assert.equal(close.props.disabled, true);
  close.props.onClick();
  nodes(tree, node => node.type === 'CModal')[0].props.onKeyDown({ key: 'Escape', stopPropagation() {} });
  assert.equal(nodes(f.render(), node => node.type === 'manager-controls')[0].props.selection.action, 'grant');
  controls.props.onBusyChange(false);
  tree = f.render();
  nodes(tree, node => node.type === 'CModal')[0].props.onKeyDown({ key: 'Escape', stopPropagation() {} });
  assert.equal(nodes(f.render(), node => node.type === 'manager-controls')[0].props.selection, null);
  f.click('กลับไปรายชื่อ');
  assert.equal(nodes(f.render(), node => node.type === 'CModal').length, 1);
  f.click('ปิด');
  assert.equal(nodes(f.render(), node => node.type === 'CModal').length, 0);
});

test('revoke picker only uses current members and usage actions require series-manager authority', () => {
  const f = fixture(); f.open(); f.click('ถอนสิทธิ์');
  const grid = nodes(nodes(f.render(), node => node.type === 'CModal')[0], node => node.type === 'grid')[0];
  assert.deepEqual(grid.props.rowData, [person]);
  grid.props.columnDefs.find(column => column.colId === 'actions').cellRenderer({ data: person }).props.onClick();
  assert.deepEqual(nodes(f.render(), node => node.type === 'manager-controls')[0].props.selection, { target: person, action: 'revoke' });
  const readOnly = fixture({ administrator: true, canChangeUsage: false });
  readOnly.open(); readOnly.click('ผู้ใช้เลข');
  const actions = nodes(readOnly.render(), node => node.type === 'CButton' && ['มอบสิทธิ์', 'ถอนสิทธิ์'].includes(node.props.children));
  assert.equal(actions.length, 2);
  assert.ok(actions.every(node => node.props.disabled));
  assert.equal(nodes(readOnly.render(), node => node.type === 'usage-controls').length, 0);
});
