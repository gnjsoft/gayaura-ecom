import type {
  CurrencyCode,
  CurrencyConfig,
  DesignVariant,
  ShippingMethodId,
  ShippingRegion,
  ShippingRegionCode,
  Supplier,
} from '../types/commerce';

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', rateFromUsd: 1, decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', rateFromUsd: 0.92, decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', rateFromUsd: 0.79, decimals: 2 },
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', rateFromUsd: 84.5, decimals: 0 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rateFromUsd: 152, decimals: 0 },
};

export const SHIPPING_REGIONS: Record<ShippingRegionCode, ShippingRegion> = {
  US: {
    code: 'US',
    name: 'United States',
    baseRateUsd: 9,
    perKgUsd: 4.5,
    dutyRate: 0,
    vatRate: 0.06,
    standardDays: [3, 5],
    expressDays: [1, 2],
    thermalRequired: false,
    freeThresholdUsd: 160,
    preferredWarehouseId: 'wh-us-east',
  },
  EU: {
    code: 'EU',
    name: 'European Union',
    baseRateUsd: 11,
    perKgUsd: 5.0,
    dutyRate: 0.025,
    vatRate: 0.19,
    standardDays: [3, 6],
    expressDays: [1, 2],
    thermalRequired: false,
    freeThresholdUsd: 180,
    preferredWarehouseId: 'wh-eu-rotterdam',
  },
  UK: {
    code: 'UK',
    name: 'United Kingdom',
    baseRateUsd: 13,
    perKgUsd: 5.5,
    dutyRate: 0.03,
    vatRate: 0.2,
    standardDays: [4, 6],
    expressDays: [2, 3],
    thermalRequired: false,
    freeThresholdUsd: 190,
    preferredWarehouseId: 'wh-eu-rotterdam',
  },
  IN: {
    code: 'IN',
    name: 'India',
    baseRateUsd: 7,
    perKgUsd: 3.5,
    dutyRate: 0.05,
    vatRate: 0.12,
    standardDays: [2, 4],
    expressDays: [1, 2],
    thermalRequired: true,
    freeThresholdUsd: 120,
    preferredWarehouseId: 'wh-in-blr',
  },
  JP: {
    code: 'JP',
    name: 'Japan',
    baseRateUsd: 12,
    perKgUsd: 5.2,
    dutyRate: 0.035,
    vatRate: 0.1,
    standardDays: [3, 5],
    expressDays: [1, 2],
    thermalRequired: false,
    freeThresholdUsd: 175,
    preferredWarehouseId: 'wh-jp-osaka',
  },
  AE: {
    code: 'AE',
    name: 'United Arab Emirates',
    baseRateUsd: 16,
    perKgUsd: 6.5,
    dutyRate: 0.05,
    vatRate: 0.05,
    standardDays: [4, 7],
    expressDays: [2, 3],
    thermalRequired: true,
    freeThresholdUsd: 220,
    preferredWarehouseId: 'wh-in-blr',
  },
  AU: {
    code: 'AU',
    name: 'Australia',
    baseRateUsd: 18,
    perKgUsd: 7.0,
    dutyRate: 0.04,
    vatRate: 0.1,
    standardDays: [5, 8],
    expressDays: [2, 4],
    thermalRequired: true,
    freeThresholdUsd: 240,
    preferredWarehouseId: 'wh-jp-osaka',
  },
};

export function convertCurrency(amountUsd: number, currency: CurrencyCode): number {
  const cfg = CURRENCIES[currency];
  const converted = amountUsd * cfg.rateFromUsd;
  const factor = Math.pow(10, cfg.decimals);
  return Math.round(converted * factor) / factor;
}

export function formatMoney(amountUsd: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency];
  const converted = convertCurrency(amountUsd, currency);
  return `${cfg.symbol}${converted.toLocaleString('en-US', {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  })}`;
}

export interface ShippingQuote {
  shippingUsd: number;
  thermalPackagingUsd: number;
  customsDutyUsd: number;
  importTaxUsd: number;
  totalLandedUsd: number;
  transitLabel: string;
  qualifiesForFreeShipping: boolean;
  thermalAdvisory: string | null;
  fulfillmentWarehouseId: string;
}

