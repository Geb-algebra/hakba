const {readFileSync, writeFileSync} = require('node:fs');
const path = require('node:path');

const out = path.resolve(__dirname, '../out');
const packages = new Set();
for (const bundle of ['extension-build.json', 'webview-build.json']) {
  const {inputs} = JSON.parse(readFileSync(path.join(out, bundle), 'utf8'));
  for (const filename of Object.keys(inputs)) {
    if (!filename.startsWith('node_modules/')) continue;
    const segments = filename.split('/');
    const dependency = segments.lastIndexOf('node_modules');
    const scoped = segments[dependency + 1].startsWith('@');
    packages.add(segments.slice(0, dependency + (scoped ? 3 : 2)).join('/'));
  }
}
const notices = [...packages].sort().map(directory => {
  const base = path.resolve(__dirname, '..', directory);
  const {name, version} = require(path.join(base, 'package.json'));
  for (const filename of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENSE-MIT.txt', 'COPYING']) {
    try {
      return name + ' ' + version + '\n\n' + readFileSync(path.join(base, filename), 'utf8').trim();
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  throw new Error('Missing license for ' + name);
});
writeFileSync(path.join(out, 'THIRD-PARTY-NOTICES.txt'), notices.join('\n\n---\n\n') + '\n');
