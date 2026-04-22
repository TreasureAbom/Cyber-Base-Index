import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Search, LogOut, X, Check, Sparkles, HardDrive, ChevronDown, ChevronUp, Settings, MessageSquare, Send, ClipboardList, Bell, Wallet } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const RARITY_CONFIG = {
  common: { bg: '#6B7280', glow: 'rgba(107, 114, 128, 0.5)', text: '#9CA3AF', label: 'Common' },
  rare: { bg: '#3B82F6', glow: 'rgba(59, 130, 246, 0.5)', text: '#60A5FA', label: 'Rare' },
  epic: { bg: '#8B5CF6', glow: 'rgba(139, 92, 246, 0.5)', text: '#A78BFA', label: 'Epic' },
  legendary: { bg: '#F59E0B', glow: 'rgba(245, 158, 11, 0.5)', text: '#FBBF24', label: 'Legendary' },
  mythic: { bg: '#EF4444', glow: 'rgba(239, 68, 68, 0.5)', text: '#F87171', label: 'Mythic' },
  'brainrot god': { bg: '#EC4899', glow: 'rgba(236, 72, 153, 0.5)', text: '#F472B6', label: 'Brainrot God' },
  secret: { bg: '#00d4ff', glow: 'rgba(6, 182, 212, 0.5)', text: '#22D3EE', label: 'Secret' },
  og: { bg: '#10B981', glow: 'rgba(16, 185, 129, 0.5)', text: '#34D399', label: 'OG' },
};

function RarityPlaceholder({ rarity, name }) {
  const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="w-full h-full flex items-center justify-center relative overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${config.bg}22 0%, ${config.bg}44 50%, ${config.bg}22 100%)` }}>
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: `radial-gradient(circle at 50% 50%, ${config.bg} 1px, transparent 1px)`, backgroundSize: '20px 20px' }} />
      <span className="relative z-10 font-heading text-4xl sm:text-5xl font-bold tracking-wider" style={{ color: config.text, textShadow: `0 0 20px ${config.glow}` }}>{initials}</span>
      {['legendary', 'mythic', 'brainrot god', 'secret'].includes(rarity) && (
        <Sparkles className="absolute top-2 right-2 animate-pulse" size={16} style={{ color: config.text }} />
      )}
    </div>
  );
}

function RarityBadge({ rarity }) {
  const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  return (
    <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider"
      style={{ backgroundColor: config.bg, color: '#000', boxShadow: `0 0 10px ${config.glow}` }}>
      {config.label}
    </span>
  );
}

function ProgressBar({ collected, total }) {
  const pct = total > 0 ? Math.round((collected / total) * 100) : 0;
  return (
    <div className="mb-6">
      <div className="flex justify-between items-center mb-2">
        <span className="font-mono text-sm text-[#A1A1AA] uppercase tracking-wider">Progress</span>
        <span className="font-mono text-lg font-bold text-[#00d4ff]" data-testid="progress-count">{collected}/{total}</span>
      </div>
      <div className="h-8 bg-[#111111] border-2 border-[#00d4ff]/30 w-full overflow-hidden relative" data-testid="progress-bar">
        <div className="h-full bg-[#00d4ff] progress-stripes transition-all duration-500" style={{ width: `${pct}%` }} />
        <span className="absolute inset-0 flex items-center justify-center font-mono font-bold text-white mix-blend-difference">{pct}%</span>
      </div>
    </div>
  );
}

