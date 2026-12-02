import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ENGAGEMENT,
  INITIAL_NOTIFICATION_RULES,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SUPPLIERS,
  INITIAL_WAREHOUSES,
  INITIAL_WMS_LOGS,
} from '../data/seedData';
import type {
  CartItem,
  CurrencyCode,
  CustomerNotification,
  DesignVariant,
  EngagementMetrics,
  NotificationRule,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PurchaseOrder,
  PurchaseOrderStatus,
  ShippingMethodId,
  ShippingRegionCode,
  Supplier,
  WarehouseNode,
  WaxProduct,
  WmsSyncLogEntry,
} from '../types/commerce';
import {
  allocateStockFromWarehouses,
  calculateShippingQuote,
  getVariantTotalStock,
} from '../utils/commerceEngine';
import {
  mergeImportedCsvIntoCatalog,
  parseCatalogCsv,
} from '../utils/catalogCsv';

const STORAGE_KEY = 'ceravault_commerce_state_v1';

interface PersistedState {
  currency: CurrencyCode;
  regionCode: ShippingRegionCode;
  products: WaxProduct[];
  cart: CartItem[];
  orders: OrderRecord[];
  notifications: CustomerNotification[];
  notificationRules: NotificationRule[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  warehouses: WarehouseNode[];
  wmsLogs: WmsSyncLogEntry[];
  engagement: EngagementMetrics;
}

function getUtcStamp(): string {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const min = String(now.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min} UTC`;
}

function getShortTime(): string {
  const now = new Date();
  return `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')} UTC`;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.products) && parsed.products.length > 0 && Array.isArray(parsed.warehouses)) {
        return {
          currency: parsed.currency ?? 'USD',
          regionCode: parsed.regionCode ?? 'US',
          products: parsed.products,
          cart: parsed.cart ?? [],
          orders: parsed.orders ?? INITIAL_ORDERS,
          notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
          notificationRules: parsed.notificationRules ?? INITIAL_NOTIFICATION_RULES,
          suppliers: parsed.suppliers ?? INITIAL_SUPPLIERS,
          purchaseOrders: parsed.purchaseOrders ?? INITIAL_PURCHASE_ORDERS,
          warehouses: parsed.warehouses,
          wmsLogs: parsed.wmsLogs ?? INITIAL_WMS_LOGS,
          engagement: parsed.engagement ?? INITIAL_ENGAGEMENT,
        };
      }
    }
  } catch {
    // Fall back to deterministic seed state
  }
  return {
    currency: 'USD',
    regionCode: 'US',
    products: INITIAL_PRODUCTS,
    cart: [],
    orders: INITIAL_ORDERS,
    notifications: INITIAL_NOTIFICATIONS,
    notificationRules: INITIAL_NOTIFICATION_RULES,
    suppliers: INITIAL_SUPPLIERS,
    purchaseOrders: INITIAL_PURCHASE_ORDERS,
    warehouses: INITIAL_WAREHOUSES,
    wmsLogs: INITIAL_WMS_LOGS,
    engagement: INITIAL_ENGAGEMENT,
  };
}

interface CheckoutPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  regionCode: ShippingRegionCode;
  shippingMethod: ShippingMethodId;
}

