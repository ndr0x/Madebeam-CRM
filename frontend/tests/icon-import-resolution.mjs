import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFileSync(path.join(root,file),'utf8');
const registry = read('src/components/product-icons.tsx');
const local = read('src/components/basic-icons.tsx');
const pkg = JSON.parse(read('package.json'));
assert.doesNotMatch(registry, /from ['"]@tabler\/icons-react['"]/);
assert.match(registry, /from ['"]\.\/basic-icons['"]/);
const names = ['IconArrowDown','IconArrowRight','IconArrowUp','IconCheck','IconChevronDown','IconChevronLeft','IconChevronRight','IconExternalLink','IconPhoneIncoming','IconPhoneOff','IconPhoneX','IconPlus','IconShieldCheck','IconUser','IconUsers','IconX'];
for (const name of names) {
 assert.match(local, new RegExp(`export const ${name}\\s*=`), `${name} missing locally`);
 assert(registry.includes(name), `${name} not exported`);
}
assert(!pkg.dependencies['@tabler/icons-react'], 'unsupported external icon dependency remains');
console.log('PASS: all 16 utility icons resolve locally without @tabler/icons-react.');
