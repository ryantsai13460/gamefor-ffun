import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.dirname(here);
const output = path.join(here, 'dist');
const copies = [
  'index.html', 'catch-the-star.html', 'index.html.index.html', 'pro.html', 'assets'
];
const accessFiles = ['admin.html', 'admin.css', 'admin.js', 'lobby.html', 'lobby.css', 'lobby.js'];

async function checkTree(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isSymbolicLink()) throw new Error('Asset directory contains a symbolic link: ' + entry.name);
    if (entry.isDirectory()) await checkTree(path.join(folder, entry.name));
  }
}

await checkTree(path.join(project, 'assets'));
await rm(output, { recursive: true, force: true });
const portalDirectory = path.join(output, 'access', 'static');
await mkdir(portalDirectory, { recursive: true });
await Promise.all([
  ...copies.map(name => cp(path.join(project, name), path.join(output, name), { recursive: true })),
  ...accessFiles.map(name => cp(path.join(here, 'public', name), path.join(portalDirectory, name)))
]);
console.log('Private arcade assets built in private-arcade/dist.');
