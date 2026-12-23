// AG Grid initially focuses the cell, not its buttons. Move focus explicitly
// within the action cell and let AG Grid handle Tab at either boundary.
export function handleActionCellKey({ event }: { event: KeyboardEvent }) {
  const target = event.target as HTMLElement | null;
  const cell = target?.closest?.<HTMLElement>('[role="gridcell"]');
  if (!target || !cell) return false;
  const actions = Array.from(cell.querySelectorAll<HTMLElement>('button:not(:disabled)'));
  const index = actions.indexOf(target);
  let next: HTMLElement | undefined;
  if (event.key === 'Escape' && index >= 0) next = cell;
  else if (event.key === 'Enter' || event.key === ' ') {
    if (index >= 0) return true; // Preserve the button's native activation.
    next = actions[0];
  } else if (event.key === 'Tab') {
    next = index < 0 ? (event.shiftKey ? undefined : actions[0]) : actions[index + (event.shiftKey ? -1 : 1)];
  }
  if (!next) return false;
  event.preventDefault();
  next.focus();
  return true;
}
