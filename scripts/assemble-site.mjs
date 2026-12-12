import {cp, mkdir, rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

// Preserve the existing subdomain sites and ICO portal while deploying the
// React site as the root document.
const publicDirectories = [
  ['ico-portal-assets', 'ico-portal-assets'],
  ['blocks', 'blocks'],
  ['fnd', 'fnd'],
  ['wp', 'wp'],
  ['assets', 'assets'],
  ['css', 'css'],
  ['images', 'images'],
  ['js', 'js'],
];

for (const [source, destination] of publicDirectories) {
  await mkdir(path.join(dist, path.dirname(destination)), {recursive: true});
  if (destination !== 'assets') {
    await rm(path.join(dist, destination), {recursive: true, force: true});
  }
  await cp(path.join(root, source), path.join(dist, destination), {recursive: true});
}

console.log('Assembled website, ICO portal, and subdomain sites into dist/.');
