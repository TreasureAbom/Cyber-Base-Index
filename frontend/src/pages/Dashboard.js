import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { Search, Filter, LogOut, X, Check, ChevronDown } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Placeholder images for brainrot items
const PLACEHOLDER_IMAGES = [
  'https://images.unsplash.com/photo-1627843221135-995cc6e9f723?w=200&h=200&fit=crop',
  'https://images.unsplash.com/photo-1616793999825-9073b5715adb?w=200&h=200&fit=crop',
  'https://images.unsplash.com/photo-1591948487457-49ff76c1bb5c?w=200&h=200&fit=crop',
];

function getPlaceholderImage(index) {
  return PLACEHOLDER_IMAGES[index % PLACEHOLDER_IMAGES.length];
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
      style={{ 
        animationDelay: `${(index % 20) * 0.03}s`,
        opacity: 0,
        animation: 'fadeInUp 0.4s ease-out forwards'
      }}
      data-testid={`collection-card-${item.id}`}
    >
      {/* Collected badge */}
      {isCollected && (
        <div className="absolute top-2 right-2 z-10 bg-[#39FF14] p-1" data-testid={`collected-badge-${item.id}`}>
          <Check size={14} className="text-black" />
        </div>
      )}
      
      {/* Image */}
      <div className="aspect-square w-full bg-black relative border-b-2 border-white/10 overflow-hidden">
        <img 
          src={getPlaceholderImage(index)} 
          alt={item.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
          loading="lazy"
        />
        {/* Source badge */}
        <div className={`absolute bottom-2 left-2 px-2 py-1 text-xs font-mono uppercase ${
          item.source === 'Obtainable' ? 'bg-[#39FF14] text-black' : 'bg-[#FF00FF] text-white'
        }`}>
          {item.source}
        </div>
      </div>
      
      {/* Text content */}
      <div className="p-3 flex flex-col gap-1">
        <h3 className="font-heading text-lg text-white uppercase leading-tight truncate" title={item.name}>
          {item.name}
        </h3>
        {item.acquisition_method && (
          <p className="font-mono text-xs text-[#A1A1AA] truncate" title={item.acquisition_method}>
            {item.acquisition_method}
          </p>
        )}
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

      {/* Category Filter */}
      <div>
        <h3 className="text-[#FF00FF] font-mono text-sm tracking-[0.2em] mb-4 uppercase">Categories</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto hidden-scrollbar">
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
      <aside className="hidden lg:block bg-[#111111]/30 border-2 border-white/10 p-6 space-y-8 sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto hidden-scrollbar">
        <FilterContent />
      </aside>

      {/* Mobile Filter Button */}
      <button
        onClick={() => setShowMobileFilters(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 bg-[#39FF14] text-black p-4 shadow-[4px_4px_0px_0px_rgba(255,0,255,1)] hover:shadow-[6px_6px_0px_0px_rgba(255,0,255,1)] transition-all"
        data-testid="mobile-filter-button"
      >
        <Filter size={24} />
      </button>

      {/* Mobile Filter Drawer */}
      {showMobileFilters && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/80" onClick={() => setShowMobileFilters(false)}>
          <div 
            className="absolute right-0 top-0 h-full w-80 max-w-full bg-[#111111] border-l-2 border-white/10 p-6 space-y-8 overflow-y-auto"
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
  const [collectedIds, setCollectedIds] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [selectedCategories, setSelectedCategories] = useState([]);

  // Fetch data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [brainrotsRes, categoriesRes, progressRes] = await Promise.all([
          axios.get(`${API}/brainrots`, { withCredentials: true }),
          axios.get(`${API}/brainrots/categories`, { withCredentials: true }),
          axios.get(`${API}/progress`, { withCredentials: true })
        ]);
        setBrainrots(brainrotsRes.data);
        setCategories(categoriesRes.data);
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
      return true;
    });
  }, [brainrots, searchQuery, sourceFilter, selectedCategories]);

  const toggleCategory = (category) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSourceFilter('All');
    setSelectedCategories([]);
  };

  const hasActiveFilters = searchQuery || sourceFilter !== 'All' || selectedCategories.length > 0;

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
