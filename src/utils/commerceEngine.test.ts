import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateStockFromWarehouses,
  calculateReplenishmentForecast,
  calculateShippingQuote,
  computeSupplierScore,
  convertCurrency,
  formatMoney,
  getVariantTotalStock,
} from './commerceEngine';

test('multi-currency conversion and formatting works across USD, EUR, INR, JPY', () => {
  assert.equal(convertCurrency(100, 'USD'), 100);
  assert.equal(convertCurrency(100, 'EUR'), 92);
  assert.equal(convertCurrency(100, 'INR'), 8450);
  assert.equal(formatMoney(48, 'USD'), '$48.00');
  assert.equal(formatMoney(100, 'JPY'), '¥15,200');
});

test('localized cross-border shipping applies thermal protection, duties, and free-shipping thresholds', () => {
  const inQuote = calculateShippingQuote({
    subtotalUsd: 80,
    totalWeightGrams: 1200,
    regionCode: 'IN',
    method: 'standard',
  });
  assert.equal(inQuote.qualifiesForFreeShipping, false);
  assert.equal(inQuote.thermalPackagingUsd, 6);
  assert.equal(inQuote.customsDutyUsd, 4);
  assert.ok(inQuote.thermalAdvisory?.includes('phase-change'));

  const euFreeQuote = calculateShippingQuote({
    subtotalUsd: 200,
    totalWeightGrams: 1000,
    regionCode: 'EU',
    method: 'standard',
  });
  assert.equal(euFreeQuote.qualifiesForFreeShipping, true);
  assert.equal(euFreeQuote.shippingUsd, 0);
  assert.equal(euFreeQuote.customsDutyUsd, 5);
});

test('predictive replenishment flags critical, warning, and optimal inventory levels accurately', () => {
  const critical = calculateReplenishmentForecast({
    stockByWarehouse: { 'wh-us-east': 8, 'wh-eu-rotterdam': 4 },
    dailyDemandRate: 5,
    leadTimeDays: 6,
  });
  assert.equal(critical.totalStock, 12);
  assert.equal(critical.riskLevel, 'critical');
  assert.ok(critical.recommendedOrderQty >= 100);

  const optimal = calculateReplenishmentForecast({
    stockByWarehouse: { 'wh-us-east': 180, 'wh-eu-rotterdam': 140 },
    dailyDemandRate: 4,
    leadTimeDays: 5,
  });
  assert.equal(optimal.riskLevel, 'optimal');
  assert.equal(optimal.daysOfSupply, 80);
});

test('supplier composite reliability score ranks high-performing suppliers above low-performing ones', () => {
  const topSupplier = computeSupplierScore({
    onTimeDeliveryRate: 98,
    defectRate: 0.4,
    avgLeadTimeDays: 4,
  });
  const weakSupplier = computeSupplierScore({
    onTimeDeliveryRate: 78,
    defectRate: 3.5,
    avgLeadTimeDays: 12,
  });
  assert.ok(topSupplier > 95);
  assert.ok(weakSupplier < 70);
});

test('multi-warehouse stock allocation drains preferred hub first then spills over cleanly', () => {
  const initial = { 'wh-us-east': 5, 'wh-eu-rotterdam': 12, 'wh-in-blr': 8 };
  const result = allocateStockFromWarehouses(initial, 9, 'wh-us-east');
  assert.equal(result.updatedStock['wh-us-east'], 0);
  assert.equal(result.updatedStock['wh-eu-rotterdam'], 8);
  assert.equal(getVariantTotalStock({ stockByWarehouse: result.updatedStock }), 16);
});