interface StoreContextValue {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  regionCode: ShippingRegionCode;
  setRegionCode: (code: ShippingRegionCode) => void;
  products: WaxProduct[];
  cart: CartItem[];
  orders: OrderRecord[];
  notifications: CustomerNotification[];
  notificationRules: NotificationRule[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  warehouses: WarehouseNode[];
  wmsLogs: WmsSyncLogEntry[];
  engagement: EngagementMetrics;
  toastMessage: string | null;
  clearToast: () => void;
  // Storefront actions
  addToCart: (productId: string, variantId: string, quantity?: number) => void;
  updateCartQty: (productId: string, variantId: string, quantity: number) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  placeOrder: (payload: CheckoutPayload) => OrderRecord | null;
  trackProductView: (productId: string) => void;
  trackVariantSwitch: (productName: string, designName: string) => void;
  trackCheckoutStart: () => void;
  // Catalog & multi-design management
  addProduct: (product: Omit<WaxProduct, 'id' | 'viewsCount' | 'addToCartCount'>) => void;
  deleteProduct: (productId: string) => void;
  addDesignVariant: (productId: string, variant: Omit<DesignVariant, 'id'>) => void;
  removeDesignVariant: (productId: string, variantId: string) => void;
  adjustVariantStock: (productId: string, variantId: string, warehouseId: string, delta: number) => void;
  toggleVariantAutoReplenish: (productId: string, variantId: string) => void;
  importCatalogFromCsv: (csvText: string) => { ok: boolean; summary: string; errors: string[] };
  notifyToast: (message: string) => void;
  // Supply chain & POs
  createPurchaseOrder: (params: {
    productId: string;
    variantId: string;
    quantity: number;
    destinationWarehouseId: string;
    automated?: boolean;
  }) => void;
  advancePurchaseOrder: (poId: string) => void;
  recordSupplierAudit: (supplierId: string, onTimeRate: number, defectRate: number) => void;
  // WMS sync
  syncAllWarehouses: () => void;
  toggleWarehouseAutoSync: (warehouseId: string) => void;
  resolveWarehouseDiscrepancy: (warehouseId: string) => void;
  transferWarehouseStock: (params: {
    productId: string;
    variantId: string;
    fromWarehouseId: string;
    toWarehouseId: string;
    quantity: number;
  }) => boolean;
  // Orders & notifications
  advanceOrderStatus: (orderId: string) => void;
  toggleNotificationRule: (ruleId: string) => void;
  resetDemoData: () => void;
}

const ORDER_STATUS_FLOW: OrderStatus[] = [
  'Confirmed',
  'Quality Checked',
  'Thermal Packed',
  'Customs Cleared',
  'In Transit',
  'Delivered',
];

const PO_STATUS_FLOW: PurchaseOrderStatus[] = ['Draft', 'Dispatched', 'In Transit', 'Received'];

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const notify = (msg: string) => setToastMessage(msg);

