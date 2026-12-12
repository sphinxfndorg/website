import { configuredSpifSiteDomain } from './environment.js';

const NETWORKS = [
  'Ethereum (ERC-20)', 'Arbitrum One', 'BNB Smart Chain (BEP-20)', 'Polygon (POS)', 'TRON (TRC-20)',
];
const DEFAULT_NOTIFICATIONS = { paymentUpdates: true, stageAlerts: true, mainnetLaunch: true, securityAlerts: true };
const EXPLORERS = {
  'Ethereum (ERC-20)': ['https://etherscan.io/tx/', 12],
  'Arbitrum One': ['https://arbiscan.io/tx/', 20],
  'BNB Smart Chain (BEP-20)': ['https://bscscan.com/tx/', 15],
  'Polygon (POS)': ['https://polygonscan.com/tx/', 32],
  'TRON (TRC-20)': ['https://tronscan.org/#/transaction/', 19],
};

const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const fail = (message, status = 400) => json({ error: message }, status);
const realPaymentsEnabled = (env) => env.PAYMENTS_ENABLED === 'true';
const nowIso = () => new Date().toISOString();
const newId = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const readJson = async (request, maximumBytes = 32_768) => {
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maximumBytes)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
};

function safeJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

function parseUnits(value, decimals) {
  if (typeof value !== 'string' || !/^\d+(\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > decimals) return null;
  return BigInt(whole) * (10n ** BigInt(decimals)) + BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0');
}

function formatUnits(value, decimals) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = (value % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}

function allocationUnits(amountMicros, price) {
  const priceUnits = parseUnits(price, 18);
  if (!priceUnits || priceUnits <= 0n) return null;
  return (amountMicros * 10n ** 20n) / priceUnits;
}

function isValidWallet(network, address) {
  if (typeof address !== 'string') return false;
  if (network === 'TRON (TRC-20)') return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
  return /^0x[a-f0-9]{40}$/i.test(address);
}

function normalizeSpifAddress(value) {
  if (typeof value !== 'string') return null;
  const compact = value.trim().toUpperCase().replace(/[\s-]/g, '');
  if (!/^SPIF[0-9A-F]{64}$/.test(compact)) return null;
  return `SPIF ${compact.slice(4).match(/.{4}/g).join(' ')}`;
}

function spifVerifierUrl(env) {
  if (typeof env.SPIF_VERIFIER_URL !== 'string' || !env.SPIF_VERIFIER_URL.trim()) return null;
  try {
    const url = new URL(env.SPIF_VERIFIER_URL);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

async function rateLimit(env, key, maximum, windowSeconds = 900) {
  const keyHash = await digestToken(key);
  const now = Math.floor(Date.now() / 1000);
  const previous = await env.DB.prepare('SELECT attempts,window_started_at AS started,locked_until AS locked FROM login_attempts WHERE key_hash=?').bind(keyHash).first();
  if (previous?.locked > now) return false;
  const started = previous && now - previous.started < windowSeconds ? previous.started : now;
  const attempts = started === previous?.started ? previous.attempts + 1 : 1;
  await env.DB.prepare(`INSERT INTO login_attempts (key_hash,attempts,window_started_at,locked_until) VALUES (?,?,?,?)
    ON CONFLICT(key_hash) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until`)
    .bind(keyHash, attempts, started, attempts >= maximum ? now + windowSeconds : 0).run();
  return attempts <= maximum;
}

function rowToInvestor(row) {
  return {
    id: row.id, name: row.name, email: row.email, walletAddress: row.wallet_address,
    spifAddress: row.spif_address || '', spifStatus: row.spif_status || 'unverified',
    preferredNetwork: row.preferred_network, registrationDate: row.registration_date,
    accountStatus: row.account_status, twoFactorEnabled: false,
    notifications: safeJson(row.notifications_json, DEFAULT_NOTIFICATIONS), country: row.country,
    investorType: row.investor_type,
  };
}

function rowToStage(row) {
  return {
    id: row.id, name: row.name, shortName: row.short_name, tokenPrice: row.token_price,
    status: row.status, enabled: Boolean(row.enabled), minInvestmentUsdt: row.min_investment_usdt,
    maxInvestmentUsdt: row.max_investment_usdt, tokenAllocationCap: row.token_allocation_cap,
    startDate: row.start_date, endDate: row.end_date, description: row.description,
  };
}

function rowToInvestment(row) {
  const history = [{
    timestamp: row.submitted_at, status: 'Pending Verification', actor: row.investor_id,
    note: 'Payment submitted by investor; awaiting manual review.',
  }];
  if (row.reviewed_at) history.push({
    timestamp: row.reviewed_at, status: row.payment_status, actor: row.reviewed_by_email || 'admin',
    note: row.rejection_reason || row.admin_notes || '',
  });
  return {
    id: row.id, investorId: row.investor_id, investorName: row.investor_name,
    saleStageId: row.sale_stage_id, saleStageName: row.stage_name,
    tokenPriceSnapshot: row.token_price_snapshot, usdtAmount: row.amount_usdt,
    spxAllocation: row.allocation_spx, paymentStatus: row.payment_status,
    allocationStatus: row.payment_status === 'Verified' ? 'Confirmed' : row.payment_status === 'Rejected' ? 'Cancelled' : 'Pending Verification',
    distributionStatus: 'Disabled', investmentDate: row.submitted_at, network: row.chain,
    senderWallet: row.sender_wallet, treasuryWallet: row.treasury_wallet || '', txHash: row.tx_hash,
    adminNotes: row.admin_notes || undefined, rejectionReason: row.rejection_reason || undefined,
    verificationHistory: history,
  };
}

async function getConfig(env) {
  const rows = await env.DB.prepare('SELECT key, value_json FROM portal_config').all();
  return Object.fromEntries(rows.results.map((row) => [row.key, safeJson(row.value_json, {})]));
}

function auditStatement(env, user, action, targetId, details, timestamp = nowIso()) {
  return env.DB.prepare(`INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?)`).bind(timestamp, user.id, user.email, action, targetId, details);
}

async function writeAudit(env, user, action, targetId, details) {
  await auditStatement(env, user, action, targetId, details).run();
}

async function isAdmin(user) {
  return user?.role === 'admin';
}

export async function handlePortalData(request, env, url, user) {
  const admin = await isAdmin(user);
  if (url.pathname === '/api/portal' && request.method === 'GET') {
    if (!user) return fail('Authentication required.', 401);
    const config = await getConfig(env);
    const investorRows = await env.DB.prepare(admin
      ? 'SELECT * FROM investors ORDER BY registration_date DESC'
      : 'SELECT * FROM investors WHERE id = ?').bind(...(admin ? [] : [user.investorId])).all();
    const stageRows = await env.DB.prepare('SELECT * FROM sale_stages ORDER BY CASE id WHEN \'angel\' THEN 1 WHEN \'private\' THEN 2 ELSE 3 END').all();
    const investmentQuery = admin
      ? `SELECT i.*, p.name AS investor_name, s.name AS stage_name, u.email AS reviewed_by_email,
           t.value_json AS treasury_json
           FROM investments i JOIN investors p ON p.id=i.investor_id JOIN sale_stages s ON s.id=i.sale_stage_id
           LEFT JOIN users u ON u.id=i.reviewed_by LEFT JOIN portal_config t ON t.key='treasury'
           ORDER BY i.submitted_at DESC`
      : `SELECT i.*, p.name AS investor_name, s.name AS stage_name, u.email AS reviewed_by_email,
           t.value_json AS treasury_json
           FROM investments i JOIN investors p ON p.id=i.investor_id JOIN sale_stages s ON s.id=i.sale_stage_id
           LEFT JOIN users u ON u.id=i.reviewed_by LEFT JOIN portal_config t ON t.key='treasury'
           WHERE i.investor_id=? ORDER BY i.submitted_at DESC`;
    const investmentRows = await env.DB.prepare(investmentQuery).bind(...(admin ? [] : [user.investorId])).all();
    const investments = investmentRows.results.map((row) => {
      const treasury = safeJson(row.treasury_json, { networks: {} });
      return rowToInvestment({ ...row, treasury_wallet: treasury.networks?.[row.chain]?.address || '' });
    });
    const txns = investmentRows.results.map((row) => ({
      id: `TXN-${row.id}`, investmentId: row.id, investorId: row.investor_id, txHash: row.tx_hash,
      fromWallet: row.sender_wallet, toWallet: safeJson(row.treasury_json, { networks: {} }).networks?.[row.chain]?.address || '',
      network: row.chain, amountUsdt: row.amount_usdt, saleStageId: row.sale_stage_id,
      saleStageName: row.stage_name, status: row.payment_status, timestamp: row.submitted_at,
    }));
    const auditRows = admin
      ? await env.DB.prepare('SELECT id, timestamp, actor_email AS actor, action, target_id AS targetId, details, \'System\' AS category FROM audit_events ORDER BY id DESC LIMIT 200').all()
      : { results: [] };
    const notificationRows = await env.DB.prepare(admin
      ? "SELECT * FROM notifications WHERE recipient_role='admin' ORDER BY created_at DESC LIMIT 100"
      : "SELECT * FROM notifications WHERE investor_id=? ORDER BY created_at DESC LIMIT 100").bind(...(admin ? [] : [user.investorId])).all();
    const networkRows = Object.fromEntries(NETWORKS.map((network) => [network, {
      network, address: '', contractAddress: '', assetSymbol: 'USDT',
      confirmationsRequired: EXPLORERS[network][1], explorerBaseUrl: EXPLORERS[network][0],
      ...(config.treasury?.networks?.[network] || {}),
    }]));
    const investor = investorRows.results[0] ? rowToInvestor(investorRows.results[0]) : null;
    return json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role, investorId: user.investorId },
      investors: investorRows.results.map(rowToInvestor), stages: stageRows.results.map(rowToStage), investments,
      transactions: txns, auditLogs: auditRows.results, priceChangeLogs: [],
      notifications: notificationRows.results.map((row) => ({
        id: row.id, investorId: row.investor_id, recipientRole: row.recipient_role,
        title: row.title, message: row.message, category: row.category, timestamp: row.created_at,
        read: Boolean(row.read_at),
      })),
      mainnetConfig: { mainnetStatus: 'Coming Soon', distributionStatus: 'Pre-Launch Locked', claimAvailable: false, spxTokenContract: '', launchAnnouncement: 'Token claiming and distribution are disabled.', distributionStartDate: null },
      treasuryConfig: { ...config.treasury, networks: networkRows },
      realPaymentsEnabled: realPaymentsEnabled(env),
      supportTickets: admin ? (await env.DB.prepare(`SELECT t.id,t.investor_id AS investorId,i.name AS investorName,i.email AS investorEmail,
        t.category,t.subject,t.message,t.status,t.created_at AS createdAt FROM support_tickets t
        JOIN investors i ON i.id=t.investor_id ORDER BY t.created_at DESC LIMIT 200`).all()).results : [],
      currentInvestor: investor,
    });
  }

  if (url.pathname === '/api/auth/me' || url.pathname.startsWith('/api/auth/')) return null;
  if (!user) return fail('Authentication required.', 401);
  if (url.pathname.startsWith('/api/admin/') && !admin) return fail('Administrator access required.', 403);

  if (url.pathname === '/api/investor/spif/challenge' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await rateLimit(env, `spif-challenge:${user.id}`, 5)) return fail('Too many SPIF link challenges. Try again later.', 429);
    const body = await readJson(request);
    const address = normalizeSpifAddress(body?.address);
    if (!address) return fail('Enter a valid SPIF address copied from USI.');
    const investor = await env.DB.prepare('SELECT id,spif_address,spif_status FROM investors WHERE id=? AND user_id=?')
      .bind(user.investorId, user.id).first();
    if (!investor) return fail('Investor account not found.', 404);
    if (investor.spif_status === 'verified' && investor.spif_address?.toUpperCase() !== address.toUpperCase()) {
      return fail('A verified SPIF address cannot be changed from this screen. Contact portal support.', 409);
    }
    if (investor.spif_status === 'verified') return fail('This SPIF address is already verified.', 409);
    const claimed = await env.DB.prepare('SELECT id FROM investors WHERE spif_address=? COLLATE NOCASE AND id<>?')
      .bind(address, investor.id).first();
    if (claimed) return fail('That SPIF address is already linked to another investor.', 409);

    const id = crypto.randomUUID();
    const nonce = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const created = Math.floor(Date.now() / 1000);
    const expires = created + 15 * 60;
    const chainId = String(env.SPHINX_CHAIN_ID || '7331');
    if (!/^\d{1,20}$/.test(chainId) || BigInt(chainId) === 0n) return fail('Sphinx chain ID is not configured correctly.', 503);
    const siteDomain = configuredSpifSiteDomain(env);
    if (!siteDomain) return fail('The SPIF site domain is not configured for this Worker environment.', 503);
    const challenge = [
      'SPHINX:SPIF-OWNERSHIP:V1',
      `site=${siteDomain}`,
      `chain_id=${chainId}`,
      `investor_id=${investor.id}`,
      `spif_address=${address}`,
      `challenge_id=${id}`,
      `nonce=${nonce}`,
      `expires_at=${expires}`,
    ].join('\n');
    try {
      await env.DB.batch([
        env.DB.prepare(`UPDATE investors SET spif_address=?,spif_status='unverified' WHERE id=? AND user_id=?`)
          .bind(address, investor.id, user.id),
        env.DB.prepare(`UPDATE spif_link_challenges SET used_at=? WHERE investor_id=? AND used_at IS NULL`)
          .bind(created, investor.id),
        env.DB.prepare(`INSERT INTO spif_link_challenges (id,investor_id,address,challenge_text,created_at,expires_at)
          VALUES (?,?,?,?,?,?)`).bind(id, investor.id, address, challenge, created, expires),
        auditStatement(env, user, 'Issued SPIF Ownership Challenge', investor.id, 'Issued a 15-minute single-use SPIF address ownership challenge.'),
      ]);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE')) return fail('That SPIF address is already linked to another investor.', 409);
      throw error;
    }
    return json({ ok: true, challengeId: id, address, challenge, expiresAt: new Date(expires * 1000).toISOString(),
      proofVerificationAvailable: Boolean(spifVerifierUrl(env) && typeof env.SPIF_VERIFIER_TOKEN === 'string' && env.SPIF_VERIFIER_TOKEN.length >= 32) }, 201);
  }

  if (url.pathname === '/api/investor/spif/verify' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await rateLimit(env, `spif-proof:${user.id}`, 10)) return fail('Too many SPIF proof attempts. Try again later.', 429);
    const body = await readJson(request);
    const challengeId = typeof body?.challengeId === 'string' && body.challengeId.length <= 64 ? body.challengeId : '';
    const signature = typeof body?.signature === 'string' && body.signature.length <= 200_000 ? body.signature : '';
    const publicKey = typeof body?.publicKey === 'string' && body.publicKey.length <= 20_000 ? body.publicKey : '';
    if (!challengeId || !signature || !publicKey) return fail('Challenge ID, signature, and public key are required.');
    const challenge = await env.DB.prepare(`SELECT id,investor_id,address,challenge_text,expires_at,used_at
      FROM spif_link_challenges WHERE id=? AND investor_id=?`).bind(challengeId, user.investorId).first();
    if (!challenge || challenge.used_at || challenge.expires_at <= Math.floor(Date.now() / 1000)) {
      return fail('This SPIF challenge is invalid, expired, or already used.', 409);
    }
    const verifierUrl = spifVerifierUrl(env);
    if (!verifierUrl || typeof env.SPIF_VERIFIER_TOKEN !== 'string' || env.SPIF_VERIFIER_TOKEN.length < 32) {
      return fail('Authenticated SPIF proof verification is not configured. The address remains unverified.', 503);
    }

    let verdict;
    try {
      const result = await fetch(`${verifierUrl}/v1/verify-ownership`, {
        method: 'POST', headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${env.SPIF_VERIFIER_TOKEN}`,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ challenge: challenge.challenge_text, signature, publicKey, expectedAddress: challenge.address }),
      });
      if (!result.ok) return fail('SPIF verifier is unavailable. The address remains unverified.', 503);
      verdict = await result.json();
    } catch {
      return fail('SPIF verifier is unavailable. The address remains unverified.', 503);
    }
    const usedAt = Math.floor(Date.now() / 1000);
    const consumed = await env.DB.prepare(`UPDATE spif_link_challenges SET used_at=? WHERE id=? AND investor_id=? AND used_at IS NULL AND expires_at>?`)
      .bind(usedAt, challengeId, user.investorId, usedAt).run();
    if (!consumed.meta.changes) return fail('The SPIF challenge could not be consumed. Request a new challenge.', 409);

    const derivedAddress = normalizeSpifAddress(verdict?.address);
    if (verdict?.valid !== true || !derivedAddress || derivedAddress.toUpperCase() !== challenge.address.toUpperCase()) {
      return fail('The SPIF signature could not be verified for this address. The challenge has been used.', 400);
    }

    const results = await env.DB.batch([
      env.DB.prepare(`UPDATE investors SET spif_status='verified' WHERE id=? AND user_id=? AND spif_address=? COLLATE NOCASE
        AND EXISTS (SELECT 1 FROM spif_link_challenges WHERE id=? AND used_at=?)`)
        .bind(user.investorId, user.id, challenge.address, challengeId, usedAt),
      env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
        SELECT ?,?,?, 'Verified SPIF Address', ?, 'USI SPHINCS+ ownership proof verified by the configured protocol verifier.'
        WHERE EXISTS (SELECT 1 FROM spif_link_challenges WHERE id=? AND used_at=?)`)
        .bind(nowIso(), user.id, user.email, user.investorId, challengeId, usedAt),
    ]);
    if (!results[0]?.meta?.changes || !results[1]?.meta?.changes) return fail('The SPIF challenge could not be consumed. Request a new challenge.', 409);
    return json({ ok: true, address: challenge.address, status: 'verified' });
  }

  if (url.pathname === '/api/claims' || url.pathname.startsWith('/api/claims/')) {
    return fail('SPX claims are disabled. A verified SPIF link and an implemented, enabled claim system are required.', 403);
  }

  if (url.pathname === '/api/payments' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    const config = await getConfig(env);
    if (!realPaymentsEnabled(env)) return fail('Payments are closed. Payment submissions are disabled.', 403);
    const investorIdentity = await env.DB.prepare('SELECT spif_address,spif_status FROM investors WHERE id=? AND user_id=?')
      .bind(user.investorId, user.id).first();
    if (!investorIdentity || investorIdentity.spif_status !== 'verified' || !investorIdentity.spif_address) {
      return fail('Link and verify your SPIF address in Account Settings before purchasing SPX.', 403);
    }
    const body = await readJson(request);
    if (!body) return fail('Invalid request body.');
    const stage = await env.DB.prepare('SELECT * FROM sale_stages WHERE id=? AND enabled=1 AND status=\'Active\'').bind(body.stageId).first();
    if (!stage) return fail('Selected sale stage is not active.');
    const today = new Date().toISOString().slice(0, 10);
    if (!stage.start_date || !stage.end_date || today < stage.start_date || today > stage.end_date) return fail('Selected sale stage is outside its configured sale dates.');
    const treasury = config.treasury?.networks?.[body.chain];
    if (!NETWORKS.includes(body.chain) || !treasury?.address || !treasury?.contractAddress) return fail('This payment network is not configured.');
    if (!isValidWallet(body.chain, treasury.address) || !isValidWallet(body.chain, treasury.contractAddress)) return fail('This payment network has an invalid receiving address configuration.', 503);
    if (body.asset !== (treasury.assetSymbol || 'USDT')) return fail('Unsupported payment asset for this network.');
    const hash = typeof body.txHash === 'string' ? body.txHash.trim().toLowerCase() : '';
    const hashPattern = body.chain === 'TRON (TRC-20)' ? /^[a-f\d]{64}$/i : /^0x[a-f\d]{64}$/i;
    if (!hashPattern.test(hash)) return fail('Enter a valid transaction hash for the selected network.');
    if (!isValidWallet(body.chain, body.senderWallet)) return fail('Enter a valid sender wallet for the selected network.');
    const amount = parseUnits(String(body.usdtAmount), 6);
    const minimum = parseUnits(stage.min_investment_usdt, 6);
    const maximum = parseUnits(stage.max_investment_usdt, 6);
    if (amount === null || amount <= 0n || minimum === null || maximum === null || amount < minimum || amount > maximum) return fail('Payment amount is invalid or outside this sale stage limits.');
    const allocation = allocationUnits(amount, stage.token_price);
    const cap = parseUnits(stage.token_allocation_cap, 8);
    if (allocation === null || cap === null || allocation > 9_000_000_000_000_000_000n || cap > 9_000_000_000_000_000_000n) return fail('Sale stage allocation configuration is invalid.', 503);
    const investor = await env.DB.prepare('SELECT * FROM investors WHERE id=? AND user_id=? AND account_status!=\'Suspended\'').bind(user.investorId, user.id).first();
    if (!investor) return fail('Investor record is unavailable or suspended.', 403);
    if (investor.account_status !== 'Verified') return fail('Your investor account must be verified before submitting a payment.', 403);
    const id = newId('INV');
    const timestamp = nowIso();
    const allocationText = formatUnits(allocation, 8);
    const amountText = formatUnits(amount, 6);
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO investments (id, investor_id, sale_stage_id, chain, asset, tx_hash, amount_usdt,
          amount_usdt_micros, token_price_snapshot, allocation_spx, allocation_units, payment_status,
          treasury_wallet, sender_wallet, submitted_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?
          WHERE ? + COALESCE((SELECT SUM(allocation_units) FROM investments WHERE sale_stage_id=? AND payment_status!='Rejected'),0) <= ?`)
          .bind(id, investor.id, stage.id, body.chain, body.asset, hash, amountText, Number(amount), stage.token_price, allocationText, allocation.toString(), treasury.address, String(body.senderWallet).slice(0, 128), timestamp, allocation.toString(), stage.id, cap.toString()),
        env.DB.prepare(`INSERT INTO notifications (id, investor_id, recipient_role, title, message, category, created_at)
          VALUES (?, ?, 'investor', 'Payment submitted', ?, 'payment', ?)`)
          .bind(newId('NTF'), investor.id, `Submission ${id} is pending manual review.`, timestamp),
        env.DB.prepare(`INSERT INTO notifications (id, recipient_role, title, message, category, created_at)
          VALUES (?, 'admin', 'Payment awaiting review', ?, 'payment', ?)`)
          .bind(newId('NTF'), `${investor.name} submitted ${amountText} ${body.asset} on ${body.chain}.`, timestamp),
        env.DB.prepare(`INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
          VALUES (?, ?, ?, 'Submitted Payment', ?, ?)`)
          .bind(timestamp, user.id, user.email, id, `Submitted ${amountText} ${body.asset} on ${body.chain}; pending manual review.`),
      ]);
      const inserted = await env.DB.prepare('SELECT id FROM investments WHERE id=?').bind(id).first();
      if (!inserted) return fail('Requested allocation exceeds this stage remaining cap.', 409);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE')) return fail('This chain and transaction hash have already been submitted.', 409);
      throw error;
    }
    return json({ ok: true, investmentId: id, allocation: allocationText, paymentStatus: 'Pending' }, 201);
  }

  const reviewMatch = url.pathname.match(/^\/api\/admin\/investments\/([^/]+)\/review$/);
  if (reviewMatch && request.method === 'POST') {
    const body = await readJson(request);
    if (!body || !['Verified', 'Rejected'].includes(body.decision)) return fail('Choose an approval or rejection decision.');
    if (body.decision === 'Verified' && !realPaymentsEnabled(env)) return fail('Payments are closed. Payment approvals are disabled.', 403);
    const note = String(body.note || '').trim().slice(0, 1000);
    if (!note) return fail('A review note is required.');
    const timestamp = nowIso();
    const update = env.DB.prepare(`UPDATE investments SET payment_status=?, reviewed_at=?, reviewed_by=?,
      admin_notes=?, rejection_reason=? WHERE id=? AND payment_status='Pending'`)
      .bind(body.decision, timestamp, user.id, note, body.decision === 'Rejected' ? note : null, reviewMatch[1]);
    const actor = body.decision === 'Verified' ? 'Approved Payment' : 'Rejected Payment';
    const audit = env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
      SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM investments WHERE id=? AND reviewed_at=? AND reviewed_by=?)`)
      .bind(timestamp, user.id, user.email, actor, reviewMatch[1], note, reviewMatch[1], timestamp, user.id);
    const notification = env.DB.prepare(`INSERT INTO notifications (id,investor_id,recipient_role,title,message,category,created_at)
      SELECT ?,investor_id,'investor',?,?, 'payment',? FROM investments WHERE id=? AND reviewed_at=? AND reviewed_by=?`)
      .bind(newId('NTF'), `Payment ${body.decision === 'Verified' ? 'approved' : 'rejected'}`, `Payment ${reviewMatch[1]}: ${note}`, timestamp, reviewMatch[1], timestamp, user.id);
    const reviewResults = await env.DB.batch([update, audit, notification]);
    if (!reviewResults[0].meta.changes) return fail('Pending payment not found or already reviewed.', 409);
    return json({ ok: true });
  }

  if (url.pathname === '/api/admin/investors' && request.method === 'POST') {
    if (!await rateLimit(env, `invite:${user.id}`, 8)) return fail('Too many investor invites were created. Try again later.', 429);
    const body = await readJson(request);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || !name || name.length > 120) return fail('Enter a valid investor name and email.');
    const id = `SPX-INV-${crypto.randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
    const userId = crypto.randomUUID();
    const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const timestamp = nowIso();
    const expires = Math.floor(Date.now() / 1000) + 86_400;
    const hash = await digestToken(token);
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO users (id,email,name,role,investor_id,password_hash,status,created_at)
          VALUES (?,?,?,'investor',?,NULL,'invited',?)`).bind(userId, email, name, id, Math.floor(Date.now() / 1000)),
        env.DB.prepare(`INSERT INTO investors (id,user_id,name,email,country,investor_type,registration_date)
          VALUES (?,?,?,?,?,?,?)`).bind(id, userId, name, email, String(body.country || '').slice(0, 100), ['Individual', 'Institutional', 'Syndicate'].includes(body.investorType) ? body.investorType : 'Individual', timestamp),
        env.DB.prepare(`INSERT INTO token_links (token_hash,user_id,purpose,expires_at,created_by,created_at)
          VALUES (?,?,'invite',?,?,?)`).bind(hash, userId, expires, user.id, Math.floor(Date.now() / 1000)),
        env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
          VALUES (?, ?, ?, 'Created Investor Invite', ?, ?)`)
          .bind(timestamp, user.id, user.email, id, `Created an invite for ${email}.`),
      ]);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE')) return fail('An account already exists for this email.', 409);
      throw error;
    }
    const portalOrigin = env.PORTAL_ORIGIN || 'https://spx.sphinxfnd.org';
    return json({ investorId: id, inviteUrl: `${portalOrigin}/invite/${token}`, expiresAt: new Date(expires * 1000).toISOString() }, 201);
  }

  const resetMatch = url.pathname.match(/^\/api\/admin\/investors\/([^/]+)\/reset-link$/);
  if (resetMatch && request.method === 'POST') {
    if (!await rateLimit(env, `reset:${user.id}`, 8)) return fail('Too many password reset links were issued. Try again later.', 429);
    const target = await env.DB.prepare('SELECT id FROM users WHERE investor_id=? AND status=\'active\'').bind(resetMatch[1]).first();
    if (!target) return fail('Active investor account not found.', 404);
    const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const expires = Math.floor(Date.now() / 1000) + 86_400;
    const timestamp = Math.floor(Date.now() / 1000);
    await env.DB.batch([
      env.DB.prepare("UPDATE token_links SET used_at=? WHERE user_id=? AND purpose='password_reset' AND used_at IS NULL").bind(nowIso(), target.id),
      env.DB.prepare("INSERT INTO token_links (token_hash,user_id,purpose,expires_at,created_by,created_at) VALUES (?,?,'password_reset',?,?,?)")
        .bind(await digestToken(token), target.id, expires, user.id, timestamp),
      env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
        VALUES (?, ?, ?, 'Issued Password Reset Link', ?, 'Issued a single-use password reset link.')`)
        .bind(nowIso(), user.id, user.email, resetMatch[1]),
    ]);
    const portalOrigin = env.PORTAL_ORIGIN || 'https://spx.sphinxfnd.org';
    return json({ resetUrl: `${portalOrigin}/reset-password/${token}`, expiresAt: new Date(expires * 1000).toISOString() }, 201);
  }

  if (url.pathname === '/api/investor/profile' && request.method === 'PATCH') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    const body = await readJson(request);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const wallet = typeof body?.walletAddress === 'string' ? body.walletAddress.trim() : '';
    const network = body?.preferredNetwork;
    if (!name || name.length > 120 || wallet.length > 128 || !NETWORKS.includes(network)) return fail('Profile fields are invalid.');
    const notifications = JSON.stringify(Object.fromEntries(Object.entries(DEFAULT_NOTIFICATIONS).map(([key, fallback]) => [key, Boolean(body.notifications?.[key] ?? fallback)])));
    await env.DB.prepare(`UPDATE investors SET name=?,country=?,wallet_address=?,preferred_network=?,notifications_json=?
      WHERE id=? AND user_id=?`).bind(name, String(body.country || '').slice(0,100), wallet, network, notifications, user.investorId, user.id).run();
    await writeAudit(env, user, 'Updated Investor Profile', user.investorId, 'Investor updated own profile details.');
    return json({ ok: true });
  }

  const adminInvestorMatch = url.pathname.match(/^\/api\/admin\/investors\/([^/]+)$/);
  if (adminInvestorMatch && request.method === 'PATCH') {
    const body = await readJson(request);
    const allowedStatuses = ['Verified', 'Pending KYC', 'Suspended'];
    const allowedTypes = ['Individual', 'Institutional', 'Syndicate'];
    const existing = await env.DB.prepare('SELECT id,user_id FROM investors WHERE id=?').bind(adminInvestorMatch[1]).first();
    if (!existing) return fail('Investor not found.', 404);
    if (body?.accountStatus && !allowedStatuses.includes(body.accountStatus)) return fail('Investor status is invalid.');
    if (body?.investorType && !allowedTypes.includes(body.investorType)) return fail('Investor type is invalid.');
    const statements = [env.DB.prepare(`UPDATE investors SET name=COALESCE(?,name),wallet_address=COALESCE(?,wallet_address),
      country=COALESCE(?,country),account_status=COALESCE(?,account_status),investor_type=COALESCE(?,investor_type)
      WHERE id=?`).bind(
      body?.name ? String(body.name).trim().slice(0,120) : null,
      body?.walletAddress !== undefined ? String(body.walletAddress).trim().slice(0,128) : null,
      body?.country !== undefined ? String(body.country).trim().slice(0,100) : null,
      body?.accountStatus || null, body?.investorType || null, existing.id,
    )];
    if (body?.accountStatus === 'Suspended') {
      statements.push(env.DB.prepare("UPDATE users SET status='disabled' WHERE id=?").bind(existing.user_id));
      statements.push(env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(existing.user_id));
    } else if (body?.accountStatus && body.accountStatus !== 'Suspended') {
      statements.push(env.DB.prepare("UPDATE users SET status='active' WHERE id=? AND status='disabled'").bind(existing.user_id));
    }
    statements.push(auditStatement(env, user, 'Updated Investor Record', existing.id, 'Administrator updated investor profile or access status.'));
    await env.DB.batch(statements);
    return json({ ok: true });
  }

  const oneNotification = url.pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (oneNotification && request.method === 'POST') {
    if (admin) {
      await env.DB.prepare("UPDATE notifications SET read_at=? WHERE id=? AND recipient_role='admin'").bind(nowIso(), oneNotification[1]).run();
    } else {
      await env.DB.prepare("UPDATE notifications SET read_at=? WHERE id=? AND investor_id=? AND recipient_role='investor'").bind(nowIso(), oneNotification[1], user.investorId).run();
    }
    return json({ ok: true });
  }

  if (url.pathname === '/api/notifications/read-all' && request.method === 'POST') {
    if (admin) await env.DB.prepare("UPDATE notifications SET read_at=? WHERE recipient_role='admin' AND read_at IS NULL").bind(nowIso()).run();
    else await env.DB.prepare("UPDATE notifications SET read_at=? WHERE investor_id=? AND recipient_role='investor' AND read_at IS NULL").bind(nowIso(), user.investorId).run();
    return json({ ok: true });
  }

  if (url.pathname === '/api/support' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    const body = await readJson(request);
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const category = typeof body?.category === 'string' ? body.category : '';
    if (!subject || subject.length > 160 || message.length < 3 || message.length > 5000 || subject.includes('\0')) return fail('Support request is invalid.');
    const id = newId('SUP');
    const timestamp = nowIso();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO support_tickets (id,investor_id,category,subject,message,created_at) VALUES (?,?,?,?,?,?)')
        .bind(id, user.investorId, category.slice(0,80), subject, message, timestamp),
      env.DB.prepare(`INSERT INTO notifications (id,recipient_role,title,message,category,created_at)
        VALUES (?,'admin','New support ticket',?,'support',?)`).bind(newId('NTF'), `${id}: ${subject}`, timestamp),
    ]);
    return json({ ticketId: id, createdAt: timestamp }, 201);
  }

  const supportMatch = url.pathname.match(/^\/api\/admin\/support\/([^/]+)$/);
  if (supportMatch && request.method === 'PATCH') {
    const body = await readJson(request);
    if (!['Open', 'In Progress', 'Closed'].includes(body?.status)) return fail('Support ticket status is invalid.');
    const result = await env.DB.batch([
      env.DB.prepare('UPDATE support_tickets SET status=? WHERE id=?').bind(body.status, supportMatch[1]),
      env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
        SELECT ?,?,?, 'Updated Support Ticket',?,? WHERE EXISTS (SELECT 1 FROM support_tickets WHERE id=? AND status=?)`)
        .bind(nowIso(), user.id, user.email, supportMatch[1], `Set support ticket status to ${body.status}.`, supportMatch[1], body.status),
    ]);
    if (!result[0].meta.changes) return fail('Support ticket not found.', 404);
    return json({ ok: true });
  }

  if (url.pathname === '/api/admin/stages' && request.method === 'PUT') {
    const body = await readJson(request);
    if (!['angel', 'private', 'public'].includes(body?.id) || !['Upcoming', 'Active', 'Paused', 'Closed'].includes(body.status)) return fail('Sale stage is invalid.');
    const price = parseUnits(String(body.tokenPrice), 18);
    const min = parseUnits(String(body.minInvestmentUsdt), 6);
    const max = parseUnits(String(body.maxInvestmentUsdt), 6);
    const cap = parseUnits(String(body.tokenAllocationCap), 8);
    if (!price || price <= 0n || min === null || max === null || max > 1_000_000_000_000_000n || cap === null || cap > 9_000_000_000_000_000_000n || min > max || !/^\d{4}-\d{2}-\d{2}$/.test(body.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(body.endDate)) return fail('Stage price, limits, cap, or dates are invalid.');
    await env.DB.batch([env.DB.prepare(`INSERT INTO sale_stages (id,name,short_name,token_price,status,enabled,min_investment_usdt,
      max_investment_usdt,token_allocation_cap,start_date,end_date,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET token_price=excluded.token_price,status=excluded.status,enabled=excluded.enabled,
      min_investment_usdt=excluded.min_investment_usdt,max_investment_usdt=excluded.max_investment_usdt,
      token_allocation_cap=excluded.token_allocation_cap,start_date=excluded.start_date,end_date=excluded.end_date,
      description=excluded.description`).bind(body.id, String(body.name || body.id).slice(0,100), String(body.shortName || body.id).slice(0,60), String(body.tokenPrice), body.status, body.enabled ? 1 : 0, String(body.minInvestmentUsdt), String(body.maxInvestmentUsdt), String(body.tokenAllocationCap), body.startDate, body.endDate, String(body.description || '').slice(0,1000)),
      auditStatement(env, user, 'Updated Sale Stage', body.id, 'Updated sale price, caps, dates, or status.'),
    ]);
    return json({ ok: true });
  }

  if (url.pathname === '/api/admin/config' && request.method === 'PUT') {
    const body = await readJson(request);
    if (!body || Object.hasOwn(body, 'realPaymentsEnabled')) return fail('Payment availability is controlled by the PAYMENTS_ENABLED Worker environment variable.');
    let treasury = await env.DB.prepare("SELECT value_json FROM portal_config WHERE key='treasury'").first();
    treasury = safeJson(treasury?.value_json, { networks: {} });
    if (body.treasury) {
      for (const network of Object.keys(body.treasury.networks || {})) {
        if (!NETWORKS.includes(network)) return fail('Unsupported treasury network.');
        const config = body.treasury.networks[network];
        if (typeof config.address !== 'string' || config.address.length > 128 || typeof config.contractAddress !== 'string' || config.contractAddress.length > 128) return fail('Treasury address configuration is invalid.');
        if ((config.address && !isValidWallet(network, config.address)) || (config.contractAddress && !isValidWallet(network, config.contractAddress))) return fail(`Treasury wallet or token contract is invalid for ${network}.`);
        config.assetSymbol = 'USDT';
      }
      const nextNetworks = { ...treasury.networks };
      for (const [network, config] of Object.entries(body.treasury.networks || {})) {
        nextNetworks[network] = {
          ...(nextNetworks[network] || { network, assetSymbol: 'USDT', confirmationsRequired: EXPLORERS[network][1], explorerBaseUrl: EXPLORERS[network][0] }),
          address: config.address,
          contractAddress: config.contractAddress,
          assetSymbol: 'USDT',
        };
      }
      treasury = {
        ...treasury,
        platformName: typeof body.treasury.platformName === 'string' ? body.treasury.platformName.slice(0,120) : treasury.platformName,
        supportEmail: typeof body.treasury.supportEmail === 'string' ? body.treasury.supportEmail.slice(0,254) : treasury.supportEmail,
        networks: nextNetworks,
      };
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE portal_config SET value_json=?,updated_at=?,updated_by=? WHERE key='treasury'")
        .bind(JSON.stringify(treasury), nowIso(), user.id),
      auditStatement(env, user, 'Updated Treasury Configuration', 'treasury', 'Updated receiving wallet or public treasury details.'),
    ]);
    return json({ ok: true });
  }

  if (url.pathname.startsWith('/api/admin/')) return fail('Admin API route not found.', 404);
  return fail('API route not found.', 404);
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function digestToken(token) {
  const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  let binary = '';
  for (const byte of new Uint8Array(result)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
