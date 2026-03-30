
import React, { useState, useMemo } from 'react';
import { Product } from '../types';
import { formatCurrency } from '../utils/math';
import { Plus, Trash2, Edit2, Check, X, Package, Search, RotateCcw } from 'lucide-react';

interface ProductManagerProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
}

const ProductForm: React.FC<{
  title: string;
  isEdit?: boolean;
  formData: Omit<Product, 'id'>;
  setFormData: React.Dispatch<React.SetStateAction<Omit<Product, 'id'>>>;
  onSave: () => void;
  onCancel: () => void;
}> = ({ title, isEdit, formData, setFormData, onSave, onCancel }) => (
  <div className={`p-4 rounded-xl border-2 shadow-lg space-y-3 mb-4 transition-all ${
    isEdit ? 'bg-[#7A2B83]/5 border-[#7A2B83]' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'
  }`}>
    <div className="flex justify-between items-center">
      <h3 className="font-black text-[#7A2B83] dark:text-[#F9E219] uppercase tracking-wider text-[10px]">{title}</h3>
      <button onClick={onCancel} className="p-1 text-slate-400"><X size={16} /></button>
    </div>
    <div className="space-y-3">
      <input 
        placeholder="Product Name"
        className="w-full p-2.5 rounded-lg border dark:border-slate-800 bg-white dark:bg-slate-950 font-bold text-sm focus:border-[#7A2B83]"
        value={formData.name}
        onChange={e => setFormData({ ...formData, name: e.target.value })}
      />
      <div className="grid grid-cols-2 gap-2">
        <input 
          placeholder="Code"
          className="p-2.5 rounded-lg border dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-bold"
          value={formData.code}
          onChange={e => setFormData({ ...formData, code: e.target.value })}
        />
        <input 
          type="number"
          placeholder="Box Size"
          className="p-2.5 rounded-lg border dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-bold"
          value={formData.packagingSize || ''}
          onChange={e => setFormData({ ...formData, packagingSize: parseInt(e.target.value) || 0 })}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input 
          type="number"
          placeholder="Price"
          className="p-2.5 rounded-lg border dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-bold"
          value={formData.basePrice || ''}
          onChange={e => setFormData({ ...formData, basePrice: parseFloat(e.target.value) || 0 })}
        />
        <input 
          type="number"
          placeholder="Disc %"
          className="p-2.5 rounded-lg border dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-bold"
          value={formData.defaultDiscount || ''}
          onChange={e => setFormData({ ...formData, defaultDiscount: parseFloat(e.target.value) || 0 })}
        />
      </div>
    </div>
    <div className="flex gap-2">
      <button onClick={onSave} className="flex-1 bg-[#7A2B83] text-white font-black py-2.5 rounded-lg text-xs uppercase tracking-widest shadow-md">
        {isEdit ? 'Save' : 'Add Product'}
      </button>
    </div>
  </div>
);

const ProductManager: React.FC<ProductManagerProps> = ({ products, setProducts }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState<Omit<Product, 'id'>>({
    code: '', name: '', packagingSize: 1, basePrice: 0, defaultDiscount: 8.39
  });

  const filteredProducts = useMemo(() => {
    return products.filter(p => 
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      p.code.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [products, searchTerm]);

  const handleSave = () => {
    if (!formData.name || !formData.code) return;
    if (editingId) {
      setProducts(prev => prev.map(p => p.id === editingId ? { ...formData, id: editingId } : p));
      setEditingId(null);
    } else {
      setProducts(prev => [...prev, { ...formData, id: Date.now().toString() }]);
      setIsAdding(false);
    }
    setFormData({ code: '', name: '', packagingSize: 1, basePrice: 0, defaultDiscount: 8.39 });
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-center sticky top-[60px] z-40 bg-white/90 dark:bg-slate-950/90 backdrop-blur-sm p-2 -mx-2 mb-2 rounded-lg">
        <div className="relative flex-1">
          <input 
            type="text" placeholder="Search..."
            className="w-full pl-8 pr-4 py-2 rounded-lg border dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-sm font-bold"
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
        </div>
        <button onClick={() => setIsAdding(true)} className="bg-[#7A2B83] text-white p-2 rounded-lg shadow-md active:scale-95">
          <Plus size={20} />
        </button>
      </div>

      {isAdding && <ProductForm title="New Item" formData={formData} setFormData={setFormData} onSave={handleSave} onCancel={() => setIsAdding(false)} />}

      <div className="divide-y dark:divide-slate-800 border-y dark:border-slate-800">
        {filteredProducts.map(p => (
          <div key={p.id} className="py-2.5 flex items-center justify-between group">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[10px] font-black text-[#7A2B83] bg-[#F9E219] px-1.5 py-0.5 rounded leading-none">{p.code}</span>
                <p className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate uppercase">{p.name}</p>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-slate-500 font-bold">
                <span>Box: {p.packagingSize}u</span>
                <span className="text-emerald-600">PKR {p.basePrice}</span>
                <span className="bg-slate-100 dark:bg-slate-800 px-1 rounded">{p.defaultDiscount}% Disc</span>
              </div>
            </div>
            <div className="flex gap-1 ml-2">
              <button onClick={() => { setEditingId(p.id); setFormData(p); }} className="p-2 text-slate-400 hover:text-[#7A2B83]"><Edit2 size={16} /></button>
              <button onClick={() => { if(confirm('Delete?')) setProducts(prev => prev.filter(x => x.id !== p.id)); }} className="p-2 text-slate-400 hover:text-red-500"><Trash2 size={16} /></button>
            </div>
            {editingId === p.id && (
              <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm p-4 flex items-center justify-center">
                <div className="w-full max-w-sm">
                  <ProductForm title={`Edit ${p.name}`} isEdit formData={formData} setFormData={setFormData} onSave={handleSave} onCancel={() => setEditingId(null)} />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProductManager;
