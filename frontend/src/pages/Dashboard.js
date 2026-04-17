import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { Search, LogOut, X, Check, Sparkles } from 'lucide-react';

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

// Generate SVG placeholder based on rarity
function RarityPlaceholder({ rarity, name }) {
  const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  
  return (
    <div 
      className="w-full h-full flex items-center justify-center relative overflow-hidden"
      style={{ 
        background: `linear-gradient(135deg, ${config.bg}22 0%, ${config.bg}44 50%, ${config.bg}22 100%)`,
      }}
    >
      {/* Background pattern */}
      <div 
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 50%, ${config.bg} 1px, transparent 1px)`,
          backgroundSize: '20px 20px'
        }}
      />
      {/* Glow effect */}
      <div 
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${config.glow} 0%, transparent 70%)`
        }}
      />
      {/* Initials */}
      <span 
        className="relative z-10 font-heading text-4xl sm:text-5xl font-bold tracking-wider"
        style={{ color: config.text, textShadow: `0 0 20px ${config.glow}` }}
      >
        {initials}
      </span>
      {/* Sparkle for special rarities */}
      {['legendary', 'mythic', 'brainrot god', 'secret'].includes(rarity) && (
        <Sparkles 
          className="absolute top-2 right-2 animate-pulse" 
          size={16} 
          style={{ color: config.text }} 
        />
      )}
    </div>
  );
}

// Rarity Badge Component
function RarityBadge({ rarity }) {
  const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  return (
    <span 
      className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider"
      style={{ 
        backgroundColor: config.bg,
        color: '#000',
        boxShadow: `0 0 10px ${config.glow}`
      }}
    >
      {config.label}
    </span>
  );
}

// Progress Bar Component
function ProgressBar({ collected, total }) {
  const percentage = total > 0 ? Math.round((collected / total) * 100) : 0;
  
  return (
    <div className="mb-6">
      <div className="flex justify-between items-center mb-2">
        <span className="font-mono text-sm text-[#A1A1AA] uppercase tracking-wider">Progress</span>
        <span className="font-mono text-lg font-bold text-[#39FF14]" data-testid="progress-count">
          {collected}/{total}
        </span>
      </div>
      <div className="h-8 bg-[#111111] border-2 border-white/20 w-full overflow-hidden relative" data-testid="progress-bar">
        <div 
          className="h-full bg-[#39FF14] progress-stripes transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
        <span className="absolute inset-0 flex items-center justify-center font-mono font-bold text-white mix-blend-difference">
          {percentage}%
        </span>
      </div>
    </div>
  );
}

// Collection Card Component
function CollectionCard({ item, isCollected, onToggle, index }) {
  const rarityConfig = RARITY_CONFIG[item.rarity] || RARITY_CONFIG.common;
  const [imgError, setImgError] = useState(false);
  
  return (
    <div
      onClick={onToggle}
      className={`
        bg-[#111111] border-2 relative overflow-hidden transition-all duration-200 flex flex-col group cursor-pointer
        hover:-translate-y-1 hover:shadow-[4px_4px_0px_0px_rgba(57,255,20,0.8)] hover:border-[#39FF14]
        active:translate-y-1 active:translate-x-1 active:shadow-none
        ${isCollected 
          ? 'border-[#39FF14] shadow-[0_0_15px_rgba(57,255,20,0.15)]' 
          : 'border-white/10 opacity-70 grayscale hover:grayscale-0 hover:opacity-100'
        }
      `}
      style={{ animationDelay: `${(index % 20) * 0.03}s` }}
      data-testid={`collection-card-${item.id}`}
    >
      {/* Collected badge */}
      {isCollected && (
        <div className="absolute top-2 right-2 z-10 bg-[#39FF14] p-1" data-testid={`collected-badge-${item.id}`}>
          <Check size={14} className="text-black" />
        </div>
      )}
      
      {/* Character image or placeholder */}
      <div className="aspect-square w-full bg-black relative border-b-2 border-white/10 overflow-hidden">
        {item.image_url && !imgError ? (
          <img 
            src={`${API}/images/${item.id}`}
            alt={item.name}
            className="w-full h-full object-contain"
            loading="lazy"
            onError={() => setImgError(true)}
            data-testid={`card-image-${item.id}`}
          />
        ) : (
          <RarityPlaceholder rarity={item.rarity} name={item.name} />
        )}
        {/* Source badge */}
        <div className={`absolute bottom-2 left-2 px-2 py-1 text-xs font-mono uppercase ${
          item.source === 'Obtainable' ? 'bg-[#39FF14] text-black' : 'bg-[#FF00FF] text-white'
        }`}>
          {item.source}
        </div>
      </div>
      
      {/* Text content */}
      <div className="p-3 flex flex-col gap-1">
        <h3 className="font-heading text-base sm:text-lg text-white uppercase leading-tight truncate" title={item.name}>
          {item.name}
        </h3>
        <div className="flex items-center gap-2 flex-wrap">
          <RarityBadge rarity={item.rarity} />
          {item.acquisition_method && (
            <span className="text-[10px] font-mono text-[#A1A1AA] truncate" title={item.acquisition_method}>
              {item.acquisition_method}
            </span>
          )}
        </div>
        <span className="font-mono text-xs text-[#FF00FF] uppercase mt-1">
          {item.category}
        </span>
      </div>
    </div>
  );
}

