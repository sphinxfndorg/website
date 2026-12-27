export interface NetworkStatusResponse {
  connected: boolean;
  mode: 'live' | 'development';
  endpointConfigured: boolean;
  networkName: string;
  protocolStatus: string;
  consensus: string;
  implementation: string;
  license: string;
  latestBlockHeight: number | null;
  latestBlockHash: string | null;
  validatorCount: number | null;
  checkedAt: string;
  notice: string;
}

export interface ExplorerLookupResult {
  found: boolean;
  connected: boolean;
  queryType: 'spif_address' | 'block_height' | 'hash' | 'unknown';
  normalizedQuery: string;
  isValidFormat: boolean;
  message: string;
  rawPayload?: Record<string, unknown>;
}

const DEFAULT_RPC_URL = (import.meta.env.VITE_SPHINX_RPC_URL as string | undefined)?.trim() || '';
const DEFAULT_EXPLORER_API =
  (import.meta.env.VITE_SPHINX_EXPLORER_API_URL as string | undefined)?.trim() || '';

function sanitizeRpcEndpoint(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isLoopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.username || parsed.password) return '';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) return '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return '';
  }
}

export function getConfiguredEndpoints(overrideRpc?: string) {
  const rpcUrl = sanitizeRpcEndpoint(overrideRpc || DEFAULT_RPC_URL);
  const explorerApiUrl = sanitizeRpcEndpoint(DEFAULT_EXPLORER_API);
  return {
    rpcUrl,
    explorerApiUrl,
    isConfigured: Boolean(rpcUrl || explorerApiUrl),
  };
}

/**
 * Validates whether a string matches the documented SPIF address specification:
 * Prefix "SPIF" followed by 64 hex characters (optionally grouped in 4-char blocks).
 */
export function validateSpifAddress(input: string): {
  valid: boolean;
  normalized: string;
  hexBody: string;
  reason?: string;
} {
  const cleaned = input.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned.startsWith('SPIF')) {
    return {
      valid: false,
      normalized: input.trim(),
      hexBody: '',
      reason: 'Address must begin with the SPIF prefix.',
    };
  }
  const hexBody = cleaned.slice(4);
  if (!/^[0-9A-F]{64}$/.test(hexBody)) {
    return {
      valid: false,
      normalized: input.trim(),
      hexBody,
      reason: `Expected 64 hexadecimal characters (32 bytes) after SPIF prefix; found ${hexBody.length}.`,
    };
  }
  const grouped = hexBody.match(/.{1,4}/g)?.join(' ') ?? hexBody;
  return {
    valid: true,
    normalized: `SPIF ${grouped}`,
    hexBody,
  };
}

export function classifyExplorerQuery(raw: string): {
  queryType: ExplorerLookupResult['queryType'];
  isValidFormat: boolean;
  normalized: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { queryType: 'unknown', isValidFormat: false, normalized: '' };
  }
  if (/^spif/i.test(trimmed)) {
    const check = validateSpifAddress(trimmed);
    return {
      queryType: 'spif_address',
      isValidFormat: check.valid,
      normalized: check.normalized,
    };
  }
  if (/^\d+$/.test(trimmed)) {
    return {
      queryType: 'block_height',
      isValidFormat: true,
      normalized: trimmed,
    };
  }
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(trimmed)) {
    return {
      queryType: 'hash',
      isValidFormat: true,
      normalized: trimmed.toLowerCase(),
    };
  }
  return { queryType: 'unknown', isValidFormat: false, normalized: trimmed };
}

/**
 * Fetches live network status from a configured Go RPC / Explorer API endpoint.
 * Never fabricates blocks, transactions, or metrics if unavailable.
 */
