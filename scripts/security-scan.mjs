import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const patterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\b(?:re_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9_]{30,}|sk-[A-Za-z0-9_-]{24,})\b/,
  /postgres(?:ql)?:\/\/[^\s/:]+:[^\s/@]+@(?!localhost\b|127\.0\.0\.1\b)[^\s/"']+/i,
];
const secrets = ['DATABASE_URL','ADMIN_PASSWORD','AUTH_SECRET','NEXTAUTH_SECRET','EMAIL_SERVER','RESEND_API_KEY']
  .map(key => process.env[key]).filter(value => value && value.length >= 12);
const findings = new Set();
function scan(name, text) {
  text = text.replaceAll('postgresql://user:password@host', '');
  const rules = patterns.flatMap((pattern, index) => pattern.test(text) ? [index + 1] : []);
  if (secrets.some(secret => text.includes(secret))) rules.push('configured value');
  if (rules.length) findings.add(name + ' (rules ' + rules.join(', ') + ')');
}
const files = execFileSync('git', ['ls-files','-z','--cached','--others','--exclude-standard'], { encoding:'utf8' }).split('\0').filter(Boolean);
for (const file of files) if (existsSync(file) && statSync(file).isFile()) scan(file, readFileSync(file, 'utf8'));
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes:true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(?:js|json|map|css)$/.test(entry.name)) scan(path, readFileSync(path, 'utf8'));
  }
}
const bundleIndex = process.argv.indexOf('--bundle-dir');
const bundleDir = bundleIndex >= 0 ? process.argv[bundleIndex + 1] : '.next/static';
if (!bundleDir || (bundleIndex >= 0 && !existsSync(bundleDir))) throw new Error('Browser bundle directory not found');
walk(bundleDir);
if (process.argv.includes('--history')) {
  const history = execFileSync('git', ['log','--all','--format=','-p','--no-ext-diff'], { encoding:'utf8', maxBuffer:100 * 1024 * 1024 });
  let file = 'unknown';
  for (const line of history.split('\n')) {
    if (line.startsWith('+++ b/')) file = line.slice(6);
    else if (line.startsWith('+') && !line.startsWith('+++')) scan('history:' + file, line.slice(1));
  }
}
if (findings.size) { console.error('Potential secrets in:', [...findings].join(', ')); process.exitCode = 1; }
else console.log('Secret scan passed for repository, available browser bundle, and requested history.');
