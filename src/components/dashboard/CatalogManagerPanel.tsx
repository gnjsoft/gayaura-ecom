import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Minus, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PRODUCT_IMAGES } from '../../data/seedData';
import type { DesignVariant, QualityGrade, WaxCategory } from '../../types/commerce';
import { exportProductsToCsv } from '../../utils/catalogCsv';
import { formatMoney, getVariantTotalStock } from '../../utils/commerceEngine';
import { ProductImage } from '../common/ProductImage';
import { CsvImportModal } from './CsvImportModal';

const WAX_CATEGORIES: WaxCategory[] = [
  'Raw Fragments',
  'Sculpted Shards',
  'Botanical Melts',
  'Sealing Wax',
  'Studio Bulk',
];

const QUALITY_GRADES: QualityGrade[] = [
  'Grade A+ Lab Certified',
  'Grade A Artisanal',
  'Studio Reserve',
];

const IMAGE_PRESETS = [
  { label: 'Amber Honeycomb Shards', url: PRODUCT_IMAGES.amberHoneycomb },
  { label: 'Obsidian Slate Monoliths', url: PRODUCT_IMAGES.obsidianSlate },
  { label: 'Botanical Sage Melts', url: PRODUCT_IMAGES.botanicalSage },
  { label: 'Venetian Crimson Sealing Wax', url: PRODUCT_IMAGES.crimsonSealing },
  { label: 'Carrara Ivory Fluted Wax', url: PRODUCT_IMAGES.alabasterCeramic },
];

interface DraftVariantForm {
  sku: string;
  designName: string;
  cutGeometry: string;
  scentProfile: string;
  colorHex: string;
  weightGrams: string;
  meltPointC: string;
  priceUsd: string;
  initialStock: string;
}

const emptyVariantDraft = (): DraftVariantForm => ({
  sku: '',
  designName: '',
  cutGeometry: 'Hand-Beveled Shards',
  scentProfile: 'Unscented Natural Wax',
  colorHex: '#B45309',
  weightGrams: '250',
  meltPointC: '63.5',
  priceUsd: '36',
  initialStock: '40',
});

