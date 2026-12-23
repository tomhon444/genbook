import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = await readFile(new URL('../../app/login/login-form.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
} });
const loaded = { exports: {} };
new Function('require', 'exports', outputText)(require, loaded.exports);

test('an unavailable identity service does not expose a sign-in form or dev instructions', () => {
  const html = renderToStaticMarkup(createElement(loaded.exports.LoginForm, { enabled: false }));
  assert.match(html, /ระบบเข้าสู่ระบบไม่พร้อมใช้งาน/);
  assert.doesNotMatch(html, /<form|สภาพแวดล้อมทดสอบ/);
});
