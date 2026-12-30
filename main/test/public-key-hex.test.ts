import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePublicKeyHex, SPHINXHASH_128S_ROBUST_PUBKEY_BYTES } from '../server/ico/icoStore.js';

test('normalizePublicKeyHex accepts exact 32-byte SPHINXHASH-128s-robust hex keys only', () => {
  assert.equal(SPHINXHASH_128S_ROBUST_PUBKEY_BYTES, 32);
  const valid = 'ab'.repeat(32);
  assert.equal(normalizePublicKeyHex(valid), valid);
  assert.equal(normalizePublicKeyHex(`0x${valid.toUpperCase()}`), valid);
  assert.equal(normalizePublicKeyHex(`  ${'AB'.repeat(16)} ${'CD'.repeat(16)}  `), `${'ab'.repeat(16)}${'cd'.repeat(16)}`);

  assert.equal(normalizePublicKeyHex('ab'.repeat(31)), null);
  assert.equal(normalizePublicKeyHex('ab'.repeat(33)), null);
  assert.equal(normalizePublicKeyHex('ab'.repeat(64)), null);
  assert.equal(normalizePublicKeyHex('ab'.repeat(16)), null);
  assert.equal(normalizePublicKeyHex('zz'.repeat(32)), null);
  assert.equal(normalizePublicKeyHex(''), null);
  assert.equal(normalizePublicKeyHex(null as unknown as string), null);
});
