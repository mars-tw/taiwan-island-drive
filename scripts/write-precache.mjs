import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const build = join(project, 'dist');
const precache = [];

async function collect(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    if (item.isSymbolicLink()) continue;
    if (item.name === 'downloads') continue;
    const file = join(directory, item.name);
    if (item.isDirectory()) await collect(file);
    else if (item.isFile()) {
      const name = relative(build, file).split(sep).join('/');
      if (name === 'sw.js' || name === 'precache.json' || name.endsWith('.map')) continue;
      if (/\.(?:html|js|css|json|txt|webmanifest|svg|png|jpe?g|webp|glb|woff2?|mp3|m4a|ogg|wav)$/i.test(name)) {
        precache.push(`./${name}`);
      }
    }
  }
}

await collect(build);
if (!precache.includes('./index.html')) throw new Error('Build index.html is missing. Run vite build first.');
precache.sort();
await writeFile(join(build, 'precache.json'), JSON.stringify(precache, null, 2) + '\n', 'utf8');
// A model can change without its URL changing. Make the worker itself change
// whenever a precached file changes, so browsers install a fresh asset set.
const hash = createHash('sha256');
for (const entry of precache) {
  hash.update(entry);
  hash.update(await readFile(join(build, entry.slice(2))));
}
const workerPath = join(build, 'sw.js');
const source = await readFile(join(project, 'public/sw.js'), 'utf8');
if (source.split('v3-dev`').length !== 2) throw new Error('sw.js cache name placeholder is missing.');
await writeFile(workerPath, source.replace('v3-dev`', `v3-${hash.digest('hex').slice(0, 16)}\``), 'utf8');
console.log(`PWA precache manifest: ${precache.length} local files.`);
