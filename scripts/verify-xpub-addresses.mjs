#!/usr/bin/env node
/**
 * Read-only watch-only xpub address verification helper.
 * Prints derived m/0/0..N deposit addresses for BTC, ZEC (transparent), EVM, and TRON
 * so the owner can compare them side-by-side against their real wallet before enabling payments.
 *
 * Strictly rejects any extended private key (xprv / yprv / zprv / tprv / uprv / vprv).
 * Never writes keys to disk or transmits them over the network.
 *
 * Usage:
 *   node scripts/verify-xpub-addresses.mjs --btc <xpub|zpub|tpub|vpub> [--count 5]
 *   node scripts/verify-xpub-addresses.mjs --zec <xpub|tpub> [--count 5]
 *   node scripts/verify-xpub-addresses.mjs --evm <xpub|tpub> [--count 5]
 *   node scripts/verify-xpub-addresses.mjs --tron <xpub|tpub> [--count 5]
 */

import { HDKey } from '@scure/bip32';
import { base58check, bech32 } from '@scure/base';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ripemd160 } from '@noble/hashes/legacy.js';
import { keccak_256 } from '@noble/hashes/sha3.js';

const b58c = base58check(sha256);
const XPUB_VERSION = new Uint8Array([0x04, 0x88, 0xb2, 0x1e]);
const ZPUB_VERSION = new Uint8Array([0x04, 0xb2, 0x47, 0x46]);
const TPUB_VERSION = new Uint8Array([0x04, 0x35, 0x87, 0xcf]);
const VPUB_VERSION = new Uint8Array([0x04, 0x5f, 0x1c, 0xf6]);
const ZEC_MAINNET = new Uint8Array([0x1c, 0xb8]);
const ZEC_TESTNET = new Uint8Array([0x1d, 0x25]);

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function normalizeXpub(raw) {
  const trimmed = String(raw || '').trim();
  if (/^(xprv|yprv|zprv|tprv|uprv|vprv)/i.test(trimmed)) {
    throw new Error('Extended private keys are strictly forbidden. Provide a watch-only xpub/zpub/tpub/vpub.');
  }
  const decoded = b58c.decode(trimmed);
  if (decoded.length !== 78) throw new Error('Invalid extended public key length.');
  const version = decoded.slice(0, 4);
  if (bytesEqual(version, XPUB_VERSION)) return { key: trimmed, hrp: 'bc', net: 'mainnet' };
  if (bytesEqual(version, ZPUB_VERSION)) {
    const out = new Uint8Array(decoded);
    out.set(XPUB_VERSION, 0);
    return { key: b58c.encode(out), hrp: 'bc', net: 'mainnet' };
  }
  if (bytesEqual(version, TPUB_VERSION)) return { key: trimmed, hrp: 'tb', net: 'testnet' };
  if (bytesEqual(version, VPUB_VERSION)) {
    const out = new Uint8Array(decoded);
    out.set(TPUB_VERSION, 0);
    return { key: b58c.encode(out), hrp: 'tb', net: 'testnet' };
  }
  throw new Error('Unsupported extended key version.');
}

function deriveAddress(family, xpubRaw, index) {
  const norm = normalizeXpub(xpubRaw);
  const hd = HDKey.fromExtendedKey(norm.key);
  if (hd.privateKey) throw new Error('Refusing key containing private material.');
  const child = hd.derive(`m/0/${index}`);
  if (!child.publicKey || child.publicKey.length !== 33) throw new Error('Failed to derive pubkey.');
  if (family === 'btc') {
    const pkh = ripemd160(sha256(child.publicKey));
    return { address: bech32.encode(norm.hrp, [0, ...bech32.toWords(pkh)]), path: `m/0/${index}`, net: norm.net };
  }
  if (family === 'zec') {
    const pkh = ripemd160(sha256(child.publicKey));
    const prefix = norm.net === 'testnet' ? ZEC_TESTNET : ZEC_MAINNET;
    const payload = new Uint8Array(prefix.length + pkh.length);
    payload.set(prefix, 0);
    payload.set(pkh, prefix.length);
    return { address: b58c.encode(payload), path: `m/0/${index}`, net: norm.net };
  }
  const uncompressed = secp256k1.Point.fromBytes(child.publicKey).toBytes(false);
  const hash = keccak_256(uncompressed.slice(1));
  const evmBytes = hash.slice(12);
  if (family === 'evm') {
    return { address: `0x${bytesToHex(evmBytes)}`, path: `m/0/${index}`, net: norm.net };
  }
  const tron = new Uint8Array(21);
  tron[0] = 0x41;
  tron.set(evmBytes, 1);
  return { address: b58c.encode(tron), path: `m/0/${index}`, net: norm.net };
}

const args = process.argv.slice(2);
let count = 5;
const targets = [];
for (let i = 0; i < args.length; i++) {
  const flag = args[i];
  const val = args[i + 1];
  if (flag === '--count' && val) {
    count = Math.max(1, Math.min(20, Number.parseInt(val, 10) || 5));
    i++;
  } else if (['--btc', '--zec', '--evm', '--tron'].includes(flag) && val) {
    targets.push({ family: flag.slice(2), xpub: val });
    i++;
  }
}

if (targets.length === 0) {
  console.log('Usage: node scripts/verify-xpub-addresses.mjs [--btc <xpub>] [--zec <xpub>] [--evm <xpub>] [--tron <xpub>] [--count 5]');
  process.exit(1);
}

for (const t of targets) {
  console.log(`\n=== ${t.family.toUpperCase()} (compare against your real wallet's receive addresses) ===`);
  for (let i = 0; i < count; i++) {
    const res = deriveAddress(t.family, t.xpub, i);
    console.log(`  [${res.net}] ${res.path} -> ${res.address}`);
  }
}
