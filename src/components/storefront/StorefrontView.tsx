import { useMemo, useState } from 'react';
import { ArrowRight, Globe, Search, ShieldCheck, ThermometerSnowflake, Truck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { HERO_IMAGE_URL } from '../../data/seedData';
import type { CurrencyCode, ShippingRegionCode, WaxCategory, WaxProduct } from '../../types/commerce';
import {
  CURRENCIES,
  SHIPPING_REGIONS,
  formatMoney,
  getVariantTotalStock,
} from '../../utils/commerceEngine';
import { ProductImage } from '../common/ProductImage';
import type { AppSection } from './Header';

interface StorefrontViewProps {
  mode: 'shop' | 'collections';
  onInspectProduct: (product: WaxProduct) => void;
  onNavigate: (section: AppSection) => void;
}

const CATEGORIES: ('All' | WaxCategory)[] = [
  'All',
  'Raw Fragments',
  'Sculpted Shards',
  'Botanical Melts',
  'Sealing Wax',
  'Studio Bulk',
];

export function StorefrontView({ mode, onInspectProduct, onNavigate }: StorefrontViewProps) {
  const {
    products,
    warehouses,
    currency,
    setCurrency,
    regionCode,
    setRegionCode,
    addToCart,
    trackProductView,
  } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<'All' | WaxCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = selectedCategory === 'All' || p.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      const inName = p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q);
      const inVariants = p.variants.some(
        (v) =>
          v.designName.toLowerCase().includes(q) ||
          v.sku.toLowerCase().includes(q) ||
          v.scentProfile.toLowerCase().includes(q)
      );
      return inName || inVariants;
    });
  }, [products, selectedCategory, searchQuery]);

  const totalCatalogUnits = useMemo(
    () =>
      products.reduce(
        (sum, p) => sum + p.variants.reduce((vSum, v) => vSum + getVariantTotalStock(v), 0),
        0
      ),
    [products]
  );

  const totalDesignCount = useMemo(
    () => products.reduce((sum, p) => sum + p.variants.length, 0),
    [products]
  );

  const activeRegion = SHIPPING_REGIONS[regionCode];

  const handleOpenProduct = (product: WaxProduct) => {
    trackProductView(product.id);
    onInspectProduct(product);
  };

  return (
    <main id="top" className="min-h-screen bg-[#FAFAFA]">
      {/* Section 1: Editorial Hero (only in Shop mode; Collections goes directly into curated catalog header) */}
      {mode === 'shop' ? (
        <section className="border-b border-zinc-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium tracking-wide text-amber-800 mb-4">
                    Lab-Certified Wax Fragments · Global Cold-Chain Vaults
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-slate-900 leading-[1.08] text-balance">
                    Architectural wax fragments, graded to the gram.
                  </h1>
                  <p className="mt-5 text-base text-zinc-600 leading-relaxed max-w-prose">
                    Single-origin beeswax shards, mineral-pigmented monoliths, and archival sealing
                    pellets. Every batch passes 14-point purity and melt-point testing, synced live
                    across four climate-controlled warehouses for retail and studio bulk orders.
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-zinc-200 flex flex-wrap items-center gap-4">
                  <a
                    href="#catalog"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore Wax Catalog
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onNavigate('operations')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-900 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Inventory Dashboard
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="relative h-full min-h-[280px] lg:min-h-[420px] rounded-xl overflow-hidden bg-stone-100 border border-zinc-200">
                  <ProductImage
                    src={HERO_IMAGE_URL}
                    alt="Sculpted architectural beeswax, charcoal obsidian, and ivory wax fragments arranged on travertine stone"
                    className="w-full h-full object-cover"
                    fallbackLabel="CeraVault Architectural Wax Study"
                  />
                </div>
              </div>
            </div>

            {/* Full-width 4-Column Quantitative Assurance Strip below the hero split */}
            <div className="mt-10 pt-8 border-t border-zinc-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-zinc-500">Live Synchronized Stock</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                  {totalCatalogUnits.toLocaleString()} units
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Across {warehouses.length} WMS cold hubs
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Active Design Variants</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                  {totalDesignCount} designs
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Multi-cut molds &amp; studio bulk cases
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Certified Purity Standard</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                  99.2% avg
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  14-point particulate &amp; melt-point QA
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Cross-Border Fulfillment</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                  {activeRegion.standardDays[0]}–{activeRegion.standardDays[1]} days
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  To {activeRegion.name} · Duties calculated live
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="border-b border-zinc-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <p className="text-xs font-medium text-amber-800 mb-2">
              Curated Material Archive · {products.length} Product Lines
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-slate-900 text-balance">
              Certified wax collections &amp; multi-design studio cuts
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-600 max-w-2xl">
              Compare melt points, cut geometries, and live regional vault availability. Order
              single studio packs or unlock automatic bulk pricing at 5+ units per design.
            </p>
          </div>
        </section>
      )}

      {/* Section 2: Catalog Controls & Featured 3-Column Product Grid */}
      <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Toolbar: Category filter buttons + Search + Multi-Currency & Localized Shipping Region */}
        <div className="flex flex-col gap-5 pb-8 border-b border-zinc-200">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Interactive Segmented Category Filter */}
            <div
              role="tablist"
              aria-label="Filter wax fragments by category"
              className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg overflow-x-auto"
            >
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(category)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-zinc-600 hover:text-slate-900'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            {/* Search, Currency & Region Selectors */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:flex-initial min-w-[210px]">
                <Search
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search wax, design, or SKU..."
                  aria-label="Search wax fragments, designs, or SKU"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-md text-slate-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <label className="inline-flex items-center gap-1.5 bg-white border border-zinc-200 rounded-md px-2.5 py-2 text-xs text-zinc-600">
                <Globe className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                <span className="sr-only">Currency</span>
                <select
                  aria-label="Select currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="bg-transparent text-xs font-medium text-slate-900 focus:outline-none cursor-pointer"
                >
                  {Object.values(CURRENCIES).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol})
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 bg-white border border-zinc-200 rounded-md px-2.5 py-2 text-xs text-zinc-600">
                <Truck className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                <span className="sr-only">Shipping destination</span>
                <select
                  aria-label="Select shipping destination region"
                  value={regionCode}
                  onChange={(e) => setRegionCode(e.target.value as ShippingRegionCode)}
                  className="bg-transparent text-xs font-medium text-slate-900 focus:outline-none cursor-pointer"
                >
                  {Object.values(SHIPPING_REGIONS).map((r) => (
                    <option key={r.code} value={r.code}>
                      Ship to {r.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Subtle Localized Shipping Context Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>
              Showing <strong className="font-medium text-slate-900">{filteredProducts.length}</strong>{' '}
              certified wax lines · Prices displayed in {CURRENCIES[currency].name} ({currency})
            </span>
            <span>
              Free standard shipping to {activeRegion.name} over{' '}
              <strong className="font-medium text-slate-900 font-mono tabular-nums">
                {formatMoney(activeRegion.freeThresholdUsd, currency)}
              </strong>{' '}
              · Est. {activeRegion.standardDays[0]}–{activeRegion.standardDays[1]} business days
            </span>
          </div>
        </div>

        {/* 3-Column Uniform Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="py-20 text-center bg-white border border-zinc-200 rounded-xl mt-8">
            <p className="text-base font-medium text-slate-900">
              No wax fragments matched your filter.
            </p>
            <p className="text-sm text-zinc-500 mt-1">
              Clear your search term or switch categories to view available batches.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
            >
              Reset Catalog Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProducts.map((product) => {
              const primaryVariant = product.variants[0];
              const totalStock = product.variants.reduce(
                (sum, v) => sum + getVariantTotalStock(v),
                0
              );
              const minPriceUsd = Math.min(...product.variants.map((v) => v.priceUsd));
              const lowStock = totalStock > 0 && totalStock <= 40;

              return (
                <article
                  key={product.id}
                  className="group bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  {/* Uniform 4:3 Image Frame */}
                  <button
                    type="button"
                    onClick={() => handleOpenProduct(product)}
                    aria-label={`Inspect ${product.name}`}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900"
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      fallbackLabel={product.name}
                    />
                  </button>

                  {/* Consistent Card Metadata Order (Zero Pill Sandwiches) */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                        <span>
                          {product.category} <span aria-hidden="true">·</span> {product.origin}
                        </span>
                        <span className="font-mono tabular-nums">{product.purityPercent}% pure</span>
                      </div>

                      <h3 className="mt-2 text-base font-semibold text-slate-900 leading-snug">
                        <button
                          type="button"
                          onClick={() => handleOpenProduct(product)}
                          className="text-left hover:text-amber-800 transition-colors cursor-pointer"
                        >
                          {product.name}
                        </button>
                      </h3>

                      <p className="mt-1.5 text-sm text-zinc-600 line-clamp-2 leading-relaxed">
                        {product.subtitle}
                      </p>

                      {/* Design Variant Swatch Strip */}
                      <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                        <div className="flex items-center gap-1.5">
                          {product.variants.slice(0, 4).map((v) => (
                            <span
                              key={v.id}
                              title={v.designName}
                              className="w-3.5 h-3.5 rounded-full border border-zinc-300 shrink-0"
                              style={{ backgroundColor: v.colorHex }}
                            />
                          ))}
                          <span className="ml-1">
                            {product.variants.length}{' '}
                            {product.variants.length === 1 ? 'design' : 'designs'}
                          </span>
                        </div>
                        <span
                          className={`font-mono tabular-nums ${
                            totalStock === 0
                              ? 'text-red-700'
                              : lowStock
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {totalStock === 0
                            ? 'Out of stock'
                            : lowStock
                              ? `${totalStock} left`
                              : `${totalStock} in stock`}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] text-zinc-500">From</p>
                        <p className="text-base font-semibold text-slate-900 font-mono tabular-nums">
                          {formatMoney(minPriceUsd, currency)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenProduct(product)}
                          className="px-3 py-2 text-xs font-medium text-slate-700 border border-zinc-200 rounded-md hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Select Design
                        </button>
                        {primaryVariant && (
                          <button
                            type="button"
                            disabled={getVariantTotalStock(primaryVariant) <= 0}
                            onClick={() => addToCart(product.id, primaryVariant.id, 1)}
                            aria-label={`Quick add ${product.name} (${primaryVariant.designName}) to bag`}
                            className="px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Quick Add
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Certified Batch Craftsmanship & Cross-Border Logistics Proof */}
      <section className="border-t border-zinc-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-amber-800 mb-2">
              Quality Assurance &amp; Automated Supply Chain
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 text-balance">
              Built like enterprise hardware fulfillment, crafted for natural wax.
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-zinc-200">
            <div>
              <ShieldCheck className="w-5 h-5 text-slate-900 mb-3" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                01. 14-Point Batch Certification
              </h3>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Every incoming refinery lot is tested for particulate purity, melting curve
                tolerance (±0.5°C), and fracture cleanliness before entering our WMS catalog.
              </p>
            </div>
            <div>
              <ThermometerSnowflake className="w-5 h-5 text-slate-900 mb-3" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                02. Thermal Cross-Border Routing
              </h3>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Orders automatically route to the nearest cold-chain hub (Newark, Rotterdam,
                Bengaluru, or Osaka) with localized duties, VAT, and phase-change liners calculated
                at checkout.
              </p>
            </div>
            <div>
              <Truck className="w-5 h-5 text-slate-900 mb-3" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                03. Automated Customer Milestones
              </h3>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Real-time notifications trigger at Quality Check, Thermal Packing, Customs
                Clearance, and Courier Dispatch so studio buyers never chase shipment updates.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-zinc-200 bg-[#FAFAFA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-semibold text-slate-900">CeraVault</span>
            <span aria-hidden="true">·</span>
            <span>Certified Wax Fragment Commerce &amp; Global WMS Logistics</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('collections')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Collections
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => onNavigate('operations')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Operations Console
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
