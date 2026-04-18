import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Plus, Trash2, Pencil, Save, X, Search } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const RARITY_OPTIONS = ['common', 'rare', 'epic', 'legendary', 'mythic', 'brainrot god', 'secret', 'og'];
const SOURCE_OPTIONS = ['Obtainable', 'Unobtainable'];

const RARITY_COLORS = {
  common: '#6B7280', rare: '#3B82F6', epic: '#8B5CF6', legendary: '#F59E0B',
  mythic: '#EF4444', 'brainrot god': '#EC4899', secret: '#06B6D4', og: '#10B981',
};

function EditRow({ item, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: item.name, source: item.source, rarity: item.rarity,
    acquisition_method: item.acquisition_method || '', category: item.category,
  });

  return (
    <tr className="border-b border-white/5 bg-[#00d4ff]/5">
      <td className="p-2">
        <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
          className="w-full bg-black border border-white/20 text-white font-mono text-xs p-1.5 focus:border-[#00d4ff] focus:outline-none"
          data-testid={`edit-name-${item.id}`} />
      </td>
      <td className="p-2">
        <select value={form.rarity} onChange={e => setForm({ ...form, rarity: e.target.value })}
          className="bg-black border border-white/20 text-white font-mono text-xs p-1.5 focus:border-[#00d4ff] focus:outline-none"
          data-testid={`edit-rarity-${item.id}`}>
          {RARITY_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </td>
      <td className="p-2">
        <select value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}
          className="bg-black border border-white/20 text-white font-mono text-xs p-1.5 focus:border-[#00d4ff] focus:outline-none"
          data-testid={`edit-source-${item.id}`}>
          {SOURCE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </td>
      <td className="p-2">
        <input value={form.acquisition_method} onChange={e => setForm({ ...form, acquisition_method: e.target.value })}
          className="w-full bg-black border border-white/20 text-white font-mono text-xs p-1.5 focus:border-[#00d4ff] focus:outline-none"
          placeholder="None" data-testid={`edit-method-${item.id}`} />
      </td>
      <td className="p-2">
        <input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
          className="w-full bg-black border border-white/20 text-white font-mono text-xs p-1.5 focus:border-[#00d4ff] focus:outline-none"
          data-testid={`edit-category-${item.id}`} />
      </td>
      <td className="p-2 flex gap-1">
        <button onClick={() => onSave(item.id, form)}
          className="p-1.5 bg-[#00d4ff] text-black hover:bg-[#00d4ff]/80 transition-colors"
          data-testid={`save-edit-${item.id}`}><Save size={14} /></button>
        <button onClick={onCancel}
          className="p-1.5 border border-white/20 text-white/60 hover:text-white transition-colors"
          data-testid={`cancel-edit-${item.id}`}><X size={14} /></button>
      </td>
    </tr>
  );
}

