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
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports);
  return loaded.exports;
}

function hookStore() {
  const slots = [];
  let cursor = 0;
  return {
    reset() { cursor = 0; },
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
  };
}

function find(tree, predicate) {
  if (!tree || typeof tree !== 'object') return null;
  if (Array.isArray(tree)) {
    for (const child of tree) { const result = find(child, predicate); if (result) return result; }
    return null;
  }
  return predicate(tree) ? tree : find(tree.props?.children, predicate);
}

const imageModule = { default: props => { const imageProps = { ...props }; delete imageProps.unoptimized; return React.createElement('img', imageProps); } };
const identity = await load('../../app/workspace/admin/personnel-identity.tsx', {
  react: React, 'react/jsx-runtime': jsxRuntime, 'next/image': imageModule,
});
const target = { staffId: 'INTERNAL-STAFF-SECRET', uniStaffId: 'UNIVERSITY-73', displayName: 'ผู้ทดสอบ <script>', departmentName: 'หน่วยงาน <script>' };

async function fixture(kind, fetchResult, action = 'grant') {
  const parentHooks = hookStore();
  const confirmationHooks = hookStore();
  let activeHooks = parentHooks;
  const calls = [], busy = [], selected = [], successes = [], denied = [];
  let changed = 0;
  const core = { CButton: 'button', CFormInput: 'input', CModalBody: 'section', CModalFooter: 'footer' };
  const controls = await load(`../../app/workspace/admin/${kind}-controls.tsx`, {
    react: { useState: initial => activeHooks.useState(initial), useRef: initial => activeHooks.useRef(initial), useEffect() {}, useMemo: fn => fn() },
    'react/jsx-runtime': jsxRuntime, '@coreui/react': core,
    'ag-grid-community': { AllCommunityModule: {} }, 'ag-grid-react': { AgGridReact: 'grid' },
    '@/lib/grid': { gridLocale: {}, gridTheme: () => ({}) },
    '@/lib/genbookno/permissions': { canGrantStaff: () => true },
    './staff-grant-button': { default: () => null }, './personnel-identity': identity,
  });
  const props = {
    series: { id: 'SERIES-7', name: 'ชุดเลขทดสอบ', globalUsage: false }, state: { ready: true, version: 4 }, pending: false,
    selection: { target, action }, onSelect: value => selected.push(value), onChanged() { changed++; },
    onDenied: value => denied.push(value), onSuccess: value => successes.push(value), onBusyChange: value => busy.push(value), retry() {},
  };
  function render() {
    activeHooks = parentHooks; parentHooks.reset();
    const confirmation = controls.default(props);
    assert.equal(typeof confirmation.type, 'function', 'selection directly replaces search with confirmation');
    activeHooks = confirmationHooks; confirmationHooks.reset();
    return confirmation.type(confirmation.props);
  }
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const input = JSON.parse(options.body);
    calls.push({ url, input });
    return fetchResult(calls.length, input);
  };
  return {
    render, props, calls, busy, selected, successes, denied, get changed() { return changed; },
    submit(tree = render()) { return find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); },
    restore() { globalThis.fetch = previousFetch; },
  };
}

