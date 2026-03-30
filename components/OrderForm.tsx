
import React, { useState, useMemo, useEffect } from 'react';
import { Product, OrderItem } from '../types';
import { unitsToCartons, calculateDiscount, calculateItemNet, formatCurrency } from '../utils/math';
import { Search, Plus, Trash2, Edit2, CheckCircle2, ShoppingBag, BadgeDollarSign, AlertCircle, RotateCcw, Percent } from 'lucide-react';

interface OrderFormProps {
  products: Product[];
  orderItems: OrderItem[];
  onUpdateOrder: (item: OrderItem) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

const OrderForm: React.FC<OrderFormProps> = ({ products, orderItems, onUpdateOrder, onRemoveItem }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [discountStr, setDiscountStr] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  ).slice(0, 15);

  const handleSelectProduct = (p: Product) => {
    setSelectedProductId(p.id);
    setUnitPrice(p.basePrice.toString());
    setDiscountStr(''); setQuantity(''); setSearchTerm(p.name);
  };

  const currentSelectedProduct = products.find(p => p.id === selectedProductId);
  const totalAmount = useMemo(() => orderItems.reduce((s, i) => s + calculateItemNet(i.price, i.quantity, i.discount), 0), [orderItems]);

  const quantityAnalysis = useMemo(() => {
    if (!quantity || !currentSelectedProduct) return { isValid: false, finalValue: 0, isAdjusted: false };
    const raw = parseFloat(quantity);
    if (isNaN(raw)) return { isValid: false, finalValue: 0 };
    const pkg = currentSelectedProduct.packagingSize;
    const cartons = Math.max(1, Math.round(raw / pkg));
    const final = cartons * pkg;
    return { isValid: true, finalValue: final, isAdjusted: Math.abs(raw - final) > 0.001 };
  }, [quantity, currentSelectedProduct]);

  const effectiveDiscount = useMemo(() => currentSelectedProduct ? calculateDiscount(discountStr, currentSelectedProduct.defaultDiscount) : 0, [currentSelectedProduct, discountStr]);

  const handleAdd = () => {
    const product = products.find(p => p.id === selectedProductId);
    if (!product || !quantityAnalysis.isValid) return;
    onUpdateOrder({ id: product.id, product, quantity: quantityAnalysis.finalValue, price: parseFloat(unitPrice), discount: effectiveDiscount });
    setSelectedProductId(''); setQuantity(''); setUnitPrice(''); setDiscountStr(''); setSearchTerm(''); setEditingItemId(null);
  };

  return (
    <div className="space-y-3">
      {/* Search Input Section */}
      <div className="relative z-[45]">
        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 p-2 rounded-xl border-2 dark:border-slate-800">
          <Search size={16} className="text-slate-400 ml-1" />
          <input 
            type="text" placeholder="Find product..."
            className="w-full bg-transparent font-bold text-sm outline-none"
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
          />
          {selectedProductId && <button onClick={() => {setSelectedProductId(''); setSearchTerm('');}} className="text-red-500 p-1"><RotateCcw size={14}/></button>}
        </div>
        {searchTerm && !selectedProductId && filteredProducts.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border dark:border-slate-800 shadow-2xl rounded-xl max-h-48 overflow-y-auto divide-y dark:divide-slate-800">
            {filteredProducts.map(p => (
              <button key={p.id} onClick={() => handleSelectProduct(p)} className="w-full text-left px-3 py-2.5 flex justify-between items-center active:bg-slate-100 dark:active:bg-slate-800">
                <div className="min-w-0 flex-1"><p className="font-bold text-xs truncate">{p.name}</p><span className="text-[9px] text-slate-400">{p.code}</span></div>
                <span className="text-[9px] font-black text-[#7A2B83] bg-[#F9E219] px-1 rounded ml-2">Box: {p.packagingSize}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedProductId && (
        <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border dark:border-slate-800 space-y-3 animate-in slide-in-from-top-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-1 block">Qty (Units)</label>
              <input 
                type="number" className={`w-full p-2 rounded-lg text-sm font-black border ${quantityAnalysis.isAdjusted ? 'border-amber-400 bg-amber-50' : 'dark:border-slate-700 dark:bg-slate-950'}`}
                value={quantity} onChange={e => setQuantity(e.target.value)} onBlur={() => quantityAnalysis.isValid && setQuantity(quantityAnalysis.finalValue.toString())}
              />
            </div>
            <div>
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-1 block">Price</label>
              <input type="number" className="w-full p-2 rounded-lg text-sm font-black border dark:border-slate-700 dark:bg-slate-950" value={unitPrice} onChange={e => setUnitPrice(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-1 block">Discount Adjust ({effectiveDiscount}%)</label>
              <input type="text" placeholder="e.g. +2" className="w-full p-2 rounded-lg text-xs font-bold border dark:border-slate-700 dark:bg-slate-950" value={discountStr} onChange={e => setDiscountStr(e.target.value)} />
            </div>
            <button onClick={handleAdd} className="bg-[#7A2B83] text-white p-2.5 rounded-lg h-[38px] flex items-center justify-center gap-2 shadow-lg active:scale-95 flex-1">
              <Plus size={16} /> <span className="text-[10px] font-black uppercase">Add Item</span>
            </button>
          </div>
        </div>
      )}

      {orderItems.length > 0 && (
        <div className="mt-4">
          <div className="flex justify-between items-center px-1 mb-2">
            <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Order Summary</h2>
            <div className="text-right"><span className="text-lg font-black text-[#7A2B83] dark:text-[#F9E219]">{formatCurrency(totalAmount)}</span></div>
          </div>
          <div className="space-y-2">
            {orderItems.map(item => (
              <div key={item.id} className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border dark:border-slate-800 shadow-sm flex items-center gap-3">
                <div className="bg-[#7A2B83] text-white p-2 rounded-lg text-[10px] font-black flex flex-col items-center min-w-[40px]">
                  <span>{unitsToCartons(item.quantity, item.product.packagingSize)}</span>
                  <span className="text-[6px] opacity-70">CTN</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate uppercase">{item.product.name}</p>
                  <div className="flex gap-2 text-[9px] text-slate-500 font-bold">
                    <span>{item.quantity}u</span>
                    <span>@ {item.price}</span>
                    <span className="text-emerald-600">-{item.discount}%</span>
                  </div>
                </div>
                <div className="text-right ml-1">
                  <p className="text-xs font-black">{formatCurrency(calculateItemNet(item.price, item.quantity, item.discount))}</p>
                  <div className="flex gap-1 justify-end mt-1">
                    <button onClick={() => { setEditingItemId(item.id); setSelectedProductId(item.id); setQuantity(item.quantity.toString()); setUnitPrice(item.price.toString()); setDiscountStr(item.discount.toString()); }} className="text-slate-400"><Edit2 size={12}/></button>
                    <button onClick={() => onRemoveItem(item.id)} className="text-slate-400 hover:text-red-500"><Trash2 size={12}/></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderForm;
