import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const source = new URL('public/', root);
const output = new URL('dist-pages/', root);

await mkdir(output, { recursive: true });
for (const file of ['styles.css', 'store.js', 'information.js', 'about.html', 'legal.html', 'privacy.html', 'images']) {
  await cp(new URL(file, source), new URL(file, output), { recursive: true });
}
await cp(new URL('catalog.json', root), new URL('catalog.json', output));

const assetNames = {};
for (const name of ['styles.css', 'store.js', 'catalog.json']) {
  const contents = await readFile(new URL(name, output));
  const hash = createHash('sha256').update(contents).digest('hex').slice(0, 12);
  const versionedName = name.replace(/\./, '.' + hash + '.');
  await writeFile(new URL(versionedName, output), contents);
  assetNames[name] = versionedName;
}
const index = await readFile(new URL('index.html', source), 'utf8');
await writeFile(new URL('index.html', output), index
  .replace('./styles.css', './' + assetNames['styles.css'])
  .replace('./store.js', './' + assetNames['store.js'])
  .replace('</head>', '<meta name="claire-static-catalog" content="./' + assetNames['catalog.json'] + '">\n</head>')
  .replace(/<a id="admin-link"[^>]*>[^<]*<\/a>/, ''));
