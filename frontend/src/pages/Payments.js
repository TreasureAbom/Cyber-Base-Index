import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Copy, Check, Plus, Trash2, Pencil, Save, X, Wallet, Receipt, Users } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const CRYPTO_TYPES = ['USDT (TRC20)', 'USDT (ERC20)', 'ETH', 'BTC', 'LTC', 'SOL', 'Other'];

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  if (!text) return null;
  return (
    <button onClick={handleCopy} className="p-1 text-[#A1A1AA] hover:text-[#00d4ff] transition-colors" title="Copy address">
      {copied ? <Check size={12} className="text-[#00d4ff]" /> : <Copy size={12} />}
    </button>
  );
}

function WalletEditor({ person, wallets, onSave, onCancel }) {
  const [form, setForm] = useState({ ...wallets });
  const [newType, setNewType] = useState('');
  const [newAddr, setNewAddr] = useState('');

  const addWallet = () => {
    if (newType && newAddr.trim()) {
      setForm({ ...form, [newType]: newAddr.trim() });
      setNewType('');
      setNewAddr('');
    }
  };

  const removeWallet = (key) => {
    const next = { ...form };
    delete next[key];
    setForm(next);
  };

  return (
    <div className="p-3 space-y-3 bg-[#00d4ff]/5 border border-[#00d4ff]/20">
      <p className="font-heading text-sm text-[#00d4ff] uppercase">{person}'s Wallets</p>
      {Object.entries(form).map(([type, addr]) => (
        <div key={type} className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-[#A1A1AA] w-24 shrink-0 uppercase">{type}</span>
          <input value={addr} onChange={e => setForm({ ...form, [type]: e.target.value })}
            className="flex-1 cyber-input text-xs py-1.5" />
          <button onClick={() => removeWallet(type)} className="text-[#A1A1AA] hover:text-red-400"><X size={14} /></button>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <select value={newType} onChange={e => setNewType(e.target.value)}
          className="bg-black border border-[#00d4ff]/20 text-white font-mono text-xs p-1.5 w-28">
          <option value="">+ Type</option>
          {CRYPTO_TYPES.filter(t => !form[t]).map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <input value={newAddr} onChange={e => setNewAddr(e.target.value)} placeholder="Address"
          className="flex-1 cyber-input text-xs py-1.5"
          onKeyDown={e => e.key === 'Enter' && addWallet()} />
        <button onClick={addWallet} className="p-1.5 bg-[#00d4ff] text-black"><Plus size={14} /></button>
      </div>
      <div className="flex gap-2 pt-1">
        <button onClick={() => onSave(form)} className="flex-1 py-1.5 bg-[#00d4ff] text-[#030712] font-mono text-xs uppercase">Save</button>
        <button onClick={onCancel} className="px-3 py-1.5 border border-white/20 text-[#A1A1AA] font-mono text-xs uppercase">Cancel</button>
      </div>
    </div>
  );
}

export default function Payments() {
  const { user } = useAuth();
  const [walletData, setWalletData] = useState({ members: {} });
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPerson, setEditingPerson] = useState(null);
  const [showAddPurchase, setShowAddPurchase] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({ buyer: '', brainrot_name: '', amount: '', currency: 'USD' });

  const fetchData = useCallback(async () => {
    try {
      const [wRes, pRes] = await Promise.all([
        axios.get(`${API}/payments/wallets`, { withCredentials: true }),
        axios.get(`${API}/payments/purchases`, { withCredentials: true }),
      ]);
      setWalletData(wRes.data);
      setPurchases(pRes.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const saveWallet = async (person, wallets) => {
    try {
      const { data } = await axios.put(`${API}/payments/wallets`, { person, wallets }, { withCredentials: true });
      setWalletData(data);
      setEditingPerson(null);
    } catch (e) { console.error(e); }
  };

  const addPurchase = async () => {
    if (!purchaseForm.buyer || !purchaseForm.amount) return;
    try {
      await axios.post(`${API}/payments/purchases`, {
        ...purchaseForm, amount: parseFloat(purchaseForm.amount)
      }, { withCredentials: true });
      setPurchaseForm({ buyer: '', brainrot_name: '', amount: '', currency: 'USD' });
      setShowAddPurchase(false);
      fetchData();
    } catch (e) { console.error(e); }
  };

  const deletePurchase = async (timestamp) => {
    if (!window.confirm('Delete this purchase?')) return;
    try {
      await axios.delete(`${API}/payments/purchases/${timestamp}`, { withCredentials: true });
      fetchData();
    } catch (e) { console.error(e); }
  };

  const togglePaid = async (timestamp, person) => {
    try {
      const { data } = await axios.post(`${API}/payments/purchases/toggle-paid`, { timestamp, person }, { withCredentials: true });
      setPurchases(prev => prev.map(p => p.timestamp === timestamp ? { ...p, paid: data.paid } : p));
    } catch (e) { console.error(e); }
  };

  const members = Object.keys(walletData.members || {});

  if (loading) {
    return (
      <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines flex items-center justify-center">
        <div className="w-16 h-16 border-2 border-[#00d4ff] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines" data-testid="payments-page">
      <header className="border-b border-[#00d4ff]/15 bg-[#030712]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-[#A1A1AA] hover:text-[#00d4ff] transition-colors" data-testid="back-to-dashboard">
              <ArrowLeft size={24} />
            </Link>
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl tracking-tight text-white uppercase">
                Payment <span className="text-[#00d4ff]">Splitter</span>
              </h1>
              <p className="font-mono text-xs text-[#00d4ff]/50 uppercase tracking-wider mt-1">Split costs 10 ways</p>
            </div>
          </div>
          <span className="font-mono text-sm text-[#A1A1AA]">{user?.name}</span>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8">
        {/* Crypto Addresses */}
        <section>
          <div className="flex items-center gap-3 mb-4">
            <Wallet size={18} className="text-[#00d4ff]" />
            <h2 className="font-heading text-lg text-white uppercase tracking-wider">Crypto Addresses</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {members.map(person => {
              const wallets = walletData.members[person] || {};
              const hasWallets = Object.keys(wallets).length > 0;

              if (editingPerson === person) {
                return (
                  <div key={person}>
                    <WalletEditor person={person} wallets={wallets}
                      onSave={(w) => saveWallet(person, w)} onCancel={() => setEditingPerson(null)} />
                  </div>
                );
              }

              return (
                <div key={person} className="neon-card p-4" data-testid={`wallet-${person}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-[#00d4ff]/10 flex items-center justify-center">
                        <span className="font-heading text-sm text-[#00d4ff]">{person[0]}</span>
                      </div>
                      <span className="font-heading text-sm text-white uppercase">{person}</span>
                    </div>
                    <button onClick={() => setEditingPerson(person)}
                      className="p-1.5 text-[#A1A1AA] hover:text-[#00d4ff] transition-colors"
                      data-testid={`edit-wallet-${person}`}>
                      <Pencil size={14} />
                    </button>
                  </div>
                  {hasWallets ? (
                    <div className="space-y-1.5">
                      {Object.entries(wallets).map(([type, addr]) => (
                        <div key={type} className="flex items-center gap-2 group">
                          <span className="font-mono text-[10px] text-[#00d4ff]/60 w-20 shrink-0 uppercase">{type}</span>
                          <span className="font-mono text-[11px] text-[#A1A1AA] truncate flex-1" title={addr}>{addr}</span>
                          <CopyBtn text={addr} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="font-mono text-xs text-[#A1A1AA]/40 italic">No wallets added yet</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Purchase Log */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Receipt size={18} className="text-[#facc15]" />
              <h2 className="font-heading text-lg text-white uppercase tracking-wider">Purchases</h2>
            </div>
            <button onClick={() => setShowAddPurchase(!showAddPurchase)}
              className={`cyber-btn flex items-center gap-2 ${showAddPurchase ? 'bg-[#facc15]/10 border-[#facc15] text-[#facc15]' : ''}`}
              data-testid="add-purchase-btn">
              {showAddPurchase ? <><X size={14} /> Cancel</> : <><Plus size={14} /> Log Purchase</>}
            </button>
          </div>

          {showAddPurchase && (
            <div className="neon-card p-4 mb-4" style={{ borderColor: 'rgba(250,204,21,0.3)' }} data-testid="purchase-form">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Who bought it?</label>
                  <select value={purchaseForm.buyer} onChange={e => setPurchaseForm({ ...purchaseForm, buyer: e.target.value })}
                    className="w-full bg-black border border-[#00d4ff]/20 text-white font-mono text-sm p-2" data-testid="purchase-buyer">
                    <option value="">Select person</option>
                    {members.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Brainrot</label>
                  <input value={purchaseForm.brainrot_name} onChange={e => setPurchaseForm({ ...purchaseForm, brainrot_name: e.target.value })}
                    className="cyber-input text-sm" placeholder="e.g. Tralalero Tralala" data-testid="purchase-brainrot" />
                </div>
                <div>
                  <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Total Cost</label>
                  <input type="number" value={purchaseForm.amount} onChange={e => setPurchaseForm({ ...purchaseForm, amount: e.target.value })}
                    className="cyber-input text-sm" placeholder="0.00" data-testid="purchase-amount" />
                </div>
                <div>
                  <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Currency</label>
                  <select value={purchaseForm.currency} onChange={e => setPurchaseForm({ ...purchaseForm, currency: e.target.value })}
                    className="w-full bg-black border border-[#00d4ff]/20 text-white font-mono text-sm p-2" data-testid="purchase-currency">
                    <option value="USD">USD</option>
                    <option value="USDT">USDT</option>
                    <option value="ETH">ETH</option>
                    <option value="BTC">BTC</option>
                    <option value="SOL">SOL</option>
                    <option value="Robux">Robux</option>
                  </select>
                </div>
              </div>
              {purchaseForm.amount && (
                <div className="mt-3 p-3 bg-[#facc15]/5 border border-[#facc15]/20">
                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-[#facc15]" />
                    <span className="font-mono text-sm text-[#facc15]">
                      Each person owes: <span className="font-bold">{(parseFloat(purchaseForm.amount) / 10).toFixed(2)} {purchaseForm.currency}</span>
                    </span>
                  </div>
                </div>
              )}
              <button onClick={addPurchase} disabled={!purchaseForm.buyer || !purchaseForm.amount}
                className="mt-3 w-full py-2 bg-[#facc15] text-[#030712] font-heading uppercase text-sm tracking-wider disabled:opacity-30 disabled:cursor-not-allowed"
                data-testid="submit-purchase">
                Log Purchase
              </button>
            </div>
          )}

          {/* Purchase History */}
          <div className="space-y-3">
            {purchases.length === 0 ? (
              <div className="neon-card p-8 text-center">
                <Receipt size={24} className="text-[#A1A1AA]/20 mx-auto mb-2" />
                <p className="font-mono text-xs text-[#A1A1AA]">No purchases logged yet</p>
              </div>
            ) : (
              purchases.map((p, i) => {
                const paid = p.paid || {};
                const paidCount = Object.values(paid).filter(Boolean).length;
                const allPaid = paidCount === (p.members?.length || 10);
                return (
                <div key={i} className={`neon-card p-4 ${allPaid ? 'border-green-500/30' : ''}`} data-testid={`purchase-${i}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading text-sm text-[#00d4ff] uppercase">{p.buyer}</span>
                        <span className="font-mono text-xs text-[#A1A1AA]">bought</span>
                        <span className="font-mono text-sm text-white font-bold">{p.brainrot_name || 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-4 mt-1">
                        <span className="font-mono text-xs text-[#facc15]">Total: {p.amount} {p.currency}</span>
                        <span className="font-mono text-xs text-[#A1A1AA]">Each: <span className="text-white">{p.split} {p.currency}</span></span>
                        <span className="font-mono text-[10px] text-[#A1A1AA]/50">
                          {new Date(p.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </span>
                        <span className={`font-mono text-[10px] ${allPaid ? 'text-green-400' : 'text-[#facc15]'}`}>
                          {paidCount}/{p.members?.length || 10} paid
                        </span>
                      </div>
                    </div>
                    <button onClick={() => deletePurchase(p.timestamp)}
                      className="p-1.5 text-[#A1A1AA] hover:text-red-400 transition-colors shrink-0"
                      data-testid={`delete-purchase-${i}`}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {(p.members || members).map(m => {
                      const hasPaid = paid[m] || false;
                      return (
                        <button key={m} onClick={() => togglePaid(p.timestamp, m)}
                          className={`flex items-center gap-1.5 px-2 py-1.5 text-left transition-all ${
                            hasPaid ? 'bg-green-500/10 border border-green-500/30' : 'bg-white/[0.02] border border-white/5 hover:border-white/15'
                          }`} data-testid={`paid-${i}-${m}`}>
                          <div className={`w-4 h-4 border flex items-center justify-center shrink-0 ${
                            hasPaid ? 'border-green-400 bg-green-400' : 'border-[#A1A1AA]/30'
                          }`}>
                            {hasPaid && <Check size={10} className="text-black" />}
                          </div>
                          <span className={`font-mono text-[10px] truncate ${hasPaid ? 'text-green-400' : 'text-[#A1A1AA]'}`}>{m}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                );
              })
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
