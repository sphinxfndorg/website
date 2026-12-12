import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(command, args, cwd) {
  const result = spawnSync(command, args, {cwd, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

for (const app of ['main', 'ico-portal']) {
  run('bun', ['install', '--frozen-lockfile'], path.join(root, app));
}

run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], root);
run('npm', ['run', 'build'], root);
