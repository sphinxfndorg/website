/**
 * Canonical multi-asset & per-network configuration for SPX ICO checkout.
 * Pure metadata + verified contract addresses + confirmation/reorg rules.
 *
 * ZERO private keys or secrets belong in this file.
 */

export type IcoAssetSymbol = 'BTC' | 'ETH' | 'ZEC' | 'USDT';

export type IcoPaymentNetwork =
  | 'Bitcoin (Native SegWit)'
  | 'Zcash (Transparent)'
  | 'Ethereum (ETH)'
  | 'Ethereum (ERC-20)'
  | 'Arbitrum One'
  | 'BNB Smart Chain (BEP-20)'
  | 'Polygon (POS)'
  | 'TRON (TRC-20)';

export type DepositAddressFamily = 'btc_p2wpkh' | 'zec_taddr' | 'evm' | 'tron';

export interface AssetNetworkConfig {
  network: IcoPaymentNetwork;
  asset: IcoAssetSymbol;
  name: string;
  decimals: number;
  /** Official verified token contract address (null for native coins BTC / ZEC / ETH). */
  tokenContract: string | null;
  tokenStandard: string;
  addressFamily: DepositAddressFamily;
  minConfirmations: number;
  reorgRule: string;
  requiresDualSource: boolean;
  gapLimit?: number;
  publicVisibilityNotice?: string;
  explorerBaseUrl: string;
  /** Env var name holding the watch-only xpub for this network/family (never a private key). */
  xpubEnvVar: string;
}

export const ZEC_ADDRESS_GAP_LIMIT = 20;

export const ALLOWED_PAYMENT_NETWORKS: readonly IcoPaymentNetwork[] = [
  'Bitcoin (Native SegWit)',
  'Zcash (Transparent)',
  'Ethereum (ETH)',
  'Ethereum (ERC-20)',
  'Arbitrum One',
  'BNB Smart Chain (BEP-20)',
  'Polygon (POS)',
  'TRON (TRC-20)',
] as const;

export const ALLOWED_ASSETS: readonly IcoAssetSymbol[] = ['BTC', 'ETH', 'ZEC', 'USDT'] as const;

