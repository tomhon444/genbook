import { spawn, execFile } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'node:net';

const fail = message => new Error(`Local stack: ${message}`);
const safeUrl = value => { try { return new URL(value); } catch { throw fail('invalid private connection URL; check environment files'); } };

export async function assertWebPortAvailable() {
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(fail('web port 3000 is occupied or unavailable. Stop the previous web terminal before running dev:stack.')));
    probe.listen(3000, '127.0.0.1', () => probe.close(resolve));
  });
}

// Use the service's own configuration. Never manufacture CENTRAL credentials
// or inherit the web app's database selection into the service.
export async function localServiceConfig(serviceRoot, appEnv) {
  if (appEnv.NODE_ENV === 'production' || appEnv.BOOK_DATA_PROVIDER !== 'ronaldo') throw fail('requires development with BOOK_DATA_PROVIDER=ronaldo');
  const url = safeUrl(appEnv.RONALDO_SERVICE_URL);
  if (url.origin !== appEnv.RONALDO_SERVICE_URL || url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.port !== '3001') throw fail('automatic service startup requires http://127.0.0.1:3001');
  await access(path.join(serviceRoot, 'src/modules/genbookno/server.ts'))
    .catch(() => { throw fail('Genbookno source is missing in ronaldo-service. Use the branch containing the Genbookno module (see docs/specs/local-stack.md).'); });
  const entry = path.join(serviceRoot, 'dist/modules/genbookno/server.js');
  await access(entry).catch(() => { throw fail('Genbookno build is missing. Build the matching ronaldo-service source first (see docs/specs/local-stack.md).'); });
  const serviceEnv = parseEnv(await readFile(path.join(serviceRoot, '.env'), 'utf8'));
  if (serviceEnv.IDENTITY_PROVIDER !== 'central' || serviceEnv.PORT !== '3001') throw fail('service .env must use IDENTITY_PROVIDER=central and PORT=3001');
  for (const [appKey, serviceKey] of [['RONALDO_IDENTITY_SECRET', 'IDENTITY_API_SECRET'], ['RONALDO_GENBOOKNO_SECRET', 'GENBOOKNO_API_SECRET']]) {
    if (!appEnv[appKey] || appEnv[appKey].length < 32 || appEnv[appKey] !== serviceEnv[serviceKey]) throw fail(`${appKey} does not match service ${serviceKey}; check private environment files`);
  }
  const raw = serviceEnv.GENBOOKNO_DATABASE_URL ?? '';
  const db = safeUrl(raw.startsWith('mysql://') ? raw : `mysql://${raw}`);
  const part = name => serviceEnv[`GENBOOKNO_DATABASE_${name}`];
  if (part('PORT')) db.port = part('PORT');
  if (part('USERNAME')) db.username = encodeURIComponent(part('USERNAME'));
  if (part('PASSWORD') !== undefined) db.password = encodeURIComponent(part('PASSWORD'));
  const databaseName = part('DATABASE') || part('NAME');
  if (databaseName) db.pathname = `/${encodeURIComponent(databaseName)}`;
  if (db.protocol !== 'mysql:' || !db.hostname || db.pathname.toLowerCase() !== '/genbookno_db' || db.hash) throw fail('service must use a mysql connection to genbookno_db');
  // The managed local MySQL listener binds IPv4 only; localhost can resolve to ::1.
  if (db.hostname === 'localhost') db.hostname = '127.0.0.1';
  serviceEnv.GENBOOKNO_DATABASE_URL = db.toString();
  if (databaseName) serviceEnv.GENBOOKNO_DATABASE_DATABASE = databaseName;
  const localDatabase = ['127.0.0.1', 'localhost', '[::1]'].includes(db.hostname);
  const childEnv = { ...process.env };
  for (const key of Object.keys(childEnv)) if (key.endsWith('_DATABASE_URL') || key.startsWith('GENBOOKNO_DATABASE_') || key.startsWith('IDENTITY_') || key.startsWith('LEGACY_')) delete childEnv[key];
  return { url: url.origin, secret: appEnv.RONALDO_IDENTITY_SECRET, entry, cwd: serviceRoot, localDatabase,
    env: { ...childEnv, ...serviceEnv, NODE_ENV: 'development' } };
}

export async function serviceHealth(config) {
  try {
    const response = await fetch(`${config.url}/api/v1/health`, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    const body = await response.json();
    if (body.db !== 'up') return 'Local book database is unavailable';
    if (body.central !== 'up') return 'CENTRAL is unavailable; connect to the faculty network/VPN';
    if (!response.ok || body.api !== 'up') return 'Ronaldo health check failed';
    // An empty DTO checks the service credential and route without looking up
    // a real person or reserving a login attempt.
    const auth = await fetch(`${config.url}/api/v1/identity/status`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.secret}` }, body: '{}',
    });
    return auth.status === 400 ? null : 'Identity API or service credential is unavailable';
  } catch { return 'Ronaldo service is unreachable on port 3001'; }
}

export async function stopChild(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const finished = new Promise(resolve => child.once('close', resolve));
  if (process.platform === 'win32') {
    // Only the child owned by this runner and its descendants (Next forks a worker).
    await new Promise(resolve => execFile('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 5000 }, error => {
      if (error && child.exitCode === null && child.signalCode === null) child.kill();
      resolve();
    }));
  } else child.kill('SIGTERM');
  let timer;
  try {
    await Promise.race([finished, new Promise((_, reject) => {
      timer = setTimeout(() => reject(fail('could not stop an owned child; keep MySQL running until it is stopped')), 10000);
    })]);
  } finally { clearTimeout(timer); }
}

export async function startLocalService(config, { onExit = () => {}, timeoutMs = 30000, stdio = 'inherit' } = {}) {
  // Reuse only a healthy instance with the expected authenticated contract.
  if (await serviceHealth(config) === null) {
    if (config.localDatabase === false) throw fail('restart the existing service before using a remote database; its database target cannot be verified');
    return { owned: false, close: async () => {} };
  }
  const child = spawn(process.execPath, [config.entry], { cwd: config.cwd, env: config.env, windowsHide: true, stdio });
  let stopped = false, failed = false, ready = false, closing;
  child.once('error', () => { failed = true; });
  child.once('exit', () => { failed = true; if (!stopped && ready) onExit(); });
  const close = () => closing ??= (async () => { stopped = true; await stopChild(child); })();
  const deadline = Date.now() + timeoutMs;
  let problem = 'Ronaldo service did not start';
  while (!failed && Date.now() < deadline) {
    problem = await serviceHealth(config);
    if (failed) break;
    if (problem === null) { ready = true; return { owned: true, close }; }
    await delay(250);
  }
  await close();
  throw fail(failed ? 'Ronaldo exited during startup. Check port 3001 and the service output.' : problem);
}
