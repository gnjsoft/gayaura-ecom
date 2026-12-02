import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PRODUCTS, INITIAL_WAREHOUSES } from '../data/seedData';
import {
  exportProductsToCsv,
  getSampleCatalogCsv,
  mergeImportedCsvIntoCatalog,
  parseCatalogCsv,
} from './catalogCsv';

test('exportProductsToCsv round-trips all wax products and multi-design variants cleanly', () => {
  const csv = exportProductsToCsv(INITIAL_PRODUCTS);
  const warehouseIds = INITIAL_WAREHOUSES.map((w) => w.id);
  const parsed = parseCatalogCsv(csv, warehouseIds);

  assert.equal(parsed.errors.length, 0);
  const totalSeedVariants = INITIAL_PRODUCTS.reduce((sum, p) => sum + p.variants.length, 0);
  assert.equal(parsed.rows.length, totalSeedVariants);
  assert.equal(parsed.uniqueProductCount, INITIAL_PRODUCTS.length);
});

test('sample CSV groups multiple design rows into a single new multi-design wax product', () => {
  const sample = getSampleCatalogCsv();
  const warehouseIds = INITIAL_WAREHOUSES.map((w) => w.id);
  const parsed = parseCatalogCsv(sample, warehouseIds);

  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.uniqueProductCount, 1);

  const merged = mergeImportedCsvIntoCatalog(INITIAL_PRODUCTS, parsed.rows, INITIAL_WAREHOUSES);
  assert.equal(merged.productsCreated, 1);
  assert.equal(merged.variantsAdded, 2);
  assert.equal(merged.nextProducts.length, INITIAL_PRODUCTS.length + 1);
  assert.equal(merged.nextProducts[0].variants.length, 2);
  assert.equal(merged.nextProducts[0].name, 'Solis Saffron Beeswax Cubes');
});

test('CSV import updates existing SKU price & stock without duplicating products', () => {
  const updateCsv = [
    'product_name,sku,design_name,price_usd,total_stock',
    '"Aurelia Raw Honeycomb Fragments",CV-AU-HEX-250,"Hexagonal Raw Cut",41,200',
  ].join('\n');

  const warehouseIds = INITIAL_WAREHOUSES.map((w) => w.id);
  const parsed = parseCatalogCsv(updateCsv, warehouseIds);
  assert.equal(parsed.errors.length, 0);

  const merged = mergeImportedCsvIntoCatalog(INITIAL_PRODUCTS, parsed.rows, INITIAL_WAREHOUSES);
  assert.equal(merged.productsCreated, 0);
  assert.equal(merged.variantsUpdated, 1);
  const updatedProd = merged.nextProducts.find((p) => p.id === 'prod-amber-comb');
  const updatedVar = updatedProd?.variants.find((v) => v.sku === 'CV-AU-HEX-250');
  assert.equal(updatedVar?.priceUsd, 41);
});

test('CSV parser rejects missing required columns and invalid prices without silent fallback', () => {
  const badHeader = parseCatalogCsv('name,price\nTest,10', ['wh-us-east']);
  assert.ok(badHeader.errors.length > 0);
  assert.equal(badHeader.rows.length, 0);

  const badRow = parseCatalogCsv(
    'product_name,sku,design_name,price_usd\nValid Wax,CV-1,Cut A,-5\n,CV-2,Cut B,20',
    ['wh-us-east']
  );
  assert.equal(badRow.errors.length, 2);
  assert.equal(badRow.rows.length, 0);
});
