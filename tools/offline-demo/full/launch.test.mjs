import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, mkdir, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { install } from './install.mjs';
import { start } from './launch.mjs';

async function login(url) {
  const response = await fetch(url + '/api/auth/login', {
    method: 'POST', headers: { origin: url, 'content-type': 'application/json' }, body: JSON.stringify({ account: 'owner' }),
  });
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie').split(';')[0];
  const me = await (await fetch(url + '/api/me', { headers: { cookie } })).json();
  assert.equal(me.identity.staffId, 'owner');
  const { total } = await (await fetch(url + '/api/search', { headers: { cookie } })).json();
  assert.ok(total > 0);
  return { cookie, generation: me.generation, total };
}

test('launcher collision, authenticated reuse, clean restart and Windows batch entry', async t => {
  const tmp = await mkdtemp(join(process.env.GENBOOK_DEMO_TMP || import.meta.dirname, 'ทดสอบ ชุด-'));
  t.after(() => rm(tmp, { recursive: true, force: true, maxRetries: 5 }));
  const root = join(tmp, 'GenbookDemo');
  const desktop = join(tmp, 'หน้าจอ สาธิต');
  await mkdir(desktop);
  const unrelated = createServer((req, res) => res.end('unrelated'));
  await once(unrelated.listen(0, '127.0.0.1'), 'listening');
  t.after(() => unrelated.close());
  const port = unrelated.address().port;
  unrelated.url = `http://127.0.0.1:${port}`;
  const { batch } = await install({ root, desktop });
  await assert.rejects(install({ root, desktop }), /EEXIST|มีอยู่/);
  const original = process.env.NODE_OPTIONS;
  process.env.NODE_OPTIONS = '--bad-inherited-option';
  let first;
  try { first = await start({ root, port }); } finally {
    if (original === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = original;
  }
  t.after(() => first.close());
  assert.notEqual(first.url, unrelated.url);
  assert.match(first.url, /^http:\/\/127\.0\.0\.1:\d+$/);
  const owner = await login(first.url);
  const second = await start({ root, port });
  assert.equal(second.url, first.url);
  await second.close();
  assert.equal((await fetch(first.url + '/api/me', { headers: { cookie: owner.cookie } })).status, 200);
  assert.equal((await fetch(first.url + '/api/me', { headers: { origin: unrelated.url } })).status, 403);
  await first.close();
  await assert.rejects(fetch(first.url + '/login'));
  const fresh = await start({ root, port });
  t.after(() => fresh.close());
  assert.equal((await fetch(fresh.url + '/api/me', { headers: { cookie: owner.cookie } })).status, 401);
  const restarted = await login(fresh.url);
  assert.notEqual(restarted.generation, owner.generation);
  restarted.extraBooks = restarted.total - owner.total;
  assert.equal(restarted.extraBooks, 0);
  await fresh.close();
  assert.equal(await (await fetch(unrelated.url)).text(), 'unrelated');

  const cmd = spawn(process.env.ComSpec, ['/d', '/s', '/c', `""${batch}" --no-open"`], {
    cwd: desktop, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true, windowsVerbatimArguments: true,
  });
  t.after(() => { if (cmd.exitCode === null) cmd.kill(); });
  let output = '';
  cmd.stdout.setEncoding('utf8').on('data', data => { output += data; });
  for (let i = 0; i < 300 && !output.includes('READY ') && cmd.exitCode === null; i++) await delay(100);
  const url = output.match(/READY (http:\/\/127\.0\.0\.1:\d+)/)?.[1];
  assert.ok(url, output);
  assert.equal((await fetch(url + '/login')).status, 200);
  const ended = once(cmd, 'exit', { signal: AbortSignal.timeout(10000) });
  cmd.stdin.end('\r\n');
  assert.equal((await ended)[0], 0);
  await assert.rejects(fetch(url + '/login'));
  assert.match(await readFile(batch, 'utf8'), /launch.mjs/);
  const nonLoopbackRequests = (await readdir(root)).filter(name => name === 'blocked.log');
  assert.deepEqual(nonLoopbackRequests, []);
});
