import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { localServiceConfig, startLocalService, serviceHealth } from './local-service.mjs';

const secret = 'synthetic-stack-test-secret-32-characters';
const appEnv = { NODE_ENV: 'development', BOOK_DATA_PROVIDER: 'ronaldo', RONALDO_SERVICE_URL: 'http://127.0.0.1:3001', RONALDO_IDENTITY_SECRET: secret, RONALDO_GENBOOKNO_SECRET: secret };

test('stack refuses a missing service branch/build and mismatched credentials before startup', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'genbook-stack-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await assert.rejects(localServiceConfig(root, appEnv), /Genbookno source is missing/);
  await mkdir(path.join(root, 'src/modules/genbookno'), { recursive: true });
  await writeFile(path.join(root, 'src/modules/genbookno/server.ts'), '');
  await assert.rejects(localServiceConfig(root, appEnv), /Genbookno build is missing/);
  await mkdir(path.join(root, 'dist/modules/genbookno'), { recursive: true });
  await writeFile(path.join(root, 'dist/modules/genbookno/server.js'), '');
  const env = `PORT=3001\nIDENTITY_PROVIDER=central\nIDENTITY_API_SECRET=${secret}\nGENBOOKNO_API_SECRET=${secret}\nGENBOOKNO_DATABASE_URL=mysql://synthetic:synthetic@127.0.0.1:3306/genbookno_db\n`;
  await writeFile(path.join(root, '.env'), env);
  await assert.rejects(localServiceConfig(root, { ...appEnv, RONALDO_IDENTITY_SECRET: 'wrong-synthetic-secret-32-characters' }), /does not match/);
  await assert.rejects(localServiceConfig(root, { ...appEnv, RONALDO_SERVICE_URL: 'https://external.example' }), /automatic service startup requires/);
  await assert.rejects(localServiceConfig(root, { ...appEnv, NODE_ENV: 'production' }), /requires development/);
  const config = await localServiceConfig(root, appEnv);
  assert.equal(config.env.IDENTITY_PROVIDER, 'central');
  assert.equal(config.env.IDENTITY_API_SECRET, secret);
  await writeFile(path.join(root, '.env'), env.replace('@127.0.0.1:', '@localhost:'));
  const loopback = await localServiceConfig(root, appEnv);
  assert.equal(loopback.localDatabase, true);
  assert.equal(new URL(loopback.env.GENBOOKNO_DATABASE_URL).hostname, '127.0.0.1');
  await writeFile(path.join(root, '.env'), env.replace(/GENBOOKNO_DATABASE_URL=.*\n/, 'GENBOOKNO_DATABASE_URL=172.31.133.131\nGENBOOKNO_DATABASE_PORT=3306\nGENBOOKNO_DATABASE_USERNAME=synthetic\nGENBOOKNO_DATABASE_PASSWORD="p@ss:word/#"\nGENBOOKNO_DATABASE_NAME=genbookno_db\n'));
  const remote = await localServiceConfig(root, appEnv);
  const db = new URL(remote.env.GENBOOKNO_DATABASE_URL);
  assert.equal(remote.localDatabase, false);
  assert.equal(db.hostname, '172.31.133.131');
  assert.equal(decodeURIComponent(db.password), 'p@ss:word/#');
  assert.equal(db.pathname, '/genbookno_db');
  assert.equal(remote.env.GENBOOKNO_DATABASE_DATABASE, 'genbookno_db');
  await writeFile(path.join(root, '.env'), env.replace('/genbookno_db', '/repair'));
  await assert.rejects(localServiceConfig(root, appEnv), /mysql connection to genbookno_db/);
});

test('health distinguishes CENTRAL outage, book DB outage and a wrong service credential', async t => {
  let body = { api: 'up', db: 'up', central: 'up' }, authStatus = 400;
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.endsWith('/health')) res.end(JSON.stringify(body));
    else { res.statusCode = authStatus; res.end('{}'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const config = { url: `http://127.0.0.1:${server.address().port}`, secret };
  assert.equal(await serviceHealth(config), null);
  body.central = 'degraded';
  assert.match(await serviceHealth(config), /CENTRAL is unavailable/);
  body = { details: { db: 'down' } };
  assert.match(await serviceHealth(config), /book database/);
  body = { api: 'up', db: 'up', central: 'up' }; authStatus = 401;
  assert.match(await serviceHealth(config), /credential/);
});

test('starts a missing service, reuses it without taking ownership, and closes only its own child', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'genbook-stack-child-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const entry = path.join(root, 'service.mjs');
  await writeFile(entry, `import { createServer } from 'node:http';
    createServer((req,res)=>{res.setHeader('content-type','application/json');
      if(req.url.endsWith('/health'))res.end(JSON.stringify({api:'up',db:'up',central:'up'}));
      else {res.statusCode=req.headers.authorization==='Bearer '+process.env.TEST_SECRET?400:401;res.end('{}')}}).listen(Number(process.env.TEST_PORT),'127.0.0.1');`);
  const config = { url: `http://127.0.0.1:${port}`, secret, entry, cwd: root, env: { ...process.env, TEST_PORT: String(port), TEST_SECRET: secret } };
  const owned = await startLocalService(config, { stdio: 'ignore', timeoutMs: 5000 });
  t.after(() => owned.close());
  assert.equal(owned.owned, true);
  const reused = await startLocalService(config);
  assert.equal(reused.owned, false);
  await assert.rejects(startLocalService({ ...config, localDatabase: false }), /database target cannot be verified/);
  await reused.close();
  assert.equal(await serviceHealth(config), null);
  await Promise.all([owned.close(), owned.close()]);
  assert.match(await serviceHealth(config), /unreachable/);
});

test('service process failure is reported instead of proceeding to the web', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'genbook-stack-fail-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const entry = path.join(root, 'service.mjs');
  await writeFile(entry, 'process.exit(1)');
  await assert.rejects(startLocalService({ url: 'http://127.0.0.1:1', secret, entry, cwd: root, env: process.env }, { stdio: 'ignore', timeoutMs: 3000 }), /exited during startup/);
});