// Missing List Modal
function MissingListModal({ brainrots, collectedIds, onClose }) {
  const EXCLUDE_FROM_MISSING = ['og', 'secret'];
  const EXCLUDE_NAMES = ['Griffin', 'Bunny and Eggy', 'Dragon Cannelloni', 'Hydra Dragon Cannelloni'];
  const missing = brainrots.filter(b => 
    !collectedIds.includes(b.id) && 
    b.source === 'Obtainable' && 
    !EXCLUDE_NAMES.includes(b.name) &&
    b.rarity !== 'og'
  );
  const grouped = {};
  const rarityOrder = ['common', 'rare', 'epic', 'legendary', 'mythic', 'brainrot god', 'secret', 'og'];
  missing.forEach(b => {
    if (!grouped[b.rarity]) grouped[b.rarity] = [];
    grouped[b.rarity].push(b);
  });

  const textContent = rarityOrder
    .filter(r => grouped[r]?.length)
    .map(r => {
      const label = (RARITY_CONFIG[r]?.label || r).toUpperCase();
      const names = grouped[r].map(b => `  - ${b.name}`).join('\n');
      return `[${label}] (${grouped[r].length})\n${names}`;
    }).join('\n\n');

  const fullText = `Looking for these in Cyber\n${'='.repeat(30)}\n\n${textContent}`;
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#0f1729] border-2 border-[#00d4ff] max-w-lg w-full max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()} data-testid="missing-modal">
        <div className="p-4 border-b-2 border-[#00d4ff]/30 flex items-center justify-between shrink-0">
          <h3 className="font-heading text-lg text-[#00d4ff] uppercase">Missing Obtainable ({missing.length})</h3>
          <div className="flex gap-2">
            <button onClick={handleCopy}
              className={`px-3 py-1 font-mono text-xs uppercase border-2 transition-all ${copied ? 'border-[#00d4ff] text-[#00d4ff] bg-[#00d4ff]/10' : 'border-[#00d4ff]/50 text-[#00d4ff] hover:bg-[#00d4ff]/10'}`}
              data-testid="copy-missing-btn">{copied ? 'Copied!' : 'Copy List'}</button>
            <button onClick={onClose} className="text-[#A1A1AA] hover:text-white"><X size={20} /></button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1 p-4">
          {rarityOrder.filter(r => grouped[r]?.length).map(r => {
            const config = RARITY_CONFIG[r] || RARITY_CONFIG.common;
            return (
              <div key={r} className="mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: config.bg, boxShadow: `0 0 8px ${config.glow}` }} />
                  <span className="font-mono text-xs uppercase tracking-wider" style={{ color: config.text }}>{config.label} ({grouped[r].length})</span>
                </div>
                <div className="pl-4 space-y-0.5">
                  {grouped[r].map(b => (
                    <p key={b.id} className="font-mono text-sm text-white/80">{b.name}</p>
                  ))}
                </div>
              </div>
            );
          })}
          {missing.length === 0 && <p className="font-mono text-[#00d4ff] text-center uppercase">All brainrots collected!</p>}
        </div>
      </div>
    </div>
  );
}

