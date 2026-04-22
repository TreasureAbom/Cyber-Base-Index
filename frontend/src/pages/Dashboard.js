import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { Search, LogOut, X, Check, Sparkles, HardDrive, ChevronDown, ChevronUp, Settings, MessageSquare, Send, ClipboardList, Bell, Wallet, Zap, TrendingUp, Eye } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const RARITY_CONFIG = {
  common: { bg: '#6B7280', glow: 'rgba(107, 114, 128, 0.5)', text: '#9CA3AF', label: 'Common' },
  rare: { bg: '#3B82F6', glow: 'rgba(59, 130, 246, 0.5)', text: '#60A5FA', label: 'Rare' },
  epic: { bg: '#8B5CF6', glow: 'rgba(139, 92, 246, 0.5)', text: '#A78BFA', label: 'Epic' },
  legendary: { bg: '#F59E0B', glow: 'rgba(245, 158, 11, 0.5)', text: '#FBBF24', label: 'Legendary' },
  mythic: { bg: '#EF4444', glow: 'rgba(239, 68, 68, 0.5)', text: '#F87171', label: 'Mythic' },
  'brainrot god': { bg: '#EC4899', glow: 'rgba(236, 72, 153, 0.5)', text: '#F472B6', label: 'Brainrot God' },
  secret: { bg: '#00d4ff', glow: 'rgba(0, 212, 255, 0.5)', text: '#22D3EE', label: 'Secret' },
  og: { bg: '#10B981', glow: 'rgba(16, 185, 129, 0.5)', text: '#34D399', label: 'OG' },
};
const RARITY_ORDER = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4, 'brainrot god': 5, secret: 6, og: 7 };

function RarityPlaceholder({ rarity, name }) {
  const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="w-full h-full flex items-center justify-center relative overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${config.bg}15 0%, ${config.bg}30 50%, ${config.bg}15 100%)` }}>
      <span className="relative z-10 font-heading text-3xl font-bold" style={{ color: config.text, textShadow: `0 0 20px ${config.glow}` }}>{initials}</span>
    </div>
  );
}

// ─── Missing List Modal ──────────────────
function MissingListModal({ brainrots, collectedIds, onClose }) {
  const EXCLUDE_NAMES = ['Griffin', 'Bunny and Eggy', 'Dragon Cannelloni', 'Hydra Dragon Cannelloni'];
  const missing = brainrots.filter(b => !collectedIds.includes(b.id) && b.source === 'Obtainable' && !EXCLUDE_NAMES.includes(b.name) && b.rarity !== 'og');
  const grouped = {};
  const rarityOrder = ['common', 'rare', 'epic', 'legendary', 'mythic', 'brainrot god', 'secret', 'og'];
  missing.forEach(b => { if (!grouped[b.rarity]) grouped[b.rarity] = []; grouped[b.rarity].push(b); });
  const textContent = rarityOrder.filter(r => grouped[r]?.length).map(r => {
    const label = (RARITY_CONFIG[r]?.label || r).toUpperCase();
    return `[${label}] (${grouped[r].length})\n${grouped[r].map(b => `  - ${b.name}`).join('\n')}`;
  }).join('\n\n');
  const fullText = `Looking for these in Cyber\n${'='.repeat(30)}\n\n${textContent}`;
  const [copied, setCopied] = useState(false);
  const handleCopy = () => { navigator.clipboard.writeText(fullText); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#0f1729] border border-[#00d4ff]/30 max-w-lg w-full max-h-[85vh] flex flex-col rounded-lg overflow-hidden" onClick={e => e.stopPropagation()} data-testid="missing-modal">
        <div className="p-4 border-b border-[#00d4ff]/15 flex items-center justify-between shrink-0">
          <h3 className="font-heading text-lg text-[#00d4ff] uppercase">Missing ({missing.length})</h3>
          <div className="flex gap-2">
            <button onClick={handleCopy} className={`px-3 py-1 font-mono text-[10px] uppercase border rounded transition-all ${copied ? 'border-[#00d4ff] text-[#00d4ff]' : 'border-white/20 text-[#A1A1AA] hover:border-[#00d4ff]'}`} data-testid="copy-missing-btn">{copied ? 'Copied!' : 'Copy List'}</button>
            <button onClick={onClose} className="text-[#A1A1AA] hover:text-white"><X size={18} /></button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1 p-4">
          {rarityOrder.filter(r => grouped[r]?.length).map(r => {
            const config = RARITY_CONFIG[r] || RARITY_CONFIG.common;
            return (<div key={r} className="mb-4"><div className="flex items-center gap-2 mb-1.5"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: config.bg }} /><span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: config.text }}>{config.label} ({grouped[r].length})</span></div><div className="pl-4 space-y-0.5">{grouped[r].map(b => <p key={b.id} className="font-mono text-sm text-white/70">{b.name}</p>)}</div></div>);
          })}
          {missing.length === 0 && <p className="font-mono text-[#00d4ff] text-center uppercase">All collected!</p>}
        </div>
      </div>
    </div>
  );
}

