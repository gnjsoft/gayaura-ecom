import { useMemo, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { calculateReplenishmentForecast, formatMoney } from '../../utils/commerceEngine';

export function ReplenishmentPanel() {
  const {
    products,
    suppliers,
    warehouses,
    purchaseOrders,
    currency,
    toggleVariantAutoReplenish,
    createPurchaseOrder,
    advancePurchaseOrder,
  } = useStore();

  const [riskFilter, setRiskFilter] = useState<'all' | 'action_needed'>('all');

  const forecasts = useMemo(() => {
    const rows = products.flatMap((product) =>
      product.variants.map((variant) => {
        const forecast = calculateReplenishmentForecast(variant);
        const supplier = suppliers.find((s) => s.id === variant.supplierId);
        // Find warehouse with lowest stock for replenishment destination
        const lowestHub = warehouses.reduce((lowest, wh) => {
          const cur = variant.stockByWarehouse[wh.id] ?? 0;
          const minVal = variant.stockByWarehouse[lowest.id] ?? 0;
          return cur < minVal ? wh : lowest;
        }, warehouses[0]);

        return {
          productId: product.id,
          productName: product.name,
          variant,
          forecast,
          supplierName: supplier?.name ?? 'Assigned Refinery',
          recommendedHub: lowestHub,
        };
      })
    );

    const riskRank = { critical: 0, warning: 1, optimal: 2 };
    return rows.sort((a, b) => {
      const rDiff = riskRank[a.forecast.riskLevel] - riskRank[b.forecast.riskLevel];
      if (rDiff !== 0) return rDiff;
      return a.forecast.daysOfSupply - b.forecast.daysOfSupply;
    });
  }, [products, suppliers, warehouses]);

  const visibleRows =
    riskFilter === 'action_needed'
      ? forecasts.filter((r) => r.forecast.riskLevel !== 'optimal')
      : forecasts;

  const autoEligibleCount = forecasts.filter(
    (r) => r.variant.autoReplenish && r.forecast.riskLevel !== 'optimal' && r.forecast.recommendedOrderQty > 0
  ).length;

  const handleRunAutoReplenishSweep = () => {
    for (const row of forecasts) {
      if (
        row.variant.autoReplenish &&
        row.forecast.riskLevel !== 'optimal' &&
        row.forecast.recommendedOrderQty > 0
      ) {
        createPurchaseOrder({
          productId: row.productId,
          variantId: row.variant.id,
          quantity: row.forecast.recommendedOrderQty,
          destinationWarehouseId: row.recommendedHub.id,
          automated: true,
        });
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setRiskFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              riskFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-zinc-600'
            }`}
          >
            All SKUs ({forecasts.length})
          </button>
          <button
            type="button"
            onClick={() => setRiskFilter('action_needed')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              riskFilter === 'action_needed' ? 'bg-white text-slate-900 shadow-xs' : 'text-zinc-600'
            }`}
          >
            Reorder Needed ({forecasts.filter((r) => r.forecast.riskLevel !== 'optimal').length})
          </button>
        </div>

        <button
          type="button"
          disabled={autoEligibleCount === 0}
          onClick={handleRunAutoReplenishSweep}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Run Auto-Replenish Sweep ({autoEligibleCount})
        </button>
      </div>

      {/* Predictive Forecast Table */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Predictive Demand &amp; Reorder Point Forecast
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Calculated from live warehouse stock, daily burn velocity, supplier lead time, and 45%
            safety stock buffer.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-zinc-500">
                <th className="py-3 px-4">Wax Design &amp; SKU</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4 text-right">Burn / Day</th>
                <th className="py-3 px-4 text-right">Days Cover</th>
                <th className="py-3 px-4 text-right">Reorder Pt</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Auto-PO</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {visibleRows.map((row) => (
                <tr key={row.variant.id} className="hover:bg-zinc-50/70">
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">{row.variant.designName}</p>
                    <p className="text-zinc-500 font-mono">
                      {row.variant.sku} · {row.supplierName}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                    {row.forecast.totalStock} u
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600">
                    {row.forecast.dailyDemandRate.toFixed(1)}/d
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {row.forecast.daysOfSupply}d
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600">
                    {row.forecast.reorderPoint} u
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-medium ${
                        row.forecast.riskLevel === 'critical'
                          ? 'text-red-700'
                          : row.forecast.riskLevel === 'warning'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {row.forecast.riskLevel === 'critical'
                        ? 'Critical — Stockout Risk'
                        : row.forecast.riskLevel === 'warning'
                          ? 'Warning — Below ROP'
                          : 'Optimal'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={row.variant.autoReplenish}
                      aria-label={`Toggle auto-replenish for ${row.variant.designName}`}
                      onClick={() => toggleVariantAutoReplenish(row.productId, row.variant.id)}
                      className={`inline-flex items-center px-2 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                        row.variant.autoReplenish
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-500'
                      }`}
                    >
                      {row.variant.autoReplenish ? 'On' : 'Off'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        createPurchaseOrder({
                          productId: row.productId,
                          variantId: row.variant.id,
                          quantity: Math.max(50, row.forecast.recommendedOrderQty),
                          destinationWarehouseId: row.recommendedHub.id,
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-900 border border-zinc-300 rounded hover:bg-zinc-100 whitespace-nowrap cursor-pointer"
                    >
                      Create PO (+{Math.max(50, row.forecast.recommendedOrderQty)})
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Purchase Orders Queue */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Automated Supply Chain Purchase Orders ({purchaseOrders.length})
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Receiving a purchase order automatically updates warehouse WMS stock and clears
            stockout alerts.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-zinc-500">
                <th className="py-3 px-4">PO # &amp; Mode</th>
                <th className="py-3 px-4">Supplier &amp; SKU</th>
                <th className="py-3 px-4">Destination Hub</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">PO Cost</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4 text-right">Advance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {purchaseOrders.map((po) => {
                const hub = warehouses.find((w) => w.id === po.destinationWarehouseId);
                return (
                  <tr key={po.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-slate-900">{po.id}</p>
                      <p className="text-zinc-500">
                        {po.automated ? 'Automated Rule' : 'Manual Order'} · ETA {po.expectedArrival}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{po.supplierName}</p>
                      <p className="text-zinc-500 font-mono">
                        {po.sku} · {po.designName}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-zinc-700">{hub?.name ?? po.destinationWarehouseId}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      +{po.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatMoney(po.totalCostUsd, currency)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          po.status === 'Received'
                            ? 'text-emerald-700'
                            : po.status === 'In Transit'
                              ? 'text-amber-800'
                              : 'text-slate-800'
                        }`}
                      >
                        {po.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {po.status === 'Received' ? (
                        <span className="text-zinc-400">Stocked</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => advancePurchaseOrder(po.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          {po.status === 'In Transit' ? 'Receive Shipment' : 'Advance Stage'}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