export function CatalogManagerPanel() {
  const {
    products,
    suppliers,
    warehouses,
    currency,
    addProduct,
    deleteProduct,
    addDesignVariant,
    removeDesignVariant,
    adjustVariantStock,
    notifyToast,
  } = useStore();

  const [showCsvImportModal, setShowCsvImportModal] = useState(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | WaxCategory>('All');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(
    products[0]?.id ?? null
  );

  // Inline "Add Design Variant" state per expanded product
  const [addingVariantForProductId, setAddingVariantForProductId] = useState<string | null>(null);
  const [newVariantDraft, setNewVariantDraft] = useState<DraftVariantForm>(emptyVariantDraft());
  const [variantError, setVariantError] = useState<string | null>(null);

  // Modal "Add Wax Product" with Multi-Design Builder
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodSubtitle, setProdSubtitle] = useState('');
  const [prodCategory, setProdCategory] = useState<WaxCategory>('Raw Fragments');
  const [prodGrade, setProdGrade] = useState<QualityGrade>('Grade A+ Lab Certified');
  const [prodOrigin, setProdOrigin] = useState('Gothenburg, SE');
  const [prodPurity, setProdPurity] = useState('99.3');
  const [prodImageUrl, setProdImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [prodSupplierId, setProdSupplierId] = useState(suppliers[0]?.id ?? 'sup-nordic');
  const [prodDraftVariants, setProdDraftVariants] = useState<DraftVariantForm[]>([
    {
      ...emptyVariantDraft(),
      sku: 'CV-NEW-D01',
      designName: 'Primary Geometric Cut',
    },
  ]);
  const [prodError, setProdError] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.batchCode.toLowerCase().includes(q) ||
        p.variants.some(
          (v) =>
            v.designName.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q)
        )
      );
    });
  }, [products, search, categoryFilter]);

  const buildStockDistribution = (totalUnits: number): Record<string, number> => {
    const safeTotal = Math.max(0, Math.round(totalUnits));
    const perHub = Math.floor(safeTotal / warehouses.length);
    const remainder = safeTotal - perHub * warehouses.length;
    const map: Record<string, number> = {};
    warehouses.forEach((wh, idx) => {
      map[wh.id] = perHub + (idx === 0 ? remainder : 0);
    });
    return map;
  };

  const handleSaveNewVariant = (e: React.FormEvent, productId: string) => {
    e.preventDefault();
    if (!newVariantDraft.designName.trim() || !newVariantDraft.sku.trim()) {
      setVariantError('Design Name and SKU are required.');
      return;
    }
    const price = Number(newVariantDraft.priceUsd);
    const weight = Number(newVariantDraft.weightGrams);
    const melt = Number(newVariantDraft.meltPointC);
    const stock = Number(newVariantDraft.initialStock);

    if (Number.isNaN(price) || price <= 0 || Number.isNaN(weight) || weight <= 0) {
      setVariantError('Enter valid positive values for price and weight.');
      return;
    }

    const variantPayload: Omit<DesignVariant, 'id'> = {
      sku: newVariantDraft.sku.trim().toUpperCase(),
      designName: newVariantDraft.designName.trim(),
      cutGeometry: newVariantDraft.cutGeometry.trim() || 'Standard Studio Cut',
      scentProfile: newVariantDraft.scentProfile.trim() || 'Unscented',
      colorHex: newVariantDraft.colorHex,
      weightGrams: weight,
      meltPointC: Number.isNaN(melt) ? 63.5 : melt,
      priceUsd: price,
      bulkPriceUsd: Math.round(price * 0.78 * 100) / 100,
      stockByWarehouse: buildStockDistribution(Number.isNaN(stock) ? 20 : stock),
      dailyDemandRate: 3.2,
      leadTimeDays: 6,
      supplierId: suppliers[0]?.id ?? 'sup-nordic',
      autoReplenish: true,
    };

    addDesignVariant(productId, variantPayload);
    setNewVariantDraft(emptyVariantDraft());
    setAddingVariantForProductId(null);
    setVariantError(null);
  };

  const handleSaveNewProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodSubtitle.trim()) {
      setProdError('Product name and short specification subtitle are required.');
      return;
    }
    const validVariants = prodDraftVariants.filter(
      (v) => v.designName.trim() && v.sku.trim() && Number(v.priceUsd) > 0
    );
    if (validVariants.length === 0) {
      setProdError('Add at least one valid design variant with a name, SKU, and price.');
      return;
    }

    const builtVariants: DesignVariant[] = validVariants.map((v, idx) => {
      const price = Number(v.priceUsd);
      return {
        id: `var-${Date.now()}-${idx}`,
        sku: v.sku.trim().toUpperCase(),
        designName: v.designName.trim(),
        cutGeometry: v.cutGeometry.trim() || 'Faceted Studio Cut',
        scentProfile: v.scentProfile.trim() || 'Unscented Natural',
        colorHex: v.colorHex,
        weightGrams: Math.max(50, Number(v.weightGrams) || 250),
        meltPointC: Number(v.meltPointC) || 63.5,
        priceUsd: price,
        bulkPriceUsd: Math.round(price * 0.78 * 100) / 100,
        stockByWarehouse: buildStockDistribution(Number(v.initialStock) || 30),
        dailyDemandRate: 3.5,
        leadTimeDays: 6,
        supplierId: prodSupplierId,
        autoReplenish: true,
      };
    });

    addProduct({
      name: prodName.trim(),
      subtitle: prodSubtitle.trim(),
      category: prodCategory,
      grade: prodGrade,
      batchCode: `CV-${Math.floor(2612 + Math.random() * 80)}-WX`,
      origin: prodOrigin.trim() || 'Rotterdam, NL',
      purityPercent: Math.min(100, Math.max(90, Number(prodPurity) || 99.0)),
      description: `${prodSubtitle.trim()}. Certified through CeraVault 14-point wax integrity and melt-point profiling before global warehouse distribution.`,
      imageUrl: prodImageUrl,
      featured: true,
      variants: builtVariants,
    });

    setShowAddProductModal(false);
    setProdName('');
    setProdSubtitle('');
    setProdError(null);
    setProdDraftVariants([
      {
        ...emptyVariantDraft(),
        sku: `CV-WX-${Math.floor(100 + Math.random() * 899)}`,
        designName: 'Primary Geometric Cut',
      },
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px]">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter wax products or SKU..."
              aria-label="Filter catalog products or SKU"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <select
            aria-label="Filter catalog by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | WaxCategory)}
            className="px-3 py-2 text-sm bg-white border border-zinc-200 rounded-md text-slate-900"
          >
            <option value="All">All Categories</option>
            {WAX_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const rowsToExport = filteredProducts.length > 0 ? filteredProducts : products;
              const csv = exportProductsToCsv(rowsToExport);
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `ceravault-wax-catalog-${new Date().toISOString().slice(0, 10)}.csv`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              const variantCount = rowsToExport.reduce((s, p) => s + p.variants.length, 0);
              notifyToast(`Exported ${rowsToExport.length} products (${variantCount} designs) to CSV`);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-900 bg-white border border-zinc-200 rounded-md hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-zinc-600" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => setShowCsvImportModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-900 bg-white border border-zinc-200 rounded-md hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-zinc-600" aria-hidden="true" />
            Import CSV
          </button>

          <button
            type="button"
            onClick={() => setShowAddProductModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Wax Product
          </button>
        </div>
      </div>

      {/* Product & Multi-Design Inventory Table */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-xs font-medium text-zinc-500">
                <th className="py-3 px-4">Wax Fragment Line</th>
                <th className="py-3 px-4">Category &amp; Batch</th>
                <th className="py-3 px-4 text-right">Designs</th>
                <th className="py-3 px-4 text-right">Total Stock</th>
                <th className="py-3 px-4 text-right">Price Range</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-sm">
              {filteredProducts.map((product) => {
                const isExpanded = expandedProductId === product.id;
                const totalStock = product.variants.reduce(
                  (sum, v) => sum + getVariantTotalStock(v),
                  0
                );
                const minPrice = Math.min(...product.variants.map((v) => v.priceUsd));
                const maxPrice = Math.max(...product.variants.map((v) => v.priceUsd));

                return (
                  <React.Fragment key={product.id}>
                    <tr className="hover:bg-zinc-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedProductId(isExpanded ? null : product.id)
                            }
                            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} design variants for ${product.name}`}
                            aria-expanded={isExpanded}
                            className="p-1 text-zinc-500 hover:text-slate-900 cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                          <div className="w-10 h-10 rounded overflow-hidden border border-zinc-200 bg-stone-100 shrink-0">
                            <ProductImage
                              src={product.imageUrl}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="font-medium text-slate-900">{product.name}</p>
                            <p className="text-xs text-zinc-500">
                              {product.grade} · {product.purityPercent}% pure
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-600">
                        <p className="text-slate-900 font-medium">{product.category}</p>
                        <p className="font-mono text-zinc-500">{product.batchCode}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-900">
                        {product.variants.length}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs">
                        <span
                          className={
                            totalStock <= 35
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-900 font-medium'
                          }
                        >
                          {totalStock.toLocaleString()} u
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-900">
                        {minPrice === maxPrice
                          ? formatMoney(minPrice, currency)
                          : `${formatMoney(minPrice, currency)} – ${formatMoney(maxPrice, currency)}`}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedProductId(product.id);
                              setAddingVariantForProductId(product.id);
                              setVariantError(null);
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-zinc-200 rounded hover:bg-zinc-100 whitespace-nowrap cursor-pointer"
                          >
                            + Add Design
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(product.id)}
                            aria-label={`Remove product ${product.name}`}
                            className="p-1.5 text-zinc-400 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Expanded Multi-Design Variants Editor */}
                    {isExpanded && (
                      <tr className="bg-[#FAFAFA]">
                        <td colSpan={6} className="px-6 py-5 border-t border-zinc-200">
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <h3 className="text-xs font-semibold text-slate-900">
                                Multi-Design Variants for {product.name} ({product.variants.length})
                              </h3>
                              <button
                                type="button"
                                onClick={() =>
                                  setAddingVariantForProductId(
                                    addingVariantForProductId === product.id ? null : product.id
                                  )
                                }
                                className="text-xs font-medium text-amber-800 hover:text-amber-900 cursor-pointer"
                              >
                                {addingVariantForProductId === product.id
                                  ? 'Cancel New Design'
                                  : '+ Add New Design Variant'}
                              </button>
                            </div>

                            {/* Variant Rows */}
                            <div className="bg-white border border-zinc-200 rounded-md overflow-hidden">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                                    <th className="py-2.5 px-3">Design &amp; Geometry</th>
                                    <th className="py-2.5 px-3">SKU</th>
                                    <th className="py-2.5 px-3">Specs</th>
                                    <th className="py-2.5 px-3 text-right">Retail / Bulk</th>
                                    <th className="py-2.5 px-3 text-right">Live Stock (Adjust)</th>
                                    <th className="py-2.5 px-3 text-right">Remove</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                  {product.variants.map((variant) => {
                                    const vStock = getVariantTotalStock(variant);
                                    const primaryHubId = warehouses[0]?.id ?? 'wh-us-east';
                                    return (
                                      <tr key={variant.id}>
                                        <td className="py-2.5 px-3">
                                          <div className="flex items-center gap-2.5">
                                            <span
                                              className="w-3.5 h-3.5 rounded-full border border-zinc-300 shrink-0"
                                              style={{ backgroundColor: variant.colorHex }}
                                            />
                                            <div>
                                              <p className="font-medium text-slate-900">
                                                {variant.designName}
                                              </p>
                                              <p className="text-zinc-500">{variant.cutGeometry}</p>
                                            </div>
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3 font-mono text-zinc-600">
                                          {variant.sku}
                                        </td>
                                        <td className="py-2.5 px-3 text-zinc-600">
                                          {variant.weightGrams}g · {variant.meltPointC}°C ·{' '}
                                          {variant.scentProfile}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                                          {formatMoney(variant.priceUsd, currency)} /{' '}
                                          <span className="text-zinc-500">
                                            {formatMoney(variant.bulkPriceUsd, currency)}
                                          </span>
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                          <div className="inline-flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              aria-label={`Decrease stock for ${variant.designName} by 10`}
                                              onClick={() =>
                                                adjustVariantStock(
                                                  product.id,
                                                  variant.id,
                                                  primaryHubId,
                                                  -10
                                                )
                                              }
                                              className="p-1 border border-zinc-200 rounded hover:bg-zinc-100 cursor-pointer"
                                            >
                                              <Minus className="w-3 h-3" />
                                            </button>
                                            <span className="w-12 text-center font-mono tabular-nums font-medium text-slate-900">
                                              {vStock}
                                            </span>
                                            <button
                                              type="button"
                                              aria-label={`Increase stock for ${variant.designName} by 10`}
                                              onClick={() =>
                                                adjustVariantStock(
                                                  product.id,
                                                  variant.id,
                                                  primaryHubId,
                                                  10
                                                )
                                              }
                                              className="p-1 border border-zinc-200 rounded hover:bg-zinc-100 cursor-pointer"
                                            >
                                              <Plus className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                          <button
                                            type="button"
                                            disabled={product.variants.length <= 1}
                                            onClick={() =>
                                              removeDesignVariant(product.id, variant.id)
                                            }
                                            aria-label={`Remove design variant ${variant.designName}`}
                                            title={
                                              product.variants.length <= 1
                                                ? 'A product must retain at least 1 design variant'
                                                : 'Remove design variant'
                                            }
                                            className="p-1 text-zinc-400 hover:text-red-700 disabled:opacity-30 cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Inline Add New Design Variant Form */}
                            {addingVariantForProductId === product.id && (
                              <form
                                onSubmit={(e) => handleSaveNewVariant(e, product.id)}
                                className="p-4 bg-white border border-slate-300 rounded-md space-y-3"
                              >
                                <p className="text-xs font-semibold text-slate-900">
                                  Add New Wax Design Variant
                                </p>
                                {variantError && (
                                  <p role="alert" className="text-xs text-red-700">
                                    {variantError}
                                  </p>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
                                  <div>
                                    <label className="block text-zinc-600 mb-1">Design Name</label>
                                    <input
                                      type="text"
                                      required
                                      value={newVariantDraft.designName}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          designName: e.target.value,
                                        }))
                                      }
                                      placeholder="e.g. Fluted Cedar Shard"
                                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-zinc-600 mb-1">SKU Code</label>
                                    <input
                                      type="text"
                                      required
                                      value={newVariantDraft.sku}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          sku: e.target.value,
                                        }))
                                      }
                                      placeholder="CV-AU-CED-300"
                                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded font-mono text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-zinc-600 mb-1">Cut Geometry</label>
                                    <input
                                      type="text"
                                      value={newVariantDraft.cutGeometry}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          cutGeometry: e.target.value,
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-zinc-600 mb-1">Scent Profile</label>
                                    <input
                                      type="text"
                                      value={newVariantDraft.scentProfile}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          scentProfile: e.target.value,
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-zinc-600 mb-1">Price (USD)</label>
                                    <input
                                      type="number"
                                      min="1"
                                      step="0.5"
                                      required
                                      value={newVariantDraft.priceUsd}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          priceUsd: e.target.value,
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded font-mono text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-zinc-600 mb-1">Weight (g)</label>
                                    <input
                                      type="number"
                                      min="50"
                                      required
                                      value={newVariantDraft.weightGrams}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          weightGrams: e.target.value,
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded font-mono text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-zinc-600 mb-1">
                                      Initial Stock (All Hubs)
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      required
                                      value={newVariantDraft.initialStock}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          initialStock: e.target.value,
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded font-mono text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-zinc-600 mb-1">Swatch Color</label>
                                    <input
                                      type="color"
                                      value={newVariantDraft.colorHex}
                                      onChange={(e) =>
                                        setNewVariantDraft((prev) => ({
                                          ...prev,
                                          colorHex: e.target.value,
                                        }))
                                      }
                                      className="w-full h-[30px] border border-zinc-200 rounded cursor-pointer"
                                    />
                                  </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setAddingVariantForProductId(null)}
                                    className="px-3 py-1.5 text-xs text-zinc-600 border border-zinc-200 rounded hover:bg-zinc-50 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
                                  >
                                    Save Design Variant
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add New Wax Fragment Product with Multiple Designs */}
      {showAddProductModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-wax-product-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
        >
          <div className="bg-white border border-zinc-200 rounded-xl max-w-3xl w-full shadow-xl my-auto overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <h2 id="add-wax-product-title" className="font-display text-lg font-medium text-slate-900">
                Add Multi-Design Wax Fragment Product
              </h2>
              <button
                type="button"
                onClick={() => setShowAddProductModal(false)}
                aria-label="Close add product modal"
                className="p-1 text-zinc-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewProduct} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {prodError && (
                <div role="alert" className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                  {prodError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label htmlFor="new-prod-name" className="block font-medium text-slate-900 mb-1">
                    Product Line Name
                  </label>
                  <input
                    id="new-prod-name"
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g. Solis Mineral Resin Wax Shards"
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="new-prod-sub" className="block font-medium text-slate-900 mb-1">
                    Specification Subtitle
                  </label>
                  <input
                    id="new-prod-sub"
                    type="text"
                    required
                    value={prodSubtitle}
                    onChange={(e) => setProdSubtitle(e.target.value)}
                    placeholder="Hand-cleaved botanical wax shards cured for cold-throw stability"
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="new-prod-cat" className="block font-medium text-slate-900 mb-1">
                    Category
                  </label>
                  <select
                    id="new-prod-cat"
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value as WaxCategory)}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md bg-white text-slate-900"
                  >
                    {WAX_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="new-prod-grade" className="block font-medium text-slate-900 mb-1">
                    QA Grade
                  </label>
                  <select
                    id="new-prod-grade"
                    value={prodGrade}
                    onChange={(e) => setProdGrade(e.target.value as QualityGrade)}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md bg-white text-slate-900"
                  >
                    {QUALITY_GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="new-prod-origin" className="block font-medium text-slate-900 mb-1">
                    Origin Facility
                  </label>
                  <input
                    id="new-prod-origin"
                    type="text"
                    value={prodOrigin}
                    onChange={(e) => setProdOrigin(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="new-prod-supplier" className="block font-medium text-slate-900 mb-1">
                    Primary Supplier
                  </label>
                  <select
                    id="new-prod-supplier"
                    value={prodSupplierId}
                    onChange={(e) => setProdSupplierId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md bg-white text-slate-900"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="new-prod-purity" className="block font-medium text-slate-900 mb-1">
                    Purity (%)
                  </label>
                  <input
                    id="new-prod-purity"
                    type="number"
                    step="0.1"
                    min="90"
                    max="100"
                    value={prodPurity}
                    onChange={(e) => setProdPurity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="new-prod-img" className="block font-medium text-slate-900 mb-1">
                    Studio Visual Asset
                  </label>
                  <select
                    id="new-prod-img"
                    value={prodImageUrl}
                    onChange={(e) => setProdImageUrl(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md bg-white text-slate-900"
                  >
                    {IMAGE_PRESETS.map((preset) => (
                      <option key={preset.label} value={preset.url}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Multi-Design Builder */}
              <div className="pt-4 border-t border-zinc-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Initial Design Variants ({prodDraftVariants.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setProdDraftVariants((prev) => [
                        ...prev,
                        {
                          ...emptyVariantDraft(),
                          sku: `CV-NEW-D0${prev.length + 1}`,
                          designName: `Design Variant ${prev.length + 1}`,
                        },
                      ])
                    }
                    className="text-xs font-medium text-amber-800 hover:text-amber-900 cursor-pointer"
                  >
                    + Add Another Design
                  </button>
                </div>

                {prodDraftVariants.map((dv, index) => (
                  <div
                    key={index}
                    className="p-3.5 bg-[#FAFAFA] border border-zinc-200 rounded-md space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-900">Design #{index + 1}</span>
                      {prodDraftVariants.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setProdDraftVariants((prev) => prev.filter((_, i) => i !== index))
                          }
                          className="text-red-700 hover:underline cursor-pointer"
                        >
                          Remove Design
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <input
                        type="text"
                        required
                        aria-label={`Design ${index + 1} name`}
                        value={dv.designName}
                        onChange={(e) =>
                          setProdDraftVariants((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, designName: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Design Name"
                        className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded"
                      />
                      <input
                        type="text"
                        required
                        aria-label={`Design ${index + 1} SKU`}
                        value={dv.sku}
                        onChange={(e) =>
                          setProdDraftVariants((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, sku: e.target.value } : item
                            )
                          )
                        }
                        placeholder="SKU"
                        className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded font-mono"
                      />
                      <input
                        type="number"
                        min="1"
                        required
                        aria-label={`Design ${index + 1} USD price`}
                        value={dv.priceUsd}
                        onChange={(e) =>
                          setProdDraftVariants((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, priceUsd: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Price USD"
                        className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded font-mono"
                      />
                      <input
                        type="number"
                        min="0"
                        required
                        aria-label={`Design ${index + 1} initial stock`}
                        value={dv.initialStock}
                        onChange={(e) =>
                          setProdDraftVariants((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, initialStock: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Initial Stock"
                        className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-zinc-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddProductModal(false)}
                  className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-200 rounded-md hover:bg-zinc-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Publish to Storefront &amp; WMS
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CsvImportModal
        open={showCsvImportModal}
        onClose={() => setShowCsvImportModal(false)}
      />
    </div>
  );
}
