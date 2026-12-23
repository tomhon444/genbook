// Optional production-build smoke test using an already installed playwright-core and Chrome.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { createState } from './state.mjs';
import { dispatch } from './service.mjs';

export async function smoke(target, guard) {
  const { chromium } = await import(pathToFileURL(process.env.GENBOOK_DEMO_PLAYWRIGHT));
  const state = createState();
  const host = '127.0.0.1';
  const service = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const response = await dispatch(state, new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method, headers: req.headers, body: Buffer.concat(chunks),
    }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  const free = createServer();
  await once(free.listen(0, host), 'listening');
  const port = String(free.address().port);
  const origin = `http://${host}:${port}`;
  await once(service.listen(0, host), 'listening');
  await once(free.close(), 'close');
  const demo = { GENBOOK_DEMO_SECRET: randomBytes(32).toString('hex'), GENBOOK_DEMO_WEB_PORT: port,
    GENBOOK_DEMO_PORT: String(service.address().port) };
  const previous = process.env;
  process.env = { ...previous, ...demo };
  let browser, web;
  try {
    const env = { ...demo, NEXT_TELEMETRY_DISABLED: '1', NODE_ENV: 'production',
      NODE_OPTIONS: `--require=${JSON.stringify(guard.replaceAll('\\', '/'))}` };
    for (const key of ['PATH', 'SystemRoot', 'ComSpec', 'TEMP', 'TMP', 'TMPDIR']) if (previous[key]) env[key] = previous[key];
    web = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', host, '-p', port], { cwd: target, env, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Next startup timeout')), 30000);
      web.once('exit', () => { clearTimeout(timer); reject(Error('Next exited')); });
      web.stdout.on('data', chunk => {
        if (chunk.toString().includes('Ready')) { clearTimeout(timer); resolve(); }
      });
    });
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const blocked = [];
    await page.context().route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      blocked.push(route.request().url());
      return route.abort();
    });
    await page.goto(origin + '/login');
    const login = async account => {
      await page.waitForFunction(() => Object.keys(document.querySelector('form') ?? {}).some(k => k.startsWith('__reactProps')));
      await page.locator('#account').selectOption(account);
      const [result] = await Promise.all([page.waitForResponse(origin + '/api/auth/login'), page.locator('form button[type=submit]').click()]);
      assert.equal(result.status(), 200);
      await page.waitForURL(origin + '/workspace');
      await page.locator('aside button').filter({ hasText: 'เริ่มสาธิตใหม่' }).waitFor();
      assert.equal((await (await page.request.get(origin + '/api/me')).json()).identity.staffId, account);
      assert.equal((await (await page.request.get(origin + '/api/admin/access')).json()).administrator, account === 'admin');
      // The intermediate dashboard has unsupported read operations and a modal.
      const profile = await page.locator('aside a[href="/workspace/profile"]').getAttribute('href');
      await page.goto(origin + profile);
      await page.locator('.identity-details').getByText(account, { exact: true }).waitFor();
    };
    await login('owner');
    state.retries.set('probe', 1);
    await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
    await login('admin');
    const other = await context.newPage();
    await Promise.all([other.waitForResponse(origin + '/api/admin/access'), other.goto(origin + '/workspace/profile')]);
    const reset = page.getByRole('button', { name: 'เริ่มสาธิตใหม่' });
    page.once('dialog', dialog => dialog.dismiss());
    await reset.click();
    assert.equal(state.retries.get('probe'), 1);
    assert.equal((await page.request.get(origin + '/api/me')).status(), 200);
    page.once('dialog', dialog => dialog.accept());
    await reset.click();
    await Promise.all([page, other].map(tab => tab.locator('#account').waitFor()));
    assert.equal((await page.request.get(origin + '/api/me')).status(), 401);
    assert.equal(state.retries.size, 0);
    assert.deepEqual(blocked, []);
    console.log('Chrome: profile, logout, switch, cancel, confirmed reset across two tabs passed');
  } finally {
    process.env = previous;
    web?.kill();
    service.close();
    await browser?.close();
  }
}
