import { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShieldCheck, Warehouse, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { WaxProduct } from '../../types/commerce';
import { formatMoney, getVariantTotalStock } from '../../utils/commerceEngine';
import { ProductImage } from '../common/ProductImage';

interface ProductDetailModalProps {
  product: WaxProduct | null;
  onClose: () => void;
  onOpenCart: () => void;
}

export function ProductDetailModal({ product, onClose, onOpenCart }: ProductDetailModalProps) {
  const { currency, warehouses, addToCart, trackVariantSwitch } = useStore();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product && product.variants.length > 0) {
      setSelectedVariantId(product.variants[0].id);
      setQty(1);
    }
  }, [product]);

  if (!product) return null;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];

  if (!activeVariant) return null;

  const totalStock = getVariantTotalStock(activeVariant);
  const effectiveUnitUsd = qty >= 5 ? activeVariant.bulkPriceUsd : activeVariant.priceUsd;

  const handleSelectVariant = (variantId: string, designName: string) => {
    setSelectedVariantId(variantId);
    setQty(1);
    trackVariantSwitch(product.name, designName);
  };

  const handleAdd = () => {
    if (totalStock <= 0) return;
    addToCart(product.id, activeVariant.id, qty);
    onClose();
    onOpenCart();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
    >
      <div className="bg-white border border-zinc-200 rounded-xl max-w-4xl w-full overflow-hidden shadow-xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div className="text-xs text-zinc-500">
            <span>{product.category}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{product.grade}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-mono">{product.batchCode}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-1.5 rounded-md text-zinc-500 hover:text-slate-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left: Studio Media & Material Specs */}
          <div className="md:col-span-6 p-6 bg-[#FAFAFA] border-b md:border-b-0 md:border-r border-zinc-200 flex flex-col justify-between gap-5">
            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-zinc-200 bg-stone-100">
              <ProductImage
                src={product.imageUrl}
                alt={`${product.name} — ${activeVariant.designName}`}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-3 text-xs text-zinc-600">
              <p className="leading-relaxed">{product.description}</p>
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-200">
                <div>
                  <span className="text-zinc-500 block">Cut Geometry</span>
                  <span className="font-medium text-slate-900">{activeVariant.cutGeometry}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Scent / Composition</span>
                  <span className="font-medium text-slate-900">{activeVariant.scentProfile}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Melt Point</span>
                  <span className="font-medium text-slate-900 font-mono tabular-nums">
                    {activeVariant.meltPointC}°C
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Pack Weight</span>
                  <span className="font-medium text-slate-900 font-mono tabular-nums">
                    {activeVariant.weightGrams}g
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="md:col-span-6 p-6 flex flex-col justify-between gap-6">
            <div>
              <h2 id="pdp-title" className="font-display text-2xl font-medium text-slate-900">
                {product.name}
              </h2>
              <p className="mt-1 text-xs font-mono text-zinc-500">
                SKU: {activeVariant.sku} · Origin: {product.origin} · Purity {product.purityPercent}%
              </p>

              {/* Price & Studio Bulk Tier */}
              <div className="mt-4 pb-4 border-b border-zinc-200 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                    {formatMoney(effectiveUnitUsd, currency)}
                  </span>
                  <span className="ml-2 text-xs text-zinc-500">per unit</span>
                </div>
                <span className="text-xs text-amber-800 font-medium font-mono tabular-nums">
                  5+ Studio Bulk: {formatMoney(activeVariant.bulkPriceUsd, currency)}
                </span>
              </div>

              {/* Multi-Design Variant Selector */}
              <div className="mt-5">
                <span className="block text-xs font-medium text-slate-900 mb-2.5">
                  Select Design Variant ({product.variants.length})
                </span>
                <div className="space-y-2">
                  {product.variants.map((variant) => {
                    const selected = variant.id === activeVariant.id;
                    const vStock = getVariantTotalStock(variant);
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => handleSelectVariant(variant.id, variant.designName)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          selected
                            ? 'border-slate-900 bg-zinc-50'
                            : 'border-zinc-200 hover:border-zinc-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-4 h-4 rounded-full border border-zinc-300 shrink-0"
                            style={{ backgroundColor: variant.colorHex }}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {variant.designName}
                            </p>
                            <p className="text-xs text-zinc-500 truncate">
                              {variant.weightGrams}g · {variant.scentProfile}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                            {formatMoney(variant.priceUsd, currency)}
                          </p>
                          <p
                            className={`text-[11px] font-mono tabular-nums ${
                              vStock === 0
                                ? 'text-red-700'
                                : vStock <= 25
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {vStock} avail
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Regional WMS Stock Breakdown */}
              <div className="mt-5 pt-4 border-t border-zinc-200">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-900 mb-2">
                  <Warehouse className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                  <span>Real-Time Regional Warehouse Stock</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {warehouses.map((wh) => (
                    <div key={wh.id} className="flex items-center justify-between text-zinc-600">
                      <span className="truncate">{wh.city.split(',')[0]}</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {activeVariant.stockByWarehouse[wh.id] ?? 0} units
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quantity & Primary Purchase CTA */}
            <div className="pt-4 border-t border-zinc-200 space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-zinc-200 rounded-md">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    className="p-2.5 text-zinc-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono tabular-nums font-medium text-slate-900">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((prev) => Math.min(Math.max(1, totalStock), prev + 1))}
                    className="p-2.5 text-zinc-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={totalStock <= 0}
                  onClick={handleAdd}
                  className="flex-1 py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {totalStock <= 0
                    ? 'Out of Stock'
                    : `Add to Bag · ${formatMoney(effectiveUnitUsd * qty, currency)}`}
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  14-point batch purity certificate &amp; automated tracking updates included.
                </span>
              </div>
              {qty >= 5 && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Studio bulk tier pricing automatically applied.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
