export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  rateFromUsd: number;
  decimals: number;
}

export type ShippingRegionCode = 'US' | 'EU' | 'UK' | 'IN' | 'JP' | 'AE' | 'AU';

export type ShippingMethodId = 'standard' | 'thermal_express' | 'bulk_freight';

export interface ShippingRegion {
  code: ShippingRegionCode;
  name: string;
  baseRateUsd: number;
  perKgUsd: number;
  dutyRate: number;
  vatRate: number;
  standardDays: [number, number];
  expressDays: [number, number];
  thermalRequired: boolean;
  freeThresholdUsd: number;
  preferredWarehouseId: string;
}

export type WaxCategory =
  | 'Raw Fragments'
  | 'Sculpted Shards'
  | 'Botanical Melts'
  | 'Sealing Wax'
  | 'Studio Bulk';

export type QualityGrade = 'Grade A+ Lab Certified' | 'Grade A Artisanal' | 'Studio Reserve';

export interface DesignVariant {
  id: string;
  sku: string;
  designName: string;
  cutGeometry: string;
  scentProfile: string;
  colorHex: string;
  weightGrams: number;
  meltPointC: number;
  priceUsd: number;
  bulkPriceUsd: number;
  stockByWarehouse: Record<string, number>;
  dailyDemandRate: number;
  leadTimeDays: number;
  supplierId: string;
  autoReplenish: boolean;
}

export interface WaxProduct {
  id: string;
  name: string;
  subtitle: string;
  category: WaxCategory;
  grade: QualityGrade;
  batchCode: string;
  origin: string;
  purityPercent: number;
  description: string;
  imageUrl: string;
  featured: boolean;
  variants: DesignVariant[];
  viewsCount: number;
  addToCartCount: number;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export type OrderStatus =
  | 'Confirmed'
  | 'Quality Checked'
  | 'Thermal Packed'
  | 'Customs Cleared'
  | 'In Transit'
  | 'Delivered';

export interface OrderLineItem {
  productId: string;
  productName: string;
  variantId: string;
  designName: string;
  sku: string;
  quantity: number;
  unitPriceUsd: number;
  weightGrams: number;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  regionCode: ShippingRegionCode;
  shippingMethod: ShippingMethodId;
  currency: CurrencyCode;
  items: OrderLineItem[];
  subtotalUsd: number;
  shippingUsd: number;
  dutiesAndTaxUsd: number;
  totalUsd: number;
  status: OrderStatus;
  warehouseId: string;
  trackingNumber: string;
  estimatedDelivery: string;
}

export interface NotificationRule {
  id: string;
  triggerStatus: OrderStatus;
  channel: 'Email & SMS' | 'Email' | 'SMS & Webhook';
  enabled: boolean;
  templateSummary: string;
}

export interface CustomerNotification {
  id: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  status: OrderStatus;
  channel: string;
  message: string;
  sentAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  region: string;
  specialty: string;
  onTimeDeliveryRate: number;
  defectRate: number;
  avgLeadTimeDays: number;
  activePoCount: number;
  annualSpendUsd: number;
  sustainabilityCert: string;
  lastAuditDate: string;
}

export type PurchaseOrderStatus = 'Draft' | 'Dispatched' | 'In Transit' | 'Received';

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  productName: string;
  variantId: string;
  designName: string;
  sku: string;
  quantity: number;
  unitCostUsd: number;
  totalCostUsd: number;
  destinationWarehouseId: string;
  status: PurchaseOrderStatus;
  createdAt: string;
  expectedArrival: string;
  automated: boolean;
}

export interface WarehouseNode {
  id: string;
  name: string;
  city: string;
  regionCode: ShippingRegionCode;
  wmsProvider: 'SAP EWM' | 'NetSuite WMS' | 'Manhattan WMS' | 'Oracle WMS';
  syncStatus: 'Synced' | 'Syncing' | 'Discrepancy';
  autoSyncEnabled: boolean;
  lastSyncedAt: string;
  coldChainTempC: number;
  capacityUnits: number;
  pendingDiscrepancies: number;
}

export interface WmsSyncLogEntry {
  id: string;
  timestamp: string;
  warehouseId: string;
  warehouseName: string;
  wmsProvider: string;
  eventType: 'Full Sync' | 'Order Allocation' | 'PO Receipt' | 'Inter-Hub Transfer' | 'Discrepancy Resolved';
  summary: string;
  deltaUnits: number;
}

export interface EngagementMetrics {
  storefrontSessions: number;
  productViews: number;
  variantSwitches: number;
  cartAdditions: number;
  checkoutStarts: number;
  completedOrders: number;
  recentEvents: {
    id: string;
    timestamp: string;
    action: string;
    detail: string;
  }[];
}
