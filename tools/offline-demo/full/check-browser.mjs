import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {checkAdmin} from './qa-admin.mjs';
import {checkBooks} from './qa-books.mjs';

// Only run against a disposable demo instance: this resets the synthetic dataset.
const {chromium} = await import(pathToFileURL(process.env.GENBOOK_DEMO_PLAYWRIGHT));
const origin = new URL(process.argv[2]).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const suites = {books: ['owner',checkBooks], admin: ['admin',checkAdmin]};
const selected = process.argv[3] ? [process.argv[3]] : Object.keys(suites);
const browser = await chromium.launch({channel:'chrome'});
const failed = [];
try {
  for (const suite of selected) {
    const [role, check] = suites[suite];
    const context = await browser.newContext({baseURL:origin,serviceWorkers:'block',viewport:{width:1600,height:950}});
    const blocked = [], errors = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin || url.protocol === 'data:') return route.continue();
      blocked.push(url.origin);
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', response => {
      if(response.status() >= 400) console.log(response.status(),new URL(response.url()).pathname);
    });
    const login = async account => {
      if (!await page.locator('#account').isVisible()) {
        await page.goto('/workspace');
        await page.getByRole('button',{name:'ออกจากระบบ'}).click();
      }
      await page.locator('#account').selectOption(account);
      await page.locator('form button[type=submit]').click();
      await page.waitForURL(origin+'/workspace');
      await page.getByText('สาธิตออฟไลน์',{exact:false}).first().waitFor();
    };
    const reset = async () => {
      await page.goto('/workspace');
      page.once('dialog', d => d.accept());
      await page.getByRole('button',{name:'เริ่มสาธิตใหม่'}).click();
      await page.locator('#account').waitFor();
    };
    try {
      await page.goto('/login');
      await page.locator('#account').waitFor();
      await login(role);
      await reset();
      await login(role);
      await check(page,{login,reset});
      await reset();
      assert.deepEqual(errors,[]);
      assert.deepEqual(blocked,[]);
      console.log(suite,'passed without external requests');
    } catch(error) {
      failed.push(suite);
      console.error(suite, error.stack, blocked, errors, (await page.locator('body').innerText()).slice(-900));
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
assert.deepEqual(failed,[]);
