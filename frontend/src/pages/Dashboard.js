import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { Search, LogOut, X, Check, Sparkles, HardDrive, ChevronDown, ChevronUp } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Rarity color configuration
const RARITY_CONFIG = {
  common: { bg: '#6B7280', glow: 'rgba(107, 114, 128, 0.5)', text: '#9CA3AF', label: 'Common' },
  rare: { bg: '#3B82F6', glow: 'rgba(59, 130, 246, 0.5)', text: '#60A5FA', label: 'Rare' },
  epic: { bg: '#8B5CF6', glow: 'rgba(139, 92, 246, 0.5)', text: '#A78BFA', label: 'Epic' },
  legendary: { bg: '#F59E0B', glow: 'rgba(245, 158, 11, 0.5)', text: '#FBBF24', label: 'Legendary' },
  mythic: { bg: '#EF4444', glow: 'rgba(239, 68, 68, 0.5)', text: '#F87171', label: 'Mythic' },
  'brainrot god': { bg: '#EC4899', glow: 'rgba(236, 72, 153, 0.5)', text: '#F472B6', label: 'Brainrot God' },
  secret: { bg: '#06B6D4', glow: 'rgba(6, 182, 212, 0.5)', text: '#22D3EE', label: 'Secret' },
  og: { bg: '#10B981', glow: 'rgba(16, 185, 129, 0.5)', text: '#34D399', label: 'OG' },
};

function RarityPlaceholder({ rarity, name }) {
  const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="w-full h-full flex items-center justify-center relative overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${config.bg}22 0%, ${config.bg}44 50%, ${config.bg}22 100%)` }}>
      <div className="absolute inset-0 opacity-20"
        style={{ backgroundImage: `radial-gradient(circle at 50% 50%, ${config.bg} 1px, transparent 1px)`, backgroundSize: '20px 20px' }} />
      <div className="absolute inset-0"
        style={{ background: `radial-gradient(circle at 50% 50%, ${config.glow} 0%, transparent 70%)` }} />
      <span className="relative z-10 font-heading text-4xl sm:text-5xl font-bold tracking-wider"
        style={{ color: config.text, textShadow: `0 0 20px ${config.glow}` }}>{initials}</span>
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
  const percentage = total > 0 ? Math.round((collected / total) * 100) : 0;
  return (
    <div className="mb-6">
      <div className="flex justify-between items-center mb-2">
        <span className="font-mono text-sm text-[#A1A1AA] uppercase tracking-wider">Progress</span>
        <span className="font-mono text-lg font-bold text-[#39FF14]" data-testid="progress-count">{collected}/{total}</span>
      </div>
      <div className="h-8 bg-[#111111] border-2 border-white/20 w-full overflow-hidden relative" data-testid="progress-bar">
        <div className="h-full bg-[#39FF14] progress-stripes transition-all duration-500" style={{ width: `${percentage}%` }} />
        <span className="absolute inset-0 flex items-center justify-center font-mono font-bold text-white mix-blend-difference">{percentage}%</span>
      </div>
    </div>
  );
}

