import { useMemo } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  calculateReplenishmentForecast,
  formatMoney,
  getVariantTotalStock,
} from '../../utils/commerceEngine';
import type { DashboardTab } from './OperationsDashboard';

interface OverviewPanelProps {
  onSelectTab: (tab: DashboardTab) => void;
}

export function OverviewPanel({ onSelectTab }: OverviewPanelProps) {
  const {
    products,
    warehouses,
    orders,
    engagement,
    currency,
    syncAllWarehouses,
  } = useStore();

  const inventorySummary = useMemo(() => {
    let totalUnits = 0;
    let totalValueUsd = 0;
    let criticalCount = 0;
    let warningCount = 0;
    const categoryTotals: Record<string, number> = {};
    const atRiskSkus: {
      productName: string;
      designName: string;
      sku: string;
      totalStock: number;
      daysOfSupply: number;
      recommendedOrderQty: number;
      riskLevel: 'critical' | 'warning';
    }[] = [];

    for (const product of products) {
      let prodUnits = 0;
      for (const variant of product.variants) {
        const forecast = calculateReplenishmentForecast(variant);
        totalUnits += forecast.totalStock;
        prodUnits += forecast.totalStock;
        totalValueUsd += forecast.totalStock * variant.priceUsd;

        if (forecast.riskLevel === 'critical') {
          criticalCount += 1;
          atRiskSkus.push({
            productName: product.name,
            designName: variant.designName,
            sku: variant.sku,
            totalStock: forecast.totalStock,
            daysOfSupply: forecast.daysOfSupply,
            recommendedOrderQty: forecast.recommendedOrderQty,
            riskLevel: 'critical',
          });
        } else if (forecast.riskLevel === 'warning') {
          warningCount += 1;
          atRiskSkus.push({
            productName: product.name,
            designName: variant.designName,
            sku: variant.sku,
            totalStock: forecast.totalStock,
            daysOfSupply: forecast.daysOfSupply,
            recommendedOrderQty: forecast.recommendedOrderQty,
            riskLevel: 'warning',
          });
        }
      }
      categoryTotals[product.category] = (categoryTotals[product.category] ?? 0) + prodUnits;
    }

    return {
      totalUnits,
      totalValueUsd,
      criticalCount,
      warningCount,
      categoryTotals: Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]),
      atRiskSkus: atRiskSkus.sort((a, b) => a.daysOfSupply - b.daysOfSupply),
    };
  }, [products]);

  const warehouseTotals = useMemo(() => {
    return warehouses.map((wh) => {
      const units = products.reduce(
        (sum, p) =>
          sum +
          p.variants.reduce((vSum, v) => vSum + (v.stockByWarehouse[wh.id] ?? 0), 0),
        0
      );
      return { ...wh, currentUnits: units };
    });
  }, [warehouses, products]);

  const maxCategoryUnits = Math.max(
    1,
    ...inventorySummary.categoryTotals.map(([, units]) => units)
  );

  const conversionRate =
    engagement.productViews > 0
      ? ((engagement.completedOrders / engagement.productViews) * 100).toFixed(1)
      : '0.0';

  const cartConversion =
    engagement.productViews > 0
      ? ((engagement.cartAdditions / engagement.productViews) * 100).toFixed(1)
      : '0.0';

  const totalOrderRevenueUsd = orders.reduce((s, o) => s + o.totalUsd, 0);

  return (
    <div className="space-y-8">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-zinc-200 rounded-lg p-5">
          <p className="text-xs text-zinc-500">Synchronized Wax Inventory</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {inventorySummary.totalUnits.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-zinc-500 font-mono tabular-nums">
            Retail Value: {formatMoney(inventorySummary.totalValueUsd, currency)}
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-lg p-5">
          <p className="text-xs text-zinc-500">Replenishment Risk Queue</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {inventorySummary.criticalCount + inventorySummary.warningCount} SKUs
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums">
            <span className="text-red-700 font-medium">
              {inventorySummary.criticalCount} critical
            </span>{' '}
            ·{' '}
            <span className="text-amber-700 font-medium">
              {inventorySummary.warningCount} warning
            </span>
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-lg p-5">
          <p className="text-xs text-zinc-500">Tracked Orders &amp; GMV</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {formatMoney(totalOrderRevenueUsd, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 font-mono tabular-nums">
            {orders.length} active cross-border shipments
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-lg p-5">
          <p className="text-xs text-zinc-500">User Engagement Funnel</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {conversionRate}% conv.
          </p>
          <p className="mt-1 text-xs text-zinc-500 font-mono tabular-nums">
            {engagement.productViews.toLocaleString()} views · {cartConversion}% add-to-bag
          </p>
        </div>
      </div>

      {/* Main Analytics Split: Stock by Category & Hub Distribution + Predictive Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Inventory & Hub Utilization */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Real-Time Stock by Wax Category
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Live aggregate units across {products.length} product lines
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('catalog')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:text-amber-800 cursor-pointer"
            >
              Manage Catalog
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3.5">
            {inventorySummary.categoryTotals.map(([category, units]) => {
              const pct = Math.round((units / maxCategoryUnits) * 100);
              return (
                <div key={category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{category}</span>
                    <span className="font-mono tabular-nums text-zinc-600">
                      {units.toLocaleString()} units
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-zinc-100 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-slate-900 rounded-sm transition-all duration-300"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Connected WMS Hubs Mini-Grid */}
          <div className="pt-5 border-t border-zinc-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-900">
                WMS Cold-Chain Hub Sync Status
              </h3>
              <button
                type="button"
                onClick={syncAllWarehouses}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync Now
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {warehouseTotals.map((wh) => (
                <div
                  key={wh.id}
                  className="p-3 bg-[#FAFAFA] border border-zinc-200 rounded-md flex items-center justify-between text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{wh.name}</p>
                    <p className="text-zinc-500">
                      {wh.wmsProvider} · {wh.coldChainTempC}°C
                    </p>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <p className="font-mono tabular-nums font-semibold text-slate-900">
                      {wh.currentUnits} u
                    </p>
                    <p
                      className={
                        wh.syncStatus === 'Discrepancy'
                          ? 'text-red-700 font-medium'
                          : 'text-emerald-700 font-medium'
                      }
                    >
                      {wh.syncStatus}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Predictive Replenishment Watchlist + Live Engagement Stream */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-zinc-200 rounded-lg p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Predictive Replenishment Alerts
                </h2>
                <p className="text-xs text-zinc-500">
                  SKUs approaching safety stock threshold
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('replenishment')}
                className="text-xs font-medium text-slate-900 hover:text-amber-800 cursor-pointer"
              >
                Open Engine
              </button>
            </div>

            {inventorySummary.atRiskSkus.length === 0 ? (
              <p className="text-xs text-emerald-700 py-4">
                All wax fragment designs are above safety stock targets.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {inventorySummary.atRiskSkus.slice(0, 5).map((item) => (
                  <div key={item.sku} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{item.designName}</p>
                      <p className="text-zinc-500 font-mono truncate">{item.sku}</p>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <p
                        className={
                          item.riskLevel === 'critical'
                            ? 'text-red-700 font-semibold'
                            : 'text-amber-700 font-semibold'
                        }
                      >
                        {item.daysOfSupply}d cover ({item.totalStock}u)
                      </p>
                      <p className="text-zinc-500">Order +{item.recommendedOrderQty}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live User Engagement Feed */}
          <div className="bg-white border border-zinc-200 rounded-lg p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Live User Engagement Stream
                </h2>
                <p className="text-xs text-zinc-500 font-mono tabular-nums">
                  {engagement.variantSwitches.toLocaleString()} design switches ·{' '}
                  {engagement.cartAdditions.toLocaleString()} bag adds
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('orders')}
                className="text-xs font-medium text-slate-900 hover:text-amber-800 cursor-pointer"
              >
                Full Funnel
              </button>
            </div>

            <div className="space-y-2.5">
              {engagement.recentEvents.slice(0, 5).map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-start justify-between gap-3 text-xs pb-2 border-b border-zinc-100 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{evt.action}: </span>
                    <span className="text-zinc-600">{evt.detail}</span>
                  </div>
                  <span className="font-mono tabular-nums text-zinc-400 shrink-0">
                    {evt.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
