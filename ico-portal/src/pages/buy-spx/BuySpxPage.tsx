import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { CopyButton } from '../../components/common/CopyButton';
import {
  addDecimals,
  calculateSpxAllocation,
  compareDecimals,
  isPositiveValidAmount,
  subtractDecimals,
} from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { BlockchainNetwork, SaleStageId } from '../../types/spx';
import { formatSpx, formatTokenPrice, formatUsdt } from '../../utils/formatters';

const NETWORK_OPTIONS: BlockchainNetwork[] = [
  'Ethereum (ERC-20)',
  'Arbitrum One',
  'BNB Smart Chain (BEP-20)',
  'Polygon (POS)',
  'TRON (TRC-20)',
];

export function BuySpxPage() {
  const [searchParams] = useSearchParams();
  const session = useSpxStore((s) => s.session);
  const investors = useSpxStore((s) => s.investors);
  const stages = useSpxStore((s) => s.stages);
  const investments = useSpxStore((s) => s.investments);
  const treasuryConfig = useSpxStore((s) => s.treasuryConfig);
  const realPaymentsEnabled = useSpxStore((s) => s.realPaymentsEnabled);
  const submitInvestment = useSpxStore((s) => s.submitInvestment);
  const logout = useSpxStore((s) => s.logout);

  const activeInvestor = investors.find((i) => i.id === session.activeInvestorId) ?? investors[0];
  const isNetworkConfigured = (network: BlockchainNetwork) => {
    const info = treasuryConfig.networks[network];
    if (info?.configured === false) return false;
    return Boolean(info?.address?.trim() && info?.contractAddress?.trim());
  };
  const enabledNetworks = NETWORK_OPTIONS.filter(isNetworkConfigured);

  const firstActiveStage = stages.find((s) => s.enabled && s.status === 'Active')?.id ?? 'angel';
  const linkedStage = searchParams.get('stage');
  const initialStage = linkedStage === 'angel' || linkedStage === 'private' || linkedStage === 'public'
    ? linkedStage
    : firstActiveStage;
  const [selectedStageId, setSelectedStageId] = useState<SaleStageId>(initialStage);
  const [usdtInput, setUsdtInput] = useState('10000');
  const [confirmedStageStep, setConfirmedStageStep] = useState(false);

  const [selectedNetwork, setSelectedNetwork] = useState<BlockchainNetwork>(activeInvestor?.preferredNetwork ?? NETWORK_OPTIONS[0]);
  const [senderWallet, setSenderWallet] = useState(activeInvestor?.walletAddress ?? '');
  const [txHash, setTxHash] = useState('');

  const [submitError, setSubmitError] = useState('');
  const [submittedRecordId, setSubmittedRecordId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (realPaymentsEnabled && enabledNetworks.length > 0 && !enabledNetworks.includes(selectedNetwork)) {
      setSelectedNetwork(enabledNetworks[0]);
    }
  }, [realPaymentsEnabled, enabledNetworks, selectedNetwork]);

  const selectedStage = stages.find((s) => s.id === selectedStageId) ?? stages[0];
  const linkedInvestorId = searchParams.get('investorId');

  // Calculate remaining token allocation per stage
  const stageAvailability = useMemo(() => {
    const map: Record<SaleStageId, { allocated: string; remaining: string }> = {
      angel: { allocated: '0', remaining: '0' },
      private: { allocated: '0', remaining: '0' },
      public: { allocated: '0', remaining: '0' },
    };
    stages.forEach((stage) => {
      const used = addDecimals(
        investments
          .filter(
            (i) =>
              i.saleStageId === stage.id &&
              i.paymentStatus !== 'Rejected' &&
              i.paymentStatus !== 'Refunded'
          )
          .map((i) => i.spxAllocation)
      );
      map[stage.id] = {
        allocated: used,
        remaining: subtractDecimals(stage.tokenAllocationCap, used),
      };
    });
    return map;
  }, [stages, investments]);

  const isAmountValidFormat = isPositiveValidAmount(usdtInput);
  const estimatedSpx = isAmountValidFormat
    ? calculateSpxAllocation(usdtInput, selectedStage.tokenPrice)
    : '0';

  const todayUtc = new Date().toISOString().slice(0, 10);
  const validationError = useMemo(() => {
    if (!selectedStage.enabled || selectedStage.status !== 'Active') {
      return `${selectedStage.name} is currently ${selectedStage.status}. Please select an active stage.`;
    }
    if (
      !selectedStage.startDate ||
      !selectedStage.endDate ||
      todayUtc < selectedStage.startDate ||
      todayUtc > selectedStage.endDate
    ) {
      return `${selectedStage.name} is outside its active period (${selectedStage.startDate || 'unset'} to ${selectedStage.endDate || 'unset'} UTC).`;
    }
    if (!isAmountValidFormat) {
      return 'Enter a valid positive USDT amount (up to 6 decimals).';
    }
    if (compareDecimals(usdtInput, selectedStage.minInvestmentUsdt) < 0) {
      return `Minimum investment for ${selectedStage.name} is ${formatUsdt(selectedStage.minInvestmentUsdt, 0)}.`;
    }
    if (compareDecimals(usdtInput, selectedStage.maxInvestmentUsdt) > 0) {
      return `Maximum investment for ${selectedStage.name} is ${formatUsdt(selectedStage.maxInvestmentUsdt, 0)}.`;
    }
    if (compareDecimals(estimatedSpx, stageAvailability[selectedStage.id].remaining) > 0) {
      return 'Requested SPX allocation exceeds remaining stage availability.';
    }
    return '';
  }, [selectedStage, isAmountValidFormat, usdtInput, estimatedSpx, stageAvailability]);

  const draftInvestmentId = 'Pending server reference';
  const networkTreasury = treasuryConfig.networks[selectedNetwork];
  const isSelectedNetworkConfigured = isNetworkConfigured(selectedNetwork);

  const handleConfirmCalculator = () => {
    if (validationError) return;
    setConfirmedStageStep(true);
    setSubmittedRecordId(null);
    setSubmitError('');
  };

  const handleSubmitPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError('');
    if (validationError) {
      setSubmitError(validationError);
      return;
    }
    if (!isSelectedNetworkConfigured) {
      setSubmitError('Not yet available: no treasury address is configured for this network.');
      return;
    }
    if (!senderWallet.trim()) {
      setSubmitError('Please provide your sender wallet address.');
      return;
    }
    if (!txHash.trim()) {
      setSubmitError('Please provide the transaction hash from the block explorer.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitInvestment({
        stageId: selectedStage.id,
        usdtAmount: usdtInput.trim(),
        senderWallet: senderWallet.trim(),
        txHash: txHash.trim(),
        network: selectedNetwork,
        asset: 'USDT',
      });

      if (!res.ok) {
        setSubmitError(res.error ?? 'Failed to record payment.');
        return;
      }

      setSubmittedRecordId(res.investmentId ?? draftInvestmentId);
      setTxHash('');
    } finally {
      setSubmitting(false);
    }
  };

  if (linkedInvestorId && linkedInvestorId !== session.activeInvestorId) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-500/25 bg-amber-500/5 p-6 text-sm text-slate-200">
        <h2 className="text-lg font-semibold text-white">This link is for another investor</h2>
        <p className="mt-2 text-slate-400">Sign in with the account associated with this link. Investor links do not grant access to another account or its records.</p>
        <button type="button" onClick={logout} className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2 font-medium text-white">Log out and switch account</button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {!realPaymentsEnabled && <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">Payments are closed. Do not send funds or submit a payment while the server-side payment control is off.</div>}
      {activeInvestor?.spifStatus !== 'verified' && <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">Link and prove ownership of your SPIF address in <Link to="/settings" className="font-semibold underline underline-offset-2">Account Settings</Link> before purchasing. The portal will not accept a purchase until ownership is verified.</div>}
      {/* Page Intro */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Participate in the SPX Token Sale</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Select an active sale stage, calculate the allocation, send USDT directly to the configured treasury address, then submit the transaction for manual review.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400">Accepted Currency: USDT (BTC / ETH / ZEC: Not yet available)</span>
      </div>

      {/* Confirmation Banner */}
      {submittedRecordId && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">
                Payment Submitted · {submittedRecordId}
              </div>
              <p className="text-xs text-emerald-100/80">
                Your submission is <strong className="text-white">Pending</strong>. An administrator will check the transaction on the selected block explorer before confirming the allocation.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/investments"
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              View My Investments
            </Link>
          </div>
        </div>
      )}

      {/* Step 1: Select Sale Stage */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Step 1 · Select Sale Stage</h3>
          <span className="text-xs text-slate-400">Stage availability is configured by Admin</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {stages.map((stage) => {
            const isSelected = stage.id === selectedStageId;
            const inWindow =
              Boolean(stage.startDate && stage.endDate) &&
              todayUtc >= stage.startDate &&
              todayUtc <= stage.endDate;
            const isAvailable = stage.enabled && stage.status === 'Active' && inWindow;
            const remainingSpx = stageAvailability[stage.id].remaining;

            return (
              <div
                key={stage.id}
                className={`rounded-xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'bg-blue-500/10 border-blue-500/60'
                    : 'bg-[#0F172A] border-slate-800/90 hover:border-slate-700'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
                      {stage.name}
                    </span>
                    <StatusBadge status={stage.enabled ? stage.status : 'Paused'} />
                  </div>

                  <div>
                    <div className="text-2xl font-semibold text-white font-mono tabular-nums">
                      {formatTokenPrice(stage.tokenPrice)}
                      <span className="text-xs font-normal text-slate-400"> / SPX</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{stage.description}</p>
                  </div>

                  <dl className="pt-3 border-t border-slate-800/80 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Remaining Cap</dt>
                      <dd className="font-mono text-slate-200 tabular-nums">{formatSpx(remainingSpx, 0)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Min Investment</dt>
                      <dd className="font-mono text-slate-200 tabular-nums">
                        {formatUsdt(stage.minInvestmentUsdt, 0)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Max Investment</dt>
                      <dd className="font-mono text-slate-200 tabular-nums">
                        {formatUsdt(stage.maxInvestmentUsdt, 0)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <button
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => {
                    setSelectedStageId(stage.id);
                    setConfirmedStageStep(false);
                  }}
                  className={`w-full py-2 px-4 rounded-lg text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : isAvailable
                        ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700'
                        : 'bg-slate-900/40 text-slate-500 border border-slate-800 cursor-not-allowed'
                  }`}
                >
                  {isSelected ? 'Selected Stage' : isAvailable ? 'Select Stage' : `Stage ${stage.status}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Step 2: Investment Calculator */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Step 2 · Investment Calculator</h3>
            <p className="text-xs text-slate-400">
              Precision decimal calculation: SPX Allocation = USDT Investment / SPX Token Price
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">Selected: {selectedStage.name}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="usdt-amount-input" className="block text-xs font-medium text-slate-300">
                Investment Amount (USDT)
              </label>
              <div className="relative">
                <input
                  id="usdt-amount-input"
                  type="text"
                  inputMode="decimal"
                  value={usdtInput}
                  onChange={(e) => {
                    setUsdtInput(e.target.value);
                    setConfirmedStageStep(false);
                  }}
                  placeholder="10000"
                  className="w-full px-4 py-3 pr-20 rounded-lg bg-slate-950 border border-slate-800 text-lg font-mono tabular-nums text-white focus:outline-none focus:border-blue-500"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-400">
                  USDT
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['1000', '5000', '10000', '25000'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setUsdtInput(preset);
                    setConfirmedStageStep(false);
                  }}
                  className="px-3 py-1.5 rounded-md border border-slate-800 bg-slate-900 hover:bg-slate-800 text-xs font-mono text-slate-300 transition-colors"
                >
                  {formatUsdt(preset, 0)}
                </button>
              ))}
            </div>

            {validationError && (
              <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl bg-slate-950/70 border border-slate-800 p-5 space-y-4">
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-400">Selected Stage</dt>
                <dd className="font-medium text-white">{selectedStage.name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Investment Amount</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {isAmountValidFormat ? `${Number(usdtInput).toLocaleString('en-US')} USDT` : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Token Price</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {formatTokenPrice(selectedStage.tokenPrice)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-slate-800 flex justify-between items-baseline">
                <dt className="text-slate-300 font-medium">Estimated SPX Allocation</dt>
                <dd className="text-lg font-semibold font-mono tabular-nums text-blue-400">
                  {formatSpx(estimatedSpx)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              disabled={Boolean(validationError) || activeInvestor?.spifStatus !== 'verified'}
              onClick={handleConfirmCalculator}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-medium transition-colors"
            >
              <span>Confirm Investment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Step 3 & Step 4: Payment Instructions & Submit Payment */}
      <section
        className={`grid grid-cols-1 lg:grid-cols-12 gap-6 transition-opacity ${
          confirmedStageStep ? 'opacity-100' : 'opacity-90'
        }`}
      >
        {activeInvestor?.spifStatus !== 'verified' ? (
          <div className="lg:col-span-12 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-100">
            Payment instructions are hidden until you link your SPIF address and prove ownership in <Link to="/settings" className="font-semibold underline underline-offset-2">Account Settings</Link>. Do not send funds before ownership verification.
          </div>
        ) : <>
        {/* Step 3: Payment Instructions */}
        <div className="lg:col-span-5 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white">Step 3 · Payment Instructions</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Treasury payment details from the server configuration.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
            <div className="flex-1 min-w-0 space-y-2.5 w-full">
              <div>
                <div className="text-[11px] text-slate-400">Exact Payment Amount</div>
                <div className="text-sm font-mono font-semibold text-emerald-400 tabular-nums">
                  {isAmountValidFormat ? `${usdtInput} USDT` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Required Network</div>
                <div className="text-xs font-medium text-blue-300">{selectedNetwork}</div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800 text-xs">
            <div className="space-y-1">
              <div className="text-slate-400">Official USDT Receiving Wallet Address</div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <code className={`font-mono truncate ${networkTreasury?.address?.trim() ? 'text-slate-200' : 'text-amber-300'}`}>
                  {networkTreasury?.address?.trim() || 'Not yet available'}
                </code>
                {networkTreasury?.address?.trim() ? (
                  <CopyButton value={networkTreasury.address} label="Copy Wallet" compact />
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-slate-400">USDT Token Contract</div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <code className={`font-mono truncate ${networkTreasury?.contractAddress?.trim() ? 'text-slate-300' : 'text-amber-300'}`}>
                  {networkTreasury?.contractAddress?.trim() || 'Not yet available'}
                </code>
                {networkTreasury?.contractAddress?.trim() ? (
                  <CopyButton value={networkTreasury.contractAddress} compact />
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              {isSelectedNetworkConfigured
                ? <>Send only USDT over <strong>{selectedNetwork}</strong> and verify the receiving address and contract first. The portal never holds keys or distributes tokens.</>
                : <>Treasury address for <strong>{selectedNetwork}</strong> is <strong>Not yet available</strong>. Do not send funds. Quotes and orders are rejected until a real treasury is configured.</>}
            </span>
          </div>
        </div>

        {/* Step 4: Submit Payment */}
        <form
          onSubmit={handleSubmitPayment}
          className="lg:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 space-y-4"
        >
          <div>
            <h3 className="text-sm font-semibold text-white">Step 4 · Submit Payment Record</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Submit the chain, asset, amount, and transaction hash. An administrator manually checks the transaction on a block explorer.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pay-network" className="block text-xs font-medium text-slate-300">
                Blockchain Network
              </label>
              <select
                id="pay-network"
                value={selectedNetwork}
                onChange={(e) => setSelectedNetwork(e.target.value as BlockchainNetwork)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-blue-500"
              >
                {NETWORK_OPTIONS.map((net) => (
                  <option key={net} value={net}>
                    {net}{isNetworkConfigured(net) ? '' : ' — Not yet available'}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5"><label htmlFor="pay-asset" className="block text-xs font-medium text-slate-300">Asset</label><input id="pay-asset" value="USDT" readOnly className="w-full px-3 py-2 text-xs rounded-lg bg-slate-900/70 border border-slate-800 text-slate-300" /></div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sender-wallet" className="block text-xs font-medium text-slate-300">
              Sender Wallet Address
            </label>
            <input
              id="sender-wallet"
              type="text"
              value={senderWallet}
              onChange={(e) => setSenderWallet(e.target.value)}
              placeholder="0x..."
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="tx-hash" className="block text-xs font-medium text-slate-300">
                Transaction Hash
              </label>
            </div>
            <input
              id="tx-hash"
              type="text"
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder="Paste the transaction hash from the block explorer"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pay-amount-readonly" className="block text-xs font-medium text-slate-300">
                Payment Amount (USDT)
              </label>
              <input
                id="pay-amount-readonly"
                type="text"
                readOnly
                value={isAmountValidFormat ? `${usdtInput} USDT` : 'Invalid Amount'}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-900/70 border border-slate-800 text-slate-300"
              />
            </div>

          </div>

          {submitError && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {submitError}
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              Status upon submission: Pending Verification (requires admin approval)
            </span>
            <button
              type="submit"
              disabled={submitting || !realPaymentsEnabled || !isSelectedNetworkConfigured || Boolean(validationError) || activeInvestor?.spifStatus !== 'verified'}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              {submitting ? 'Submitting…' : isSelectedNetworkConfigured ? 'Submit Payment' : 'Not yet available'}
            </button>
          </div>
        </form>
        </>}
      </section>
    </div>
  );
}