// Notification Panel (Discord-style)
function NotificationPanel({ activities, show, onToggle, unreadCount, onMarkRead }) {
  if (!show) return null;

  return (
    <div className="fixed top-16 right-4 w-96 max-w-[calc(100vw-2rem)] z-50 bg-[#0f1729] border border-[#00d4ff]/30 shadow-[0_0_30px_rgba(0,212,255,0.1)] flex flex-col"
      style={{ maxHeight: '70vh' }} data-testid="notification-panel">
      <div className="p-3 border-b border-[#00d4ff]/15 flex items-center justify-between shrink-0">
        <span className="font-heading text-sm text-[#00d4ff] uppercase tracking-wider">Notifications</span>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <button onClick={onMarkRead}
              className="font-mono text-[10px] text-[#A1A1AA] hover:text-[#00d4ff] uppercase transition-colors"
              data-testid="mark-read-btn">Mark all read</button>
          )}
          <button onClick={onToggle} className="text-[#A1A1AA] hover:text-white"><X size={16} /></button>
        </div>
      </div>
      <div className="overflow-y-auto flex-1 hidden-scrollbar">
        {activities.length === 0 ? (
          <div className="p-6 text-center">
            <Bell size={24} className="text-[#A1A1AA]/30 mx-auto mb-2" />
            <p className="font-mono text-xs text-[#A1A1AA]">No activity yet</p>
          </div>
        ) : (
          activities.map((act, i) => {
            const config = RARITY_CONFIG[act.brainrot_rarity] || RARITY_CONFIG.common;
            const isAdd = act.action === 'added';
            return (
              <div key={i} className="px-3 py-2.5 border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors flex items-start gap-3"
                data-testid={`notif-${i}`}>
                <div className="w-7 h-7 shrink-0 flex items-center justify-center mt-0.5"
                  style={{ backgroundColor: isAdd ? config.bg + '20' : 'rgba(239,68,68,0.1)' }}>
                  {isAdd ? <Check size={12} style={{ color: config.text }} /> : <X size={12} className="text-red-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-xs text-white leading-relaxed">
                    <span className="text-[#00d4ff]">{act.user_name}</span>
                    {isAdd ? ' collected ' : ' removed '}
                    <span className="font-bold" style={{ color: config.text }}>{act.brainrot_name}</span>
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="inline-block px-1.5 py-px text-[8px] font-mono font-bold uppercase"
                      style={{ backgroundColor: config.bg, color: '#000' }}>{config.label}</span>
                    <span className="font-mono text-[9px] text-[#A1A1AA]">
                      {new Date(act.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// Chat Panel
function ChatPanel({ show, onToggle }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const messagesEnd = useRef(null);

  const fetchMessages = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/chat`, { withCredentials: true });
      setMessages(data);
    } catch (e) { /* ignore */ }
  }, []);

  useEffect(() => {
    if (show) { fetchMessages(); }
    const interval = setInterval(() => { if (show) fetchMessages(); }, 4000);
    return () => clearInterval(interval);
  }, [show, fetchMessages]);

  useEffect(() => { messagesEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const sendMessage = async () => {
    if (!input.trim()) return;
    try {
      await axios.post(`${API}/chat`, { message: input.trim() }, { withCredentials: true });
      setInput('');
      fetchMessages();
    } catch (e) { /* ignore */ }
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-0 right-4 w-80 z-40 bg-[#0f1729] border-2 border-[#00d4ff] border-b-0 flex flex-col" style={{ height: '400px' }}
      data-testid="chat-panel">
      <div className="p-3 border-b border-[#00d4ff]/30 flex items-center justify-between shrink-0 cursor-pointer" onClick={onToggle}>
        <span className="font-mono text-sm text-[#00d4ff] uppercase tracking-wider flex items-center gap-2">
          <MessageSquare size={14} /> Cyber Chat
        </span>
        <X size={16} className="text-[#A1A1AA] hover:text-white" />
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2 hidden-scrollbar">
        {messages.map((msg, i) => (
          <div key={i} className="text-xs">
            <span className="font-mono font-bold text-[#00d4ff]">{msg.user_name}: </span>
            <span className="font-mono text-white/80">{msg.message}</span>
            <span className="font-mono text-[8px] text-[#A1A1AA] ml-1">{new Date(msg.timestamp).toLocaleTimeString()}</span>
          </div>
        ))}
        <div ref={messagesEnd} />
      </div>
      <div className="p-2 border-t border-[#00d4ff]/30 flex gap-2 shrink-0">
        <input value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && sendMessage()}
          placeholder="Type a message..."
          className="flex-1 bg-black border border-[#00d4ff]/30 text-white font-mono text-xs p-2 focus:outline-none focus:border-[#00d4ff]"
          data-testid="chat-input" />
        <button onClick={sendMessage} className="p-2 bg-[#00d4ff] text-black hover:bg-[#00d4ff]/80 transition-colors" data-testid="chat-send">
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}

// Assignment Modal
function AssignModal({ item, storeDiscos, capacity, onAssign, onUnassign, onClose }) {
  const currentAccount = Object.entries(storeDiscos).find(([, ids]) => ids.includes(item.id))?.[0];
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#0f1729] border-2 border-[#00d4ff] max-w-sm w-full max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()} data-testid="assign-modal">
        <div className="p-4 border-b-2 border-white/10 flex items-center justify-between">
          <h3 className="font-heading text-lg text-white uppercase truncate pr-2">{item.name}</h3>
          <button onClick={onClose} className="text-[#A1A1AA] hover:text-white" data-testid="close-assign-modal"><X size={20} /></button>
        </div>
        <div className="p-4">
          {currentAccount && (
            <div className="mb-4 p-3 border-2 border-[#facc15]/30 bg-[#facc15]/5">
              <p className="font-mono text-xs text-[#facc15] uppercase mb-2">Currently on: {currentAccount}</p>
              <button onClick={() => onUnassign(item.id)}
                className="w-full font-mono text-xs uppercase py-2 border-2 border-[#7c3aed]/50 text-[#7c3aed] hover:bg-[#7c3aed]/10 transition-colors"
                data-testid="unassign-button">Remove from {currentAccount}</button>
            </div>
          )}
          <p className="font-mono text-xs text-[#A1A1AA] uppercase mb-3">Assign to account:</p>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(storeDiscos).map(([acct, ids]) => {
              const isCurrent = acct === currentAccount;
              const isFull = ids.length >= capacity && !isCurrent;
              return (
                <button key={acct} disabled={isFull} onClick={() => !isCurrent && onAssign(item.id, acct)}
                  className={`p-2 border-2 font-mono text-xs uppercase transition-all ${isCurrent ? 'border-[#00d4ff] bg-[#00d4ff]/10 text-[#00d4ff]' : isFull ? 'border-white/5 text-white/20 cursor-not-allowed' : 'border-white/10 text-white/70 hover:border-[#00d4ff] hover:text-[#00d4ff]'}`}
                  data-testid={`assign-${acct}`}>
                  <span className="block">{acct.replace('StoreDisco', 'SD')}</span>
                  <span className={`text-[10px] ${isFull ? 'text-[#7c3aed]/50' : 'text-[#A1A1AA]'}`}>{ids.length}/{capacity}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// StoreDisco Panel
function StoreDiscoPanel({ storeDiscos, capacity, brainrots, onSelectAccount }) {
  const [expanded, setExpanded] = useState(false);
  const [selectedAcct, setSelectedAcct] = useState(null);
  const brainrotMap = useMemo(() => { const m = {}; brainrots.forEach(b => { m[b.id] = b; }); return m; }, [brainrots]);

  return (
    <div className="bg-[#0f1729]/50 border-2 border-[#00d4ff]/20 p-4" data-testid="store-disco-panel">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between mb-2">
        <h3 className="text-[#00d4ff] font-mono text-sm tracking-[0.2em] uppercase flex items-center gap-2">
          <HardDrive size={14} /> StoreDisco
        </h3>
        {expanded ? <ChevronUp size={16} className="text-[#A1A1AA]" /> : <ChevronDown size={16} className="text-[#A1A1AA]" />}
      </button>
      {expanded && (
        <div className="space-y-1 mt-3">
          {Object.entries(storeDiscos).map(([acct, ids]) => {
            const isSelected = selectedAcct === acct;
            const pct = Math.round((ids.length / capacity) * 100);
            return (
              <div key={acct}>
                <button onClick={() => { setSelectedAcct(isSelected ? null : acct); onSelectAccount(isSelected ? null : acct); }}
                  className={`w-full text-left p-2 border-2 transition-all ${isSelected ? 'border-[#00d4ff] bg-[#00d4ff]/5' : 'border-transparent hover:border-white/10'}`}
                  data-testid={`sd-panel-${acct}`}>
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-xs text-white">{acct.replace('StoreDisco', 'SD')}</span>
                    <span className={`font-mono text-xs ${ids.length >= capacity ? 'text-[#7c3aed]' : 'text-[#A1A1AA]'}`}>{ids.length}/{capacity}</span>
                  </div>
                  <div className="h-1 bg-black/50 mt-1 overflow-hidden">
                    <div className={`h-full transition-all ${ids.length >= capacity ? 'bg-[#7c3aed]' : 'bg-[#00d4ff]'}`} style={{ width: `${pct}%` }} />
                  </div>
                </button>
                {isSelected && ids.length > 0 && (
                  <div className="pl-2 py-1 space-y-1 max-h-48 overflow-y-auto hidden-scrollbar">
                    {ids.map(id => { const br = brainrotMap[id]; return br ? (
                      <div key={id} className="flex items-center gap-2 py-0.5">
                        <img src={`${API}/images/${id}`} alt="" className="w-5 h-5 object-contain rounded-sm bg-black" />
                        <span className="font-mono text-[10px] text-[#A1A1AA] truncate">{br.name}</span>
                      </div>
                    ) : null; })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Collection Card with easy deselect
function CollectionCard({ item, isCollected, onToggle, onAssignClick, storeAccount, index }) {
  const [imgError, setImgError] = useState(false);
  return (
    <div className={`neon-card relative overflow-hidden transition-all duration-200 flex flex-col group
        hover:-translate-y-1 hover:shadow-[0_0_25px_rgba(0,212,255,0.12)] hover:border-[#00d4ff]/40
        ${isCollected ? 'border-[#00d4ff]/50 shadow-[0_0_15px_rgba(0,212,255,0.08)]' : 'opacity-60 grayscale hover:grayscale-0 hover:opacity-100'}`}
      style={{ animationDelay: `${(index % 20) * 0.03}s` }}
      data-testid={`collection-card-${item.id}`}>
      {/* Collected badge + easy deselect X */}
      {isCollected && (
        <>
          <div className="absolute top-2 right-2 z-10 bg-[#00d4ff] p-1" data-testid={`collected-badge-${item.id}`}>
            <Check size={14} className="text-black" />
          </div>
          <button onClick={(e) => { e.stopPropagation(); onToggle(); }}
            className="absolute top-2 right-10 z-10 bg-[#7c3aed] p-1 opacity-0 group-hover:opacity-100 transition-opacity"
            title="Remove from collection" data-testid={`deselect-btn-${item.id}`}>
            <X size={14} className="text-white" />
          </button>
        </>
      )}
      {storeAccount && (
        <div className="absolute top-2 left-2 z-10 bg-[#facc15] px-1.5 py-0.5" data-testid={`sd-badge-${item.id}`}>
          <span className="font-mono text-[9px] font-bold text-black">{storeAccount.replace('StoreDisco', 'SD')}</span>
        </div>
      )}
      <div className="aspect-square w-full bg-black relative border-b-2 border-white/10 overflow-hidden cursor-pointer"
        onClick={(e) => { e.stopPropagation(); if (isCollected) onAssignClick(item); else onToggle(); }}>
        {item.image_url && !imgError ? (
          <img src={`${API}/images/${item.id}`} alt={item.name} className="w-full h-full object-contain" loading="lazy"
            onError={() => setImgError(true)} data-testid={`card-image-${item.id}`} />
        ) : (
          <RarityPlaceholder rarity={item.rarity} name={item.name} />
        )}
        <div className={`absolute bottom-2 left-2 px-2 py-1 text-xs font-mono uppercase ${item.source === 'Obtainable' ? 'bg-[#00d4ff] text-black' : 'bg-[#7c3aed] text-white'}`}>{item.source}</div>
      </div>
      <div className="p-3 flex flex-col gap-1 cursor-pointer" onClick={onToggle}>
        <h3 className="font-heading text-base sm:text-lg text-white uppercase leading-tight truncate" title={item.name}>{item.name}</h3>
        <div className="flex items-center gap-2 flex-wrap">
          <RarityBadge rarity={item.rarity} />
          {item.acquisition_method && !item.acquisition_method.includes('StoreDisco') && <span className="text-[10px] font-mono text-[#A1A1AA] truncate" title={item.acquisition_method}>{item.acquisition_method}</span>}
        </div>
        <span className="font-mono text-xs text-[#00d4ff] uppercase mt-1">{item.category}</span>
      </div>
    </div>
  );
}

// Filter Sidebar
function FilterSidebar({ searchQuery, setSearchQuery, categories, selectedCategories, toggleCategory,
  rarities, selectedRarities, toggleRarity, sourceFilter, setSourceFilter, clearFilters, hasActiveFilters,
  storeDiscos, capacity, brainrots, onSelectAccount, storeAccountLookup, showMissingOnly, setShowMissingOnly }) {
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const filterContent = (
    <>
      <div>
        <h3 className="text-[#00d4ff] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Search</h3>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA]" size={18} />
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brainrots..."
            className="w-full bg-black border-2 border-[#00d4ff]/30 text-white font-mono text-sm py-3 pl-10 pr-4 focus:outline-none focus:border-[#00d4ff] focus:shadow-[0_0_10px_rgba(6,182,212,0.3)] transition-all placeholder:text-white/30"
            data-testid="search-input" />
        </div>
        {searchQuery && (
          <div className="mt-2 space-y-1">
            {Object.entries(storeAccountLookup).filter(([id]) => {
              const br = brainrots.find(b => b.id === id);
              return br && br.name.toLowerCase().includes(searchQuery.toLowerCase());
            }).slice(0, 5).map(([id, acct]) => {
              const br = brainrots.find(b => b.id === id);
              return (
                <div key={id} className="flex items-center gap-2 p-1.5 bg-[#00d4ff]/5 border border-[#00d4ff]/20" data-testid={`search-sd-hint-${id}`}>
                  <HardDrive size={10} className="text-[#00d4ff] shrink-0" />
                  <span className="font-mono text-[10px] text-white truncate">{br?.name}</span>
                  <span className="font-mono text-[10px] text-[#00d4ff] ml-auto shrink-0">{acct.replace('StoreDisco', 'SD')}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <button onClick={() => setShowMissingOnly(!showMissingOnly)}
        className={`w-full font-mono uppercase text-xs py-2.5 px-3 border transition-all flex items-center justify-center gap-2 ${
          showMissingOnly ? 'bg-[#facc15]/10 border-[#facc15] text-[#facc15]' : 'bg-transparent border-[#00d4ff]/20 text-[#A1A1AA] hover:border-[#facc15] hover:text-[#facc15]'
        }`} data-testid="show-missing-btn">
        <ClipboardList size={14} /> {showMissingOnly ? 'Showing Missing' : 'Show Missing Only'}
      </button>
      <div>
        <h3 className="text-[#00d4ff] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Status</h3>
        <div className="space-y-2">
          {['All', 'Obtainable', 'Unobtainable'].map((source) => (
            <label key={source} className="flex items-center gap-3 cursor-pointer group" data-testid={`source-filter-${source.toLowerCase()}`}>
              <input type="radio" name="source" checked={sourceFilter === source} onChange={() => setSourceFilter(source)} className="custom-checkbox" />
              <span className="font-mono text-sm text-white group-hover:text-[#00d4ff] transition-colors">{source}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-[#00d4ff] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Rarity</h3>
        <div className="space-y-2">
          {rarities.map((rarity) => {
            const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
            return (
              <label key={rarity} className="flex items-center gap-3 cursor-pointer group" data-testid={`rarity-filter-${rarity.replace(/\s+/g, '-')}`}>
                <input type="checkbox" checked={selectedRarities.includes(rarity)} onChange={() => toggleRarity(rarity)} className="custom-checkbox" />
                <span className="font-mono text-sm transition-colors flex items-center gap-2" style={{ color: config.text }}>
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: config.bg, boxShadow: `0 0 6px ${config.glow}` }} />
                  {config.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>
      <div>
        <h3 className="text-[#00d4ff] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Categories</h3>
        <div className="space-y-2 max-h-48 overflow-y-auto hidden-scrollbar">
          {categories.map((category) => (
            <label key={category} className="flex items-center gap-3 cursor-pointer group" data-testid={`category-filter-${category.toLowerCase().replace(/\s+/g, '-')}`}>
              <input type="checkbox" checked={selectedCategories.includes(category)} onChange={() => toggleCategory(category)} className="custom-checkbox" />
              <span className="font-mono text-sm text-white group-hover:text-[#00d4ff] transition-colors">{category}</span>
            </label>
          ))}
        </div>
      </div>
      {hasActiveFilters && (
        <button onClick={clearFilters}
          className="w-full bg-transparent text-white font-mono uppercase px-4 py-2 border-2 border-white/20 hover:border-[#7c3aed] hover:text-[#7c3aed] transition-all flex items-center justify-center gap-2"
          data-testid="clear-filters-button"><X size={16} /> Clear Filters</button>
      )}
      <StoreDiscoPanel storeDiscos={storeDiscos} capacity={capacity} brainrots={brainrots} onSelectAccount={onSelectAccount} />
    </>
  );

  return (
    <>
      <aside className="hidden lg:block space-y-6 sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto hidden-scrollbar">
        {filterContent}
      </aside>
      <button onClick={() => setShowMobileFilters(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 bg-[#00d4ff] text-black p-4 shadow-[4px_4px_0px_0px_rgba(6,182,212,0.5)]"
        data-testid="mobile-filter-button"><Search size={24} /></button>
      {showMobileFilters && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/80" onClick={() => setShowMobileFilters(false)}>
          <div className="absolute right-0 top-0 h-full w-80 max-w-full bg-[#0f1729] border-l-2 border-[#00d4ff]/30 p-6 space-y-6 overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h2 className="font-heading text-xl text-white uppercase">Filters</h2>
              <button onClick={() => setShowMobileFilters(false)} className="text-[#A1A1AA] hover:text-white" data-testid="close-mobile-filters"><X size={24} /></button>
            </div>
            {filterContent}
          </div>
        </div>
      )}
    </>
  );
}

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
  const [lastSeenCount, setLastSeenCount] = useState(() => {
    try { return parseInt(localStorage.getItem('cyberbase_seen_notifs') || '0'); } catch { return 0; }
  });

  const unreadCount = Math.max(0, activities.length - lastSeenCount);

  const markAllRead = () => {
    setLastSeenCount(activities.length);
    try { localStorage.setItem('cyberbase_seen_notifs', String(activities.length)); } catch {}
  };

  // Update browser tab title with unread count (Discord-style)
  useEffect(() => {
    document.title = unreadCount > 0 ? `(${unreadCount}) Cyber Base Tracker` : 'Cyber Base Tracker';
  }, [unreadCount]);

  const storeAccountLookup = useMemo(() => {
    const lookup = {};
    Object.entries(storeDiscos).forEach(([acct, ids]) => { ids.forEach(id => { lookup[id] = acct; }); });
    return lookup;
  }, [storeDiscos]);

  const fetchActivity = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/activity`, { withCredentials: true });
      setActivities(data);
    } catch (e) { /* ignore */ }
  }, []);

  const refreshGlobalState = useCallback(async () => {
    try {
      const [progressRes, sdRes, brainrotsRes, settingsRes] = await Promise.all([
        axios.get(`${API}/progress`, { withCredentials: true }),
        axios.get(`${API}/store-discos`, { withCredentials: true }),
        axios.get(`${API}/brainrots`, { withCredentials: true }),
        axios.get(`${API}/settings`, { withCredentials: true }),
      ]);
      setCollectedIds(progressRes.data.collected_ids);
      setTotal(progressRes.data.total);
      setStoreDiscos(sdRes.data.accounts);
      setBrainrots(brainrotsRes.data);
      setEstimatedTotal(settingsRes.data.estimated_total || progressRes.data.total);
    } catch (e) { /* ignore */ }
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [brainrotsRes, categoriesRes, raritiesRes, progressRes, sdRes, settingsRes] = await Promise.all([
          axios.get(`${API}/brainrots`, { withCredentials: true }),
          axios.get(`${API}/brainrots/categories`, { withCredentials: true }),
          axios.get(`${API}/brainrots/rarities`, { withCredentials: true }),
          axios.get(`${API}/progress`, { withCredentials: true }),
          axios.get(`${API}/store-discos`, { withCredentials: true }),
          axios.get(`${API}/settings`, { withCredentials: true }),
        ]);
        setBrainrots(brainrotsRes.data);
        setCategories(categoriesRes.data);
        setRarities(raritiesRes.data);
        setCollectedIds(progressRes.data.collected_ids);
        setTotal(progressRes.data.total);
        setStoreDiscos(sdRes.data.accounts);
        setSdCapacity(sdRes.data.capacity);
        setEstimatedTotal(settingsRes.data.estimated_total || progressRes.data.total);
      } catch (e) { console.error('Failed to fetch data:', e); }
      finally { setLoading(false); }
    };
    fetchData();
    fetchActivity();
    // Poll every 6 seconds - syncs collection, StoreDisco, brainrots, and activity for all users
    const interval = setInterval(() => { refreshGlobalState(); fetchActivity(); }, 6000);
    return () => clearInterval(interval);
  }, [fetchActivity, refreshGlobalState]);

  const toggleCollected = async (brainrotId) => {
    try {
      const { data } = await axios.post(`${API}/progress/toggle`, { brainrot_id: brainrotId }, { withCredentials: true });
      setCollectedIds(data.collected_ids);
      if (data.store_disco) setStoreDiscos(data.store_disco);
      fetchActivity();
    } catch (e) { console.error('Failed to toggle:', e); }
  };

  const assignToAccount = useCallback(async (brainrotId, account) => {
    try {
      const { data } = await axios.post(`${API}/store-discos/assign`, { brainrot_id: brainrotId, account }, { withCredentials: true });
      setStoreDiscos(data.accounts); setAssignItem(null);
    } catch (e) { console.error('Failed to assign:', e); }
  }, []);

  const unassignFromAccount = useCallback(async (brainrotId) => {
    try {
      const { data } = await axios.post(`${API}/store-discos/unassign`, { brainrot_id: brainrotId }, { withCredentials: true });
      setStoreDiscos(data.accounts); setAssignItem(null);
    } catch (e) { console.error('Failed to unassign:', e); }
  }, []);

  const RARITY_ORDER = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4, 'brainrot god': 5, secret: 6, og: 7 };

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
    // Sort by rarity low to high, then by money/sec low to high within each rarity
    filtered.sort((a, b) => {
      const rarityDiff = (RARITY_ORDER[a.rarity] || 0) - (RARITY_ORDER[b.rarity] || 0);
      if (rarityDiff !== 0) return rarityDiff;
      return (a.money_per_sec || 0) - (b.money_per_sec || 0);
    });
    return filtered;
  }, [brainrots, searchQuery, sourceFilter, selectedCategories, selectedRarities, sdFilterAccount, storeDiscos, showMissingOnly, collectedIds]);

  const toggleCategory = (c) => setSelectedCategories(p => p.includes(c) ? p.filter(x => x !== c) : [...p, c]);
  const toggleRarity = (r) => setSelectedRarities(p => p.includes(r) ? p.filter(x => x !== r) : [...p, r]);
  const clearFilters = () => { setSearchQuery(''); setSourceFilter('All'); setSelectedCategories([]); setSelectedRarities([]); setSdFilterAccount(null); setShowMissingOnly(false); };
  const hasActiveFilters = searchQuery || sourceFilter !== 'All' || selectedCategories.length > 0 || selectedRarities.length > 0 || sdFilterAccount || showMissingOnly;

  if (loading) {
    return (
      <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-2 border-[#00d4ff] border-t-transparent animate-spin mx-auto mb-4" />
          <p className="font-heading text-sm text-[#00d4ff]/60 uppercase tracking-[0.3em]">Initializing Cyber Base...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines" data-testid="dashboard">
      {/* Cyber Header */}
      <header className="border-b border-[#00d4ff]/15 bg-[#030712]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl sm:text-4xl tracking-tight text-white uppercase">
              Cyber <span className="text-[#00d4ff]">Base</span> Tracker
            </h1>
            <p className="font-mono text-xs text-[#00d4ff]/60 uppercase tracking-wider mt-1">Collection Tracker // {estimatedTotal} Items</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden sm:block font-mono text-sm text-[#A1A1AA]">{user?.name}</span>
            <button onClick={() => { setShowNotifs(!showNotifs); if (!showNotifs) markAllRead(); }}
              className={`relative bg-transparent font-mono uppercase px-3 py-2 border-2 transition-all flex items-center gap-2 text-xs ${showNotifs ? 'border-[#00d4ff] text-[#00d4ff]' : 'border-[#00d4ff]/30 text-white hover:border-[#00d4ff] hover:text-[#00d4ff]'}`}
              data-testid="notif-bell-btn">
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center bg-[#ef4444] text-white font-mono text-[10px] font-bold px-1 animate-bounce"
                  data-testid="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
              )}
            </button>
            <button onClick={() => setShowMissing(true)}
              className="bg-transparent text-white font-mono uppercase px-3 py-2 border-2 border-[#00d4ff]/30 hover:border-[#00d4ff] hover:text-[#00d4ff] transition-all flex items-center gap-2 text-xs"
              data-testid="missing-list-btn">
              <ClipboardList size={16} /><span className="hidden sm:inline">Missing</span>
            </button>
            <button onClick={() => setShowChat(!showChat)}
              className={`bg-transparent font-mono uppercase px-3 py-2 border-2 transition-all flex items-center gap-2 text-xs ${showChat ? 'border-[#00d4ff] text-[#00d4ff]' : 'border-[#00d4ff]/30 text-white hover:border-[#00d4ff] hover:text-[#00d4ff]'}`}
              data-testid="chat-toggle-btn">
              <MessageSquare size={16} /><span className="hidden sm:inline">Chat</span>
            </button>
            <Link to="/manage"
              className="bg-transparent text-white font-mono uppercase px-3 py-2 border-2 border-[#facc15]/30 hover:border-[#facc15] hover:text-[#facc15] transition-all flex items-center gap-2 text-xs"
              data-testid="manage-link">
              <Settings size={16} /><span className="hidden sm:inline">Manage</span>
            </Link>
            <Link to="/payments"
              className="bg-transparent text-white font-mono uppercase px-3 py-2 border-2 border-[#facc15]/30 hover:border-[#facc15] hover:text-[#facc15] transition-all flex items-center gap-2 text-xs"
              data-testid="payments-link">
              <Wallet size={16} /><span className="hidden sm:inline">Payments</span>
            </Link>
            <button onClick={logout}
              className="bg-transparent text-white font-mono uppercase px-3 py-2 border-2 border-[#7c3aed]/30 hover:border-[#7c3aed] hover:text-[#7c3aed] transition-all flex items-center gap-2 text-xs"
              data-testid="logout-button">
              <LogOut size={16} /><span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
        <ProgressBar collected={collectedIds.length} total={estimatedTotal} />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="neon-card p-4">
            <p className="font-mono text-[10px] text-[#00d4ff]/50 uppercase tracking-[0.15em] mb-1">Total</p>
            <p className="font-heading text-2xl font-bold text-white" data-testid="stat-total">{estimatedTotal}</p>
          </div>
          <div className="neon-card p-4" style={{ borderColor: 'rgba(0,212,255,0.2)' }}>
            <p className="font-mono text-[10px] text-[#00d4ff]/50 uppercase tracking-[0.15em] mb-1">Collected</p>
            <p className="font-heading text-2xl font-bold text-[#00d4ff]" data-testid="stat-collected">{collectedIds.length}</p>
          </div>
          <div className="neon-card p-4">
            <p className="font-mono text-[10px] text-[#facc15]/50 uppercase tracking-[0.15em] mb-1">Remaining</p>
            <p className="font-heading text-2xl font-bold text-[#facc15]" data-testid="stat-remaining">{estimatedTotal - collectedIds.length}</p>
          </div>
          <div className="neon-card p-4">
            <p className="font-mono text-[10px] text-[#7c3aed]/50 uppercase tracking-[0.15em] mb-1">Showing</p>
            <p className="font-heading text-2xl font-bold text-[#7c3aed]" data-testid="stat-showing">{filteredBrainrots.length}</p>
          </div>
        </div>

        {sdFilterAccount && (
          <div className="mb-4 flex items-center gap-2 p-3 bg-[#00d4ff]/5 border-2 border-[#00d4ff]/30" data-testid="sd-filter-active">
            <HardDrive size={14} className="text-[#00d4ff]" />
            <span className="font-mono text-sm text-[#00d4ff]">Showing: {sdFilterAccount}</span>
            <button onClick={() => setSdFilterAccount(null)} className="ml-auto text-[#A1A1AA] hover:text-white"><X size={16} /></button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
          <FilterSidebar searchQuery={searchQuery} setSearchQuery={setSearchQuery}
            categories={categories} selectedCategories={selectedCategories} toggleCategory={toggleCategory}
            rarities={rarities} selectedRarities={selectedRarities} toggleRarity={toggleRarity}
            sourceFilter={sourceFilter} setSourceFilter={setSourceFilter}
            clearFilters={clearFilters} hasActiveFilters={hasActiveFilters}
            storeDiscos={storeDiscos} capacity={sdCapacity} brainrots={brainrots}
            onSelectAccount={setSdFilterAccount} storeAccountLookup={storeAccountLookup}
            showMissingOnly={showMissingOnly} setShowMissingOnly={setShowMissingOnly} />

          <div>
            {filteredBrainrots.length === 0 ? (
              <div className="text-center py-16">
                <p className="font-mono text-[#A1A1AA] text-lg uppercase">No brainrots found</p>
                <p className="font-mono text-[#A1A1AA] text-sm mt-2">Try adjusting your filters</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4" data-testid="collection-grid">
                {filteredBrainrots.map((item, index) => (
                  <CollectionCard key={item.id} item={item}
                    isCollected={collectedIds.includes(item.id)}
                    onToggle={() => toggleCollected(item.id)}
                    onAssignClick={(item) => setAssignItem(item)}
                    storeAccount={storeAccountLookup[item.id] || null}
                    index={index} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {assignItem && (
        <AssignModal item={assignItem} storeDiscos={storeDiscos} capacity={sdCapacity}
          onAssign={assignToAccount} onUnassign={unassignFromAccount} onClose={() => setAssignItem(null)} />
      )}
      {showMissing && (
        <MissingListModal brainrots={brainrots} collectedIds={collectedIds} onClose={() => setShowMissing(false)} />
      )}
      <ChatPanel show={showChat} onToggle={() => setShowChat(false)} />
      <NotificationPanel activities={activities} show={showNotifs}
        onToggle={() => setShowNotifs(false)} unreadCount={unreadCount} onMarkRead={markAllRead} />
    </div>
  );
}
