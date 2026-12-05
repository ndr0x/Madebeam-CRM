import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const original = process.argv[2];
if (!original) {
  console.error('Usage: npm run font:install -- "<path-to-licensed-ABC-Diatype-woff2>"');
  process.exit(1);
}
const input = path.resolve(original);
const dest = process.env.CRM_FONT_PATH || path.join(os.homedir(), '.madebeam-crm', 'fonts', 'abc-diatype-variable.woff2');
if (!fs.existsSync(input) || !fs.statSync(input).isFile()) {
  console.error('Font file not found:', input);
  process.exit(1);
}
const fd = fs.openSync(input, 'r');
const header = Buffer.alloc(4);
fs.readSync(fd, header, 0, 4, 0);
fs.closeSync(fd);
if (header.toString('ascii') !== 'wOF2') {
  console.error('The selected file is not a WOFF2 font.');
  process.exit(1);
}
fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
if (fs.existsSync(dest) && !fs.readFileSync(dest).equals(fs.readFileSync(input))) {
  console.error('A different font is already installed. No changes were made.');
  console.error('Remove or back up the old font before installing the licensed replacement.');
  process.exit(1);
}
if (!fs.existsSync(dest)) fs.copyFileSync(input, dest, fs.constants.COPYFILE_EXCL);
try { fs.chmodSync(dest, 0o600); } catch {}
console.log('ABC Diatype installed for this computer and future Madebeam CRM versions.');
console.log('The font stays outside project ZIP files.');
