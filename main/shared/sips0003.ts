import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist as englishWordlist } from '@scure/bip39/wordlists/english.js';

export type Sips0003Wordlist = 'english' | 'bahasa';

/**
 * Generates a 12-word SIPS-0003 recovery passphrase using 128-bit entropy
 * and a 4-bit SHA-256 checksum via the standard 2,048-word BIP-39 wordlist.
 */
export function generatePassphrase(wordlist: Sips0003Wordlist = 'english'): string {
  // Currently uses the standard 2,048-word English BIP-39 list for cryptographic parity.
  // Swap with a reviewed 2,048-word Bahasa list file to serve localized mnemonics.
  void wordlist;
  return generateMnemonic(englishWordlist, 128);
}

export function normalizePassphrase(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

export function isValidPassphraseSyntax(
  input: string,
  _wordlist: Sips0003Wordlist = 'english'
): boolean {
  const normalized = normalizePassphrase(input);
  const words = normalized.split(' ');
  if (words.length !== 12) return false;
  return validateMnemonic(normalized, englishWordlist);
}
