import { ArrowRight, BellRing, BarChart3 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { SHIPPING_REGIONS, formatMoney } from '../../utils/commerceEngine';

export function OrdersNotificationsPanel() {
  const {
    orders,
    notifications,
    notificationRules,
    products,
    engagement,
    currency,
    advanceOrderStatus,
    toggleNotificationRule,
  } = useStore();

  const funnelStages = [
    { label: 'Storefront Sessions', value: engagement.storefrontSessions },
    { label: 'Wax Product Views', value: engagement.productViews },
    { label: 'Design Variant Switches', value: engagement.variantSwitches },
    { label: 'Added to Shopping Bag', value: engagement.cartAdditions },
    { label: 'Cross-Border Checkouts Started', value: engagement.checkoutStarts },
    { label: 'Completed Orders', value: engagement.completedOrders },
  ];

  const maxFunnel = Math.max(1, ...funnelStages.map((f) => f.value));

  return (
    <div className="space-y-8">
      {/* Section 1: Active Cross-Border Order Fulfillment Queue */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Order Fulfillment &amp; Automated Status Dispatch ({orders.length})
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Advancing an order automatically dispatches customer email/SMS notifications per active
            automation rules below.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-zinc-500">
                <th className="py-3 px-4">Order &amp; Tracking</th>
                <th className="py-3 px-4">Customer &amp; Destination</th>
                <th className="py-3 px-4 text-right">Items</th>
                <th className="py-3 px-4 text-right">Landed Total</th>
                <th className="py-3 px-4">Current Stage</th>
                <th className="py-3 px-4 text-right">Fulfillment Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-zinc-50/70">
                  <td className="py-3.5 px-4">
                    <p className="font-mono font-semibold text-slate-900">{order.id}</p>
                    <p className="font-mono text-zinc-500">{order.trackingNumber}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-slate-900">{order.customerName}</p>
                    <p className="text-zinc-500">
                      {order.customerEmail} · {SHIPPING_REGIONS[order.regionCode].name}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                    {order.items.reduce((s, li) => s + li.quantity, 0)} u
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatMoney(order.totalUsd, currency)}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`font-medium ${
                        order.status === 'Delivered'
                          ? 'text-emerald-700'
                          : 'text-amber-800'
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {order.status === 'Delivered' ? (
                      <span className="text-zinc-400">Completed</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => advanceOrderStatus(order.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        Advance &amp; Notify
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Automated Customer Notification Rules & Dispatched Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <BellRing className="w-4 h-4 text-slate-900" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              Automated Notification Rules
            </h3>
          </div>
          <div className="divide-y divide-zinc-100 text-xs">
            {notificationRules.map((rule) => (
              <div key={rule.id} className="py-3 flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">
                    On {rule.triggerStatus} <span className="text-zinc-400">·</span>{' '}
                    <span className="text-zinc-500 font-normal">{rule.channel}</span>
                  </p>
                  <p className="text-zinc-500 mt-0.5">{rule.templateSummary}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={`Toggle automated notification for ${rule.triggerStatus}`}
                  onClick={() => toggleNotificationRule(rule.id)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium shrink-0 cursor-pointer ${
                    rule.enabled
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-500'
                  }`}
                >
                  {rule.enabled ? 'Active' : 'Paused'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Dispatched Customer Notifications ({notifications.length})
          </h3>
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-md bg-[#FAFAFA] border border-zinc-200 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span className="font-medium text-slate-900">
                    <span className="font-mono">{n.orderId}</span> · {n.customerName} ({n.status})
                  </span>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {n.channel} · {n.sentAt}
                  </span>
                </div>
                <p className="text-zinc-600 leading-relaxed">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 3: User Engagement Tracking Analytics */}
      <div className="bg-white border border-zinc-200 rounded-lg p-6 space-y-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-slate-900" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Intuitive User Engagement &amp; Storefront Conversion Analytics
            </h3>
            <p className="text-xs text-zinc-500">
              Tracks real-time product views, multi-design switches, cart additions, and completed
              cross-border checkouts.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
          <div className="lg:col-span-6 space-y-3">
            {funnelStages.map((stage) => {
              const pct = Math.round((stage.value / maxFunnel) * 100);
              return (
                <div key={stage.label} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-800 font-medium">{stage.label}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {stage.value.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 bg-zinc-100 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-amber-700 rounded-sm transition-all duration-300"
                      style={{ width: `${Math.max(3, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-6">
            <h4 className="text-xs font-semibold text-slate-900 mb-3">
              Engagement by Wax Fragment Line
            </h4>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 px-2 text-right">Views</th>
                  <th className="py-2 px-2 text-right">Bag Adds</th>
                  <th className="py-2 pl-2 text-right">Add Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {products.map((p) => {
                  const rate =
                    p.viewsCount > 0 ? ((p.addToCartCount / p.viewsCount) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 font-medium text-slate-900 truncate max-w-[200px]">
                        {p.name}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-600">
                        {p.viewsCount.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-600">
                        {p.addToCartCount.toLocaleString()}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums font-medium text-slate-900">
                        {rate}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
