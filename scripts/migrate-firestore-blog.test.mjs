import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('import preview reports every post whose content changes and does not call D1', () => {
  const temp = mkdtempSync(path.join(tmpdir(), 'blog-import-preview-'));
  try {
    const exportFile = path.join(temp, 'export.json');
    writeFileSync(exportFile, JSON.stringify({ posts: [
      { id: 'changed', slug: 'changed-post', title: 'Changed post', category: 'Engineering', summary: 'A long enough summary.', content: '<p onclick="x">Safe</p><script>alert(1)</script> Legitimate words for validation.' },
      { id: 'stable', slug: 'stable-post', title: 'Stable post', category: 'Engineering', summary: 'A long enough summary.', content: 'Plain safe content that should remain unchanged.' },
    ], admins: [] }));
    const result = spawnSync(process.execPath, ['scripts/migrate-firestore-blog.mjs', 'import'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, BLOG_EXPORT_FILE: exportFile, CF_ACCOUNT_ID: '', CF_D1_DATABASE_ID: '', CF_API_TOKEN: '' },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Posts whose content changes during sanitization: 1/);
    assert.match(result.stdout, /CONTENT_CHANGED id="changed" slug="changed-post"/);
    assert.doesNotMatch(result.stdout, /CONTENT_CHANGED id="stable"/);
    assert.match(result.stdout, /No D1 request was made/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
