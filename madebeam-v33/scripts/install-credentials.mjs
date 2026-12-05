import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const input = process.argv[2];
if (!input) {
  console.error('Usage: npm run credentials:install -- <path-to-private-credentials-file>');
  process.exit(1);
}
const source = path.resolve(input);
const destination = process.env.CRM_CONFIG_PATH || path.join(os.homedir(), '.madebeam-crm', 'credentials.env');
if (!fs.existsSync(source)) {
  console.error('Credentials file not found:', source);
  process.exit(1);
}
const content = fs.readFileSync(source, 'utf8');
const entries = Object.fromEntries(content.split(/\r?\n/).filter(l => l && !l.trimStart().startsWith('#')).map(line => {
  const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
  if (!match) throw new Error('Invalid credentials file formatting.');
  return [match[1], match[2]];
}));
if (!/^[a-z][a-z0-9._-]{2,63}$/i.test(entries.CRM_USERNAME || '') ||
    !entries.CRM_PASSWORD || entries.CRM_PASSWORD.length < 20 ||
    Object.keys(entries).some(key => !['CRM_USERNAME','CRM_PASSWORD'].includes(key))) {
  console.error('Credentials must contain only CRM_USERNAME and CRM_PASSWORD (at least 20 characters).');
  process.exit(1);
}
const output = `CRM_USERNAME=${entries.CRM_USERNAME}\nCRM_PASSWORD=${entries.CRM_PASSWORD}\n`;
fs.mkdirSync(path.dirname(destination), { recursive:true, mode:0o700 });
if (fs.existsSync(destination)) {
  const existing = fs.readFileSync(destination, 'utf8');
  if (existing.trim() === output.trim()) {
    console.log('Credentials already installed; existing login unchanged.');
    process.exit(0);
  }
  console.error('A different login already exists at:', destination);
  console.error('No changes made. Back it up and deliberately rotate it if necessary.');
  process.exit(1);
}
fs.writeFileSync(destination, output, { encoding:'utf8', flag:'wx', mode:0o600 });
try { fs.chmodSync(destination, 0o600); } catch {}
console.log('Credentials installed at:', destination);
console.log('Username:', entries.CRM_USERNAME);
console.log('The password was not printed and will persist across future CRM version ZIPs.');
