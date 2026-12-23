import { fork, spawn } from 'node:child_process';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile, readdir } from 'node:fs/promises';
import { createServer, get } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const host = '127.0.0.1';
const nonce = () => randomBytes(32).toString('hex');
const origin = port => `http://${host}:${port}`;
const timeout = 45000;

function cleanEnv() {
  const env = { NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' };
  for (const key of ['PATH', 'SystemRoot', 'ComSpec', 'TEMP', 'TMP', 'TMPDIR']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  return env;
}

async function serveService() {
  const { createState } = await import('./state.mjs');
  const { dispatch } = await import('./service.mjs');
  const state = createState();
  const server = createServer(async (req, res) => {
    if (req.method !== 'POST' || !/^\/[\w/-]+$/.test(req.url)) return res.writeHead(403).end();
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4 * 1024 * 1024) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      const response = await dispatch(state, new Request(origin(server.address().port) + req.url, {
        method: 'POST', headers: req.headers, body: Buffer.concat(chunks),
      }));
      const bytes = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, Object.fromEntries(response.headers)).end(bytes);
    } catch { res.writeHead(500).end(); }
  });
  await once(server.listen(0, host), 'listening');
  process.env.GENBOOK_DEMO_PORT = String(server.address().port);
  process.send(server.address().port);
  const [port] = await once(process, 'message');
  process.env.GENBOOK_DEMO_WEB_PORT = String(port);
  process.send('ready');
}

async function serveWeb(preferred) {
  const dir = process.cwd();
  if ((await readdir(dir)).some(name => /^\.env/i.test(name))) throw Error('ไม่อนุญาตไฟล์ตั้งค่าภายนอก');
  let handle;
  const server = createServer((req, res) => {
    if (!handle) return res.writeHead(503).end();
    if (req.headers.host !== `${host}:${port}` || (req.headers.origin && req.headers.origin !== origin(port))
      || !req.url.startsWith('/') || req.url.startsWith('//')) return res.writeHead(403).end();
    for (const key of Object.keys(req.headers)) if (key.startsWith('x-forwarded-')) delete req.headers[key];
    return handle(req, res);
  });
  try { await once(server.listen(preferred, host), 'listening'); } catch (error) {
    if (!['EADDRINUSE', 'EACCES'].includes(error.code)) throw error;
    await once(server.listen(0, host), 'listening');
  }
  const port = server.address().port;
  process.env.GENBOOK_DEMO_WEB_PORT = String(port);
  const next = createRequire(join(dir, 'package.json'))('next');
  const app = next({ dir, dev: false, hostname: host, port, webpack: true, httpServer: server });
  await app.prepare();
  handle = app.getRequestHandler();
  process.send(port);
}

// The named pipe serializes simultaneous clicks; no probes or tokens go to a port occupant.
function existing(socketPath, sign) {
  const challenge = nonce();
  return new Promise((resolve, reject) => {
    get({ socketPath, path: '/' + challenge, agent: false, signal: AbortSignal.timeout(timeout) }, res => {
      const port = Number(res.headers['x-demo-port']);
      res.resume();
      if (!Number.isInteger(port) || port <= 0 || port > 65535 || res.headers['x-demo-proof'] !== sign(challenge, port)) {
        return reject(Error('ยืนยันชุดสาธิตที่เปิดอยู่ไม่ได้'));
      }
      resolve({ url: origin(port), close: async () => {}, reused: true });
    }).on('error', reject);
  });
}

