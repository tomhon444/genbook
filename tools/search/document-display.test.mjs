import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../app/workspace/documents/document-page.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
});
const jsx = (type, props) => ({ type, props });

function fields(overrides = {}) {
  const document = {
    id: '42', ownerId: 'SELF', ownerName: 'ชื่อจริง', ownerDepartmentName: '999', ownerDepartmentId: '999',
    signer: 'position:42', signerName: 'คณบดี', issuedAt: '2026-01-01T12:00:00+07:00',
    recipientDepartments: [{ id: '204', name: 'ภาควิชา' }, { id: '888', name: '' }], ...overrides,
  };
  const dependencies = {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    react: { useState: value => [value === null ? document : value, () => {}], useEffect() {} },
    'next/navigation': { useRouter: () => ({}) },
    '@coreui/react': {},
    '@/app/components/breadcrumbs': { Breadcrumbs: 'breadcrumbs' },
    '../audit-trail': {}, '../document-editor': {}, '../pdf-attachment': {}, './document-page.css': {},
  };
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports);
  const values = new Map();
  function visit(node) {
    if (Array.isArray(node)) node.forEach(visit);
    if (node?.props?.label) values.set(node.props.label, node.props.children);
    if (node?.props?.children) visit(node.props.children);
  }
  visit(loaded.exports.DocumentPage({ kind: 'issuance', id: '42', ownerId: 'SELF' }));
  return values;
}

test('book details render the viewer, resolved signer and department names instead of codes', () => {
  const shown = fields();
  assert.equal(shown.get('ผู้ขอเลข'), 'คุณ');
  assert.equal(shown.get('ผู้ลงนาม'), 'คณบดี');
  assert.equal(shown.get('หน่วยงาน ณ วันออก'), 'ไม่พบชื่อหน่วยงาน');
  assert.equal(shown.get('หน่วยงานรับเรื่อง'), 'ภาควิชา, ไม่พบชื่อหน่วยงาน');
});

test('book details distinguish unknown signers from an unspecified signer', () => {
  assert.equal(fields({ signerName: '' }).get('ผู้ลงนาม'), 'ไม่พบชื่อผู้ลงนาม');
  assert.equal(fields({ signer: '', signerName: '' }).get('ผู้ลงนาม'), 'ไม่ระบุ');
});
