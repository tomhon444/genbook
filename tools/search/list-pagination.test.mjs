import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const jsx = (type, props) => ({ type, props });
async function load(path, dependencies) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports);
  return loaded.exports;
}
const runtime = { 'react/jsx-runtime': { jsx, jsxs: jsx } };
const { ListPagination } = await load('../../app/components/list-pagination.tsx', {
  ...runtime,
  '@coreui/icons-react': { default: 'icon' },
  '@coreui/icons': { cilChevronLeft: [], cilChevronRight: [] },
  '@/lib/grid': { PAGE_SIZES: [20, 50, 100] },
});
const { Pager } = await load('../../app/workspace/admin/permissions-resource.tsx', {
  ...runtime, react: {}, '@coreui/react': {}, '@/app/components/list-pagination': { ListPagination },
});
function elements(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(elements);
  return [node, ...elements(node.props?.children)];
}
function render(overrides = {}) {
  const pages = [], sizes = [];
  const tree = ListPagination({ total: 240, page: 1, pageSize: 20, count: 20,
    pending: false, label: 'บุคลากร', onPage: value => pages.push(value), onSize: value => sizes.push(value), ...overrides });
  const nodes = elements(tree);
  const buttons = nodes.filter(node => node.type === 'button');
  return { tree, nodes, buttons, numbers: buttons.filter(node => typeof node.props.children === 'number'), pages, sizes };
}

test('first, middle and last pages show active page, neighbours and ellipses', () => {
  for (const [page, expected, gaps] of [[1, [1, 2, 12], 1], [6, [1, 5, 6, 7, 12], 2], [12, [1, 11, 12], 1]]) {
    const view = render({ page });
    assert.deepEqual(view.numbers.map(node => node.props.children), expected);
    assert.equal(view.nodes.filter(node => node.props?.className === 'x-pager-gap').length, gaps);
    const active = view.numbers.filter(node => node.props['aria-current'] === 'page');
    assert.equal(active.length, 1);
    assert.equal(active[0].props.children, page);
    assert.match(active[0].props.className, /is-active/);
    assert.equal(view.buttons[0].props.disabled, page === 1);
    assert.equal(view.buttons.at(-1).props.disabled, page === 12);
  }
});

test('small and empty lists remain on one page without ellipses or navigation', () => {
  for (const total of [0, 1, 20]) {
    const view = render({ total, count: total });
    assert.deepEqual(view.numbers.map(node => node.props.children), [1]);
    assert.equal(view.buttons[0].props.disabled, true);
    assert.equal(view.buttons.at(-1).props.disabled, true);
    assert.equal(view.nodes.filter(node => node.props?.className === 'x-pager-gap').length, 0);
  }
});

test('pending blocks every button and size selector, styling inactive buttons as disabled', () => {
  const view = render({ page: 6, pending: true, showLoading: true });
  for (const button of view.buttons) {
    assert.equal(button.props.disabled, true);
    if (!button.props['aria-current']) assert.match(button.props.className, /is-disabled/);
  }
  assert.equal(view.nodes.find(node => node.type === 'select').props.disabled, true);
  assert.equal(view.nodes.find(node => node.props?.role === 'status').props.children, 'กำลังโหลด…');
});

test('navigation never offers pages beyond the API limit of 10000', () => {
  const view = render({ total: 900000, page: 10000 });
  assert.deepEqual(view.numbers.map(node => node.props.children), [1, 9999, 10000]);
  assert.equal(view.buttons.at(-1).props.disabled, true);
});

test('buttons and page size select send requested values with contextual accessible labels', () => {
  const view = render({ page: 6 });
  view.buttons[0].props.onClick();
  view.numbers.find(node => node.props.children === 12).props.onClick();
  view.buttons.at(-1).props.onClick();
  const select = view.nodes.find(node => node.type === 'select');
  select.props.onChange({ target: { value: '50' } });
  assert.deepEqual(view.pages, [5, 12, 7]);
  assert.deepEqual(view.sizes, [50]);
  assert.equal(select.props['aria-label'], 'จำนวนบุคลากรต่อหน้า');
  assert.equal(view.nodes.find(node => node.type === 'nav').props['aria-label'], 'หน้ารายการบุคลากร');
  assert.equal(view.buttons[0].props['aria-label'], 'บุคลากรหน้าก่อน');
  assert.equal(view.buttons.at(-1).props['aria-label'], 'บุคลากรหน้าถัดไป');
});

test('admin wrapper preserves the search filter and resets to page one when changing page size', () => {
  const changes = [];
  const filters = { q: 'staff', page: 6, pageSize: 20 };
  const tree = Pager({ filters, total: 240, count: 20, pending: false, label: 'บุคลากร', onChange: value => changes.push(value) });
  assert.equal(tree.type, ListPagination);
  tree.props.onPage(12);
  tree.props.onSize(100);
  assert.deepEqual(changes, [{ q: 'staff', page: 12, pageSize: 20 }, { q: 'staff', page: 1, pageSize: 100 }]);
  assert.deepEqual(filters, { q: 'staff', page: 6, pageSize: 20 });
});
