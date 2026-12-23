import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../app/workspace/search-grid.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
});
const jsx = (type, props) => ({ type, props });
let compact = false;
const dependencies = {
  'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
  react: { useEffect() {}, useMemo: fn => fn(), useRef: value => ({ current: value }), useState: () => [compact, value => { compact = value; }] },
  'ag-grid-react': { AgGridReact: 'grid' },
  'ag-grid-community': { AllCommunityModule: {} },
  '@/lib/grid': { gridTheme: () => ({}), gridLocale: {} },
  '@coreui/icons-react': { default: 'icon' },
  '@coreui/icons': { cilChevronRight: [] },
  './file-status': { FileStatusPill: 'status' },
  './thai-date': { thaiDate: value => value },
};
const loaded = { exports: {} };
new Function('require', 'module', 'exports', 'Element', outputText)(name => {
  assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
  return dependencies[name];
}, loaded, loaded.exports, class Element {});

function grid() {
  const opened = [];
  const tree = loaded.exports.default({ documents: [], pending: false, viewerStaffId: 'SELF',
    ordering: { sort: 'number', direction: 'desc' }, onSort() {}, onOpen: doc => opened.push(doc) });
  return { props: tree.props.children.props, opened };
}

test('restricted department rows show a title placeholder and owner with no detail action', () => {
  const { props } = grid();
  const data = { number: '001', numberYear: 2569, subject: '', ownerId: 'OWNER', ownerName: 'ชื่อ ตัวอย่าง', canRead: false };
  const column = id => props.columnDefs.find(c => c.field === id || c.colId === id);
  assert.equal(column('number').cellRenderer({ data }).type, 'span');
  assert.equal(column('actions').cellRenderer({ data }).type, 'span');
  assert.notEqual(column('subject').valueFormatter({ data, value: '' }), '');
  assert.equal(column('ownerId').field, 'ownerId');
  assert.equal(column('ownerId').valueFormatter({ data, value: data.ownerId }), 'ชื่อ ตัวอย่าง');
  assert.equal(column('ownerId').valueFormatter({ data: { ...data, ownerName: null }, value: data.ownerId }), 'OWNER');
});

test('the viewer sees คุณ instead of their own owner name', () => {
  const { props } = grid();
  const owner = props.columnDefs.find(c => c.field === 'ownerId');
  assert.equal(owner.valueFormatter({ data: { ownerId: 'SELF', ownerName: 'ชื่อ ตัวอย่าง' }, value: 'SELF' }), 'คุณ');
});

test('all six columns share the available width without overflowing the dashboard card', () => {
  const { props } = grid();
  assert.equal(props.columnDefs.length, 6);
  assert.ok(props.columnDefs.every(column => column.flex > 0 && column.minWidth > 0));
  assert.ok(props.columnDefs.reduce((sum, column) => sum + column.minWidth, 0) <= 740);
  assert.equal(props.defaultColDef.resizable, false);
});

test('narrow cards retain the date, owner, status and detail action within two columns', () => {
  grid().props.onGridSizeChanged({ clientWidth: 360 });
  try {
    const { props, opened } = grid();
    const visible = props.columnDefs.filter(column => !column.hide);
    assert.deepEqual(visible.map(column => column.field), ['number', 'subject']);
    const data = { number: '001', numberYear: 2569, documentDate: '2026-01-01', ownerId: 'SELF', subject: 'เรื่องทดสอบ' };
    assert.equal(visible[0].cellRenderer({ data }).props.children[1].props.children, data.documentDate);
    const cells = visible[1].cellRenderer({ data }).props.children;
    assert.equal(cells[1].props.children.join(''), 'เจ้าของ: คุณ');
    assert.equal(cells[2].props.children.type, 'status');
    cells[3].props.children.props.onClick();
    assert.deepEqual(opened, [data]);
    const secret = visible[1].cellRenderer({ data: { ...data, canRead: false } }).props.children;
    assert.notEqual(secret[0].props.children, data.subject);
    assert.equal(secret[3].props.children.type, 'span');
  } finally {
    grid().props.onGridSizeChanged({ clientWidth: 970 });
  }
});

test('row clicks cannot open restricted documents but can open readable documents', () => {
  const { props, opened } = grid();
  props.onRowClicked({ data: { id: 'SECRET', canRead: false } });
  assert.deepEqual(opened, []);
  const readable = { id: 'PUBLIC', canRead: true };
  props.onRowClicked({ data: readable });
  assert.deepEqual(opened, [readable]);
});

test('readable rows retain number links and detail buttons', () => {
  const { props, opened } = grid();
  const data = { number: '002', subject: 'Readable', canRead: true };
  for (const id of ['number', 'actions']) {
    const column = props.columnDefs.find(c => c.field === id || c.colId === id);
    const button = column.cellRenderer({ data });
    assert.equal(button.type, 'button');
    if (id === 'actions') assert.match(button.props.className, /\bbtn-outline-primary\b/);
    button.props.onClick();
  }
  assert.deepEqual(opened, [data, data]);
});