for (const kind of ['manager', 'usage']) {
  test(`${kind}: grant and revoke confirmations identify person, series and action without reason or internal staff code`, async () => {
    for (const action of ['grant', 'revoke']) {
      const f = await fixture(kind, () => { throw new Error('No request expected'); }, action);
      try {
        const tree = f.render();
        assert.equal(tree.type, 'form');
        assert.equal(find(tree, node => node.type === 'input' || node.type === 'textarea'), null);
        const html = renderToStaticMarkup(tree);
        assert.match(html, /ผู้ทดสอบ &lt;script&gt;/);
        assert.match(html, /หน่วยงาน &lt;script&gt;/);
        assert.match(html, /SERIES-7/);
        assert.match(html, /ชุดเลขทดสอบ/);
        assert.match(html, action === 'grant' ? /มอบสิทธิ์/ : /ถอนสิทธิ์/);
        assert.match(html, /UNIVERSITY-73\.jpg/);
        assert.doesNotMatch(html, /INTERNAL-STAFF-SECRET|เหตุผล|<textarea|<input|<script>/);
      } finally { f.restore(); }
    }
  });

  test(`${kind}: network-error retry omits reason and replays the original request and permission version`, async () => {
    const f = await fixture(kind, (attempt, input) => {
      if (attempt === 1) throw new Error('Lost response');
      return Response.json({ ...input, changed: true, version: 5, globalUsage: false });
    });
    try {
      await f.submit();
      assert.deepEqual(f.busy, [true, false]);
      assert.equal(f.selected.length, 0);
      assert.equal(f.successes.length, 0);
      assert.ok(find(f.render(), node => node.props?.role === 'alert'));
      f.props.state.version = 99;
      await f.submit();
      assert.equal(f.calls.length, 2);
      assert.deepEqual(f.calls[0], f.calls[1]);
      assert.equal(f.calls[0].url, kind === 'manager' ? '/api/admin/managers' : '/api/admin/usage');
      assert.equal(f.calls[0].input.expectedVersion, 4);
      assert.equal(f.calls[0].input.targetStaffId, target.staffId);
      assert.ok(f.calls[0].input.requestId);
      assert.equal(Object.hasOwn(f.calls[0].input, 'reason'), false);
      assert.deepEqual(f.busy, [true, false, true, false]);
      assert.deepEqual(f.selected, [null]);
      assert.equal(f.successes.length, 1);
      assert.equal(f.changed, 1);
    } finally { f.restore(); }
  });

  test(`${kind}: in-flight submit synchronously locks parent closing and rejects duplicate submissions`, async () => {
    let complete;
    const f = await fixture(kind, () => new Promise(resolve => { complete = resolve; }));
    try {
      const original = f.render();
      const request = f.submit(original);
      assert.deepEqual(f.busy, [true]);
      await f.submit(original);
      await f.submit();
      assert.equal(f.calls.length, 1);
      const pending = f.render();
      assert.equal(pending.props['aria-busy'], true);
      const cancel = find(pending, node => node.type === 'button' && node.props.type === 'button');
      assert.equal(cancel.props.disabled, true);
      cancel.props.onClick();
      assert.deepEqual(f.selected, []);
      complete(Response.json({ ...f.calls[0].input, changed: true, version: 5, globalUsage: false }));
      await request;
      assert.deepEqual(f.busy, [true, false]);
      assert.deepEqual(f.selected, [null]);
    } finally { f.restore(); }
  });

  test(`${kind}: stale 409 refreshes permissions and prevents resubmission until reopened`, async () => {
    const f = await fixture(kind, () => Response.json({ error: 'stale' }, { status: 409 }), 'revoke');
    try {
      await f.submit();
      assert.equal(f.changed, 1);
      f.props.state.version = 5;
      const stale = f.render();
      assert.equal(find(stale, node => node.type === 'button' && node.props.type === 'submit'), null);
      assert.ok(find(stale, node => node.props?.role === 'alert'));
      await f.submit(stale);
      assert.equal(f.calls.length, 1);
      assert.equal(f.successes.length, 0);
      assert.deepEqual(f.busy, [true, false]);
      find(stale, node => node.type === 'button').props.onClick();
      assert.deepEqual(f.selected, [null]);
    } finally { f.restore(); }
  });
}

test('personnel identity uses encoded university ID for photos and escapes names and departments', () => {
  const html = renderToStaticMarkup(React.createElement(identity.default, { person: { ...target, uniStaffId: 'UNI /73' } }));
  assert.match(html, /photo\/UNI%20%2F73\.jpg/);
  assert.doesNotMatch(html, /INTERNAL-STAFF-SECRET|<script>/);
  assert.match(html, /ผู้ทดสอบ &lt;script&gt;/);
  assert.match(html, /หน่วยงาน &lt;script&gt;/);
});

test('personnel identity missing or overlong university ID uses placeholder without exposing staff code', () => {
  for (const uniStaffId of [undefined, null, '', '  ', 'x'.repeat(129)]) {
    const html = renderToStaticMarkup(React.createElement(identity.default, { person: { ...target, uniStaffId, displayName: '', departmentName: '' } }));
    assert.match(html, /user-placeholder\.svg/);
    assert.match(html, /ไม่พบชื่อบุคลากร/);
    assert.match(html, /ไม่พบข้อมูลหน่วยงาน/);
    assert.doesNotMatch(html, /INTERNAL-STAFF-SECRET|personnel\/v1\/photo/);
  }
});

test('personnel photo failure switches to the placeholder', async () => {
  const hooks = hookStore();
  const loaded = await load('../../app/workspace/admin/personnel-identity.tsx', {
    react: hooks, 'react/jsx-runtime': jsxRuntime, 'next/image': { default: 'image' },
  });
  const tree = loaded.default({ person: target });
  const photo = find(tree, node => typeof node.type === 'function');
  hooks.reset();
  const initial = photo.type(photo.props);
  assert.match(initial.props.src, /UNIVERSITY-73\.jpg$/);
  initial.props.onError();
  hooks.reset();
  assert.equal(photo.type(photo.props).props.src, '/red-wyvern-ui-kit/img/user-placeholder.svg');
});
