import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleActionCellKey } from '../../app/workspace/admin/action-cell-keyboard.ts';

function fixture() {
  const cell = { focus: () => focused.push('cell'), querySelectorAll: () => [edit, remove] };
  const edit = { focus: () => focused.push('edit'), closest: () => cell };
  const remove = { focus: () => focused.push('remove'), closest: () => cell };
  const focused = [];
  let prevented = 0;
  cell.closest = () => cell;
  return { focused, cell, edit, remove, press(key, target, shiftKey = false) {
    const previous = prevented;
    const handled = handleActionCellKey({ event: { key, target, shiftKey, preventDefault: () => prevented++ } });
    return [handled, prevented !== previous];
  } };
}

test('action cells enter on Enter, traverse both buttons and exit without trapping Tab', () => {
  const grid = fixture();
  assert.deepEqual(grid.press('Enter', grid.cell), [true, true]);
  assert.deepEqual(grid.press('Tab', grid.edit), [true, true]);
  assert.deepEqual(grid.press('Tab', grid.remove, true), [true, true]);
  assert.deepEqual(grid.press('Enter', grid.edit), [true, false]);
  assert.deepEqual(grid.press('Escape', grid.edit), [true, true]);
  assert.deepEqual(grid.press('Tab', grid.cell), [true, true]);
  assert.deepEqual(grid.press('Tab', grid.remove), [false, false]);
  assert.deepEqual(grid.press('Tab', grid.edit, true), [false, false]);
  assert.deepEqual(grid.focused, ['edit', 'remove', 'edit', 'cell', 'edit']);
});

test('empty action cells and events outside a grid leave navigation to the grid', () => {
  const grid = fixture();
  grid.cell.querySelectorAll = () => [];
  assert.deepEqual(grid.press('Enter', grid.cell), [false, false]);
  assert.deepEqual(grid.press('Tab', {}), [false, false]);
  assert.deepEqual(grid.focused, []);
});
