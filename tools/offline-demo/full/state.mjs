import { randomUUID } from 'node:crypto';
import { seed } from './seed.mjs';
import { initializeAdmin } from './admin.mjs';

export const now = '2026-12-18T10:00:00+07:00';
export const accounts = [
  ['owner', 'เจ้าของหนังสือ'], ['peer', 'เพื่อนร่วมหน่วยงาน'], ['other', 'บุคลากรต่างหน่วยงาน'],
  ['manager', 'ผู้จัดการชุดเลข'], ['admin', 'ผู้ดูแลระบบ'],
];

export function createState() {
  const state = { ...seed(), generation: randomUUID(), sessions: new Map(), retries: new Map() };
  initializeAdmin(state);
  return state;
}

export function reset(state) {
  const fresh = createState();
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, fresh);
}
