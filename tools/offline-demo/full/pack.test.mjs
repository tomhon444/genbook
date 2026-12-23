import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

const source = process.env.GENBOOK_DEMO_SOURCE || resolve(import.meta.dirname, '../../..');
const text = path => readFile(path, 'utf8');

test('isolated build: empty directory, working tree, only local assets and services', async t => {
  const root = await mkdtemp(join(process.env.GENBOOK_DEMO_TMP || tmpdir(), 'pack-'));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 3 }));
  const target = join(root, 'web');
  await mkdir(target);
  const { prepare } = await import('./pack.mjs');
  await assert.rejects(prepare(root), /empty/);
  // Fail the build if a Node worker tries to open an external TCP connection.
  const guard = join(root, 'guard.cjs');
  await writeFile(guard, `const net = require('node:net');
    require('node:fs').writeFileSync(${JSON.stringify(join(root, 'guard-active'))}, 'active');
    const connect = net.Socket.prototype.connect;
    net.Socket.prototype.connect = function (...args) {
      // node:http passes a pre-normalized [options, callback] tuple.
      const options = Array.isArray(args[0]) ? args[0][0] : net._normalizeArgs(args)[0];
      if (!options.path && !['127.0.0.1', '::1', 'localhost'].includes(options.host)) {
        require('node:fs').appendFileSync(${JSON.stringify(join(root, 'blocked'))}, 'blocked');
        throw Error('network disabled');
      }
      return connect.apply(this, args);
    };`);
  const previous = process.env.NODE_OPTIONS;
  process.env.NODE_OPTIONS = '--not-a-valid-node-option';
  try { await prepare(target, source, guard); } finally {
    if (previous === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = previous;
  }
  assert.equal(await text(join(root, 'guard-active')), 'active');
  assert.ok(!(await readdir(root)).includes('blocked'));
  const read = file => text(join(target, file));
  assert.match(await read('lib/auth/server.ts'), /genbook_demo_session/);
  assert.doesNotMatch(await read('app/login/login-form.tsx'), /password/);
  assert.match(await read('app/workspace/layout.tsx'), /DemoBanner/);
  assert.match(await read('app/api/auth/reset/route.ts'), /confirmed/);
  assert.match(await read('app/workspace/issuance-panel.tsx'), /genbook-demo-issuance-\$\{generation\}/);
  assert.match(await read('tools/pdf/validate.mjs'), /PDFDocument.load/);
  assert.ok((await read('.next/BUILD_ID')).trim());
  assert.equal(await read('app/globals.css'), (await text(join(source, 'app/globals.css'))).replaceAll('\r\n', '\n'));
  const names = await readdir(target, { recursive: true, withFileTypes: true });
  const forbiddenFiles = names.filter(f => /^(?:\.env.*|\.local|\.git|ronaldo\.mjs|credentials.*|cookies.*|.*\.pem)$/i.test(f.name));
  assert.deepEqual(forbiddenFiles, []);
  const photos = await Promise.all(['profile-avatar', 'admin/personnel-identity'].map(f => read(`app/workspace/${f}.tsx`)));
  const externalPhotoUrls = photos.flatMap(s => s.match(/https?:\/\/\S+/g) || []);
  assert.deepEqual(externalPhotoUrls, []);
  for (const photo of photos) assert.match(photo, /user-placeholder\.svg/);
  assert.ok((await read('public/red-wyvern-ui-kit/img/user-placeholder.svg')).includes('<svg'));
  for (const file of ['lib/auth/server.ts', 'lib/genbookno/client.ts']) {
    assert.doesNotMatch(await read(file), /RONALDO_|GENBOOKNO_API_SECRET|ronaldo\.mjs/);
  }
  const headers = JSON.parse(await read('.next/routes-manifest.json')).headers.flatMap(rule => rule.headers);
  const policy = headers.find(h => h.key.toLowerCase() === 'content-security-policy').value;
  assert.match(policy, /connect-src 'self';/);
  assert.doesNotMatch(policy, /https?:|\*/);
  if (process.env.GENBOOK_DEMO_PLAYWRIGHT) {
    const { smoke } = await import('./pack.browser.mjs');
    await smoke(target, guard);
    assert.ok(!(await readdir(root)).includes('blocked'));
  }
});

test('transport accepts only authenticated loopback POST and never follows redirects', async t => {
  const template = await text(join(import.meta.dirname, 'overlay/transport.ts.in'));
  const code = stripTypeScriptTypes(template.replace("import 'server-only';", ''));
  const { call } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  const hits = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    hits.push([req.method, req.url, req.headers.authorization, req.headers.origin, body]);
    if (req.url === '/redirect') res.writeHead(307, { Location: '/second' });
    res.end('ok');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const key = 'a'.repeat(64);
  const port = String(server.address().port);
  const env = process.env;
  process.env = { ...env, GENBOOK_DEMO_PORT: port, GENBOOK_DEMO_WEB_PORT: '34211', GENBOOK_DEMO_SECRET: '' };
  t.after(() => { process.env = env; });
  await assert.rejects(call('/session', {}));
  process.env.GENBOOK_DEMO_SECRET = key;
  for (const path of ['//other', 'https://other', '/..', '/a%2fb', '/a\\b', '/a?b']) {
    await assert.rejects(call(path, {}));
  }
  process.env.GENBOOK_DEMO_PORT = `${port}@other`;
  await assert.rejects(call('/session', {}));
  process.env.GENBOOK_DEMO_PORT = port;
  assert.equal(await (await call('/books/list', { n: 1 })).text(), 'ok');
  await assert.rejects(call('/redirect', {}));
  assert.deepEqual(hits, [
    ['POST', '/books/list', `Bearer ${key}`, 'http://127.0.0.1:34211', '{"n":1}'],
    ['POST', '/redirect', `Bearer ${key}`, 'http://127.0.0.1:34211', '{}'],
  ]);
});
