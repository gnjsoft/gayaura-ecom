import { useMemo, useState } from 'react';
import { Bell, CheckCircle2, PackageCheck, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { OrderStatus } from '../../types/commerce';
import { SHIPPING_REGIONS, formatMoney } from '../../utils/commerceEngine';

const STEPS: OrderStatus[] = [
  'Confirmed',
  'Quality Checked',
  'Thermal Packed',
  'Customs Cleared',
  'In Transit',
  'Delivered',
];

interface TrackOrderViewProps {
  initialOrderId?: string | null;
}

export function TrackOrderView({ initialOrderId }: TrackOrderViewProps) {
  const { orders, notifications, warehouses, currency } = useStore();
  const [query, setQuery] = useState(initialOrderId ?? '');
  const [selectedId, setSelectedId] = useState<string>(initialOrderId || orders[0]?.id || '');

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.trackingNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
    );
  }, [orders, query]);

  const activeOrder =
    filteredOrders.find((o) => o.id === selectedId) ?? filteredOrders[0] ?? null;

  const orderNotifications = useMemo(
    () =>
      activeOrder
        ? notifications.filter((n) => n.orderId === activeOrder.id)
        : [],
    [activeOrder, notifications]
  );

  const currentStepIdx = activeOrder ? STEPS.indexOf(activeOrder.status) : 0;

  return (
    <main className="min-h-screen bg-[#FAFAFA] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-zinc-200">
          <div>
            <p className="text-xs font-medium text-amber-800 mb-2">
              Real-Time Cross-Border Fulfillment
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-slate-900">
              Track Order &amp; Automated Status Alerts
            </h1>
          </div>

          <div className="relative w-full md:w-80">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by Order ID or Tracking #..."
              aria-label="Search orders by ID or tracking number"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Order Selector List */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-xs font-semibold text-zinc-500">Recent Shipments ({filteredOrders.length})</h2>
            {filteredOrders.length === 0 ? (
              <div className="p-6 bg-white border border-zinc-200 rounded-xl text-sm text-zinc-500">
                No orders match "{query}".
              </div>
            ) : (
              filteredOrders.map((order) => {
                const isSelected = activeOrder?.id === order.id;
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => setSelectedId(order.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white border-slate-900'
                        : 'bg-white border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-900">{order.id}</span>
                      <span className="font-medium text-amber-800">{order.status}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900">{order.customerName}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {SHIPPING_REGIONS[order.regionCode].name} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatMoney(order.totalUsd, currency)}
                      </span>
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Fulfillment Timeline & Automated Notification Feed */}
          <div className="lg:col-span-8">
            {activeOrder ? (
              <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-8">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-zinc-200">
                  <div>
                    <p className="text-xs font-mono text-zinc-500">
                      Tracking: {activeOrder.trackingNumber}
                    </p>
                    <h2 className="font-display text-2xl font-medium text-slate-900 mt-1">
                      Order {activeOrder.id} — {activeOrder.status}
                    </h2>
                    <p className="text-xs text-zinc-500 mt-1">
                      Hub:{' '}
                      {warehouses.find((w) => w.id === activeOrder.warehouseId)?.name ??
                        activeOrder.warehouseId}{' '}
                      · Est. Delivery {activeOrder.estimatedDelivery}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-500">Landed Total</p>
                    <p className="text-xl font-semibold font-mono tabular-nums text-slate-900">
                      {formatMoney(activeOrder.totalUsd, currency)}
                    </p>
                  </div>
                </div>

                {/* 6-Stage Progress Timeline */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-4">Fulfillment Milestones</h3>
                  <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {STEPS.map((stepName, index) => {
                      const done = index <= currentStepIdx;
                      return (
                        <li
                          key={stepName}
                          className={`p-3 rounded-lg border text-xs ${
                            done
                              ? 'border-slate-900 bg-zinc-50 text-slate-900'
                              : 'border-zinc-200 bg-white text-zinc-400'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-mono text-[11px]">0{index + 1}</span>
                            {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                          </div>
                          <span className="font-medium leading-tight block">{stepName}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* Items Ordered */}
                <div className="pt-6 border-t border-zinc-200">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-3">
                    <PackageCheck className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                    <span>Manifest Items</span>
                  </div>
                  <div className="divide-y divide-zinc-100 text-sm">
                    {activeOrder.items.map((item) => (
                      <div key={item.sku} className="py-2.5 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-medium text-slate-900">{item.productName}</p>
                          <p className="text-xs text-zinc-500">
                            {item.designName} · <span className="font-mono">{item.sku}</span>
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums text-xs">
                          <p className="text-slate-900 font-medium">
                            {item.quantity} × {formatMoney(item.unitPriceUsd, currency)}
                          </p>
                          <p className="text-zinc-500">{item.weightGrams * item.quantity}g</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Automated Customer Notifications Sent */}
                <div className="pt-6 border-t border-zinc-200">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-3">
                    <Bell className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                    <span>Automated Customer Notifications Sent ({orderNotifications.length})</span>
                  </div>
                  {orderNotifications.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      No automated alerts dispatched yet for this shipment.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {orderNotifications.map((notif) => (
                        <div
                          key={notif.id}
                          className="p-3.5 rounded-lg bg-[#FAFAFA] border border-zinc-200 text-xs"
                        >
                          <div className="flex items-center justify-between text-zinc-500 mb-1">
                            <span className="font-medium text-slate-900">
                              {notif.status} · {notif.channel}
                            </span>
                            <span className="font-mono tabular-nums">{notif.sentAt}</span>
                          </div>
                          <p className="text-zinc-700 leading-relaxed">{notif.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-12 bg-white border border-zinc-200 rounded-xl text-center text-sm text-zinc-500">
                Select an order to inspect live fulfillment milestones and automated notifications.
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