export default function Manage() {
  const { user } = useAuth();
  const [brainrots, setBrainrots] = useState([]);
  const [settings, setSettings] = useState({ estimated_total: 202 });
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', source: 'Obtainable', rarity: 'common', acquisition_method: '', category: '' });
  const [editTotal, setEditTotal] = useState(false);
  const [totalInput, setTotalInput] = useState('');

  const fetchData = async () => {
    try {
      const [brRes, setRes] = await Promise.all([
        axios.get(`${API}/brainrots`, { withCredentials: true }),
        axios.get(`${API}/settings`, { withCredentials: true }),
      ]);
      setBrainrots(brRes.data);
      setSettings(setRes.data);
      setTotalInput(String(setRes.data.estimated_total || brRes.data.length));
    } catch (e) {
      console.error('Failed to fetch:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleAdd = async () => {
    try {
      const payload = { ...addForm };
      if (!payload.category) delete payload.category;
      if (!payload.acquisition_method) payload.acquisition_method = null;
      await axios.post(`${API}/brainrots`, payload, { withCredentials: true });
      setAddForm({ name: '', source: 'Obtainable', rarity: 'common', acquisition_method: '', category: '' });
      setShowAddForm(false);
      fetchData();
    } catch (e) {
      console.error('Failed to add:', e);
    }
  };

  const handleEdit = async (id, form) => {
    try {
      await axios.put(`${API}/brainrots/${id}`, form, { withCredentials: true });
      setEditingId(null);
      fetchData();
    } catch (e) {
      console.error('Failed to edit:', e);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Remove "${name}" from the list?`)) return;
    try {
      await axios.delete(`${API}/brainrots/${id}`, { withCredentials: true });
      fetchData();
    } catch (e) {
      console.error('Failed to delete:', e);
    }
  };

  const handleSaveTotal = async () => {
    try {
      await axios.put(`${API}/settings`, { estimated_total: parseInt(totalInput) || 0 }, { withCredentials: true });
      setEditTotal(false);
      fetchData();
    } catch (e) {
      console.error('Failed to save total:', e);
    }
  };

  const filtered = brainrots.filter(b =>
    !searchQuery || b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] grid-pattern noise-bg flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#00d4ff] border-t-transparent animate-spin mx-auto mb-4" />
          <p className="font-mono text-[#A1A1AA] uppercase tracking-wider">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines" data-testid="manage-page">
      {/* Header */}
      <header className="border-b border-[#00d4ff]/15 bg-[#030712]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-[#A1A1AA] hover:text-[#00d4ff] transition-colors" data-testid="back-to-dashboard">
              <ArrowLeft size={24} />
            </Link>
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl tracking-tight text-white uppercase">
                Manage <span className="text-[#7c3aed]">Brainrots</span>
              </h1>
              <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mt-1">
                Add, edit, or remove entries
              </p>
            </div>
          </div>
          <span className="font-mono text-sm text-[#A1A1AA]">{user?.name || user?.email}</span>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {/* Estimated Total + Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-[#0f1729] border-2 border-white/10 p-4" data-testid="estimated-total-card">
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-2">Estimated Total</p>
            {editTotal ? (
              <div className="flex items-center gap-2">
                <input type="number" value={totalInput} onChange={e => setTotalInput(e.target.value)}
                  className="w-24 bg-black border-2 border-[#00d4ff] text-white font-mono text-xl p-1 focus:outline-none"
                  data-testid="edit-total-input" />
                <button onClick={handleSaveTotal}
                  className="p-1.5 bg-[#00d4ff] text-black" data-testid="save-total-btn"><Save size={16} /></button>
                <button onClick={() => setEditTotal(false)}
                  className="p-1.5 border border-white/20 text-white/60"><X size={16} /></button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="font-mono text-2xl font-bold text-[#facc15]" data-testid="estimated-total-value">
                  {settings.estimated_total}
                </span>
                <button onClick={() => setEditTotal(true)}
                  className="p-1 text-[#A1A1AA] hover:text-[#00d4ff] transition-colors" data-testid="edit-total-btn">
                  <Pencil size={14} />
                </button>
              </div>
            )}
          </div>
          <div className="bg-[#0f1729] border-2 border-white/10 p-4">
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-2">Current Count</p>
            <p className="font-mono text-2xl font-bold text-[#00d4ff]" data-testid="current-count">{brainrots.length}</p>
          </div>
          <div className="bg-[#0f1729] border-2 border-white/10 p-4">
            <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-2">Missing</p>
            <p className="font-mono text-2xl font-bold text-[#7c3aed]" data-testid="missing-count">
              {Math.max(0, (settings.estimated_total || 0) - brainrots.length)}
            </p>
          </div>
        </div>

        {/* Search + Add Button */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA]" size={18} />
            <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search brainrots..."
              className="w-full bg-[#0f1729] border-2 border-white/20 text-white font-mono text-sm py-3 pl-10 pr-4 focus:outline-none focus:border-[#00d4ff] transition-all placeholder:text-white/30"
              data-testid="manage-search" />
          </div>
          <button onClick={() => setShowAddForm(!showAddForm)}
            className={`px-6 py-3 font-mono uppercase text-sm flex items-center gap-2 border-2 transition-all ${
              showAddForm
                ? 'bg-[#7c3aed]/10 border-[#7c3aed] text-[#7c3aed]'
                : 'bg-[#00d4ff] border-[#00d4ff] text-black hover:shadow-[4px_4px_0px_0px_rgba(57,255,20,0.5)]'
            }`} data-testid="add-brainrot-btn">
            {showAddForm ? <><X size={16} /> Cancel</> : <><Plus size={16} /> Add Brainrot</>}
          </button>
        </div>

        {/* Add Form */}
        {showAddForm && (
          <div className="bg-[#0f1729] border-2 border-[#00d4ff] p-4 mb-6" data-testid="add-form">
            <h3 className="font-mono text-sm text-[#00d4ff] uppercase tracking-wider mb-4">New Brainrot</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Name *</label>
                <input value={addForm.name} onChange={e => setAddForm({ ...addForm, name: e.target.value })}
                  className="w-full bg-black border-2 border-white/20 text-white font-mono text-sm p-2 focus:border-[#00d4ff] focus:outline-none"
                  placeholder="e.g. Tralalero Tralala" data-testid="add-name" />
              </div>
              <div>
                <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Rarity</label>
                <select value={addForm.rarity} onChange={e => setAddForm({ ...addForm, rarity: e.target.value })}
                  className="w-full bg-black border-2 border-white/20 text-white font-mono text-sm p-2 focus:border-[#00d4ff] focus:outline-none"
                  data-testid="add-rarity">
                  {RARITY_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Source</label>
                <select value={addForm.source} onChange={e => setAddForm({ ...addForm, source: e.target.value })}
                  className="w-full bg-black border-2 border-white/20 text-white font-mono text-sm p-2 focus:border-[#00d4ff] focus:outline-none"
                  data-testid="add-source">
                  {SOURCE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Acquisition Method</label>
                <input value={addForm.acquisition_method} onChange={e => setAddForm({ ...addForm, acquisition_method: e.target.value })}
                  className="w-full bg-black border-2 border-white/20 text-white font-mono text-sm p-2 focus:border-[#00d4ff] focus:outline-none"
                  placeholder="e.g. Lucky Block" data-testid="add-method" />
              </div>
              <div>
                <label className="font-mono text-[10px] text-[#A1A1AA] uppercase block mb-1">Category (auto if blank)</label>
                <input value={addForm.category} onChange={e => setAddForm({ ...addForm, category: e.target.value })}
                  className="w-full bg-black border-2 border-white/20 text-white font-mono text-sm p-2 focus:border-[#00d4ff] focus:outline-none"
                  placeholder="Auto-detect" data-testid="add-category" />
              </div>
              <div className="flex items-end">
                <button onClick={handleAdd} disabled={!addForm.name.trim()}
                  className="w-full py-2 font-mono uppercase text-sm bg-[#00d4ff] text-black border-2 border-[#00d4ff] disabled:opacity-30 disabled:cursor-not-allowed hover:shadow-[4px_4px_0px_0px_rgba(57,255,20,0.5)] transition-all"
                  data-testid="submit-add">
                  Add to Collection
                </button>
              </div>
            </div>
            <p className="font-mono text-[10px] text-[#A1A1AA] mt-2">Wiki image auto-fetched if the brainrot has a Fandom page.</p>
          </div>
        )}

        {/* Brainrot Table */}
        <div className="bg-[#0f1729] border-2 border-white/10 overflow-x-auto" data-testid="brainrot-table">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-white/10 text-left">
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider">#</th>
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider">Image</th>
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider">Name</th>
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider">Rarity</th>
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider">Source</th>
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider">Method</th>
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider">Category</th>
                <th className="p-3 font-mono text-xs text-[#7c3aed] uppercase tracking-wider w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, i) => (
                editingId === item.id ? (
                  <EditRow key={item.id} item={item} onSave={handleEdit} onCancel={() => setEditingId(null)} />
                ) : (
                  <tr key={item.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="p-2 font-mono text-xs text-[#A1A1AA]">{i + 1}</td>
                    <td className="p-2">
                      {item.image_url ? (
                        <img src={`${API}/images/${item.id}`} alt="" className="w-8 h-8 object-contain bg-black"
                          onError={e => { e.target.style.display = 'none'; }} />
                      ) : (
                        <div className="w-8 h-8 bg-black/50 flex items-center justify-center">
                          <span className="font-mono text-[8px] text-[#A1A1AA]">--</span>
                        </div>
                      )}
                    </td>
                    <td className="p-2 font-mono text-sm text-white">{item.name}</td>
                    <td className="p-2">
                      <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase"
                        style={{ backgroundColor: RARITY_COLORS[item.rarity] || '#6B7280', color: '#000' }}>
                        {item.rarity}
                      </span>
                    </td>
                    <td className="p-2">
                      <span className={`font-mono text-xs ${item.source === 'Obtainable' ? 'text-[#00d4ff]' : 'text-[#7c3aed]'}`}>
                        {item.source}
                      </span>
                    </td>
                    <td className="p-2 font-mono text-xs text-[#A1A1AA]">{item.acquisition_method || '-'}</td>
                    <td className="p-2 font-mono text-xs text-[#A1A1AA]">{item.category}</td>
                    <td className="p-2 flex gap-1">
                      <button onClick={() => setEditingId(item.id)}
                        className="p-1.5 border border-white/10 text-[#A1A1AA] hover:text-[#00d4ff] hover:border-[#00d4ff] transition-colors"
                        data-testid={`edit-btn-${item.id}`}><Pencil size={12} /></button>
                      <button onClick={() => handleDelete(item.id, item.name)}
                        className="p-1.5 border border-white/10 text-[#A1A1AA] hover:text-[#7c3aed] hover:border-[#7c3aed] transition-colors"
                        data-testid={`delete-btn-${item.id}`}><Trash2 size={12} /></button>
                    </td>
                  </tr>
                )
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-8 text-center">
              <p className="font-mono text-[#A1A1AA] uppercase">No brainrots match your search</p>
            </div>
          )}
        </div>
        <p className="font-mono text-xs text-[#A1A1AA] mt-3">Showing {filtered.length} of {brainrots.length} brainrots</p>
      </main>
    </div>
  );
}
