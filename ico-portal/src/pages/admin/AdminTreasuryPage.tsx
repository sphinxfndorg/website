import { CheckCircle2, Landmark } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { addDecimals } from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { BlockchainNetwork } from '../../types/spx';
import { formatUsdt } from '../../utils/formatters';

export function AdminTreasuryPage() {
  const treasuryConfig = useSpxStore((s) => s.treasuryConfig);
  const investments = useSpxStore((s) => s.investments);
  const updateNetworkWallet = useSpxStore((s) => s.updateNetworkWallet);

  const networks = Object.values(treasuryConfig.networks);
  const [editingNetwork, setEditingNetwork] = useState<BlockchainNetwork | null>(null);
  const [walletInput, setWalletInput] = useState('');
  const [contractInput, setContractInput] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const inflowsByNetwork = useMemo(() => {
    const map = new Map<BlockchainNetwork, string>();
    networks.forEach((n) => {
      const verified = investments.filter(
        (i) => i.network === n.network && i.paymentStatus === 'Verified'
      );
      map.set(n.network, addDecimals(verified.map((i) => i.usdtAmount)));
    });
    return map;
  }, [networks, investments]);

  const totalVerifiedTreasury = addDecimals(
    investments.filter((i) => i.paymentStatus === 'Verified').map((i) => i.usdtAmount)
  );

  const startEdit = (net: BlockchainNetwork) => {
    const info = treasuryConfig.networks[net];
    setEditingNetwork(net);
    setWalletInput(info.address);
    setContractInput(info.contractAddress);
    setErrorMsg('');
    setSavedMsg('');
  };

  const saveEdit = async () => {
    if (!editingNetwork) return;
    setErrorMsg('');
    setSavedMsg('');
    if (!walletInput.trim()) {
      setErrorMsg('Enter a valid receiving wallet address.');
      return;
    }
    setBusy(true);
    try {
      const result = await updateNetworkWallet(editingNetwork, walletInput.trim(), contractInput.trim());
      if (!result.ok) {
        setErrorMsg(result.error || 'Unable to update treasury wallet.');
        return;
      }
      setSavedMsg(`Updated server-configured treasury wallet for ${editingNetwork}.`);
      setEditingNetwork(null);
      window.setTimeout(() => setSavedMsg(''), 3000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Treasury Management</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure server-side USDT receiving addresses. The portal never stores private keys or moves funds.
          </p>
        </div>
        <div className="rounded-lg bg-[#0F172A] border border-slate-800 px-4 py-2 text-right">
          <div className="text-[11px] text-slate-400">Total Verified Treasury Inflow</div>
          <div className="text-base font-semibold font-mono text-emerald-400 tabular-nums">
            {formatUsdt(totalVerifiedTreasury)}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3.5 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {savedMsg && (
        <div role="status" className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 flex items-center gap-2 text-xs text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {networks.map((item) => {
          const isEditing = editingNetwork === item.network;
          const inflow = inflowsByNetwork.get(item.network) ?? '0';

          return (
            <div
              key={item.network}
              className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-violet-400" />
                  <h3 className="text-sm font-semibold text-white">{item.network}</h3>
                </div>
                <div className="text-xs font-mono tabular-nums text-emerald-400">
                  {formatUsdt(inflow)} verified
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label className="text-slate-400">Treasury Receiving Wallet</label>
                    <input
                      type="text"
                      value={walletInput}
                      onChange={(e) => setWalletInput(e.target.value)}
                      className="w-full px-3 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400">USDT Token Contract</label>
                    <input
                      type="text"
                      value={contractInput}
                      onChange={(e) => setContractInput(e.target.value)}
                      className="w-full px-3 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingNetwork(null)}
                      className="px-3 py-1.5 rounded-md border border-slate-700 text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void saveEdit()}
                      className="px-3 py-1.5 rounded-md bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-medium"
                    >
                      {busy ? 'Saving…' : 'Save Address'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="text-slate-400 mb-1">Receiving Wallet Address</div>
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                      <code className={`font-mono truncate ${item.address?.trim() ? 'text-slate-200' : 'text-amber-300'}`}>
                        {item.address?.trim() || 'Not yet available'}
                      </code>
                      {item.address?.trim() ? <CopyButton value={item.address} compact /> : null}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 mb-1">USDT Contract</div>
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                      <code className={`font-mono truncate ${item.contractAddress?.trim() ? 'text-slate-400' : 'text-amber-300'}`}>
                        {item.contractAddress?.trim() || 'Not yet available'}
                      </code>
                      {item.contractAddress?.trim() ? <CopyButton value={item.contractAddress} compact /> : null}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-slate-400">
                      Required Confirmations: {item.confirmationsRequired}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEdit(item.network)}
                      className="text-violet-400 hover:text-violet-300 font-medium"
                    >
                      Edit Receiving Address
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
