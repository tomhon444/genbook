import { deserialize, serialize } from 'node:v8';

// One process, no await between authorization and publication. V8 preserves
// Buffer, Map and Set while isolating even in-place edits to PDF bytes.
export function mutate({ state }, apply) {
  try {
    const draft = deserialize(serialize(state));
    const response = apply(draft);
    if (!(response instanceof Response)) throw new TypeError('Expected synchronous Response');
    if (response.ok) {
      for (const key of Object.keys(state)) if (!Object.hasOwn(draft, key)) delete state[key];
      Object.assign(state, draft);
    }
    return response;
  } catch (error) {
    if (error instanceof Response && !error.ok) return error;
    return Response.json({ message: 'บันทึกข้อมูลไม่สำเร็จ' }, { status: 503 });
  }
}
