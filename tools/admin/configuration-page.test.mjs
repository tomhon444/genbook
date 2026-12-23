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
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`);
    return dependencies[name];
  }, result, result.exports);
  return result.exports;
}

for (const entity of ['books', 'series']) {
  async function fixture(access) {
    let checks = 0;
    const page = await load(`../../app/workspace/admin/${entity}/page.tsx`, {
      react: React, 'react/jsx-runtime': jsxRuntime,
      '../admin-nav': { default: 'admin-nav' },
      '../configuration/access': { configurationAccess: () => { checks++; return access(); } },
      '../configuration/configuration-panel': { default: 'configuration-panel' },
      '../permissions.css': {},
    });
    return { page: page.default, get checks() { return checks; } };
  }
  test(`${entity}: session and uncached permission work starts inside the page Suspense boundary`, async () => {
    const f = await fixture(() => new Promise(() => {}));
    const shell = f.page();
    assert.equal(shell.type, React.Suspense);
    assert.equal(f.checks, 0, 'Authorization must not execute above the boundary');
    assert.match(renderToStaticMarkup(shell.props.fallback), /role="status"/);
    assert.ok(React.isValidElement(shell.props.children));
    const pending = shell.props.children.type(shell.props.children.props);
    assert.ok(pending instanceof Promise);
    assert.equal(f.checks, 1);
  });
  test(`${entity}: authorized users receive the matching configuration panel`, async () => {
    const f = await fixture(async () => null);
    const shell = f.page();
    const content = await shell.props.children.type(shell.props.children.props);
    const children = React.Children.toArray(content.props.children);
    assert.equal(children.find(child => child.type === 'configuration-panel')?.props.entity, entity);
    assert.equal(children.find(child => child.type === 'admin-nav')?.props.current, entity);
  });
  test(`${entity}: denied users receive only the access response`, async () => {
    const denied = React.createElement('section', null, 'Permission denied');
    const f = await fixture(async () => denied);
    const shell = f.page();
    assert.equal(await shell.props.children.type(shell.props.children.props), denied);
  });
  test(`${entity}: session-expiry redirects propagate without rendering protected content`, async () => {
    const redirect = new Error('NEXT_REDIRECT: /login?reason=session');
    const f = await fixture(async () => { throw redirect; });
    const shell = f.page();
    await assert.rejects(shell.props.children.type(shell.props.children.props), error => error === redirect);
  });
}