export function calculateShippingQuote(params: {
  subtotalUsd: number;
  totalWeightGrams: number;
  regionCode: ShippingRegionCode;
  method: ShippingMethodId;
}): ShippingQuote {
  const { subtotalUsd, totalWeightGrams, regionCode, method } = params;
  const region = SHIPPING_REGIONS[regionCode];
  const weightKg = Math.max(0.25, totalWeightGrams / 1000);

  let methodMultiplier = 1;
  let thermalPackagingUsd = region.thermalRequired ? 6 : 0;
  let daysRange = region.standardDays;

  if (method === 'thermal_express') {
    methodMultiplier = 1.65;
    thermalPackagingUsd = 12;
    daysRange = region.expressDays;
  } else if (method === 'bulk_freight') {
    methodMultiplier = 0.85;
    thermalPackagingUsd = 18;
    daysRange = [region.standardDays[0] + 2, region.standardDays[1] + 4];
  }

  const rawShipping = (region.baseRateUsd + weightKg * region.perKgUsd) * methodMultiplier;
  const qualifiesForFreeShipping =
    method === 'standard' && subtotalUsd >= region.freeThresholdUsd && subtotalUsd > 0;

  const shippingUsd =
    subtotalUsd <= 0 ? 0 : qualifiesForFreeShipping ? 0 : Math.round(rawShipping * 100) / 100;
  const effectiveThermal = subtotalUsd <= 0 ? 0 : thermalPackagingUsd;

  const customsDutyUsd = Math.round(subtotalUsd * region.dutyRate * 100) / 100;
  const importTaxUsd = Math.round((subtotalUsd + customsDutyUsd) * region.vatRate * 100) / 100;
  const totalLandedUsd =
    Math.round((subtotalUsd + shippingUsd + effectiveThermal + customsDutyUsd + importTaxUsd) * 100) /
    100;

  const thermalAdvisory = region.thermalRequired
    ? 'Insulated phase-change liner included for warm-climate transit (>28°C protection).'
    : method === 'thermal_express'
      ? 'Active cold-chain priority sleeve included to preserve wax facets.'
      : null;

  return {
    shippingUsd,
    thermalPackagingUsd: effectiveThermal,
    customsDutyUsd,
    importTaxUsd,
    totalLandedUsd,
    transitLabel: `${daysRange[0]}–${daysRange[1]} business days`,
    qualifiesForFreeShipping,
    thermalAdvisory,
    fulfillmentWarehouseId: region.preferredWarehouseId,
  };
}

export function getVariantTotalStock(variant: Pick<DesignVariant, 'stockByWarehouse'>): number {
  return Object.values(variant.stockByWarehouse).reduce((sum, qty) => sum + Math.max(0, qty), 0);
}

export type StockRiskLevel = 'critical' | 'warning' | 'optimal';

export interface ReplenishmentForecast {
  totalStock: number;
  dailyDemandRate: number;
  daysOfSupply: number;
  safetyStock: number;
  reorderPoint: number;
  recommendedOrderQty: number;
  riskLevel: StockRiskLevel;
}

export function calculateReplenishmentForecast(
  variant: Pick<DesignVariant, 'stockByWarehouse' | 'dailyDemandRate' | 'leadTimeDays'>
): ReplenishmentForecast {
  const totalStock = getVariantTotalStock(variant);
  const dailyDemand = Math.max(0.5, variant.dailyDemandRate);
  const leadTime = Math.max(1, variant.leadTimeDays);

  // Safety stock = 45% buffer on lead-time demand
  const safetyStock = Math.ceil(dailyDemand * leadTime * 0.45);
  const reorderPoint = Math.ceil(dailyDemand * leadTime + safetyStock);
  const daysOfSupply = Math.round((totalStock / dailyDemand) * 10) / 10;

  // Target 35 days of healthy inventory cover when replenishing
  const targetCycleStock = Math.ceil(dailyDemand * 35);
  const rawOrderQty = Math.max(0, targetCycleStock + safetyStock - totalStock);
  // Round up to clean studio batch multiples of 10
  const recommendedOrderQty = rawOrderQty === 0 ? 0 : Math.ceil(rawOrderQty / 10) * 10;

  let riskLevel: StockRiskLevel = 'optimal';
  if (totalStock <= safetyStock || daysOfSupply <= leadTime * 0.75) {
    riskLevel = 'critical';
  } else if (totalStock <= reorderPoint) {
    riskLevel = 'warning';
  }

  return {
    totalStock,
    dailyDemandRate: dailyDemand,
    daysOfSupply,
    safetyStock,
    reorderPoint,
    recommendedOrderQty,
    riskLevel,
  };
}

export function computeSupplierScore(
  supplier: Pick<Supplier, 'onTimeDeliveryRate' | 'defectRate' | 'avgLeadTimeDays'>
): number {
  const onTimeComponent = Math.min(100, Math.max(0, supplier.onTimeDeliveryRate)) * 0.5;
  const qualityComponent = Math.min(100, Math.max(0, 100 - supplier.defectRate * 12)) * 0.35;
  const speedScore = Math.max(0, Math.min(100, 100 - Math.max(0, supplier.avgLeadTimeDays - 4) * 5));
  const speedComponent = speedScore * 0.15;
  return Math.round((onTimeComponent + qualityComponent + speedComponent) * 10) / 10;
}

export function allocateStockFromWarehouses(
  stockByWarehouse: Record<string, number>,
  quantity: number,
  preferredWarehouseId: string
): { updatedStock: Record<string, number>; fulfilledFrom: string } {
  const updated = { ...stockByWarehouse };
  let remaining = Math.max(0, quantity);
  let primarySource = preferredWarehouseId;

  if ((updated[preferredWarehouseId] ?? 0) > 0) {
    const deduct = Math.min(updated[preferredWarehouseId], remaining);
    updated[preferredWarehouseId] -= deduct;
    remaining -= deduct;
  }

  if (remaining > 0) {
    const fallbackIds = Object.keys(updated)
      .filter((id) => id !== preferredWarehouseId)
      .sort((a, b) => (updated[b] ?? 0) - (updated[a] ?? 0));

    for (const whId of fallbackIds) {
      if (remaining <= 0) break;
      const available = updated[whId] ?? 0;
      if (available > 0) {
        if (primarySource === preferredWarehouseId && (stockByWarehouse[preferredWarehouseId] ?? 0) === 0) {
          primarySource = whId;
        }
        const deduct = Math.min(available, remaining);
        updated[whId] = available - deduct;
        remaining -= deduct;
      }
    }
  }

  return { updatedStock: updated, fulfilledFrom: primarySource };
}
