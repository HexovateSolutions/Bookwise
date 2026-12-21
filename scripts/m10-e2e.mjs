import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { Client } from 'pg';
import bcrypt from 'bcryptjs';
import { chromium, request } from 'playwright-core';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// All writes occur in a new local PostgreSQL cluster. No .env is copied.
const root = process.cwd();
const temp = mkdtempSync(join(tmpdir(), 'bookwise-m10-'));
const pgBin = process.env.TEST_POSTGRES_BIN || (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '');
const pgTool = name => pgBin ? join(pgBin, name + (process.platform === 'win32' ? '.exe' : '')) : name;
const chromePath = [process.env.TEST_CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
let server, db, browser, chrome, smtp, pgStarted = false;
let capturedMail = '';
let stage = 'setup';
const scores = {};
async function freePort() {
  const socket = createServer();
  await new Promise((ok, fail) => socket.once('error', fail).listen(0, '127.0.0.1', ok));
  const port = socket.address().port;
  await new Promise(ok => socket.close(ok));
  return port;
}
function run(bin, args, options = {}) {
  const result = spawnSync(bin, args, { cwd: temp, windowsHide: true, stdio:'ignore', timeout:600000, ...options });
  if (result.status !== 0) throw new Error(stage + ' command failed');
}
async function ready(url) {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise(ok => setTimeout(ok, 1000));
  }
  throw new Error('Server did not start');
}
try {
  if (!chromePath) throw new Error('Set TEST_CHROME_PATH to an installed Chrome or Chromium executable');
  const pgPort = await freePort(), webPort = await freePort();
  const base = 'http://localhost:' + webPort;
  const cluster = join(temp, 'pgdata');
  stage = 'copy';
  for (const path of ['src','prisma','next.config.ts','prisma.config.ts','tsconfig.json','package.json','package-lock.json','next-env.d.ts','public'])
    if (existsSync(join(root, path))) cpSync(join(root, path), join(temp, path), { recursive:true });
  symlinkSync(join(root, 'node_modules'), join(temp, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  stage = 'postgres';
  console.log('Preparing disposable PostgreSQL');
  run(pgTool('initdb'), ['-D',cluster,'--auth=trust','--username=postgres','--no-locale']);
  run(pgTool('pg_ctl'), ['-D',cluster,'-l',join(temp,'postgres.log'),'-o','-h 127.0.0.1 -p ' + pgPort,'-w','start']);
  pgStarted = true;
  const database = 'postgresql://postgres@127.0.0.1:' + pgPort + '/postgres?schema=public';
  smtp = createServer(socket => {
    let buffer = '', inData = false;
    socket.write('220 localhost ESMTP\r\n');
    socket.on('data', chunk => {
      buffer += chunk.toString();
      while (true) {
        const end = buffer.indexOf('\r\n');
        if (end < 0) break;
        const line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        if (inData) {
          if (line === '.') { inData = false; socket.write('250 OK\r\n'); }
          else capturedMail += line + '\n';
        } else if (/^(EHLO|HELO)/i.test(line)) socket.write('250-localhost\r\n250 OK\r\n');
        else if (/^DATA/i.test(line)) { inData = true; socket.write('354 End with dot\r\n'); }
        else if (/^QUIT/i.test(line)) { socket.write('221 Bye\r\n'); socket.end(); }
        else socket.write('250 OK\r\n');
      }
    });
  });
  await new Promise((ok, fail) => smtp.once('error', fail).listen(0, '127.0.0.1', ok));
  const smtpPort = smtp.address().port;
  const env = { ...process.env, DATABASE_URL:database, DIRECT_URL:database, AUTH_URL:base, NEXTAUTH_URL:base,
    AUTH_SECRET:randomBytes(32).toString('hex'), ADMIN_EMAIL:'admin@example.test', ADMIN_PASSWORD:randomBytes(24).toString('base64url'), NODE_ENV:'production',
    EMAIL_SERVER:'smtp://127.0.0.1:' + smtpPort, EMAIL_FROM:'BookWise <salon@example.test>' };
  delete env.RESEND_API_KEY;
  const node = process.execPath;
  stage = 'migrations';
  run(node, [join(root,'node_modules/prisma/build/index.js'),'migrate','deploy'], { env });
  db = new Client({ connectionString:database });
  await db.connect();
  stage = 'fixtures';
  const password = randomBytes(24).toString('base64url'), hash = await bcrypt.hash(password, 12);
  for (const role of ['ADMIN','CUSTOMER','STYLIST'])
    await db.query('INSERT INTO "User" (id,name,email,"passwordHash",role,"updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())',
      [role, 'Test ' + role, role.toLowerCase() + '@example.test', hash, role]);
  await db.query('INSERT INTO "User" (id,name,email,"passwordHash",role,"updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())',
    ['OTHER_CUSTOMER','Other customer','other@example.test',hash,'CUSTOMER']);
  await db.query('INSERT INTO "Service" (id,slug,name,category,description,"durationMinutes",price,"updatedAt") VALUES ($1,$2,$3,$4,$5,60,50,NOW())',
    ['service','test-cut','Test cut','HAIR','A test service']);
  await db.query('INSERT INTO "StylistService" ("stylistId","serviceId") VALUES ($1,$2)', ['STYLIST','service']);
  for (let day = 0; day < 7; day++)
    await db.query('INSERT INTO "WorkingHour" (id,"stylistId",weekday,"startMin","endMin") VALUES ($1,$2,$3,540,1020)', [randomUUID(),'STYLIST',day]);
  await db.query('UPDATE "SalonSettings" SET timezone=$1, "bookingLeadMinutes"=0 WHERE id=1', ['UTC']);
  stage = 'production build';
  console.log('Building isolated production application');
  run(node, [join(root,'node_modules/next/dist/bin/next'),'build','--webpack'], { env });
  stage = 'browser bundle secret scan';
  run(node, ['--env-file-if-exists=' + join(root,'.env'), join(root,'scripts/security-scan.mjs'), '--bundle-dir', join(temp,'.next/static')], { cwd:root });
  stage = 'server';
  server = spawn(node, [join(root,'node_modules/next/dist/bin/next'),'start','-p',String(webPort),'-H','127.0.0.1'],
    { cwd:temp, env, windowsHide:true, stdio:'ignore' });
  await ready(base + '/api/salon');
  stage = 'role and CSRF checks';
  console.log('Checking roles and request security');
  const contexts = {};
  for (const role of ['ADMIN','CUSTOMER','STYLIST']) {
    const context = await request.newContext({ baseURL:base });
    contexts[role] = context;
    const csrf = await (await context.get('/api/auth/csrf')).json();
    const login = await context.post('/api/auth/callback/credentials', {
      headers:{ 'X-Auth-Return-Redirect':'1' }, form:{ csrfToken:csrf.csrfToken, email:role.toLowerCase()+'@example.test', password, callbackUrl:base+'/dashboard' }
    });
    const result = await login.json();
    assert(!new URL(result.url, base).searchParams.has('error'), role + ' login failed');
  }
  const guest = await request.newContext({ baseURL:base });
  const other = await request.newContext({ baseURL:base });
  contexts.OTHER = other;
  const otherCsrf = await (await other.get('/api/auth/csrf')).json();
  const otherLogin = await (await other.post('/api/auth/callback/credentials', {
    headers:{ 'X-Auth-Return-Redirect':'1' }, form:{ csrfToken:otherCsrf.csrfToken, email:'other@example.test', password, callbackUrl:base+'/dashboard' }
  })).json();
  assert(!new URL(otherLogin.url, base).searchParams.has('error'));
  for (const context of [guest, contexts.CUSTOMER, contexts.STYLIST])
    for (const path of ['/api/admin/bookings','/api/admin/users','/api/admin/settings','/api/admin/stylists','/api/admin/services'])
      assert.equal((await context.get(path)).status(), 403, path);
  for (const context of [guest, contexts.CUSTOMER, contexts.STYLIST]) {
    for (const [method, path] of [
      ['POST','/api/admin/bookings'], ['POST','/api/admin/users'], ['PATCH','/api/admin/users'],
      ['PATCH','/api/admin/settings'], ['POST','/api/admin/stylists'], ['POST','/api/admin/services'],
      ['PATCH','/api/admin/services/service'], ['DELETE','/api/admin/services/service'],
      ['PUT','/api/admin/stylists/STYLIST/hours'], ['GET','/api/admin/deletion-requests'], ['PATCH','/api/admin/deletion-requests']
    ]) {
      const response = await context.fetch(path, { method, ...(method === 'GET' ? {} : { data:{} }) });
      assert.equal(response.status(), 403, method + ' ' + path);
    }
  }
  assert.equal((await guest.get('/api/admin/time-off')).status(), 403);
  assert.equal((await contexts.CUSTOMER.get('/api/admin/time-off')).status(), 403);
  assert.equal((await contexts.STYLIST.get('/api/admin/time-off')).status(), 200);
  assert.equal((await contexts.ADMIN.get('/api/admin/time-off')).status(), 200);
  assert.equal((await contexts.ADMIN.get('/api/admin/bookings')).status(), 200);
  assert.equal((await contexts.CUSTOMER.get('/api/me/hours')).status(), 403);
  assert.equal((await contexts.STYLIST.get('/api/me/hours')).status(), 200);
  assert.equal((await guest.get('/api/bookings')).status(), 401);
  assert.equal((await contexts.CUSTOMER.post('/api/bookings', { headers:{origin:'https://evil.example'}, data:{} })).status(), 403);
  assert.equal((await guest.get('/api/availability?serviceId=service&date=2026-02-31')).status(), 422);
  assert.equal((await guest.get('/api/availability?serviceId=service&date=invalid')).status(), 422);
  const xss = '<script>window.__injected=true</script>';
  assert(!renderToStaticMarkup(createElement('p', null, xss)).includes('<script>'));
  assert.equal((await contexts.CUSTOMER.patch('/api/profile', { data:{ name:xss } })).status(), 200);
  const profile = await (await contexts.CUSTOMER.get('/api/profile')).json();
  assert.equal(profile.profile.name, xss);
  assert.equal((await contexts.CUSTOMER.patch('/api/profile', { data:{ name:'Test CUSTOMER' } })).status(), 200);
  for (let i=0; i<7; i++) {
    const response = await guest.post('/api/register', { data:{} });
    assert.equal(response.status(), i < 6 ? 422 : 429);
  }
  stage = 'keyboard booking';
  console.log('Checking keyboard booking');
  browser = await chromium.launch({ executablePath:chromePath, headless:true, args:['--no-sandbox'] });
  const browserContext = await browser.newContext({ storageState:await contexts.CUSTOMER.storageState(), timezoneId:'UTC' });
  const page = await browserContext.newPage();
  await page.goto(base + '/book');
  async function tabTo(pattern) {
    for (let i=0; i<100; i++) {
      await page.keyboard.press('Tab');
      const text = await page.evaluate(() => document.activeElement?.textContent?.trim() || '');
      if (pattern.test(text)) return;
    }
    throw new Error('Keyboard target not reachable');
  }
  await page.getByRole('button', { name:/Test cut/ }).waitFor({ state:'visible' });
  await tabTo(/Test cut/); await page.keyboard.press('Enter');
  await page.getByRole('button', { name:/9:00 AM/ }).waitFor({ state:'visible', timeout:30000 });
  await tabTo(/9:00 AM/); await page.keyboard.press('Enter');
  await tabTo(/Confirm booking/); await page.keyboard.press('Enter');
  await page.getByText('BOOKING REFERENCE').waitFor({ state:'visible', timeout:30000 });
  const booking = (await db.query('SELECT id,"customerId" FROM "Appointment" LIMIT 1')).rows[0];
  assert.equal(booking.customerId, 'CUSTOMER');
  assert.equal((await contexts.CUSTOMER.get('/api/bookings/' + booking.id)).status(), 200);
  assert.equal((await guest.get('/api/bookings/' + booking.id)).status(), 401);
  assert.equal((await contexts.ADMIN.get('/api/bookings/' + booking.id)).status(), 200);
  assert.equal((await contexts.OTHER.get('/api/bookings/' + booking.id)).status(), 403);
  stage = 'slow connection and offline';
  const cdp = await browserContext.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline:false, latency:400, downloadThroughput:50000, uploadThroughput:15000 });
  await page.goto(base + '/book', { waitUntil:'domcontentloaded', timeout:60000 });
  await page.getByRole('button', { name:/Test cut/ }).waitFor({ state:'visible', timeout:60000 });
  await browserContext.setOffline(true);
  await page.getByText('You’re offline. Reconnect to check availability or save changes.').waitFor({ state:'visible' });
  await browserContext.setOffline(false);
  await browserContext.close(); await browser.close(); browser = null;
  stage = 'password reset and session revocation';
  assert.equal((await guest.post('/api/password-reset/request', { data:{ email:'customer@example.test' } })).status(), 200);
  const normalizedMail = capturedMail.replace(/=\n/g, '').replace(/=3D/g, '=');
  const token = normalizedMail.match(/reset-password\?token=([A-Za-z0-9_-]+)/)?.[1];
  assert(token, 'Reset link missing from local SMTP message');
  const newPassword = randomBytes(24).toString('base64url');
  assert.equal((await guest.post('/api/password-reset/complete', { data:{ token, password:newPassword } })).status(), 200);
  assert.equal((await guest.post('/api/password-reset/complete', { data:{ token, password:newPassword } })).status(), 410);
  assert.equal((await contexts.CUSTOMER.get('/api/profile')).status(), 401);
  stage = 'mobile Lighthouse';
  console.log('Checking password recovery and mobile performance');
  if (!process.argv.includes('--skip-lighthouse')) {
    chrome = await launch({ chromePath, chromeFlags:['--headless','--no-sandbox','--disable-gpu'], port:0 });
    for (const path of ['/','/services/test-cut','/book']) {
      const result = await lighthouse(base + path, { port:chrome.port, onlyCategories:['performance','accessibility','seo'], output:'json', logLevel:'error', formFactor:'mobile' });
      scores[path] = Object.fromEntries(Object.entries(result.lhr.categories).map(([key, value]) => [key, Math.round(value.score * 100)]));
      scores[path].failedAccessibility = Object.values(result.lhr.audits)
        .filter(a => a.score !== null && a.score < 1 && a.scoreDisplayMode !== 'informative' && a.details?.type === 'table')
        .filter(a => result.lhr.categories.accessibility.auditRefs.some(ref => ref.id === a.id))
        .map(a => a.id);
      scores[path].contrastSelectors = (result.lhr.audits['color-contrast']?.details?.items || [])
        .map(item => item.node?.selector).filter(Boolean).slice(0, 30);
      scores[path].failedSeo = result.lhr.categories.seo.auditRefs
        .filter(ref => result.lhr.audits[ref.id]?.score === 0).map(ref => ref.id);
    }
    await chrome.kill(); chrome = null;
  }
  for (const context of [...Object.values(contexts),guest]) await context.dispose();
  console.log(JSON.stringify({ result:'pass', roleMatrix:true, csrf:true, malformedDates:true, rateLimit:true, keyboardBooking:true, mobileLighthouse:scores }));
} catch (error) {
  console.error('M10 check failed at ' + stage + ': ' + (error instanceof assert.AssertionError ? 'assertion failed' : error.message?.replace(/postgres(?:ql)?:\/\/\S+/g,'[redacted]')));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (chrome) await chrome.kill().catch(() => {});
  if (smtp) smtp.close();
  if (server) server.kill();
  if (db) await db.end().catch(() => {});
  if (pgStarted) {
    try { run(pgTool('pg_ctl'), ['-D',join(temp,'pgdata'),'-m','fast','-w','stop']); } catch { console.error('Could not stop disposable PostgreSQL cluster at ' + temp); process.exitCode = 1; }
  }
  if (basename(temp).startsWith('bookwise-m10-') && resolve(temp).startsWith(resolve(tmpdir()) + (process.platform === 'win32' ? '\\' : '/'))) {
    try { rmSync(temp, { recursive:true, force:true, maxRetries:10, retryDelay:500 }); } catch { console.error('Temporary files remain at ' + temp); }
  }
}