// Filter Sidebar Component
function FilterSidebar({ 
  searchQuery, 
  setSearchQuery, 
  categories, 
  selectedCategories, 
  toggleCategory,
  rarities,
  selectedRarities,
  toggleRarity,
  sourceFilter,
  setSourceFilter,
  clearFilters,
  hasActiveFilters
}) {
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const FilterContent = () => (
    <>
      {/* Search */}
      <div>
        <h3 className="text-[#FF00FF] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Search</h3>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA]" size={18} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brainrots..."
            className="w-full bg-black border-2 border-white/20 text-white font-mono text-sm py-3 pl-10 pr-4 focus:outline-none focus:border-[#39FF14] focus:shadow-[4px_4px_0px_0px_rgba(57,255,20,1)] transition-all placeholder:text-white/30"
            data-testid="search-input"
          />
        </div>
      </div>

      {/* Source Filter */}
      <div>
        <h3 className="text-[#FF00FF] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Status</h3>
        <div className="space-y-2">
          {['All', 'Obtainable', 'Unobtainable'].map((source) => (
            <label 
              key={source} 
              className="flex items-center gap-3 cursor-pointer group"
              data-testid={`source-filter-${source.toLowerCase()}`}
            >
              <input
                type="radio"
                name="source"
                checked={sourceFilter === source}
                onChange={() => setSourceFilter(source)}
                className="custom-checkbox"
              />
              <span className="font-mono text-sm text-white group-hover:text-[#39FF14] transition-colors">
                {source}
              </span>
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
              <label 
                key={rarity} 
                className="flex items-center gap-3 cursor-pointer group"
                data-testid={`rarity-filter-${rarity.replace(/\s+/g, '-')}`}
              >
                <input
                  type="checkbox"
                  checked={selectedRarities.includes(rarity)}
                  onChange={() => toggleRarity(rarity)}
                  className="custom-checkbox"
                />
                <span 
                  className="font-mono text-sm transition-colors flex items-center gap-2"
                  style={{ color: config.text }}
                >
                  <span 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: config.bg, boxShadow: `0 0 6px ${config.glow}` }}
                  />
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
            <label 
              key={category} 
              className="flex items-center gap-3 cursor-pointer group"
              data-testid={`category-filter-${category.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <input
                type="checkbox"
                checked={selectedCategories.includes(category)}
                onChange={() => toggleCategory(category)}
                className="custom-checkbox"
              />
              <span className="font-mono text-sm text-white group-hover:text-[#39FF14] transition-colors">
                {category}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Clear Filters */}
      {hasActiveFilters && (
        <button
          onClick={clearFilters}
          className="w-full bg-transparent text-white font-mono uppercase px-4 py-2 border-2 border-white/20 hover:border-[#FF00FF] hover:text-[#FF00FF] hover:shadow-[4px_4px_0px_0px_rgba(255,0,255,1)] transition-all flex items-center justify-center gap-2"
          data-testid="clear-filters-button"
        >
          <X size={16} />
          Clear Filters
        </button>
      )}
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block bg-[#111111]/30 border-2 border-white/10 p-6 space-y-6 sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto hidden-scrollbar">
        <FilterContent />
      </aside>

      {/* Mobile Filter Button */}
      <button
        onClick={() => setShowMobileFilters(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 bg-[#39FF14] text-black p-4 shadow-[4px_4px_0px_0px_rgba(255,0,255,1)] hover:shadow-[6px_6px_0px_0px_rgba(255,0,255,1)] transition-all"
        data-testid="mobile-filter-button"
      >
        <Search size={24} />
      </button>

      {/* Mobile Filter Drawer */}
      {showMobileFilters && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/80" onClick={() => setShowMobileFilters(false)}>
          <div 
            className="absolute right-0 top-0 h-full w-80 max-w-full bg-[#111111] border-l-2 border-white/10 p-6 space-y-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <h2 className="font-heading text-xl text-white uppercase">Filters</h2>
              <button 
                onClick={() => setShowMobileFilters(false)}
                className="text-[#A1A1AA] hover:text-white transition-colors"
                data-testid="close-mobile-filters"
              >
                <X size={24} />
              </button>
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
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedRarities, setSelectedRarities] = useState([]);

  // Fetch data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [brainrotsRes, categoriesRes, raritiesRes, progressRes] = await Promise.all([
          axios.get(`${API}/brainrots`, { withCredentials: true }),
          axios.get(`${API}/brainrots/categories`, { withCredentials: true }),
          axios.get(`${API}/brainrots/rarities`, { withCredentials: true }),
          axios.get(`${API}/progress`, { withCredentials: true })
        ]);
        setBrainrots(brainrotsRes.data);
        setCategories(categoriesRes.data);
        setRarities(raritiesRes.data);
        setCollectedIds(progressRes.data.collected_ids);
        setTotal(progressRes.data.total);
      } catch (e) {
        console.error('Failed to fetch data:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Toggle collection
  const toggleCollected = async (brainrotId) => {
    try {
      const { data } = await axios.post(
        `${API}/progress/toggle`,
        { brainrot_id: brainrotId },
        { withCredentials: true }
      );
      setCollectedIds(data.collected_ids);
    } catch (e) {
      console.error('Failed to toggle collection:', e);
    }
  };

  // Filter brainrots
  const filteredBrainrots = useMemo(() => {
    return brainrots.filter((item) => {
      // Search filter
      if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      // Source filter
      if (sourceFilter !== 'All' && item.source !== sourceFilter) {
        return false;
      }
      // Category filter
      if (selectedCategories.length > 0 && !selectedCategories.includes(item.category)) {
        return false;
      }
      // Rarity filter
      if (selectedRarities.length > 0 && !selectedRarities.includes(item.rarity)) {
        return false;
      }
      return true;
    });
  }, [brainrots, searchQuery, sourceFilter, selectedCategories, selectedRarities]);

  const toggleCategory = (category) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  };

  const toggleRarity = (rarity) => {
    setSelectedRarities((prev) =>
      prev.includes(rarity)
        ? prev.filter((r) => r !== rarity)
        : [...prev, rarity]
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSourceFilter('All');
    setSelectedCategories([]);
    setSelectedRarities([]);
  };

  const hasActiveFilters = searchQuery || sourceFilter !== 'All' || selectedCategories.length > 0 || selectedRarities.length > 0;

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
      {/* Header */}
      <header className="border-b-2 border-white/10 bg-[#111111]/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl sm:text-4xl tracking-tight text-white uppercase">
              Brain<span className="text-[#39FF14]">rot</span>
            </h1>
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mt-1">
              Collection Tracker • {total} Items
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:block font-mono text-sm text-[#A1A1AA]">
              {user?.name || user?.email}
            </span>
            <button
              onClick={logout}
              className="bg-transparent text-white font-mono uppercase px-4 py-2 border-2 border-white/20 hover:border-[#FF00FF] hover:text-[#FF00FF] hover:shadow-[4px_4px_0px_0px_rgba(255,0,255,1)] transition-all flex items-center gap-2"
              data-testid="logout-button"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1800px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {/* Progress Bar */}
        <ProgressBar collected={collectedIds.length} total={total} />

        {/* Stats */}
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

        {/* Layout: Sidebar + Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
          {/* Sidebar */}
          <FilterSidebar
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            categories={categories}
            selectedCategories={selectedCategories}
            toggleCategory={toggleCategory}
            rarities={rarities}
            selectedRarities={selectedRarities}
            toggleRarity={toggleRarity}
            sourceFilter={sourceFilter}
            setSourceFilter={setSourceFilter}
            clearFilters={clearFilters}
            hasActiveFilters={hasActiveFilters}
          />

          {/* Collection Grid */}
          <div>
            {filteredBrainrots.length === 0 ? (
              <div className="text-center py-16">
                <p className="font-mono text-[#A1A1AA] text-lg uppercase">No brainrots found</p>
                <p className="font-mono text-[#A1A1AA] text-sm mt-2">Try adjusting your filters</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4" data-testid="collection-grid">
                {filteredBrainrots.map((item, index) => (
                  <CollectionCard
                    key={item.id}
                    item={item}
                    isCollected={collectedIds.includes(item.id)}
                    onToggle={() => toggleCollected(item.id)}
                    index={index}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