export async function fetchNetworkStatus(overrideRpc?: string): Promise<NetworkStatusResponse> {
  const { rpcUrl, explorerApiUrl } = getConfiguredEndpoints(overrideRpc);
  const target = explorerApiUrl || rpcUrl;

  const baseStatus: NetworkStatusResponse = {
    connected: false,
    mode: 'development',
    endpointConfigured: Boolean(target),
    networkName: 'Sphinx Chain',
    protocolStatus: 'Under Active Development (Phase 1)',
    consensus: 'PBFT + Non-RSA Class-Group VDF',
    implementation: 'Go (MIT Open Source)',
    license: 'MIT License',
    latestBlockHeight: null,
    latestBlockHash: null,
    validatorCount: null,
    checkedAt: new Date().toISOString(),
    notice:
      'Public RPC / Devnet API is not yet live in this environment. Core protocol modules are built in Go and public Devnet is scheduled for Phase 2.',
  };

  if (!target) {
    return baseStatus;
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${target.replace(/\/$/, '')}/status`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!res.ok) {
      return {
        ...baseStatus,
        notice: `Configured endpoint responded with HTTP ${res.status}. Live telemetry unavailable.`,
      };
    }

    const data = (await res.json()) as Record<string, unknown>;
    const height =
      typeof data.latest_block_height === 'number'
        ? data.latest_block_height
        : typeof data.blockHeight === 'number'
          ? data.blockHeight
          : null;
    const hash =
      typeof data.latest_block_hash === 'string'
        ? data.latest_block_hash
        : typeof data.blockHash === 'string'
          ? data.blockHash
          : null;
    const validators =
      typeof data.validator_count === 'number' ? data.validator_count : null;

    return {
      ...baseStatus,
      connected: true,
      mode: 'live',
      latestBlockHeight: height,
      latestBlockHash: hash,
      validatorCount: validators,
      notice: 'Connected to configured Sphinx RPC node.',
    };
  } catch {
    return {
      ...baseStatus,
      notice:
        'Configured RPC endpoint could not be reached from the browser. Displaying verified static protocol status.',
    };
  }
}

/**
 * Modular lookup adapter for blocks, transactions, and SPIF addresses.
 * Returns an explicit integration state rather than synthetic blockchain records.
 */
export async function lookupExplorerQuery(
  query: string,
  overrideRpc?: string
): Promise<ExplorerLookupResult> {
  const classified = classifyExplorerQuery(query);
  const { rpcUrl, explorerApiUrl } = getConfiguredEndpoints(overrideRpc);
  const target = explorerApiUrl || rpcUrl;

  if (!classified.isValidFormat) {
    return {
      found: false,
      connected: false,
      queryType: classified.queryType,
      normalizedQuery: classified.normalized,
      isValidFormat: false,
      message:
        'Input does not match a valid SPIF address (SPIF + 64 hex chars), block height, or 64-character hex hash.',
    };
  }

  if (!target) {
    return {
      found: false,
      connected: false,
      queryType: classified.queryType,
      normalizedQuery: classified.normalized,
      isValidFormat: true,
      message:
        'Format verified. No live Sphinx RPC or Explorer API endpoint is configured in this session; connect a local Go node or open blocks.sphinxfnd.org.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `${target.replace(/\/$/, '')}/search?q=${encodeURIComponent(classified.normalized)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }
    );
    window.clearTimeout(timer);

    if (!res.ok) {
      return {
        found: false,
        connected: false,
        queryType: classified.queryType,
        normalizedQuery: classified.normalized,
        isValidFormat: true,
        message: `Explorer endpoint returned HTTP ${res.status}.`,
      };
    }

    const payload = (await res.json()) as Record<string, unknown>;
    return {
      found: true,
      connected: true,
      queryType: classified.queryType,
      normalizedQuery: classified.normalized,
      isValidFormat: true,
      message: 'Record retrieved from configured Sphinx Explorer API.',
      rawPayload: payload,
    };
  } catch {
    return {
      found: false,
      connected: false,
      queryType: classified.queryType,
      normalizedQuery: classified.normalized,
      isValidFormat: true,
      message:
        'Unable to reach the configured Explorer API endpoint. Verify CORS and node availability or use blocks.sphinxfnd.org.',
    };
  }
}
