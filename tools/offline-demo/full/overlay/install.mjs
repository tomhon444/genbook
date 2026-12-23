import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { accounts, now } from '../state.mjs';

export async function install(target) {
  const add = async (name, data) => {
    const path = join(target, name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data, { flag: 'wx' });
  };
  const edit = async (name, ...changes) => {
    const path = join(target, name);
    let text = await readFile(path, 'utf8');
    for (const [from, to] of changes) {
      const next = text.replace(from, () => to);
      if (next === text) throw new Error(`Offline overlay mismatch: ${name} (${from})`);
      text = next;
    }
    await writeFile(path, text);
  };
  for (const [name, template] of [
    ['lib/auth/server.ts', 'auth.ts'], ['app/api/auth/login/route.ts', 'login.ts'],
    ['app/api/auth/reset/route.ts', 'reset.ts'], ['app/login/login-form.tsx', 'login.tsx'],
    ['app/workspace/demo-banner.tsx', 'banner.tsx'],
  ]) await add(name, await readFile(join(import.meta.dirname, `${template}.in`)));
  const clock = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(now));
  await add('lib/demo.ts', `export const accounts = ${JSON.stringify(accounts)} as const;
export const clock = 'เวลาจำลอง ${clock} น. (กรุงเทพฯ)';
export function notifyTabs() {
  if (!('BroadcastChannel' in window)) return;
  const channel = new BroadcastChannel('genbook-demo');
  channel.postMessage('session-changed');
  channel.close();
}
`);
  await edit('app/login/page.tsx', [/import \{ Icon as CIcon [\s\S]*?import \{ LoginForm/, 'import { getSession } from "@/lib/auth/server";\nimport { LoginForm'],
    [/  const central =[\s\S]*?export default function LoginPage/, '  return <LoginForm />;\n}\n\nexport default function LoginPage'],
    ['พื้นที่ทำงานสำหรับบุคลากรภายในคณะ', 'ระบบสาธิตสำหรับใช้ในเครื่องเท่านั้น']);
  await edit('app/workspace/layout.tsx', ['import { WorkspaceNav }', 'import { DemoBanner } from "./demo-banner";\nimport { WorkspaceNav }'],
    ['</header>', '</header>\n    <DemoBanner />']);
  await edit('app/workspace/profile/page.tsx', ['บัญชีจำลองสำหรับพัฒนา', 'บัญชีสาธิตออฟไลน์'],
    ['การเชื่อมต่อบัญชีบุคลากรคณะจริงอยู่ระหว่างดำเนินการ', 'ไม่มีการเชื่อมต่อกับระบบบุคลากรจริง']);
  await edit('app/workspace/logout-button.tsx', ['import { useEffect', 'import { notifyTabs } from "@/lib/demo";\nimport { useEffect'], ['if (response.ok) {', 'if (response.ok) {\n        notifyTabs();']);
  await edit('app/workspace/issuance/page.tsx', ['const { identity }', 'const { identity, generation }'],
    ['key={`${identity.staffId}', 'generation={generation} key={`${generation}:${identity.staffId}']);
  await edit('app/workspace/issuance-panel.tsx', ['{ ownerId, displayName }: { ownerId:', '{ generation, ownerId, displayName }: { generation: string; ownerId:'],
    ['genbook-issuance-${ownerId}', 'genbook-demo-issuance-${generation}-${ownerId}']);
  await edit('lib/genbookno/client.ts', ["import 'server-only';", `import 'server-only';
import { demoToken } from '@/lib/auth/server';
import { call as transport } from '@/lib/transport';`],
    [/  const response: Response = await Promise.reject.*;/, `  const token = await demoToken();
  if (!token) throw new GenbooknoError(401, 'กรุณาเข้าสู่ระบบอีกครั้ง');
  let response: Response;
  try {
    if (init.type === 'application/pdf' && init.body instanceof Uint8Array) {
      const id = /^books\\/(\\d{1,11})\\/pdf$/.exec(path)?.[1];
      response = await transport('/books/upload-pdf', { token, id, version: Number(init.headers?.['If-Match']), base64: Buffer.from(init.body).toString('base64') });
    } else {
      response = await transport('/' + path, { ...JSON.parse(String(init.body)), token });
    }
  } catch { throw new GenbooknoError(503, 'ติดต่อระบบสาธิตไม่ได้ กรุณาลองใหม่'); }`]);
}