export const ASSET_NETWORK_CONFIGS: Readonly<Record<IcoPaymentNetwork, AssetNetworkConfig>> = {
  'Bitcoin (Native SegWit)': {
    network: 'Bitcoin (Native SegWit)',
    asset: 'BTC',
    name: 'Bitcoin (Native SegWit)',
    decimals: 8,
    tokenContract: null,
    tokenStandard: 'Native BTC',
    addressFamily: 'btc_p2wpkh',
    minConfirmations: 3,
    reorgRule: 'Hold order and revoke SPX credit if confirmations drop below 3.',
    requiresDualSource: false,
    explorerBaseUrl: 'https://mempool.space/tx/',
    xpubEnvVar: 'BTC_WATCH_ONLY_XPUB',
  },
  'Zcash (Transparent)': {
    network: 'Zcash (Transparent)',
    asset: 'ZEC',
    name: 'Zcash (Transparent t-address)',
    decimals: 8,
    tokenContract: null,
    tokenStandard: 'Native ZEC (Transparent)',
    addressFamily: 'zec_taddr',
    minConfirmations: 10,
    reorgRule:
      'Hold order and revoke SPX credit if confirmations drop below 10; requires 2 independent sources or own node.',
    requiresDualSource: true,
    gapLimit: ZEC_ADDRESS_GAP_LIMIT,
    publicVisibilityNotice:
      'Transparent ZEC deposits (t1...) are publicly visible on-chain (amount, sender, and deposit address).',
    explorerBaseUrl: 'https://zcashblockexplorer.com/transactions/',
    xpubEnvVar: 'ZEC_WATCH_ONLY_XPUB',
  },
  'Ethereum (ETH)': {
    network: 'Ethereum (ETH)',
    asset: 'ETH',
    name: 'Ethereum Mainnet (ETH)',
    decimals: 18,
    tokenContract: null,
    tokenStandard: 'Native ETH',
    addressFamily: 'evm',
    minConfirmations: 12,
    reorgRule:
      'Hold order and revoke SPX credit if confirmations drop below 12 or block hash changes.',
    requiresDualSource: false,
    explorerBaseUrl: 'https://etherscan.io/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
  },
  'Ethereum (ERC-20)': {
    network: 'Ethereum (ERC-20)',
    asset: 'USDT',
    name: 'USDT on Ethereum (ERC-20)',
    decimals: 6,
    tokenContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    tokenStandard: 'ERC-20',
    addressFamily: 'evm',
    minConfirmations: 12,
    reorgRule: 'Hold order and revoke SPX credit if confirmations drop below 12.',
    requiresDualSource: false,
    explorerBaseUrl: 'https://etherscan.io/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
  },
  'Arbitrum One': {
    network: 'Arbitrum One',
    asset: 'USDT',
    name: 'USDT on Arbitrum One',
    decimals: 6,
    tokenContract: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
    tokenStandard: 'ERC-20 (Arbitrum)',
    addressFamily: 'evm',
    minConfirmations: 20,
    reorgRule:
      'Hold order and revoke SPX credit if confirmations drop below 20 (await L1 batch posting).',
    requiresDualSource: false,
    explorerBaseUrl: 'https://arbiscan.io/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
  },
  'BNB Smart Chain (BEP-20)': {
    network: 'BNB Smart Chain (BEP-20)',
    asset: 'USDT',
    name: 'USDT on BNB Smart Chain (BEP-20)',
    decimals: 18, // IMPORTANT: BSC Binance-Peg USDT uses 18 decimals, NOT 6!
    tokenContract: '0x55d398326f99059fF775485246999027B3197955',
    tokenStandard: 'BEP-20',
    addressFamily: 'evm',
    minConfirmations: 15,
    reorgRule: 'Hold order and revoke SPX credit if confirmations drop below 15.',
    requiresDualSource: false,
    explorerBaseUrl: 'https://bscscan.com/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
  },
  'Polygon (POS)': {
    network: 'Polygon (POS)',
    asset: 'USDT',
    name: 'USDT on Polygon (POS)',
    decimals: 6,
    tokenContract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    tokenStandard: 'ERC-20 (Polygon PoS)',
    addressFamily: 'evm',
    minConfirmations: 32,
    reorgRule:
      'Hold order and revoke SPX credit if confirmations drop below 32 (checkpoint safety window).',
    requiresDualSource: false,
    explorerBaseUrl: 'https://polygonscan.com/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
  },
  'TRON (TRC-20)': {
    network: 'TRON (TRC-20)',
    asset: 'USDT',
    name: 'USDT on TRON (TRC-20)',
    decimals: 6,
    tokenContract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    tokenStandard: 'TRC-20',
    addressFamily: 'tron',
    minConfirmations: 19,
    reorgRule:
      'Hold order and revoke SPX credit if solidified confirmations drop below 19.',
    requiresDualSource: false,
    explorerBaseUrl: 'https://tronscan.org/#/transaction/',
    xpubEnvVar: 'TRON_WATCH_ONLY_XPUB',
  },
};

export function getAssetNetworkConfig(network: IcoPaymentNetwork): AssetNetworkConfig {
  const cfg = ASSET_NETWORK_CONFIGS[network];
  if (!cfg) {
    throw new Error(`Unsupported payment network: ${String(network)}`);
  }
  return cfg;
}

export function isAssetValidForNetwork(asset: IcoAssetSymbol, network: IcoPaymentNetwork): boolean {
  const cfg = ASSET_NETWORK_CONFIGS[network];
  return Boolean(cfg && cfg.asset === asset);
}

/**
 * Verifies an observed on-chain token contract against the canonical verified contract
 * for the order's network and asset. Rejects wrong tokens and tokens sent on native slots.
 */
export function verifyTokenContractForOrder(
  network: IcoPaymentNetwork,
  asset: IcoAssetSymbol,
  observedContract: string | null | undefined
): { ok: boolean; reason?: 'wrong_network' | 'wrong_token' } {
  const cfg = ASSET_NETWORK_CONFIGS[network];
  if (!cfg || cfg.asset !== asset) {
    return { ok: false, reason: 'wrong_network' };
  }
  const normalizedObserved = typeof observedContract === 'string' ? observedContract.trim() : '';
  if (cfg.tokenContract === null) {
    // Native asset (BTC, ZEC, ETH): reject if a token contract was supplied.
    if (normalizedObserved.length > 0) {
      return { ok: false, reason: 'wrong_token' };
    }
    return { ok: true };
  }
  // Token asset (USDT): must strictly match canonical verified contract.
  if (!normalizedObserved) {
    return { ok: false, reason: 'wrong_token' };
  }
  if (network === 'TRON (TRC-20)') {
    // Base58Check addresses are case-sensitive.
    return normalizedObserved === cfg.tokenContract
      ? { ok: true }
      : { ok: false, reason: 'wrong_token' };
  }
  return normalizedObserved.toLowerCase() === cfg.tokenContract.toLowerCase()
    ? { ok: true }
    : { ok: false, reason: 'wrong_token' };
}