  const value = useMemo<StoreContextValue>(() => {
    const setCurrency = (currency: CurrencyCode) => {
      setState((prev) => ({ ...prev, currency }));
    };

    const setRegionCode = (regionCode: ShippingRegionCode) => {
      setState((prev) => ({ ...prev, regionCode }));
    };

    const addToCart = (productId: string, variantId: string, quantity = 1) => {
      setState((prev) => {
        const product = prev.products.find((p) => p.id === productId);
        const variant = product?.variants.find((v) => v.id === variantId);
        if (!product || !variant) return prev;

        const maxStock = getVariantTotalStock(variant);
        const existing = prev.cart.find(
          (item) => item.productId === productId && item.variantId === variantId
        );
        const desiredQty = Math.min(maxStock, (existing?.quantity ?? 0) + quantity);
        if (desiredQty <= 0) return prev;

        const nextCart = existing
          ? prev.cart.map((item) =>
              item.productId === productId && item.variantId === variantId
                ? { ...item, quantity: desiredQty }
                : item
            )
          : [...prev.cart, { productId, variantId, quantity: desiredQty }];

        const nextProducts = prev.products.map((p) =>
          p.id === productId ? { ...p, addToCartCount: p.addToCartCount + 1 } : p
        );

        return {
          ...prev,
          cart: nextCart,
          products: nextProducts,
          engagement: {
            ...prev.engagement,
            cartAdditions: prev.engagement.cartAdditions + 1,
            recentEvents: [
              {
                id: `eng-${Date.now()}`,
                timestamp: getShortTime(),
                action: 'Added to Bag',
                detail: `${product.name} · ${variant.designName} (x${quantity})`,
              },
              ...prev.engagement.recentEvents,
            ].slice(0, 12),
          },
        };
      });
      notify('Added wax fragment design to bag');
    };

    const updateCartQty = (productId: string, variantId: string, quantity: number) => {
      setState((prev) => {
        if (quantity <= 0) {
          return {
            ...prev,
            cart: prev.cart.filter(
              (item) => !(item.productId === productId && item.variantId === variantId)
            ),
          };
        }
        const product = prev.products.find((p) => p.id === productId);
        const variant = product?.variants.find((v) => v.id === variantId);
        const cap = variant ? getVariantTotalStock(variant) : quantity;
        return {
          ...prev,
          cart: prev.cart.map((item) =>
            item.productId === productId && item.variantId === variantId
              ? { ...item, quantity: Math.min(cap, quantity) }
              : item
          ),
        };
      });
    };

    const removeFromCart = (productId: string, variantId: string) => {
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter(
          (item) => !(item.productId === productId && item.variantId === variantId)
        ),
      }));
    };

    const placeOrder = (payload: CheckoutPayload): OrderRecord | null => {
      if (state.cart.length === 0) return null;

      let subtotalUsd = 0;
      let totalWeightGrams = 0;
      const lineItems: OrderLineItem[] = [];

      for (const ci of state.cart) {
        const prod = state.products.find((p) => p.id === ci.productId);
        const variant = prod?.variants.find((v) => v.id === ci.variantId);
        if (!prod || !variant) continue;
        const unitPrice = ci.quantity >= 5 ? variant.bulkPriceUsd : variant.priceUsd;
        subtotalUsd += unitPrice * ci.quantity;
        totalWeightGrams += variant.weightGrams * ci.quantity;
        lineItems.push({
          productId: prod.id,
          productName: prod.name,
          variantId: variant.id,
          designName: variant.designName,
          sku: variant.sku,
          quantity: ci.quantity,
          unitPriceUsd: unitPrice,
          weightGrams: variant.weightGrams,
        });
      }

      if (lineItems.length === 0) return null;

      const quote = calculateShippingQuote({
        subtotalUsd,
        totalWeightGrams,
        regionCode: payload.regionCode,
        method: payload.shippingMethod,
      });

      const orderId = `CV-${Math.floor(8403 + Math.random() * 1400)}`;
      const trackingNumber = `CVX-${payload.regionCode}-${Math.floor(10000000 + Math.random() * 89999999)}`;
      const estDate = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);

      const newOrder: OrderRecord = {
        id: orderId,
        createdAt: getUtcStamp(),
        customerName: payload.customerName.trim(),
        customerEmail: payload.customerEmail.trim(),
        customerPhone: payload.customerPhone.trim(),
        shippingAddress: payload.shippingAddress.trim(),
        postalCode: payload.postalCode.trim(),
        regionCode: payload.regionCode,
        shippingMethod: payload.shippingMethod,
        currency: state.currency,
        items: lineItems,
        subtotalUsd: Math.round(subtotalUsd * 100) / 100,
        shippingUsd: quote.shippingUsd + quote.thermalPackagingUsd,
        dutiesAndTaxUsd: Math.round((quote.customsDutyUsd + quote.importTaxUsd) * 100) / 100,
        totalUsd: quote.totalLandedUsd,
        status: 'Confirmed',
        warehouseId: quote.fulfillmentWarehouseId,
        trackingNumber,
        estimatedDelivery: estDate,
      };

      setState((prev) => {
        const updatedProducts = prev.products.map((prod) => {
          const matchingItems = lineItems.filter((li) => li.productId === prod.id);
          if (matchingItems.length === 0) return prod;
          return {
            ...prod,
            variants: prod.variants.map((variant) => {
              const li = matchingItems.find((item) => item.variantId === variant.id);
              if (!li) return variant;
              const { updatedStock } = allocateStockFromWarehouses(
                variant.stockByWarehouse,
                li.quantity,
                quote.fulfillmentWarehouseId
              );
              return { ...variant, stockByWarehouse: updatedStock };
            }),
          };
        });

        const wh = prev.warehouses.find((w) => w.id === quote.fulfillmentWarehouseId);
        const totalUnits = lineItems.reduce((s, li) => s + li.quantity, 0);
        const confirmedRule = prev.notificationRules.find((r) => r.triggerStatus === 'Confirmed');

        const nextNotifications =
          confirmedRule?.enabled !== false
            ? [
                {
                  id: `notif-${Date.now()}`,
                  orderId: newOrder.id,
                  customerName: newOrder.customerName,
                  customerEmail: newOrder.customerEmail,
                  status: 'Confirmed' as OrderStatus,
                  channel: confirmedRule?.channel ?? 'Email & SMS',
                  message: `Order ${newOrder.id} confirmed and allocated to ${wh?.name ?? 'Regional Hub'}. Tracking ${trackingNumber}.`,
                  sentAt: getUtcStamp(),
                },
                ...prev.notifications,
              ]
            : prev.notifications;

        const nextWmsLogs: WmsSyncLogEntry[] = [
          {
            id: `log-${Date.now()}`,
            timestamp: getUtcStamp(),
            warehouseId: quote.fulfillmentWarehouseId,
            warehouseName: wh?.name ?? quote.fulfillmentWarehouseId,
            wmsProvider: wh?.wmsProvider ?? 'WMS',
            eventType: 'Order Allocation' as const,
            summary: `Allocated ${totalUnits} wax fragment units for Order ${newOrder.id} (${payload.regionCode}).`,
            deltaUnits: -totalUnits,
          },
          ...prev.wmsLogs,
        ].slice(0, 20);

        return {
          ...prev,
          products: updatedProducts,
          cart: [],
          orders: [newOrder, ...prev.orders],
          notifications: nextNotifications,
          wmsLogs: nextWmsLogs,
          engagement: {
            ...prev.engagement,
            completedOrders: prev.engagement.completedOrders + 1,
            recentEvents: [
              {
                id: `eng-${Date.now()}`,
                timestamp: getShortTime(),
                action: 'Order Placed',
                detail: `${newOrder.id} · ${totalUnits} items to ${payload.regionCode}`,
              },
              ...prev.engagement.recentEvents,
            ].slice(0, 12),
          },
        };
      });

      notify(`Order ${orderId} placed & automated confirmation sent`);
      return newOrder;
    };

    const trackProductView = (productId: string) => {
      setState((prev) => {
        const prod = prev.products.find((p) => p.id === productId);
        if (!prod) return prev;
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId ? { ...p, viewsCount: p.viewsCount + 1 } : p
          ),
          engagement: {
            ...prev.engagement,
            productViews: prev.engagement.productViews + 1,
            recentEvents: [
              {
                id: `eng-${Date.now()}`,
                timestamp: getShortTime(),
                action: 'Product Viewed',
                detail: `${prod.name} (${prod.variants.length} designs)`,
              },
              ...prev.engagement.recentEvents,
            ].slice(0, 12),
          },
        };
      });
    };

    const trackVariantSwitch = (productName: string, designName: string) => {
      setState((prev) => ({
        ...prev,
        engagement: {
          ...prev.engagement,
          variantSwitches: prev.engagement.variantSwitches + 1,
          recentEvents: [
            {
              id: `eng-${Date.now()}`,
              timestamp: getShortTime(),
              action: 'Design Switched',
              detail: `${productName} -> ${designName}`,
            },
            ...prev.engagement.recentEvents,
          ].slice(0, 12),
        },
      }));
    };

    const trackCheckoutStart = () => {
      setState((prev) => ({
        ...prev,
        engagement: {
          ...prev.engagement,
          checkoutStarts: prev.engagement.checkoutStarts + 1,
        },
      }));
    };

    const addProduct = (product: Omit<WaxProduct, 'id' | 'viewsCount' | 'addToCartCount'>) => {
      const id = `prod-${Date.now()}`;
      const newProduct: WaxProduct = {
        ...product,
        id,
        viewsCount: 1,
        addToCartCount: 0,
      };
      setState((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
        wmsLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: getUtcStamp(),
            warehouseId: 'wh-us-east',
            warehouseName: 'All Connected Hubs',
            wmsProvider: 'Multi-WMS API',
            eventType: 'Full Sync' as const,
            summary: `Registered new wax catalog line "${newProduct.name}" (${newProduct.variants.length} designs).`,
            deltaUnits: newProduct.variants.reduce((sum, v) => sum + getVariantTotalStock(v), 0),
          },
          ...prev.wmsLogs,
        ].slice(0, 20),
      }));
      notify(`Added "${product.name}" to catalog & synced to WMS`);
    };

    const deleteProduct = (productId: string) => {
      setState((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        return {
          ...prev,
          products: prev.products.filter((p) => p.id !== productId),
          cart: prev.cart.filter((c) => c.productId !== productId),
          wmsLogs: target
            ? [
                {
                  id: `log-${Date.now()}`,
                  timestamp: getUtcStamp(),
                  warehouseId: 'wh-us-east',
                  warehouseName: 'All Connected Hubs',
                  wmsProvider: 'Multi-WMS API',
                  eventType: 'Full Sync' as const,
                  summary: `Archived product line "${target.name}" across storefront & WMS.`,
                  deltaUnits: 0,
                },
                ...prev.wmsLogs,
              ].slice(0, 20)
            : prev.wmsLogs,
        };
      });
      notify('Removed product line from catalog');
    };

    const addDesignVariant = (productId: string, variant: Omit<DesignVariant, 'id'>) => {
      const newVariant: DesignVariant = {
        ...variant,
        id: `var-${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, variants: [...p.variants, newVariant] } : p
        ),
        wmsLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: getUtcStamp(),
            warehouseId: 'wh-us-east',
            warehouseName: 'All Connected Hubs',
            wmsProvider: 'Multi-WMS API',
            eventType: 'Full Sync' as const,
            summary: `Added design variant "${newVariant.designName}" (${newVariant.sku}).`,
            deltaUnits: getVariantTotalStock(newVariant),
          },
          ...prev.wmsLogs,
        ].slice(0, 20),
      }));
      notify(`Added design "${variant.designName}"`);
    };

    const removeDesignVariant = (productId: string, variantId: string) => {
      setState((prev) => {
        const prod = prev.products.find((p) => p.id === productId);
        if (!prod || prod.variants.length <= 1) return prev;
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId
              ? { ...p, variants: p.variants.filter((v) => v.id !== variantId) }
              : p
          ),
          cart: prev.cart.filter(
            (c) => !(c.productId === productId && c.variantId === variantId)
          ),
        };
      });
      notify('Removed design variant');
    };

    const adjustVariantStock = (
      productId: string,
      variantId: string,
      warehouseId: string,
      delta: number
    ) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id !== productId
            ? p
            : {
                ...p,
                variants: p.variants.map((v) =>
                  v.id !== variantId
                    ? v
                    : {
                        ...v,
                        stockByWarehouse: {
                          ...v.stockByWarehouse,
                          [warehouseId]: Math.max(0, (v.stockByWarehouse[warehouseId] ?? 0) + delta),
                        },
                      }
                ),
              }
        ),
      }));
    };

    const toggleVariantAutoReplenish = (productId: string, variantId: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id !== productId
            ? p
            : {
                ...p,
                variants: p.variants.map((v) =>
                  v.id !== variantId ? v : { ...v, autoReplenish: !v.autoReplenish }
                ),
              }
        ),
      }));
    };

    const importCatalogFromCsv = (
      csvText: string
    ): { ok: boolean; summary: string; errors: string[] } => {
      const warehouseIds = state.warehouses.map((w) => w.id);
      const parsed = parseCatalogCsv(
        csvText,
        warehouseIds,
        state.suppliers[0]?.id ?? 'sup-nordic'
      );

      if (parsed.rows.length === 0) {
        return {
          ok: false,
          summary: 'No valid rows found to import.',
          errors:
            parsed.errors.length > 0
              ? parsed.errors
              : ['CSV contains no valid wax product rows.'],
        };
      }

      const merged = mergeImportedCsvIntoCatalog(state.products, parsed.rows, state.warehouses);
      const addedUnits = parsed.rows.reduce(
        (sum, r) => sum + getVariantTotalStock(r.variant),
        0
      );
      const summary = `CSV import complete: ${merged.productsCreated} new product(s), ${merged.variantsAdded} design(s) added, ${merged.variantsUpdated} SKU(s) updated.`;

      setState((prev) => ({
        ...prev,
        products: merged.nextProducts,
        wmsLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: getUtcStamp(),
            warehouseId: 'all',
            warehouseName: 'All Connected Hubs',
            wmsProvider: 'CSV Batch Sync',
            eventType: 'Full Sync' as const,
            summary,
            deltaUnits: addedUnits,
          },
          ...prev.wmsLogs,
        ].slice(0, 20),
      }));

      notify(summary);
      return { ok: true, summary, errors: parsed.errors };
    };

    const createPurchaseOrder = (params: {
      productId: string;
      variantId: string;
      quantity: number;
      destinationWarehouseId: string;
      automated?: boolean;
    }) => {
      setState((prev) => {
        const prod = prev.products.find((p) => p.id === params.productId);
        const variant = prod?.variants.find((v) => v.id === params.variantId);
        if (!prod || !variant) return prev;
        const supplier = prev.suppliers.find((s) => s.id === variant.supplierId) ?? prev.suppliers[0];
        const unitCostUsd = Math.round(variant.bulkPriceUsd * 0.58 * 100) / 100;
        const po: PurchaseOrder = {
          id: `PO-${Math.floor(4095 + Math.random() * 900)}`,
          supplierId: supplier.id,
          supplierName: supplier.name,
          productId: prod.id,
          productName: prod.name,
          variantId: variant.id,
          designName: variant.designName,
          sku: variant.sku,
          quantity: params.quantity,
          unitCostUsd,
          totalCostUsd: Math.round(unitCostUsd * params.quantity * 100) / 100,
          destinationWarehouseId: params.destinationWarehouseId,
          status: 'Dispatched',
          createdAt: new Date().toISOString().slice(0, 10),
          expectedArrival: new Date(Date.now() + supplier.avgLeadTimeDays * 86400000)
            .toISOString()
            .slice(0, 10),
          automated: Boolean(params.automated),
        };
        return {
          ...prev,
          purchaseOrders: [po, ...prev.purchaseOrders],
          suppliers: prev.suppliers.map((s) =>
            s.id === supplier.id
              ? {
                  ...s,
                  activePoCount: s.activePoCount + 1,
                  annualSpendUsd: Math.round(s.annualSpendUsd + po.totalCostUsd),
                }
              : s
          ),
        };
      });
      notify('Purchase order dispatched to supplier');
    };

    const advancePurchaseOrder = (poId: string) => {
      setState((prev) => {
        const po = prev.purchaseOrders.find((p) => p.id === poId);
        if (!po || po.status === 'Received') return prev;
        const currentIdx = PO_STATUS_FLOW.indexOf(po.status);
        const nextStatus = PO_STATUS_FLOW[Math.min(PO_STATUS_FLOW.length - 1, currentIdx + 1)];

        const nextPos = prev.purchaseOrders.map((p) =>
          p.id === poId ? { ...p, status: nextStatus } : p
        );

        if (nextStatus !== 'Received') {
          return { ...prev, purchaseOrders: nextPos };
        }

        // Receiving shipment replenishes warehouse inventory & logs WMS receipt
        const wh = prev.warehouses.find((w) => w.id === po.destinationWarehouseId);
        const nextProducts = prev.products.map((prod) =>
          prod.id !== po.productId
            ? prod
            : {
                ...prod,
                variants: prod.variants.map((v) =>
                  v.id !== po.variantId
                    ? v
                    : {
                        ...v,
                        stockByWarehouse: {
                          ...v.stockByWarehouse,
                          [po.destinationWarehouseId]:
                            (v.stockByWarehouse[po.destinationWarehouseId] ?? 0) + po.quantity,
                        },
                      }
                ),
              }
        );

        const nextSuppliers = prev.suppliers.map((s) =>
          s.id === po.supplierId ? { ...s, activePoCount: Math.max(0, s.activePoCount - 1) } : s
        );

        const nextLogs: WmsSyncLogEntry[] = [
          {
            id: `log-${Date.now()}`,
            timestamp: getUtcStamp(),
            warehouseId: po.destinationWarehouseId,
            warehouseName: wh?.name ?? po.destinationWarehouseId,
            wmsProvider: wh?.wmsProvider ?? 'WMS',
            eventType: 'PO Receipt' as const,
            summary: `Received ${po.quantity} units of ${po.sku} (${po.id}) from ${po.supplierName}.`,
            deltaUnits: po.quantity,
          },
          ...prev.wmsLogs,
        ].slice(0, 20);

        return {
          ...prev,
          purchaseOrders: nextPos,
          products: nextProducts,
          suppliers: nextSuppliers,
          wmsLogs: nextLogs,
        };
      });
      notify('Updated purchase order status');
    };

    const recordSupplierAudit = (supplierId: string, onTimeRate: number, defectRate: number) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) =>
          s.id === supplierId
            ? {
                ...s,
                onTimeDeliveryRate: Math.min(100, Math.max(50, onTimeRate)),
                defectRate: Math.min(15, Math.max(0, defectRate)),
                lastAuditDate: new Date().toISOString().slice(0, 10),
              }
            : s
        ),
      }));
      notify('Supplier quality audit recorded');
    };

    const syncAllWarehouses = () => {
      const stamp = getUtcStamp();
      setState((prev) => ({
        ...prev,
        warehouses: prev.warehouses.map((wh) => ({
          ...wh,
          syncStatus: 'Synced',
          lastSyncedAt: stamp,
          pendingDiscrepancies: 0,
        })),
        wmsLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: stamp,
            warehouseId: 'all',
            warehouseName: 'All 4 Global Hubs',
            wmsProvider: 'SAP / NetSuite / Manhattan / Oracle',
            eventType: 'Full Sync' as const,
            summary: 'Real-time bidirectional stock sync completed across all WMS endpoints.',
            deltaUnits: 0,
          },
          ...prev.wmsLogs,
        ].slice(0, 20),
      }));
      notify('All warehouse management systems synchronized');
    };

    const toggleWarehouseAutoSync = (warehouseId: string) => {
      setState((prev) => ({
        ...prev,
        warehouses: prev.warehouses.map((wh) =>
          wh.id === warehouseId ? { ...wh, autoSyncEnabled: !wh.autoSyncEnabled } : wh
        ),
      }));
    };

    const resolveWarehouseDiscrepancy = (warehouseId: string) => {
      const stamp = getUtcStamp();
      setState((prev) => {
        const wh = prev.warehouses.find((w) => w.id === warehouseId);
        return {
          ...prev,
          warehouses: prev.warehouses.map((w) =>
            w.id === warehouseId
              ? { ...w, syncStatus: 'Synced', pendingDiscrepancies: 0, lastSyncedAt: stamp }
              : w
          ),
          wmsLogs: [
            {
              id: `log-${Date.now()}`,
              timestamp: stamp,
              warehouseId,
              warehouseName: wh?.name ?? warehouseId,
              wmsProvider: wh?.wmsProvider ?? 'WMS',
              eventType: 'Discrepancy Resolved' as const,
              summary: `Reconciled bin scan counts for ${wh?.name ?? warehouseId}. Zero variance.`,
              deltaUnits: 0,
            },
            ...prev.wmsLogs,
          ].slice(0, 20),
        };
      });
      notify('Warehouse bin discrepancy reconciled');
    };

    const transferWarehouseStock = (params: {
      productId: string;
      variantId: string;
      fromWarehouseId: string;
      toWarehouseId: string;
      quantity: number;
    }): boolean => {
      if (params.fromWarehouseId === params.toWarehouseId || params.quantity <= 0) return false;
      const prod = state.products.find((p) => p.id === params.productId);
      const variant = prod?.variants.find((v) => v.id === params.variantId);
      const available = variant?.stockByWarehouse[params.fromWarehouseId] ?? 0;
      if (!prod || !variant || available < params.quantity) return false;

      setState((prev) => {
        const fromWh = prev.warehouses.find((w) => w.id === params.fromWarehouseId);
        const toWh = prev.warehouses.find((w) => w.id === params.toWarehouseId);
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id !== params.productId
              ? p
              : {
                  ...p,
                  variants: p.variants.map((v) =>
                    v.id !== params.variantId
                      ? v
                      : {
                          ...v,
                          stockByWarehouse: {
                            ...v.stockByWarehouse,
                            [params.fromWarehouseId]:
                              (v.stockByWarehouse[params.fromWarehouseId] ?? 0) - params.quantity,
                            [params.toWarehouseId]:
                              (v.stockByWarehouse[params.toWarehouseId] ?? 0) + params.quantity,
                          },
                        }
                  ),
                }
          ),
          wmsLogs: [
            {
              id: `log-${Date.now()}`,
              timestamp: getUtcStamp(),
              warehouseId: params.toWarehouseId,
              warehouseName: `${fromWh?.city.split(',')[0]} -> ${toWh?.city.split(',')[0]}`,
              wmsProvider: `${fromWh?.wmsProvider ?? 'WMS'} -> ${toWh?.wmsProvider ?? 'WMS'}`,
              eventType: 'Inter-Hub Transfer' as const,
              summary: `Transferred ${params.quantity} units of ${variant.sku} from ${fromWh?.name} to ${toWh?.name}.`,
              deltaUnits: params.quantity,
            },
            ...prev.wmsLogs,
          ].slice(0, 20),
        };
      });
      notify(`Transferred ${params.quantity} units across WMS hubs`);
      return true;
    };

    const advanceOrderStatus = (orderId: string) => {
      setState((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || order.status === 'Delivered') return prev;
        const idx = ORDER_STATUS_FLOW.indexOf(order.status);
        const nextStatus = ORDER_STATUS_FLOW[Math.min(ORDER_STATUS_FLOW.length - 1, idx + 1)];
        const rule = prev.notificationRules.find((r) => r.triggerStatus === nextStatus);

        const nextNotifications =
          rule?.enabled
            ? [
                {
                  id: `notif-${Date.now()}`,
                  orderId: order.id,
                  customerName: order.customerName,
                  customerEmail: order.customerEmail,
                  status: nextStatus,
                  channel: rule.channel,
                  message: `Order ${order.id} updated to "${nextStatus}". ${rule.templateSummary} Tracking: ${order.trackingNumber}.`,
                  sentAt: getUtcStamp(),
                },
                ...prev.notifications,
              ]
            : prev.notifications;

        return {
          ...prev,
          orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)),
          notifications: nextNotifications,
        };
      });
      notify('Order advanced & automated customer notification dispatched');
    };

    const toggleNotificationRule = (ruleId: string) => {
      setState((prev) => ({
        ...prev,
        notificationRules: prev.notificationRules.map((r) =>
          r.id === ruleId ? { ...r, enabled: !r.enabled } : r
        ),
      }));
    };

    const resetDemoData = () => {
      localStorage.removeItem(STORAGE_KEY);
      setState({
        currency: 'USD',
        regionCode: 'US',
        products: INITIAL_PRODUCTS,
        cart: [],
        orders: INITIAL_ORDERS,
        notifications: INITIAL_NOTIFICATIONS,
        notificationRules: INITIAL_NOTIFICATION_RULES,
        suppliers: INITIAL_SUPPLIERS,
        purchaseOrders: INITIAL_PURCHASE_ORDERS,
        warehouses: INITIAL_WAREHOUSES,
        wmsLogs: INITIAL_WMS_LOGS,
        engagement: INITIAL_ENGAGEMENT,
      });
      notify('Demo catalog and operations state restored');
    };

    return {
      ...state,
      toastMessage,
      clearToast: () => setToastMessage(null),
      setCurrency,
      setRegionCode,
      addToCart,
      updateCartQty,
      removeFromCart,
      placeOrder,
      trackProductView,
      trackVariantSwitch,
      trackCheckoutStart,
      addProduct,
      deleteProduct,
      addDesignVariant,
      removeDesignVariant,
      adjustVariantStock,
      toggleVariantAutoReplenish,
      importCatalogFromCsv,
      notifyToast: notify,
      createPurchaseOrder,
      advancePurchaseOrder,
      recordSupplierAudit,
      syncAllWarehouses,
      toggleWarehouseAutoSync,
      resolveWarehouseDiscrepancy,
      transferWarehouseStock,
      advanceOrderStatus,
      toggleNotificationRule,
      resetDemoData,
    };
  }, [state, toastMessage]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
