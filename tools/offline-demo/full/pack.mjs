import { execFileSync } from 'node:child_process';
import { lstat, mkdir, readFile, readdir, realpath, symlink, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

const overlay = join(import.meta.dirname, 'overlay');
// Exact paths, not globs: untracked screens are intentional; unrelated files are not.
const files = `
app/api/admin/access/route.ts
app/api/admin/appointments/route.ts
app/api/admin/configuration/route.ts
app/api/admin/history/route.ts
app/api/admin/manager-state/route.ts
app/api/admin/managers/route.ts
app/api/admin/members/route.ts
app/api/admin/series/route.ts
app/api/admin/staff/route.ts
app/api/admin/usage-staff/route.ts
app/api/admin/usage-state/route.ts
app/api/admin/usage/route.ts
app/api/auth/logout/route.ts
app/api/backdated/route.ts
app/api/history/route.ts
app/api/issuance/[id]/cancel/route.ts
app/api/issuance/[id]/no-pdf/route.ts
app/api/issuance/[id]/pdf/route.ts
app/api/issuance/[id]/route.ts
app/api/issuance/preview/route.ts
app/api/issuance/route.ts
app/api/me/route.ts
app/api/profile/route.ts
app/api/search/route.ts
app/components/breadcrumbs.tsx
app/components/core-icon.tsx
app/components/list-pagination.tsx
app/components/popup-alert.tsx
app/favicon.ico
app/globals.css
app/layout.tsx
app/login/page.tsx
app/page.tsx
app/workspace/admin/access-levels/administrator-panel.tsx
app/workspace/admin/access-levels/page.tsx
app/workspace/admin/action-cell-keyboard.ts
app/workspace/admin/admin-nav.tsx
app/workspace/admin/books/page.tsx
app/workspace/admin/configuration/access.tsx
app/workspace/admin/configuration/configuration-detail.tsx
app/workspace/admin/configuration/configuration-editor.tsx
app/workspace/admin/configuration/configuration-history.tsx
app/workspace/admin/configuration/configuration-panel.tsx
app/workspace/admin/configuration/department-label.ts
app/workspace/admin/loading.tsx
app/workspace/admin/manager-controls.tsx
app/workspace/admin/page.tsx
app/workspace/admin/permission-history.tsx
app/workspace/admin/permissions-panel.tsx
app/workspace/admin/permissions-resource.tsx
app/workspace/admin/permissions.css
app/workspace/admin/personnel-identity.tsx
app/workspace/admin/series/page.tsx
app/workspace/admin/staff-grant-button.tsx
app/workspace/admin/types/page.tsx
app/workspace/admin/types/type-panel.tsx
app/workspace/admin/usage-controls.tsx
app/workspace/audit-trail.tsx
app/workspace/document-editor.tsx
app/workspace/documents/[kind]/[id]/page.tsx
app/workspace/documents/document-page.css
app/workspace/documents/document-page.tsx
app/workspace/file-status.tsx
app/workspace/historical-detail.tsx
app/workspace/history-panel.tsx
app/workspace/history/page.tsx
app/workspace/home-dashboard.tsx
app/workspace/issuance-panel.tsx
app/workspace/issuance/page.tsx
app/workspace/issue-action.tsx
app/workspace/layout.tsx
app/workspace/loading.tsx
app/workspace/logout-button.tsx
app/workspace/page-heading.tsx
app/workspace/page.tsx
app/workspace/pdf-attachment.tsx
app/workspace/pdf-download.tsx
app/workspace/profile-avatar.tsx
app/workspace/profile/page.tsx
app/workspace/search-filters.tsx
app/workspace/search-grid.tsx
app/workspace/search-loading.tsx
app/workspace/search-pagination.tsx
app/workspace/search-panel.tsx
app/workspace/search-state.ts
app/workspace/search/page.tsx
app/workspace/session.ts
app/workspace/thai-date.ts
app/workspace/workspace-nav.tsx
lib/genbookno/admin-appointments.ts
lib/genbookno/client.ts
lib/genbookno/configuration.ts
lib/genbookno/no-attachment.ts
lib/genbookno/pdf.ts
lib/genbookno/permissions.ts
lib/genbookno/types.ts
lib/grid.ts
lib/thai-date.ts
public/red-wyvern-ui-kit/css/coreui-theme.min.css
public/red-wyvern-ui-kit/css/font.css
public/red-wyvern-ui-kit/css/kit.css
public/red-wyvern-ui-kit/fonts/Sarabun/OFL.txt
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-Bold.ttf
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-BoldItalic.ttf
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-ExtraBold.ttf
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-Italic.ttf
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-Light.ttf
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-Medium.ttf
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-Regular.ttf
public/red-wyvern-ui-kit/fonts/Sarabun/Sarabun-SemiBold.ttf
public/red-wyvern-ui-kit/img/logo.svg
public/red-wyvern-ui-kit/img/psu-engineer.webp
public/red-wyvern-ui-kit/img/user-placeholder.svg
tools/pdf/validate.mjs
tsconfig.json
`.trim().split(/\s+/);

async function checkedFile(root, name) {
  let file = root;
  for (const part of name.split('/')) {
    file = join(file, part);
    if ((await lstat(file)).isSymbolicLink()) throw new Error(`Unexpected link: ${name}`);
  }
  if (!(await lstat(file)).isFile()) throw new Error(`Expected file: ${name}`);
  return readFile(file);
}

function offline(name, text) {
  if (name.endsWith('/profile-avatar.tsx') || name.endsWith('/personnel-identity.tsx')) {
    text = text.replace(/^import .* from 'react';\n/m, '')
      .replace(/  const \[(?:photo|failed),[\s\S]*?  return <Image /, '  return <Image ')
      .replace('{ uniStaffId }: { uniStaffId?', '_props: { uniStaffId?')
      .replace('src={photo && !failed ? photo : placeholder}', 'src={placeholder}')
      .replace(' onError={() => setFailed(true)}', '');
    if (!text.includes('src={placeholder}') || /https?:|fetch\(/.test(text)) throw new Error(`Check avatar: ${name}`);
  }
  // Strip live settings before writing; install() replaces the rejection with loopback transport.
  if (name === 'lib/genbookno/client.ts') {
    text = text.replace(/\/\/ genbook never[\s\S]*?async function call/, 'async function call')
      .replace(/  const \{ base, secret \}[\s\S]*?  if \(response.ok\)/, `  const response: Response = await Promise.reject(new GenbooknoError(503, 'เดโมยังไม่พร้อม'));
  if (response.ok)`);
  }
  text = text.replaceAll('genbook_session', 'genbook_demo_session');
  if (/RONALDO_|GENBOOKNO_API_SECRET|ronaldo\.mjs|apis\.eng\.psu/.test(text)) throw new Error(`Check service reference: ${name}`);
  return text;
}

export async function prepare(target, source = process.env.GENBOOK_DEMO_SOURCE || resolve(import.meta.dirname, '../../..'), testGuard) {
  if (!(await lstat(target)).isDirectory() || (await readdir(target)).length) throw new Error('Expected empty target directory');
  const root = await realpath(source);
  const dest = await realpath(target);
  const path = relative(root, dest);
  if (!isAbsolute(path) && !/^\.\.(?:[\\/]|$)/.test(path)) throw new Error('Build outside the source tree');
  const save = async (name, data) => {
    const out = join(dest, name);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, data, { flag: 'wx' });
  };
  for (const name of files) {
    const data = await checkedFile(root, name);
    await save(name, /\.(ico|ttf|webp)$/.test(name) ? data : offline(name, data.toString().replaceAll('\r\n', '\n')));
  }
  await save('package.json', '{"name":"genbook-offline","private":true}\n');
  await save('next.config.ts', await checkedFile(overlay, 'next.config.ts.in'));
  await save('lib/transport.ts', await checkedFile(overlay, 'transport.ts.in'));
  const { install } = await import('./overlay/install.mjs');
  await install(dest);
  await symlink(join(root, 'node_modules'), join(dest, 'node_modules'), 'junction');
  const env = { NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', npm_config_offline: 'true' };
  if (testGuard) env.NODE_OPTIONS = `--require=${JSON.stringify(resolve(testGuard).replaceAll('\\', '/'))}`;
  for (const key of ['PATH', 'SystemRoot', 'ComSpec', 'TEMP', 'TMP', 'TMPDIR']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build', '--webpack'], {
    cwd: dest, env, stdio: 'inherit', windowsHide: true,
  });
}