// ─── Notification Panel ──────────────────
function NotificationPanel({ activities, show, onToggle, unreadCount, onMarkRead }) {
  if (!show) return null;
  return (
    <div className="fixed top-16 right-4 w-96 max-w-[calc(100vw-2rem)] z-50 bg-[#0f1729] border border-[#00d4ff]/20 rounded-lg shadow-[0_0_30px_rgba(0,212,255,0.08)] flex flex-col" style={{ maxHeight: '70vh' }} data-testid="notification-panel">
      <div className="p-3 border-b border-white/5 flex items-center justify-between shrink-0">
        <span className="font-heading text-xs text-[#00d4ff] uppercase tracking-wider">Notifications</span>
        <div className="flex gap-2">
          {unreadCount > 0 && <button onClick={onMarkRead} className="font-mono text-[10px] text-[#A1A1AA] hover:text-[#00d4ff] uppercase" data-testid="mark-read-btn">Mark read</button>}
          <button onClick={onToggle} className="text-[#A1A1AA] hover:text-white"><X size={14} /></button>
        </div>
      </div>
      <div className="overflow-y-auto flex-1 hidden-scrollbar">
        {activities.length === 0 ? <div className="p-6 text-center"><p className="font-mono text-xs text-[#A1A1AA]/50">No activity yet</p></div> :
          activities.map((act, i) => {
            const config = RARITY_CONFIG[act.brainrot_rarity] || RARITY_CONFIG.common;
            const isAdd = act.action === 'added';
            return (<div key={i} className="px-3 py-2 border-b border-white/[0.03] flex items-start gap-2.5" data-testid={`notif-${i}`}><div className="w-5 h-5 shrink-0 flex items-center justify-center mt-0.5 rounded-sm" style={{ backgroundColor: isAdd ? config.bg + '20' : 'rgba(239,68,68,0.1)' }}>{isAdd ? <Check size={10} style={{ color: config.text }} /> : <X size={10} className="text-red-400" />}</div><div className="flex-1 min-w-0"><p className="font-mono text-[11px] text-white/80"><span className="text-[#00d4ff]">{act.user_name}</span>{isAdd ? ' got ' : ' removed '}<span style={{ color: config.text }}>{act.brainrot_name}</span></p><span className="font-mono text-[9px] text-[#A1A1AA]/40">{new Date(act.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div></div>);
          })
        }
      </div>
    </div>
  );
}

// ─── Chat Panel ──────────────────
function ChatPanel({ show, onToggle }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const messagesEnd = useRef(null);
  const fetchMessages = useCallback(async () => { try { const { data } = await axios.get(`${API}/chat`, { withCredentials: true }); setMessages(data); } catch {} }, []);
  useEffect(() => { if (show) fetchMessages(); const i = setInterval(() => { if (show) fetchMessages(); }, 4000); return () => clearInterval(i); }, [show, fetchMessages]);
  useEffect(() => { messagesEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  const sendMessage = async () => { if (!input.trim()) return; try { await axios.post(`${API}/chat`, { message: input.trim() }, { withCredentials: true }); setInput(''); fetchMessages(); } catch {} };
  if (!show) return null;
  return (
    <div className="fixed bottom-0 right-4 w-80 z-40 bg-[#0f1729] border border-[#00d4ff]/20 border-b-0 rounded-t-lg flex flex-col" style={{ height: '380px' }} data-testid="chat-panel">
      <div className="p-2.5 border-b border-white/5 flex items-center justify-between shrink-0 cursor-pointer" onClick={onToggle}>
        <span className="font-mono text-xs text-[#00d4ff] uppercase tracking-wider flex items-center gap-2"><MessageSquare size={12} /> Chat</span>
        <X size={14} className="text-[#A1A1AA] hover:text-white" />
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 hidden-scrollbar">
        {messages.map((msg, i) => (<div key={i}><span className="font-mono text-[11px] font-bold text-[#00d4ff]">{msg.user_name}: </span><span className="font-mono text-[11px] text-white/70">{msg.message}</span></div>))}
        <div ref={messagesEnd} />
      </div>
      <div className="p-2 border-t border-white/5 flex gap-2 shrink-0">
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendMessage()} placeholder="Message..." className="flex-1 bg-black/40 border border-white/10 text-white font-mono text-xs p-2 rounded focus:outline-none focus:border-[#00d4ff]/50" data-testid="chat-input" />
        <button onClick={sendMessage} className="px-2.5 bg-[#00d4ff] text-black rounded" data-testid="chat-send"><Send size={12} /></button>
      </div>
    </div>
  );
}

// ─── Assign Modal ──────────────────
function AssignModal({ item, storeDiscos, capacity, onAssign, onUnassign, onClose }) {
  const currentAccount = Object.entries(storeDiscos).find(([, ids]) => ids.includes(item.id))?.[0];
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#0f1729] border border-[#00d4ff]/30 max-w-sm w-full max-h-[80vh] overflow-y-auto rounded-lg" onClick={e => e.stopPropagation()} data-testid="assign-modal">
        <div className="p-4 border-b border-white/5 flex items-center justify-between">
          <h3 className="font-heading text-base text-white uppercase truncate pr-2">{item.name}</h3>
          <button onClick={onClose} className="text-[#A1A1AA] hover:text-white" data-testid="close-assign-modal"><X size={18} /></button>
        </div>
        <div className="p-4">
          {currentAccount && (
            <div className="mb-4 p-2.5 bg-[#facc15]/5 border border-[#facc15]/20 rounded">
              <p className="font-mono text-xs text-[#facc15] mb-2">On: {currentAccount}</p>
              <button onClick={() => onUnassign(item.id)} className="w-full font-mono text-xs uppercase py-1.5 border border-red-400/30 text-red-400 hover:bg-red-400/10 rounded transition-colors" data-testid="unassign-button">Remove</button>
            </div>
          )}
          <p className="font-mono text-[10px] text-[#A1A1AA] uppercase mb-2">Assign to:</p>
          <div className="grid grid-cols-3 gap-1.5">
            {Object.entries(storeDiscos).map(([acct, ids]) => {
              const isCurrent = acct === currentAccount;
              const isFull = ids.length >= capacity && !isCurrent;
              return (<button key={acct} disabled={isFull} onClick={() => !isCurrent && onAssign(item.id, acct)} className={`p-2 border font-mono text-xs rounded transition-all ${isCurrent ? 'border-[#00d4ff] bg-[#00d4ff]/10 text-[#00d4ff]' : isFull ? 'border-white/5 text-white/15 cursor-not-allowed' : 'border-white/10 text-white/50 hover:border-[#00d4ff] hover:text-[#00d4ff]'}`} data-testid={`assign-${acct}`}><span className="block text-[11px]">{acct.replace('StoreDisco', 'SD')}</span><span className="text-[9px] opacity-50">{ids.length}/{capacity}</span></button>);
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── StoreDisco Panel ──────────────────
function StoreDiscoPanel({ storeDiscos, capacity, brainrots, onSelectAccount }) {
  const [expanded, setExpanded] = useState(false);
  const [selectedAcct, setSelectedAcct] = useState(null);
  const brainrotMap = useMemo(() => { const m = {}; brainrots.forEach(b => { m[b.id] = b; }); return m; }, [brainrots]);
  return (
    <div className="neon-card p-3 rounded-lg" data-testid="store-disco-panel">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
        <span className="text-[#00d4ff] font-mono text-xs tracking-[0.15em] uppercase flex items-center gap-2"><HardDrive size={12} /> StoreDisco</span>
        {expanded ? <ChevronUp size={14} className="text-[#A1A1AA]" /> : <ChevronDown size={14} className="text-[#A1A1AA]" />}
      </button>
      {expanded && (
        <div className="space-y-0.5 mt-2">
          {Object.entries(storeDiscos).map(([acct, ids]) => {
            const isSelected = selectedAcct === acct;
            const pct = Math.round((ids.length / capacity) * 100);
            return (<div key={acct}><button onClick={() => { setSelectedAcct(isSelected ? null : acct); onSelectAccount(isSelected ? null : acct); }} className={`w-full text-left p-1.5 rounded transition-all ${isSelected ? 'bg-[#00d4ff]/5' : 'hover:bg-white/[0.02]'}`} data-testid={`sd-panel-${acct}`}><div className="flex justify-between items-center"><span className="font-mono text-[11px] text-white/70">{acct.replace('StoreDisco', 'SD')}</span><span className="font-mono text-[10px] text-[#A1A1AA]">{ids.length}/{capacity}</span></div><div className="h-0.5 bg-black/30 mt-1 rounded overflow-hidden"><div className={`h-full transition-all rounded ${ids.length >= capacity ? 'bg-[#f472b6]' : 'bg-[#00d4ff]/60'}`} style={{ width: `${pct}%` }} /></div></button>
              {isSelected && ids.length > 0 && (<div className="pl-2 py-1 space-y-0.5 max-h-40 overflow-y-auto hidden-scrollbar">{ids.map(id => { const br = brainrotMap[id]; return br ? <div key={id} className="flex items-center gap-2 py-0.5"><img src={`${API}/images/${id}`} alt="" className="w-4 h-4 object-contain rounded-sm bg-black" /><span className="font-mono text-[10px] text-[#A1A1AA] truncate">{br.name}</span></div> : null; })}</div>)}
            </div>);
          })}
        </div>
      )}
    </div>
  );
}

// ─── Collection Card ──────────────────
function CollectionCard({ item, isCollected, onToggle, onAssignClick, storeAccount, quickCollect }) {
  const [imgError, setImgError] = useState(false);
  const config = RARITY_CONFIG[item.rarity] || RARITY_CONFIG.common;

  const handleClick = () => {
    if (quickCollect) { onToggle(); return; }
    if (isCollected) onAssignClick(item);
    else onToggle();
  };

  return (
    <div onClick={handleClick}
      className={`neon-card relative overflow-hidden transition-all duration-200 flex flex-col group cursor-pointer rounded-lg
        hover:-translate-y-0.5 hover:shadow-[0_4px_20px_rgba(0,212,255,0.08)]
        ${isCollected ? 'border-[#00d4ff]/40' : 'opacity-50 grayscale hover:grayscale-0 hover:opacity-80'}`}
      data-testid={`collection-card-${item.id}`}>
      {/* Collected check */}
      {isCollected && (
        <div className="absolute top-1.5 right-1.5 z-10 w-5 h-5 bg-[#00d4ff] rounded-full flex items-center justify-center" data-testid={`collected-badge-${item.id}`}>
          <Check size={11} className="text-black" strokeWidth={3} />
        </div>
      )}
      {/* Deselect X */}
      {isCollected && !quickCollect && (
        <button onClick={(e) => { e.stopPropagation(); onToggle(); }}
          className="absolute top-1.5 right-8 z-10 w-5 h-5 bg-red-500/80 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          data-testid={`deselect-btn-${item.id}`}><X size={10} className="text-white" /></button>
      )}
      {/* SD badge */}
      {storeAccount && (
        <div className="absolute top-1.5 left-1.5 z-10 bg-[#facc15] px-1 py-0.5 rounded-sm" data-testid={`sd-badge-${item.id}`}>
          <span className="font-mono text-[8px] font-bold text-black">{storeAccount.replace('StoreDisco', 'SD')}</span>
        </div>
      )}
      {/* Image */}
      <div className="aspect-square w-full bg-black/30 relative overflow-hidden rounded-t-lg">
        {item.image_url && !imgError ? (
          <img src={`${API}/images/${item.id}`} alt={item.name} className="w-full h-full object-contain" loading="lazy" onError={() => setImgError(true)} data-testid={`card-image-${item.id}`} />
        ) : (
          <RarityPlaceholder rarity={item.rarity} name={item.name} />
        )}
      </div>
      {/* Info */}
      <div className="p-2 flex flex-col gap-0.5">
        <h3 className="font-body text-sm font-semibold text-white leading-tight truncate" title={item.name}>{item.name}</h3>
        <div className="flex items-center justify-between">
          <span className="px-1.5 py-px text-[8px] font-mono font-bold uppercase rounded-sm" style={{ backgroundColor: config.bg + '30', color: config.text }}>{config.label}</span>
          {item.money_per_sec != null && (
            <span className="font-mono text-[9px] text-[#facc15]/70">${item.money_per_sec}/s</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Rarity Section Header ──────────────────
function RaritySectionHeader({ rarity, count, collected, totalValue }) {
  const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  return (
    <div className="col-span-full flex items-center gap-3 py-3 mt-2 first:mt-0" data-testid={`rarity-header-${rarity}`}>
      <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: config.bg, boxShadow: `0 0 10px ${config.glow}` }} />
      <span className="font-heading text-sm uppercase tracking-wider" style={{ color: config.text }}>{config.label}</span>
      <span className="font-mono text-[10px] text-[#A1A1AA]">{collected}/{count}</span>
      {totalValue > 0 && <span className="font-mono text-[10px] text-[#facc15]/50">${totalValue}/s</span>}
      <div className="flex-1 h-px" style={{ background: `linear-gradient(to right, ${config.bg}40, transparent)` }} />
    </div>
  );
}

// ─── Most Valuable Missing ──────────────────
function MostValuableMissing({ brainrots, collectedIds }) {
  const missing = brainrots
    .filter(b => !collectedIds.includes(b.id) && b.source === 'Obtainable' && b.money_per_sec)
    .sort((a, b) => (b.money_per_sec || 0) - (a.money_per_sec || 0))
    .slice(0, 5);
  if (missing.length === 0) return null;
  return (
    <div className="neon-card p-3 rounded-lg" data-testid="most-valuable-missing">
      <h3 className="text-[#facc15] font-mono text-xs tracking-[0.15em] uppercase flex items-center gap-2 mb-2"><TrendingUp size={12} /> Top Hunts</h3>
      <div className="space-y-1.5">
        {missing.map(b => {
          const config = RARITY_CONFIG[b.rarity] || RARITY_CONFIG.common;
          return (
            <div key={b.id} className="flex items-center gap-2">
              <img src={`${API}/images/${b.id}`} alt="" className="w-6 h-6 object-contain rounded-sm bg-black/30" />
              <span className="font-mono text-[10px] text-white/70 truncate flex-1">{b.name}</span>
              <span className="font-mono text-[9px] text-[#facc15]">${b.money_per_sec}/s</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Stats Overview ──────────────────
function StatsOverview({ brainrots, collectedIds }) {
  const stats = useMemo(() => {
    const byRarity = {};
    let totalValue = 0;
    brainrots.forEach(b => {
      if (!byRarity[b.rarity]) byRarity[b.rarity] = { total: 0, collected: 0 };
      byRarity[b.rarity].total++;
      if (collectedIds.includes(b.id)) {
        byRarity[b.rarity].collected++;
        totalValue += (b.money_per_sec || 0);
      }
    });
    return { byRarity, totalValue };
  }, [brainrots, collectedIds]);

  const rarityOrder = ['common', 'rare', 'epic', 'legendary', 'mythic', 'brainrot god', 'secret', 'og'];

  return (
    <div className="neon-card p-3 rounded-lg" data-testid="stats-overview">
      <h3 className="text-[#00d4ff] font-mono text-xs tracking-[0.15em] uppercase flex items-center gap-2 mb-3"><Zap size={12} /> Collection Stats</h3>
      <div className="space-y-1.5">
        {rarityOrder.map(r => {
          const s = stats.byRarity[r];
          if (!s) return null;
          const config = RARITY_CONFIG[r];
          const pct = s.total > 0 ? Math.round((s.collected / s.total) * 100) : 0;
          return (
            <div key={r} className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: config.bg }} />
              <span className="font-mono text-[10px] w-16 shrink-0" style={{ color: config.text }}>{config.label}</span>
              <div className="flex-1 h-1.5 bg-black/30 rounded overflow-hidden">
                <div className="h-full rounded transition-all" style={{ width: `${pct}%`, backgroundColor: config.bg }} />
              </div>
              <span className="font-mono text-[9px] text-[#A1A1AA] w-10 text-right">{s.collected}/{s.total}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 pt-2 border-t border-white/5">
        <span className="font-mono text-[10px] text-[#A1A1AA]">Total income: </span>
        <span className="font-mono text-[11px] text-[#facc15] font-bold">${stats.totalValue.toLocaleString()}/s</span>
      </div>
    </div>
  );
}

// ─── Main Dashboard ──────────────────
export default function Dashboard() {
  const { user, logout } = useAuth();
  const [brainrots, setBrainrots] = useState([]);
  const [categories, setCategories] = useState([]);
  const [rarities, setRarities] = useState([]);
  const [collectedIds, setCollectedIds] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedRarities, setSelectedRarities] = useState([]);
  const [storeDiscos, setStoreDiscos] = useState({});
  const [sdCapacity, setSdCapacity] = useState(24);
  const [assignItem, setAssignItem] = useState(null);
  const [sdFilterAccount, setSdFilterAccount] = useState(null);
  const [estimatedTotal, setEstimatedTotal] = useState(0);
  const [showMissingOnly, setShowMissingOnly] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [activities, setActivities] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [quickCollect, setQuickCollect] = useState(false);
  const [lastSeenCount, setLastSeenCount] = useState(() => { try { return parseInt(localStorage.getItem('cyberbase_seen_notifs') || '0'); } catch { return 0; } });
  const unreadCount = Math.max(0, activities.length - lastSeenCount);
  const markAllRead = () => { setLastSeenCount(activities.length); try { localStorage.setItem('cyberbase_seen_notifs', String(activities.length)); } catch {} };

  useEffect(() => { document.title = unreadCount > 0 ? `(${unreadCount}) Cyber Base Tracker` : 'Cyber Base Tracker'; }, [unreadCount]);

  const storeAccountLookup = useMemo(() => { const l = {}; Object.entries(storeDiscos).forEach(([a, ids]) => { ids.forEach(id => { l[id] = a; }); }); return l; }, [storeDiscos]);

  const fetchActivity = useCallback(async () => { try { const { data } = await axios.get(`${API}/activity`, { withCredentials: true }); setActivities(data); } catch {} }, []);
  const refreshGlobalState = useCallback(async () => { try { const [pR, sR, bR, stR] = await Promise.all([axios.get(`${API}/progress`, { withCredentials: true }), axios.get(`${API}/store-discos`, { withCredentials: true }), axios.get(`${API}/brainrots`, { withCredentials: true }), axios.get(`${API}/settings`, { withCredentials: true })]); setCollectedIds(pR.data.collected_ids); setTotal(pR.data.total); setStoreDiscos(sR.data.accounts); setBrainrots(bR.data); setEstimatedTotal(stR.data.estimated_total || pR.data.total); } catch {} }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [bR, cR, rR, pR, sR, stR] = await Promise.all([
          axios.get(`${API}/brainrots`, { withCredentials: true }), axios.get(`${API}/brainrots/categories`, { withCredentials: true }),
          axios.get(`${API}/brainrots/rarities`, { withCredentials: true }), axios.get(`${API}/progress`, { withCredentials: true }),
          axios.get(`${API}/store-discos`, { withCredentials: true }), axios.get(`${API}/settings`, { withCredentials: true }),
        ]);
        setBrainrots(bR.data); setCategories(cR.data); setRarities(rR.data);
        setCollectedIds(pR.data.collected_ids); setTotal(pR.data.total);
        setStoreDiscos(sR.data.accounts); setSdCapacity(sR.data.capacity);
        setEstimatedTotal(stR.data.estimated_total || pR.data.total);
      } catch (e) { console.error(e); } finally { setLoading(false); }
    };
    fetchData(); fetchActivity();
    const interval = setInterval(() => { refreshGlobalState(); fetchActivity(); }, 6000);
    return () => clearInterval(interval);
  }, [fetchActivity, refreshGlobalState]);

  const toggleCollected = async (brainrotId) => { try { const { data } = await axios.post(`${API}/progress/toggle`, { brainrot_id: brainrotId }, { withCredentials: true }); setCollectedIds(data.collected_ids); if (data.store_disco) setStoreDiscos(data.store_disco); fetchActivity(); } catch {} };
  const assignToAccount = useCallback(async (brainrotId, account) => { try { const { data } = await axios.post(`${API}/store-discos/assign`, { brainrot_id: brainrotId, account }, { withCredentials: true }); setStoreDiscos(data.accounts); setAssignItem(null); } catch {} }, []);
  const unassignFromAccount = useCallback(async (brainrotId) => { try { const { data } = await axios.post(`${API}/store-discos/unassign`, { brainrot_id: brainrotId }, { withCredentials: true }); setStoreDiscos(data.accounts); setAssignItem(null); } catch {} }, []);

  const filteredBrainrots = useMemo(() => {
    const filtered = brainrots.filter((item) => {
      if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      if (sourceFilter !== 'All' && item.source !== sourceFilter) return false;
      if (selectedCategories.length > 0 && !selectedCategories.includes(item.category)) return false;
      if (selectedRarities.length > 0 && !selectedRarities.includes(item.rarity)) return false;
      if (sdFilterAccount) { const acctIds = storeDiscos[sdFilterAccount] || []; if (!acctIds.includes(item.id)) return false; }
      if (showMissingOnly && collectedIds.includes(item.id)) return false;
      return true;
    });
    filtered.sort((a, b) => { const rd = (RARITY_ORDER[a.rarity] || 0) - (RARITY_ORDER[b.rarity] || 0); if (rd !== 0) return rd; return (a.money_per_sec || 0) - (b.money_per_sec || 0); });
    return filtered;
  }, [brainrots, searchQuery, sourceFilter, selectedCategories, selectedRarities, sdFilterAccount, storeDiscos, showMissingOnly, collectedIds]);

  // Group by rarity for section headers
  const groupedByRarity = useMemo(() => {
    const groups = [];
    let currentRarity = null;
    filteredBrainrots.forEach(item => {
      if (item.rarity !== currentRarity) {
        currentRarity = item.rarity;
        const allOfRarity = brainrots.filter(b => b.rarity === currentRarity);
        const collectedOfRarity = allOfRarity.filter(b => collectedIds.includes(b.id));
        const totalValue = allOfRarity.reduce((sum, b) => sum + (b.money_per_sec || 0), 0);
        groups.push({ type: 'header', rarity: currentRarity, count: allOfRarity.length, collected: collectedOfRarity.length, totalValue });
      }
      groups.push({ type: 'card', item });
    });
    return groups;
  }, [filteredBrainrots, brainrots, collectedIds]);

  const toggleCategory = (c) => setSelectedCategories(p => p.includes(c) ? p.filter(x => x !== c) : [...p, c]);
  const toggleRarity = (r) => setSelectedRarities(p => p.includes(r) ? p.filter(x => x !== r) : [...p, r]);
  const clearFilters = () => { setSearchQuery(''); setSourceFilter('All'); setSelectedCategories([]); setSelectedRarities([]); setSdFilterAccount(null); setShowMissingOnly(false); };
  const hasActiveFilters = searchQuery || sourceFilter !== 'All' || selectedCategories.length > 0 || selectedRarities.length > 0 || sdFilterAccount || showMissingOnly;

  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const sidebarContent = (
    <>
      {/* Quick Collect Toggle */}
      <button onClick={() => setQuickCollect(!quickCollect)}
        className={`w-full font-mono uppercase text-xs py-2 px-3 border rounded-lg transition-all flex items-center justify-center gap-2 ${quickCollect ? 'bg-[#00d4ff]/10 border-[#00d4ff] text-[#00d4ff]' : 'border-white/10 text-[#A1A1AA] hover:border-[#00d4ff]'}`}
        data-testid="quick-collect-btn">
        <Zap size={12} /> {quickCollect ? 'Quick Collect ON' : 'Quick Collect'}
      </button>
      {/* Missing Only */}
      <button onClick={() => setShowMissingOnly(!showMissingOnly)}
        className={`w-full font-mono uppercase text-xs py-2 px-3 border rounded-lg transition-all flex items-center justify-center gap-2 ${showMissingOnly ? 'bg-[#facc15]/10 border-[#facc15] text-[#facc15]' : 'border-white/10 text-[#A1A1AA] hover:border-[#facc15]'}`}
        data-testid="show-missing-btn">
        <Eye size={12} /> {showMissingOnly ? 'Showing Missing' : 'Show Missing Only'}
      </button>
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA]" size={14} />
        <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search..."
          className="w-full bg-black/30 border border-white/10 text-white font-mono text-xs py-2 pl-8 pr-3 rounded-lg focus:outline-none focus:border-[#00d4ff]/50 placeholder:text-white/20"
          data-testid="search-input" />
        {searchQuery && Object.entries(storeAccountLookup).filter(([id]) => { const br = brainrots.find(b => b.id === id); return br && br.name.toLowerCase().includes(searchQuery.toLowerCase()); }).slice(0, 3).map(([id, acct]) => { const br = brainrots.find(b => b.id === id); return (<div key={id} className="flex items-center gap-1.5 mt-1 px-2 py-1 bg-[#00d4ff]/5 rounded text-[10px] font-mono" data-testid={`search-sd-hint-${id}`}><HardDrive size={8} className="text-[#00d4ff]" /><span className="text-white/60 truncate">{br?.name}</span><span className="text-[#00d4ff] ml-auto">{acct.replace('StoreDisco', 'SD')}</span></div>); })}
      </div>
      {/* Status */}
      <div>
        <p className="font-mono text-[10px] text-[#A1A1AA] uppercase tracking-wider mb-2">Status</p>
        <div className="space-y-1">
          {['All', 'Obtainable', 'Unobtainable'].map(s => (
            <label key={s} className="flex items-center gap-2 cursor-pointer" data-testid={`source-filter-${s.toLowerCase()}`}>
              <input type="radio" name="source" checked={sourceFilter === s} onChange={() => setSourceFilter(s)} className="custom-checkbox" />
              <span className={`font-mono text-xs ${sourceFilter === s ? 'text-[#00d4ff]' : 'text-white/50'}`}>{s}</span>
            </label>
          ))}
        </div>
      </div>
      {/* Rarity */}
      <div>
        <p className="font-mono text-[10px] text-[#A1A1AA] uppercase tracking-wider mb-2">Rarity</p>
        <div className="space-y-1">
          {rarities.map(r => { const c = RARITY_CONFIG[r] || RARITY_CONFIG.common; return (
            <label key={r} className="flex items-center gap-2 cursor-pointer" data-testid={`rarity-filter-${r.replace(/\s+/g, '-')}`}>
              <input type="checkbox" checked={selectedRarities.includes(r)} onChange={() => toggleRarity(r)} className="custom-checkbox" />
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.bg }} />
              <span className="font-mono text-xs" style={{ color: c.text }}>{c.label}</span>
            </label>); })}
        </div>
      </div>
      {/* Categories */}
      <div>
        <p className="font-mono text-[10px] text-[#A1A1AA] uppercase tracking-wider mb-2">Category</p>
        <div className="space-y-1 max-h-40 overflow-y-auto hidden-scrollbar">
          {categories.map(c => (
            <label key={c} className="flex items-center gap-2 cursor-pointer" data-testid={`category-filter-${c.toLowerCase().replace(/\s+/g, '-')}`}>
              <input type="checkbox" checked={selectedCategories.includes(c)} onChange={() => toggleCategory(c)} className="custom-checkbox" />
              <span className={`font-mono text-xs ${selectedCategories.includes(c) ? 'text-[#00d4ff]' : 'text-white/50'}`}>{c}</span>
            </label>))}
        </div>
      </div>
      {hasActiveFilters && <button onClick={clearFilters} className="w-full font-mono text-xs uppercase py-1.5 border border-white/10 text-[#A1A1AA] hover:text-red-400 hover:border-red-400/30 rounded-lg transition-all" data-testid="clear-filters-button">Clear Filters</button>}
      {/* Stats */}
      <StatsOverview brainrots={brainrots} collectedIds={collectedIds} />
      <MostValuableMissing brainrots={brainrots} collectedIds={collectedIds} />
      <StoreDiscoPanel storeDiscos={storeDiscos} capacity={sdCapacity} brainrots={brainrots} onSelectAccount={setSdFilterAccount} />
    </>
  );

  if (loading) return (
    <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines flex items-center justify-center">
      <div className="text-center"><div className="w-12 h-12 border-2 border-[#00d4ff] border-t-transparent animate-spin mx-auto mb-3 rounded-full" /><p className="font-heading text-xs text-[#00d4ff]/50 uppercase tracking-[0.3em]">Loading...</p></div>
    </div>
  );

  return (
    <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines" data-testid="dashboard">
      {/* Header */}
      <header className="border-b border-white/5 bg-[#030712]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <h1 className="font-heading text-xl sm:text-2xl tracking-tight text-white uppercase">
              Cyber<span className="text-[#00d4ff]">Base</span>
            </h1>
            {/* Tab Nav */}
            <nav className="hidden sm:flex items-center gap-1">
              <Link to="/" className="px-3 py-1.5 font-mono text-[11px] uppercase text-[#00d4ff] bg-[#00d4ff]/10 rounded">Dashboard</Link>
              <Link to="/payments" className="px-3 py-1.5 font-mono text-[11px] uppercase text-[#A1A1AA] hover:text-white rounded hover:bg-white/5 transition-colors" data-testid="payments-link"><Wallet size={12} className="inline mr-1" />Payments</Link>
              <Link to="/manage" className="px-3 py-1.5 font-mono text-[11px] uppercase text-[#A1A1AA] hover:text-white rounded hover:bg-white/5 transition-colors" data-testid="manage-link"><Settings size={12} className="inline mr-1" />Manage</Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowMissing(true)} className="p-2 text-[#A1A1AA] hover:text-[#00d4ff] transition-colors relative" data-testid="missing-list-btn" title="Missing List"><ClipboardList size={18} /></button>
            <button onClick={() => { setShowNotifs(!showNotifs); if (!showNotifs) markAllRead(); }} className="p-2 text-[#A1A1AA] hover:text-[#00d4ff] transition-colors relative" data-testid="notif-bell-btn" title="Notifications">
              <Bell size={18} />
              {unreadCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 flex items-center justify-center bg-red-500 text-white font-mono text-[9px] font-bold px-1 rounded-full" data-testid="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            <button onClick={() => setShowChat(!showChat)} className={`p-2 transition-colors ${showChat ? 'text-[#00d4ff]' : 'text-[#A1A1AA] hover:text-[#00d4ff]'}`} data-testid="chat-toggle-btn" title="Chat"><MessageSquare size={18} /></button>
            <div className="w-px h-5 bg-white/10 mx-1" />
            <span className="hidden md:block font-mono text-xs text-[#A1A1AA]">{user?.name}</span>
            <button onClick={logout} className="p-2 text-[#A1A1AA] hover:text-red-400 transition-colors" data-testid="logout-button" title="Logout"><LogOut size={18} /></button>
          </div>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 py-5">
        {/* Progress */}
        <div className="mb-5">
          <div className="flex justify-between items-center mb-1.5">
            <span className="font-mono text-[11px] text-[#A1A1AA] uppercase tracking-wider">Collection Progress</span>
            <span className="font-mono text-sm font-bold text-[#00d4ff]" data-testid="progress-count">{collectedIds.length}/{estimatedTotal}</span>
          </div>
          <div className="h-2 bg-[#0f1729] border border-white/5 w-full overflow-hidden rounded-full" data-testid="progress-bar">
            <div className="h-full bg-gradient-to-r from-[#00d4ff] to-[#7c3aed] progress-stripes transition-all duration-500 rounded-full" style={{ width: `${estimatedTotal > 0 ? Math.round((collectedIds.length / estimatedTotal) * 100) : 0}%` }} />
          </div>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-4 gap-3 mb-5">
          {[
            { label: 'Total', value: estimatedTotal, color: '#00d4ff' },
            { label: 'Collected', value: collectedIds.length, color: '#22c55e' },
            { label: 'Remaining', value: estimatedTotal - collectedIds.length, color: '#facc15' },
            { label: 'Showing', value: filteredBrainrots.length, color: '#7c3aed' },
          ].map(s => (
            <div key={s.label} className="neon-card p-3 rounded-lg">
              <p className="font-mono text-[9px] uppercase tracking-wider mb-0.5" style={{ color: s.color + '60' }}>{s.label}</p>
              <p className="font-heading text-xl font-bold" style={{ color: s.color }} data-testid={`stat-${s.label.toLowerCase()}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {sdFilterAccount && (
          <div className="mb-4 flex items-center gap-2 p-2.5 bg-[#00d4ff]/5 border border-[#00d4ff]/20 rounded-lg" data-testid="sd-filter-active">
            <HardDrive size={12} className="text-[#00d4ff]" /><span className="font-mono text-xs text-[#00d4ff]">{sdFilterAccount}</span>
            <button onClick={() => setSdFilterAccount(null)} className="ml-auto text-[#A1A1AA] hover:text-white"><X size={14} /></button>
          </div>
        )}

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5">
          {/* Sidebar */}
          <aside className="hidden lg:flex flex-col gap-3 sticky top-16 max-h-[calc(100vh-5rem)] overflow-y-auto hidden-scrollbar">
            {sidebarContent}
          </aside>
          {/* Mobile filter button */}
          <button onClick={() => setShowMobileFilters(true)} className="lg:hidden fixed bottom-6 right-6 z-40 bg-[#00d4ff] text-black p-3 rounded-full shadow-lg" data-testid="mobile-filter-button"><Search size={20} /></button>
          {showMobileFilters && (
            <div className="lg:hidden fixed inset-0 z-50 bg-black/80" onClick={() => setShowMobileFilters(false)}>
              <div className="absolute right-0 top-0 h-full w-72 bg-[#0f1729] p-4 space-y-3 overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-2"><h2 className="font-heading text-base text-white uppercase">Filters</h2><button onClick={() => setShowMobileFilters(false)} className="text-[#A1A1AA]" data-testid="close-mobile-filters"><X size={20} /></button></div>
                {sidebarContent}
              </div>
            </div>
          )}

          {/* Collection grid */}
          <div>
            {filteredBrainrots.length === 0 ? (
              <div className="text-center py-16"><p className="font-mono text-[#A1A1AA] uppercase">No brainrots found</p></div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3" data-testid="collection-grid">
                {groupedByRarity.map((entry, i) => {
                  if (entry.type === 'header') {
                    return <RaritySectionHeader key={`h-${entry.rarity}`} rarity={entry.rarity} count={entry.count} collected={entry.collected} totalValue={entry.totalValue} />;
                  }
                  const item = entry.item;
                  return <CollectionCard key={item.id} item={item} isCollected={collectedIds.includes(item.id)} onToggle={() => toggleCollected(item.id)} onAssignClick={setAssignItem} storeAccount={storeAccountLookup[item.id] || null} quickCollect={quickCollect} />;
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {assignItem && <AssignModal item={assignItem} storeDiscos={storeDiscos} capacity={sdCapacity} onAssign={assignToAccount} onUnassign={unassignFromAccount} onClose={() => setAssignItem(null)} />}
      {showMissing && <MissingListModal brainrots={brainrots} collectedIds={collectedIds} onClose={() => setShowMissing(false)} />}
      <ChatPanel show={showChat} onToggle={() => setShowChat(false)} />
      <NotificationPanel activities={activities} show={showNotifs} onToggle={() => setShowNotifs(false)} unreadCount={unreadCount} onMarkRead={markAllRead} />
    </div>
  );
}
