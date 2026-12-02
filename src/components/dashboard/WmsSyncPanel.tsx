import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export function WmsSyncPanel() {
  const {
    warehouses,
    products,
    wmsLogs,
    syncAllWarehouses,
    toggleWarehouseAutoSync,
    resolveWarehouseDiscrepancy,
    transferWarehouseStock,
  } = useStore();

  const allSkus = useMemo(
    () =>
      products.flatMap((p) =>
        p.variants.map((v) => ({
          productId: p.id,
          productName: p.name,
          variantId: v.id,
          designName: v.designName,
          sku: v.sku,
          stockByWarehouse: v.stockByWarehouse,
        }))
      ),
    [products]
  );

  const [selectedSkuKey, setSelectedSkuKey] = useState(
    allSkus[0] ? `${allSkus[0].productId}::${allSkus[0].variantId}` : ''
  );
  const [fromHub, setFromHub] = useState(warehouses[1]?.id ?? 'wh-eu-rotterdam');
  const [toHub, setToHub] = useState(warehouses[0]?.id ?? 'wh-us-east');
  const [transferQty, setTransferQty] = useState('10');
  const [transferError, setTransferError] = useState<string | null>(null);

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const [productId, variantId] = selectedSkuKey.split('::');
    const qty = Number(transferQty);
    if (!productId || !variantId) {
      setTransferError('Select a wax fragment SKU to transfer.');
      return;
    }
    if (fromHub === toHub) {
      setTransferError('Source and destination warehouses must be different.');
      return;
    }
    if (Number.isNaN(qty) || qty <= 0) {
      setTransferError('Enter a valid positive transfer quantity.');
      return;
    }
    const ok = transferWarehouseStock({
      productId,
      variantId,
      fromWarehouseId: fromHub,
      toWarehouseId: toHub,
      quantity: qty,
    });
    if (!ok) {
      setTransferError('Insufficient stock at the selected source warehouse for this SKU.');
    } else {
      setTransferError(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Connected Warehouse Management Systems ({warehouses.length} Hubs)
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Real-time stock synchronization with cold-chain temperature monitoring across global
            warehouses.
          </p>
        </div>

        <button
          type="button"
          onClick={syncAllWarehouses}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Sync All Warehouses
        </button>
      </div>

      {/* WMS Hub Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {warehouses.map((wh) => {
          const totalUnits = allSkus.reduce(
            (sum, item) => sum + (item.stockByWarehouse[wh.id] ?? 0),
            0
          );
          const utilization = Math.min(100, Math.round((totalUnits / wh.capacityUnits) * 100));

          return (
            <div
              key={wh.id}
              className="bg-white border border-zinc-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{wh.name}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {wh.city} · <span className="font-mono">{wh.wmsProvider}</span>
                  </p>
                </div>
                <span
                  className={`text-xs font-medium ${
                    wh.syncStatus === 'Discrepancy' ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {wh.syncStatus === 'Discrepancy'
                    ? `${wh.pendingDiscrepancies} Discrepancies`
                    : 'Synced'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs pt-3 border-t border-zinc-100">
                <div>
                  <span className="text-zinc-500 block">Stored Units</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {totalUnits.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Vault Temp</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {wh.coldChainTempC}°C
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Capacity</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {utilization}%
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-3 text-xs">
                <span className="font-mono text-zinc-500">Last sync: {wh.lastSyncedAt}</span>
                <div className="flex items-center gap-2">
                  {wh.syncStatus === 'Discrepancy' && (
                    <button
                      type="button"
                      onClick={() => resolveWarehouseDiscrepancy(wh.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-amber-700 rounded hover:bg-amber-800 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Reconcile
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={wh.autoSyncEnabled}
                    aria-label={`Toggle auto-sync for ${wh.name}`}
                    onClick={() => toggleWarehouseAutoSync(wh.id)}
                    className={`px-2.5 py-1 rounded border font-medium cursor-pointer ${
                      wh.autoSyncEnabled
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-600'
                    }`}
                  >
                    Auto-Sync: {wh.autoSyncEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inter-Warehouse Stock Rebalancing Form */}
      <div className="bg-white border border-zinc-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <ArrowLeftRight className="w-4 h-4 text-slate-900" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">
            Inter-Warehouse Stock Transfer (Real-Time WMS Adjustment)
          </h3>
        </div>

        {transferError && (
          <p role="alert" className="mb-3 text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded">
            {transferError}
          </p>
        )}

        <form onSubmit={handleTransfer} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          <div className="lg:col-span-2">
            <label htmlFor="wms-sku" className="block text-zinc-600 mb-1">
              Wax Fragment SKU
            </label>
            <select
              id="wms-sku"
              value={selectedSkuKey}
              onChange={(e) => setSelectedSkuKey(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-zinc-200 rounded text-slate-900"
            >
              {allSkus.map((item) => (
                <option
                  key={`${item.productId}::${item.variantId}`}
                  value={`${item.productId}::${item.variantId}`}
                >
                  {item.sku} — {item.designName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="wms-from" className="block text-zinc-600 mb-1">
              From Hub
            </label>
            <select
              id="wms-from"
              value={fromHub}
              onChange={(e) => setFromHub(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-zinc-200 rounded text-slate-900"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.city.split(',')[0]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="wms-to" className="block text-zinc-600 mb-1">
              To Hub
            </label>
            <select
              id="wms-to"
              value={toHub}
              onChange={(e) => setToHub(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-zinc-200 rounded text-slate-900"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.city.split(',')[0]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div className="w-20">
              <label htmlFor="wms-qty" className="block text-zinc-600 mb-1">
                Qty
              </label>
              <input
                id="wms-qty"
                type="number"
                min="1"
                value={transferQty}
                onChange={(e) => setTransferQty(e.target.value)}
                className="w-full px-2.5 py-2 border border-zinc-200 rounded font-mono text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="flex-1 py-2 px-3 font-medium text-white bg-slate-900 rounded hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              Transfer
            </button>
          </div>
        </form>
      </div>

      {/* Live Multi-Hub Stock Allocation Matrix */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Live Multi-Hub SKU Stock Matrix
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-zinc-500">
                <th className="py-2.5 px-4">SKU &amp; Design</th>
                {warehouses.map((w) => (
                  <th key={w.id} className="py-2.5 px-4 text-right">
                    {w.city.split(',')[0]}
                  </th>
                ))}
                <th className="py-2.5 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {allSkus.map((item) => {
                const total = warehouses.reduce(
                  (s, w) => s + (item.stockByWarehouse[w.id] ?? 0),
                  0
                );
                return (
                  <tr key={item.variantId} className="hover:bg-zinc-50/70">
                    <td className="py-2.5 px-4">
                      <span className="font-mono text-slate-900 font-medium">{item.sku}</span>
                      <span className="text-zinc-500 ml-2">{item.designName}</span>
                    </td>
                    {warehouses.map((w) => (
                      <td
                        key={w.id}
                        className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-700"
                      >
                        {item.stockByWarehouse[w.id] ?? 0}
                      </td>
                    ))}
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* WMS Sync Audit Log */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Real-Time WMS Synchronization Log
          </h3>
        </div>
        <div className="divide-y divide-zinc-200 text-xs">
          {wmsLogs.map((log) => (
            <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-medium text-slate-900">
                  {log.eventType} · {log.warehouseName}{' '}
                  <span className="font-mono text-zinc-500 font-normal">({log.wmsProvider})</span>
                </p>
                <p className="text-zinc-600 mt-0.5">{log.summary}</p>
              </div>
              <div className="text-right shrink-0 font-mono tabular-nums">
                {log.deltaUnits !== 0 && (
                  <span
                    className={`mr-3 font-medium ${
                      log.deltaUnits > 0 ? 'text-emerald-700' : 'text-amber-800'
                    }`}
                  >
                    {log.deltaUnits > 0 ? `+${log.deltaUnits}` : log.deltaUnits} u
                  </span>
                )}
                <span className="text-zinc-400">{log.timestamp}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
