import { useState } from 'react';
import {
  Bell,
  Boxes,
  Factory,
  Globe,
  LayoutDashboard,
  RotateCcw,
  TrendingUp,
  Warehouse,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { CurrencyCode } from '../../types/commerce';
import { CURRENCIES } from '../../utils/commerceEngine';
import { CatalogManagerPanel } from './CatalogManagerPanel';
import { OrdersNotificationsPanel } from './OrdersNotificationsPanel';
import { OverviewPanel } from './OverviewPanel';
import { ReplenishmentPanel } from './ReplenishmentPanel';
import { SuppliersPanel } from './SuppliersPanel';
import { WmsSyncPanel } from './WmsSyncPanel';

export type DashboardTab =
  | 'overview'
  | 'catalog'
  | 'replenishment'
  | 'suppliers'
  | 'wms'
  | 'orders';

const TAB_CONFIG: { id: DashboardTab; label: string; breadcrumb: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Stock Analytics', breadcrumb: 'Overview & Analytics', icon: LayoutDashboard },
  { id: 'catalog', label: 'Catalog & Designs', breadcrumb: 'Wax Fragments & Multi-Design Manager', icon: Boxes },
  { id: 'replenishment', label: 'Replenishment', breadcrumb: 'Predictive Supply Chain & POs', icon: TrendingUp },
  { id: 'suppliers', label: 'Suppliers', breadcrumb: 'Supplier Performance Scorecard', icon: Factory },
  { id: 'wms', label: 'WMS Sync', breadcrumb: 'Warehouse Real-Time Sync', icon: Warehouse },
  { id: 'orders', label: 'Orders & Alerts', breadcrumb: 'Fulfillment, Notifications & Engagement', icon: Bell },
];

export function OperationsDashboard() {
  const { currency, setCurrency, resetDemoData } = useStore();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  const currentTabMeta = TAB_CONFIG.find((t) => t.id === activeTab) ?? TAB_CONFIG[0];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAFAFA] flex flex-col lg:flex-row">
      {/* Left Sidebar Navigation (240px on desktop) */}
      <aside
        aria-label="Operations console navigation"
        className="w-full lg:w-60 bg-white border-b lg:border-b-0 lg:border-r border-zinc-200 shrink-0"
      >
        <div className="p-4 lg:p-5 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible">
          {TAB_CONFIG.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Dashboard Viewport */}
      <main className="flex-1 min-w-0">
        {/* Contextual Workspace Header */}
        <div className="bg-white border-b border-zinc-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-zinc-500">
              Operations <span className="mx-1.5" aria-hidden="true">/</span>{' '}
              <span className="text-slate-900 font-medium">{currentTabMeta.breadcrumb}</span>
            </p>
            <h1 className="font-display text-xl font-medium text-slate-900 mt-0.5">
              {currentTabMeta.breadcrumb}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 bg-[#FAFAFA] border border-zinc-200 rounded-md px-2.5 py-1.5 text-xs text-zinc-600">
              <Globe className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
              <span className="sr-only">Dashboard reporting currency</span>
              <select
                aria-label="Dashboard reporting currency"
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

            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Data
            </button>
          </div>
        </div>

        {/* Active Module Content */}
        <div className="p-6 max-w-[1280px]">
          {activeTab === 'overview' && <OverviewPanel onSelectTab={setActiveTab} />}
          {activeTab === 'catalog' && <CatalogManagerPanel />}
          {activeTab === 'replenishment' && <ReplenishmentPanel />}
          {activeTab === 'suppliers' && <SuppliersPanel />}
          {activeTab === 'wms' && <WmsSyncPanel />}
          {activeTab === 'orders' && <OrdersNotificationsPanel />}
        </div>
      </main>
    </div>
  );
}