// Assignment Modal
function AssignModal({ item, storeDiscos, capacity, onAssign, onUnassign, onClose }) {
  const currentAccount = Object.entries(storeDiscos).find(([, ids]) => ids.includes(item.id))?.[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#111111] border-2 border-[#39FF14] max-w-sm w-full max-h-[80vh] overflow-y-auto"
        onClick={e => e.stopPropagation()} data-testid="assign-modal">
        <div className="p-4 border-b-2 border-white/10 flex items-center justify-between">
          <h3 className="font-heading text-lg text-white uppercase truncate pr-2">{item.name}</h3>
          <button onClick={onClose} className="text-[#A1A1AA] hover:text-white" data-testid="close-assign-modal"><X size={20} /></button>
        </div>
        <div className="p-4">
          {currentAccount && (
            <div className="mb-4 p-3 border-2 border-[#FFFF00]/30 bg-[#FFFF00]/5">
              <p className="font-mono text-xs text-[#FFFF00] uppercase mb-2">Currently on: {currentAccount}</p>
              <button onClick={() => onUnassign(item.id)}
                className="w-full font-mono text-xs uppercase py-2 border-2 border-[#FF00FF]/50 text-[#FF00FF] hover:bg-[#FF00FF]/10 transition-colors"
                data-testid="unassign-button">Remove from {currentAccount}</button>
            </div>
          )}
          <p className="font-mono text-xs text-[#A1A1AA] uppercase mb-3">Assign to account:</p>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(storeDiscos).map(([acct, ids]) => {
              const isCurrent = acct === currentAccount;
              const isFull = ids.length >= capacity && !isCurrent;
              return (
                <button key={acct} disabled={isFull}
                  onClick={() => !isCurrent && onAssign(item.id, acct)}
                  className={`p-2 border-2 font-mono text-xs uppercase transition-all ${
                    isCurrent ? 'border-[#39FF14] bg-[#39FF14]/10 text-[#39FF14]'
                    : isFull ? 'border-white/5 text-white/20 cursor-not-allowed'
                    : 'border-white/10 text-white/70 hover:border-[#39FF14] hover:text-[#39FF14]'
                  }`}
                  data-testid={`assign-${acct}`}>
                  <span className="block">{acct.replace('StoreDisco', 'SD')}</span>
                  <span className={`text-[10px] ${isFull ? 'text-[#FF00FF]/50' : 'text-[#A1A1AA]'}`}>
                    {ids.length}/{capacity}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// StoreDisco Sidebar Panel
function StoreDiscoPanel({ storeDiscos, capacity, brainrots, onSelectAccount }) {
  const [expanded, setExpanded] = useState(false);
  const [selectedAcct, setSelectedAcct] = useState(null);

  const brainrotMap = useMemo(() => {
    const map = {};
    brainrots.forEach(b => { map[b.id] = b; });
    return map;
  }, [brainrots]);

  return (
    <div className="bg-[#111111]/30 border-2 border-white/10 p-4" data-testid="store-disco-panel">
      <button onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between mb-2 group">
        <h3 className="text-[#FFFF00] font-mono text-sm tracking-[0.2em] uppercase flex items-center gap-2">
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
                  className={`w-full text-left p-2 border-2 transition-all ${
                    isSelected ? 'border-[#FFFF00] bg-[#FFFF00]/5' : 'border-transparent hover:border-white/10'
                  }`} data-testid={`sd-panel-${acct}`}>
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-xs text-white">{acct.replace('StoreDisco', 'SD')}</span>
                    <span className={`font-mono text-xs ${ids.length >= capacity ? 'text-[#FF00FF]' : 'text-[#A1A1AA]'}`}>
                      {ids.length}/{capacity}
                    </span>
                  </div>
                  <div className="h-1 bg-black/50 mt-1 overflow-hidden">
                    <div className={`h-full transition-all ${ids.length >= capacity ? 'bg-[#FF00FF]' : 'bg-[#FFFF00]'}`}
                      style={{ width: `${pct}%` }} />
                  </div>
                </button>
                {isSelected && ids.length > 0 && (
                  <div className="pl-2 py-1 space-y-1 max-h-48 overflow-y-auto hidden-scrollbar">
                    {ids.map(id => {
                      const br = brainrotMap[id];
                      return br ? (
                        <div key={id} className="flex items-center gap-2 py-0.5">
                          <img src={`${API}/images/${id}`} alt="" className="w-5 h-5 object-contain rounded-sm bg-black" />
                          <span className="font-mono text-[10px] text-[#A1A1AA] truncate">{br.name}</span>
                        </div>
                      ) : null;
                    })}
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

// Collection Card
function CollectionCard({ item, isCollected, onToggle, onAssignClick, storeAccount, index }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={`bg-[#111111] border-2 relative overflow-hidden transition-all duration-200 flex flex-col group cursor-pointer
        hover:-translate-y-1 hover:shadow-[4px_4px_0px_0px_rgba(57,255,20,0.8)] hover:border-[#39FF14]
        active:translate-y-1 active:translate-x-1 active:shadow-none
        ${isCollected ? 'border-[#39FF14] shadow-[0_0_15px_rgba(57,255,20,0.15)]'
          : 'border-white/10 opacity-70 grayscale hover:grayscale-0 hover:opacity-100'}`}
      style={{ animationDelay: `${(index % 20) * 0.03}s` }}
      data-testid={`collection-card-${item.id}`}>
      {/* Collected badge */}
      {isCollected && (
        <div className="absolute top-2 right-2 z-10 bg-[#39FF14] p-1" data-testid={`collected-badge-${item.id}`}>
          <Check size={14} className="text-black" />
        </div>
      )}
      {/* StoreDisco badge */}
      {storeAccount && (
        <div className="absolute top-2 left-2 z-10 bg-[#FFFF00] px-1.5 py-0.5" data-testid={`sd-badge-${item.id}`}>
          <span className="font-mono text-[9px] font-bold text-black">{storeAccount.replace('StoreDisco', 'SD')}</span>
        </div>
      )}

      {/* Click zones: image area = assign, text area = toggle */}
      <div className="aspect-square w-full bg-black relative border-b-2 border-white/10 overflow-hidden"
        onClick={(e) => { e.stopPropagation(); if (isCollected) onAssignClick(item); else onToggle(); }}>
        {item.image_url && !imgError ? (
          <img src={`${API}/images/${item.id}`} alt={item.name}
            className="w-full h-full object-contain" loading="lazy"
            onError={() => setImgError(true)} data-testid={`card-image-${item.id}`} />
        ) : (
          <RarityPlaceholder rarity={item.rarity} name={item.name} />
        )}
        <div className={`absolute bottom-2 left-2 px-2 py-1 text-xs font-mono uppercase ${
          item.source === 'Obtainable' ? 'bg-[#39FF14] text-black' : 'bg-[#FF00FF] text-white'}`}>
          {item.source}
        </div>
      </div>

      <div className="p-3 flex flex-col gap-1" onClick={onToggle}>
        <h3 className="font-heading text-base sm:text-lg text-white uppercase leading-tight truncate" title={item.name}>{item.name}</h3>
        <div className="flex items-center gap-2 flex-wrap">
          <RarityBadge rarity={item.rarity} />
          {item.acquisition_method && (
            <span className="text-[10px] font-mono text-[#A1A1AA] truncate" title={item.acquisition_method}>{item.acquisition_method}</span>
          )}
        </div>
        <span className="font-mono text-xs text-[#FF00FF] uppercase mt-1">{item.category}</span>
      </div>
    </div>
  );
}

// Filter Sidebar
function FilterSidebar({ searchQuery, setSearchQuery, categories, selectedCategories, toggleCategory,
  rarities, selectedRarities, toggleRarity, sourceFilter, setSourceFilter, clearFilters, hasActiveFilters,
  storeDiscos, capacity, brainrots, onSelectAccount, storeAccountLookup }) {
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const FilterContent = () => (
    <>
      {/* Search */}
      <div>
        <h3 className="text-[#FF00FF] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Search</h3>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA]" size={18} />
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brainrots..."
            className="w-full bg-black border-2 border-white/20 text-white font-mono text-sm py-3 pl-10 pr-4 focus:outline-none focus:border-[#39FF14] focus:shadow-[4px_4px_0px_0px_rgba(57,255,20,1)] transition-all placeholder:text-white/30"
            data-testid="search-input" />
        </div>
        {/* Search result hint: show StoreDisco account */}
        {searchQuery && (
          <div className="mt-2 space-y-1">
            {Object.entries(storeAccountLookup).filter(([id]) => {
              const br = brainrots.find(b => b.id === id);
              return br && br.name.toLowerCase().includes(searchQuery.toLowerCase());
            }).slice(0, 5).map(([id, acct]) => {
              const br = brainrots.find(b => b.id === id);
              return (
                <div key={id} className="flex items-center gap-2 p-1.5 bg-[#FFFF00]/5 border border-[#FFFF00]/20"
                  data-testid={`search-sd-hint-${id}`}>
                  <HardDrive size={10} className="text-[#FFFF00] shrink-0" />
                  <span className="font-mono text-[10px] text-white truncate">{br?.name}</span>
                  <span className="font-mono text-[10px] text-[#FFFF00] ml-auto shrink-0">{acct.replace('StoreDisco', 'SD')}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Source Filter */}
      <div>
        <h3 className="text-[#FF00FF] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Status</h3>
        <div className="space-y-2">
          {['All', 'Obtainable', 'Unobtainable'].map((source) => (
            <label key={source} className="flex items-center gap-3 cursor-pointer group"
              data-testid={`source-filter-${source.toLowerCase()}`}>
              <input type="radio" name="source" checked={sourceFilter === source}
                onChange={() => setSourceFilter(source)} className="custom-checkbox" />
              <span className="font-mono text-sm text-white group-hover:text-[#39FF14] transition-colors">{source}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Rarity Filter */}
      <div>
        <h3 className="text-[#FF00FF] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Rarity</h3>
        <div className="space-y-2">
          {rarities.map((rarity) => {
            const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
            return (
              <label key={rarity} className="flex items-center gap-3 cursor-pointer group"
                data-testid={`rarity-filter-${rarity.replace(/\s+/g, '-')}`}>
                <input type="checkbox" checked={selectedRarities.includes(rarity)}
                  onChange={() => toggleRarity(rarity)} className="custom-checkbox" />
                <span className="font-mono text-sm transition-colors flex items-center gap-2" style={{ color: config.text }}>
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: config.bg, boxShadow: `0 0 6px ${config.glow}` }} />
                  {config.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Category Filter */}
      <div>
        <h3 className="text-[#FF00FF] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Categories</h3>
        <div className="space-y-2 max-h-48 overflow-y-auto hidden-scrollbar">
          {categories.map((category) => (
            <label key={category} className="flex items-center gap-3 cursor-pointer group"
              data-testid={`category-filter-${category.toLowerCase().replace(/\s+/g, '-')}`}>
              <input type="checkbox" checked={selectedCategories.includes(category)}
                onChange={() => toggleCategory(category)} className="custom-checkbox" />
              <span className="font-mono text-sm text-white group-hover:text-[#39FF14] transition-colors">{category}</span>
            </label>
          ))}
        </div>
      </div>

      {hasActiveFilters && (
        <button onClick={clearFilters}
          className="w-full bg-transparent text-white font-mono uppercase px-4 py-2 border-2 border-white/20 hover:border-[#FF00FF] hover:text-[#FF00FF] hover:shadow-[4px_4px_0px_0px_rgba(255,0,255,1)] transition-all flex items-center justify-center gap-2"
          data-testid="clear-filters-button">
          <X size={16} /> Clear Filters
        </button>
      )}

      {/* StoreDisco Panel */}
      <StoreDiscoPanel storeDiscos={storeDiscos} capacity={capacity} brainrots={brainrots} onSelectAccount={onSelectAccount} />
    </>
  );

  return (
    <>
      <aside className="hidden lg:block bg-[#111111]/30 border-2 border-white/10 p-6 space-y-6 sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto hidden-scrollbar">
        <FilterContent />
      </aside>
      <button onClick={() => setShowMobileFilters(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 bg-[#39FF14] text-black p-4 shadow-[4px_4px_0px_0px_rgba(255,0,255,1)] hover:shadow-[6px_6px_0px_0px_rgba(255,0,255,1)] transition-all"
        data-testid="mobile-filter-button">
        <Search size={24} />
      </button>
      {showMobileFilters && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/80" onClick={() => setShowMobileFilters(false)}>
          <div className="absolute right-0 top-0 h-full w-80 max-w-full bg-[#111111] border-l-2 border-white/10 p-6 space-y-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h2 className="font-heading text-xl text-white uppercase">Filters</h2>
              <button onClick={() => setShowMobileFilters(false)} className="text-[#A1A1AA] hover:text-white transition-colors"
                data-testid="close-mobile-filters"><X size={24} /></button>
            </div>
            <FilterContent />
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

  // StoreDisco state
  const [storeDiscos, setStoreDiscos] = useState({});
  const [sdCapacity, setSdCapacity] = useState(24);
  const [assignItem, setAssignItem] = useState(null);
  const [sdFilterAccount, setSdFilterAccount] = useState(null);

  // Build brainrot_id -> account lookup
  const storeAccountLookup = useMemo(() => {
    const lookup = {};
    Object.entries(storeDiscos).forEach(([acct, ids]) => {
      ids.forEach(id => { lookup[id] = acct; });
    });
    return lookup;
  }, [storeDiscos]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [brainrotsRes, categoriesRes, raritiesRes, progressRes, sdRes] = await Promise.all([
          axios.get(`${API}/brainrots`, { withCredentials: true }),
          axios.get(`${API}/brainrots/categories`, { withCredentials: true }),
          axios.get(`${API}/brainrots/rarities`, { withCredentials: true }),
          axios.get(`${API}/progress`, { withCredentials: true }),
          axios.get(`${API}/store-discos`, { withCredentials: true }),
        ]);
        setBrainrots(brainrotsRes.data);
        setCategories(categoriesRes.data);
        setRarities(raritiesRes.data);
        setCollectedIds(progressRes.data.collected_ids);
        setTotal(progressRes.data.total);
        setStoreDiscos(sdRes.data.accounts);
        setSdCapacity(sdRes.data.capacity);
      } catch (e) {
        console.error('Failed to fetch data:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const toggleCollected = async (brainrotId) => {
    try {
      const { data } = await axios.post(`${API}/progress/toggle`, { brainrot_id: brainrotId }, { withCredentials: true });
      setCollectedIds(data.collected_ids);
    } catch (e) {
      console.error('Failed to toggle collection:', e);
    }
  };

  const assignToAccount = useCallback(async (brainrotId, account) => {
    try {
      const { data } = await axios.post(`${API}/store-discos/assign`, { brainrot_id: brainrotId, account }, { withCredentials: true });
      setStoreDiscos(data.accounts);
      setAssignItem(null);
    } catch (e) {
      console.error('Failed to assign:', e);
    }
  }, []);

  const unassignFromAccount = useCallback(async (brainrotId) => {
    try {
      const { data } = await axios.post(`${API}/store-discos/unassign`, { brainrot_id: brainrotId }, { withCredentials: true });
      setStoreDiscos(data.accounts);
      setAssignItem(null);
    } catch (e) {
      console.error('Failed to unassign:', e);
    }
  }, []);

  const filteredBrainrots = useMemo(() => {
    return brainrots.filter((item) => {
      if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      if (sourceFilter !== 'All' && item.source !== sourceFilter) return false;
      if (selectedCategories.length > 0 && !selectedCategories.includes(item.category)) return false;
      if (selectedRarities.length > 0 && !selectedRarities.includes(item.rarity)) return false;
      // StoreDisco account filter
      if (sdFilterAccount) {
        const acctIds = storeDiscos[sdFilterAccount] || [];
        if (!acctIds.includes(item.id)) return false;
      }
      return true;
    });
  }, [brainrots, searchQuery, sourceFilter, selectedCategories, selectedRarities, sdFilterAccount, storeDiscos]);

  const toggleCategory = (category) => {
    setSelectedCategories(prev => prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]);
  };
  const toggleRarity = (rarity) => {
    setSelectedRarities(prev => prev.includes(rarity) ? prev.filter(r => r !== rarity) : [...prev, rarity]);
  };
  const clearFilters = () => {
    setSearchQuery(''); setSourceFilter('All'); setSelectedCategories([]); setSelectedRarities([]); setSdFilterAccount(null);
  };
  const hasActiveFilters = searchQuery || sourceFilter !== 'All' || selectedCategories.length > 0 || selectedRarities.length > 0 || sdFilterAccount;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] grid-pattern noise-bg flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#39FF14] border-t-transparent animate-spin mx-auto mb-4" />
          <p className="font-mono text-[#A1A1AA] uppercase tracking-wider">Loading collection...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] grid-pattern noise-bg" data-testid="dashboard">
      <header className="border-b-2 border-white/10 bg-[#111111]/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl sm:text-4xl tracking-tight text-white uppercase">
              Cyber <span className="text-[#39FF14]">Base</span> Tracker
            </h1>
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mt-1">Collection Tracker &bull; {total} Items</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:block font-mono text-sm text-[#A1A1AA]">{user?.name || user?.email}</span>
            <button onClick={logout}
              className="bg-transparent text-white font-mono uppercase px-4 py-2 border-2 border-white/20 hover:border-[#FF00FF] hover:text-[#FF00FF] hover:shadow-[4px_4px_0px_0px_rgba(255,0,255,1)] transition-all flex items-center gap-2"
              data-testid="logout-button">
              <LogOut size={18} /><span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
        <ProgressBar collected={collectedIds.length} total={total} />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-[#111111] border-2 border-white/10 p-4">
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-1">Total</p>
            <p className="font-mono text-2xl font-bold text-white" data-testid="stat-total">{total}</p>
          </div>
          <div className="bg-[#111111] border-2 border-white/10 p-4">
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-1">Collected</p>
            <p className="font-mono text-2xl font-bold text-[#39FF14]" data-testid="stat-collected">{collectedIds.length}</p>
          </div>
          <div className="bg-[#111111] border-2 border-white/10 p-4">
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-1">Remaining</p>
            <p className="font-mono text-2xl font-bold text-[#FFFF00]" data-testid="stat-remaining">{total - collectedIds.length}</p>
          </div>
          <div className="bg-[#111111] border-2 border-white/10 p-4">
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-1">Showing</p>
            <p className="font-mono text-2xl font-bold text-[#FF00FF]" data-testid="stat-showing">{filteredBrainrots.length}</p>
          </div>
        </div>

        {/* StoreDisco filter indicator */}
        {sdFilterAccount && (
          <div className="mb-4 flex items-center gap-2 p-3 bg-[#FFFF00]/5 border-2 border-[#FFFF00]/30" data-testid="sd-filter-active">
            <HardDrive size={14} className="text-[#FFFF00]" />
            <span className="font-mono text-sm text-[#FFFF00]">Showing: {sdFilterAccount}</span>
            <button onClick={() => setSdFilterAccount(null)} className="ml-auto text-[#A1A1AA] hover:text-white">
              <X size={16} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
          <FilterSidebar
            searchQuery={searchQuery} setSearchQuery={setSearchQuery}
            categories={categories} selectedCategories={selectedCategories} toggleCategory={toggleCategory}
            rarities={rarities} selectedRarities={selectedRarities} toggleRarity={toggleRarity}
            sourceFilter={sourceFilter} setSourceFilter={setSourceFilter}
            clearFilters={clearFilters} hasActiveFilters={hasActiveFilters}
            storeDiscos={storeDiscos} capacity={sdCapacity} brainrots={brainrots}
            onSelectAccount={setSdFilterAccount} storeAccountLookup={storeAccountLookup}
          />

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

      {/* Assignment Modal */}
      {assignItem && (
        <AssignModal item={assignItem} storeDiscos={storeDiscos} capacity={sdCapacity}
          onAssign={assignToAccount} onUnassign={unassignFromAccount}
          onClose={() => setAssignItem(null)} />
      )}
    </div>
  );
}