export async function start({ root = join(process.env.LOCALAPPDATA, 'GenbookDemo'), port = 34567 } = {}) {
  const key = await readFile(join(root, 'instance.key'), 'utf8');
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error('ชุดสาธิตไม่สมบูรณ์');
  const socketPath = `\\\\.\\pipe\\GenbookDemo-${createHash('sha256').update(key).digest('hex')}`;
  const sign = (challenge, port) => createHmac('sha256', key).update(`${challenge}:${port}`).digest('hex');
  const ready = Promise.withResolvers();
  const lock = createServer(async (req, res) => {
    if (!/^\/[a-f0-9]{64}$/.test(req.url)) return res.writeHead(400).end();
    const bound = await ready.promise;
    if (!bound) return res.writeHead(503).end();
    res.writeHead(200, { 'x-demo-port': bound, 'x-demo-proof': sign(req.url.slice(1), bound) }).end();
  });
  try { await once(lock.listen(socketPath), 'listening'); } catch (error) {
    if (error.code === 'EADDRINUSE') return existing(socketPath, sign);
    throw error;
  }
  const children = [];
  const failed = Promise.withResolvers();
  const stopped = Promise.withResolvers();
  let closing;
  function close() {
    return closing ??= (async () => {
      ready.resolve(null);
      await Promise.all(children.map(async child => {
        if (child.exitCode !== null || child.signalCode || !child.pid) return;
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }));
      lock.closeAllConnections();
      await new Promise(resolve => lock.close(resolve));
      stopped.resolve();
    })();
  }
  const env = { ...cleanEnv(), GENBOOK_DEMO_SECRET: nonce(),
    NODE_OPTIONS: `--require=${JSON.stringify(join(root, 'offline.cjs').replaceAll('\\', '/'))}` };
  function worker(role, cwd) {
    const child = fork(join(root, 'launch.mjs'), [role, String(port)], { cwd, env, execArgv: [], windowsHide: true });
    children.push(child);
    const fail = () => {
      if (closing) return;
      failed.reject(Error(`โปรเซส ${role} หยุดทำงาน`));
      void close();
    };
    child.once('error', fail).once('exit', fail);
    return child;
  }
  const timer = setTimeout(() => failed.reject(Error('หมดเวลารอระบบสาธิต')), timeout);
  async function boot() {
    const service = worker('service', root);
    const [api] = await once(service, 'message');
    env.GENBOOK_DEMO_PORT = String(api);
    const web = worker('web', join(root, 'web'));
    const [bound] = await once(web, 'message');
    service.send(bound);
    await once(service, 'message');
    const url = origin(bound);
    const opts = { redirect: 'error', signal: AbortSignal.timeout(10000) };
    const page = await fetch(url + '/login', opts);
    if (!page.ok || !(await page.text()).includes('id="account"')) throw Error('หน้าเข้าสู่ระบบยังไม่พร้อม');
    const check = await fetch(url + '/api/auth/login', { ...opts, method: 'POST',
      headers: { origin: url, 'content-type': 'application/json' }, body: '{"account":""}' });
    if (check.status !== 400) throw Error('บริการสาธิตยังไม่พร้อม');
    ready.resolve(bound);
    return { url, close, stopped: stopped.promise, reused: false };
  }
  try { return await Promise.race([boot(), failed.promise]); }
  catch (error) { await close(); throw error; }
  finally { clearTimeout(timer); }
}

async function main() {
  const demo = await start({ root: import.meta.dirname });
  console.log(`READY ${demo.url}`);
  if (!process.argv.includes('--no-open')) {
    const opener = spawn(process.env.ComSpec, ['/d', '/c', 'start', '""', demo.url + '/login'],
      { env: cleanEnv(), windowsHide: true, stdio: 'ignore' });
    opener.on('error', () => console.error('กรุณาเปิดลิงก์ข้างต้นในเบราว์เซอร์'));
  }
  if (demo.reused) return;
  console.log('กด Enter หรือปิดหน้าต่างนี้เพื่อหยุดระบบและล้างข้อมูลสาธิต');
  process.once('SIGINT', demo.close);
  process.once('SIGTERM', demo.close);
  process.stdin.once('data', demo.close);
  await demo.stopped;
  process.stdin.pause();
}

if (import.meta.main) {
  if (process.send && ['service', 'web'].includes(process.argv[2])) {
    // Windows console close may terminate the launcher without running JS cleanup.
    process.once('disconnect', () => process.exit(0));
    if (process.argv[2] === 'service') await serveService();
    else await serveWeb(Number(process.argv[3]));
  } else {
    try { await main(); } catch (error) {
      console.error('เปิดระบบสาธิตไม่ได้ โปรดตรวจสอบชุดติดตั้งและลองใหม่', error.message);
      process.exitCode = 1;
    }
  }
}
