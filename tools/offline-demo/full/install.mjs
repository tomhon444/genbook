import { randomBytes } from 'node:crypto';
import { lstat, mkdir, readdir, rm, writeFile, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { prepare } from './pack.mjs';

const runtime = ['launch.mjs', 'README.md', 'service.mjs', 'state.mjs', 'seed.mjs', 'read.mjs',
  'admin.mjs', 'permissions.mjs', 'configuration.mjs'];
const domain = ['issue.mjs', 'mutation.mjs', 'document.mjs'];

// Preload before Next, including build workers and the PDF validator. No host resolution.
const guard = `const net = require('node:net');
const connect = net.Socket.prototype.connect;
function deny() {
  require('node:fs').appendFileSync(require('node:path').join(__dirname, 'blocked.log'), 'blocked\\n');
  throw Error('Offline demo: blocked network request');
}
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : net._normalizeArgs(args)[0];
  if (options.path || options.host !== '127.0.0.1') deny();
  return connect.apply(this, args);
};
require('node:dgram').createSocket = deny;
`;

export async function install({ root = join(process.env.LOCALAPPDATA, 'GenbookDemo'),
  desktop = join(process.env.USERPROFILE, 'Desktop') } = {}) {
  root = resolve(root);
  const batch = join(desktop, 'เปิดระบบสาธิต.bat');
  if ((await readdir(desktop)).includes('เปิดระบบสาธิต.bat')) throw Error('ไฟล์เปิดระบบมีอยู่แล้ว');
  await mkdir(root); // Exclusive: never merge into or remove an existing installation.
  try {
    for (const name of [...runtime, ...domain]) {
      const path = join(import.meta.dirname, name);
      if (!(await lstat(path)).isFile()) throw Error(`Expected regular file: ${name}`);
      await copyFile(path, join(root, name));
    }
    const preload = join(root, 'offline.cjs');
    await writeFile(preload, guard);
    await writeFile(join(root, 'instance.key'), randomBytes(32).toString('hex'));
    const web = join(root, 'web');
    await mkdir(web);
    await prepare(web, process.env.GENBOOK_DEMO_SOURCE, preload);
    if ((await readdir(root)).includes('blocked.log')) throw Error('พบการเชื่อมต่อภายนอกระหว่างเตรียมระบบ');
    const quote = path => `"${path.replaceAll('%', '%%')}"`;
    const lines = ['@echo off', 'setlocal DisableDelayedExpansion', 'chcp 65001 >nul',
      'set "NODE_OPTIONS="', 'set "NODE_PATH="', 'set "NODE_COMPILE_CACHE="',
      'set "QA="', 'if "%~1"=="--no-open" set "QA=--no-open"',
      `${quote(process.execPath)} ${quote(join(root, 'launch.mjs'))} %QA%`,
      'if errorlevel 1 (', '  echo เริ่มระบบไม่ได้ ตรวจสอบ Node.js และโฟลเดอร์ GenbookDemo แล้วลองใหม่',
      '  if not defined QA pause', '  exit /b 1', ')', 'exit /b 0', ''];
    await writeFile(batch, lines.join('\r\n'), { flag: 'wx' });
    return { root, batch };
  } catch (error) {
    await rm(root, { recursive: true, force: true, maxRetries: 4 });
    throw error;
  }
}

if (import.meta.main) console.log(await install());
