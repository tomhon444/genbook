import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../app/workspace/search-state.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const loaded = { exports: {} };
new Function('module', 'exports', outputText)(loaded, loaded.exports);
const { emptySearch, readSearchState, searchStateUrl, scopePrefix } = loaded.exports;

test('faculty links restore their own filters, ordering and pagination', () => {
  const params = new URLSearchParams('tab=faculty&f_q=meeting&f_year=2569&f_type=notice&f_from=2026-01-01&f_to=2026-12-31&f_requester=STAFF-A&f_page=3&f_pageSize=50&f_sort=number&f_direction=asc&m_q=personal&d_page=2');
  const state = readSearchState(params, scopePrefix.faculty);
  assert.deepEqual(state, {
    filters: { q: 'meeting', year: '2569', type: 'notice', from: '2026-01-01', to: '2026-12-31', requester: 'STAFF-A' },
    page: 3, pageSize: 50, ordering: { sort: 'number', direction: 'asc' },
  });
  assert.equal(readSearchState(params, scopePrefix.mine).filters.q, 'personal');
  assert.equal(readSearchState(params, scopePrefix.department).page, 2);
});

test('updating the faculty search preserves both other tabs and the active tab', () => {
  const base = new URLSearchParams('tab=faculty&m_q=personal&m_page=2&d_q=department&d_year=2568&f_q=old&f_page=8');
  const state = { filters: { ...emptySearch, q: 'new', year: '2569' }, page: 2, pageSize: 100, ordering: { sort: 'subject', direction: 'asc' } };
  const url = new URL(searchStateUrl(state, scopePrefix.faculty, base), 'https://example.test');
  assert.deepEqual(readSearchState(url.searchParams, scopePrefix.faculty), state);
  assert.equal(url.searchParams.get('tab'), 'faculty');
  for (const key of ['m_q', 'm_page', 'd_q', 'd_year']) assert.equal(url.searchParams.get(key), base.get(key));
});

test('clearing the faculty search leaves the department and personal filters intact', () => {
  const base = new URLSearchParams('tab=faculty&m_q=personal&d_page=2&f_q=old&f_year=2569&f_page=4');
  const defaults = readSearchState(new URLSearchParams(), scopePrefix.faculty);
  const url = new URL(searchStateUrl(defaults, scopePrefix.faculty, base), 'https://example.test');
  assert.equal(url.searchParams.toString(), 'tab=faculty&m_q=personal&d_page=2');
  assert.deepEqual(readSearchState(url.searchParams, scopePrefix.faculty), defaults);
});

test('invalid or duplicated faculty pagination and sorting fall back safely', () => {
  const state = readSearchState(new URLSearchParams('f_page=2&f_page=3&f_pageSize=999&f_sort=unknown&f_direction=unknown&f_q=a&f_q=b'), scopePrefix.faculty);
  assert.deepEqual(state, { filters: { ...emptySearch }, page: 1, pageSize: 20, ordering: { sort: 'documentDate', direction: 'desc' } });
});
