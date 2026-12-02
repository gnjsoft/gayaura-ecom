import { useState } from 'react';
import { X } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { OperationsDashboard } from './components/dashboard/OperationsDashboard';
import { CartDrawer } from './components/storefront/CartDrawer';
import { Header, type AppSection } from './components/storefront/Header';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { StorefrontView } from './components/storefront/StorefrontView';
import { TrackOrderView } from './components/storefront/TrackOrderView';
import type { WaxProduct } from './types/commerce';

function CeraVaultShell() {
  const { products, toastMessage, clearToast } = useStore();
  const [activeSection, setActiveSection] = useState<AppSection>('shop');
  const [cartOpen, setCartOpen] = useState(false);
  const [inspectedProductId, setInspectedProductId] = useState<string | null>(null);
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null);

  const inspectedProduct: WaxProduct | null =
    inspectedProductId ? products.find((p) => p.id === inspectedProductId) ?? null : null;

  const handleViewOrderTrack = (orderId: string) => {
    setTrackedOrderId(orderId);
    setActiveSection('track');
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111827]">
      <Header
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onOpenCart={() => setCartOpen(true)}
      />

      {(activeSection === 'shop' || activeSection === 'collections') && (
        <StorefrontView
          mode={activeSection}
          onInspectProduct={(p) => setInspectedProductId(p.id)}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'track' && <TrackOrderView initialOrderId={trackedOrderId} />}

      {activeSection === 'operations' && <OperationsDashboard />}

      <ProductDetailModal
        product={inspectedProduct}
        onClose={() => setInspectedProductId(null)}
        onOpenCart={() => setCartOpen(true)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onViewOrderTrack={handleViewOrderTrack}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg flex items-center gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Dismiss message"
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <CeraVaultShell />
    </StoreProvider>
  );
}
