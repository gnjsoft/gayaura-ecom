import { PRODUCT_IMAGES } from '../data/seedData';
import type {
  DesignVariant,
  QualityGrade,
  WarehouseNode,
  WaxCategory,
  WaxProduct,
} from '../types/commerce';
import { getVariantTotalStock } from './commerceEngine';

export const CSV_HEADERS = [
  'product_name',
  'subtitle',
  'category',
  'grade',
  'batch_code',
  'origin',
  'purity_percent',
  'sku',
  'design_name',
  'cut_geometry',
  'scent_profile',
  'color_hex',
  'weight_grams',
  'melt_point_c',
  'price_usd',
  'bulk_price_usd',
  'total_stock',
  'daily_demand_rate',
  'lead_time_days',
  'auto_replenish',
] as const;

const VALID_CATEGORIES: WaxCategory[] = [
  'Raw Fragments',
  'Sculpted Shards',
  'Botanical Melts',
  'Sealing Wax',
  'Studio Bulk',
];

const VALID_GRADES: QualityGrade[] = [
  'Grade A+ Lab Certified',
  'Grade A Artisanal',
  'Studio Reserve',
];

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportProductsToCsv(products: WaxProduct[]): string {
  const rows: string[] = [CSV_HEADERS.join(',')];

  for (const product of products) {
    for (const variant of product.variants) {
      const line = [
        product.name,
        product.subtitle,
        product.category,
        product.grade,
        product.batchCode,
        product.origin,
        product.purityPercent,
        variant.sku,
        variant.designName,
        variant.cutGeometry,
        variant.scentProfile,
        variant.colorHex,
        variant.weightGrams,
        variant.meltPointC,
        variant.priceUsd,
        variant.bulkPriceUsd,
        getVariantTotalStock(variant),
        variant.dailyDemandRate,
        variant.leadTimeDays,
        variant.autoReplenish ? 'true' : 'false',
      ].map(escapeCsvCell);

      rows.push(line.join(','));
    }
  }

  return rows.join('\n');
}

export function getSampleCatalogCsv(): string {
  const sampleRows = [
    CSV_HEADERS.join(','),
    [
      'Solis Saffron Beeswax Cubes',
      'Hand-cut saffron infused apiary wax shards for studio casting',
      'Raw Fragments',
      'Grade A+ Lab Certified',
      'CV-2612-SL',
      'Jaipur, IN',
      '99.4',
      'CV-SL-CUB-250',
      'Saffron Gold Facets',
      'Beveled 20mm Cubes',
      'Warm Saffron & Wild Honey',
      '#D97706',
      '250',
      '63.8',
      '38',
      '29',
      '80',
      '4.2',
      '5',
      'true',
    ]
      .map(escapeCsvCell)
      .join(','),
    [
      'Solis Saffron Beeswax Cubes',
      'Hand-cut saffron infused apiary wax shards for studio casting',
      'Raw Fragments',
      'Grade A+ Lab Certified',
      'CV-2612-SL',
      'Jaipur, IN',
      '99.4',
      'CV-SL-SLB-500',
      'Raw Honeycomb Reserve Slab',
      'Scored Studio Bars (500g)',
      'Unscented Saffron Capping',
      '#B45309',
      '500',
      '64.1',
      '64',
      '50',
      '60',
      '2.8',
      '5',
      'true',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  return sampleRows.join('\n');
}

/**
 * RFC-4180 compliant CSV tokenizer supporting quoted fields, escaped quotes, and embedded commas.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, ''); // strip UTF-8 BOM if present

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

export interface ParsedCsvRow {
  productName: string;
  subtitle: string;
  category: WaxCategory;
  grade: QualityGrade;
  batchCode: string;
  origin: string;
  purityPercent: number;
  variant: Omit<DesignVariant, 'id'>;
}

export interface CsvImportParseResult {
  rows: ParsedCsvRow[];
  errors: string[];
  uniqueProductCount: number;
}

function pickCategoryImage(category: WaxCategory): string {
  switch (category) {
    case 'Sculpted Shards':
      return PRODUCT_IMAGES.obsidianSlate;
    case 'Botanical Melts':
      return PRODUCT_IMAGES.botanicalSage;
    case 'Sealing Wax':
      return PRODUCT_IMAGES.crimsonSealing;
    case 'Studio Bulk':
      return PRODUCT_IMAGES.alabasterCeramic;
    default:
      return PRODUCT_IMAGES.amberHoneycomb;
  }
}

export function distributeStockAcrossWarehouses(
  totalUnits: number,
  warehouseIds: string[]
): Record<string, number> {
  const safeIds = warehouseIds.length > 0 ? warehouseIds : ['wh-us-east'];
  const safeTotal = Math.max(0, Math.round(totalUnits));
  const perHub = Math.floor(safeTotal / safeIds.length);
  const remainder = safeTotal - perHub * safeIds.length;
  const allocation: Record<string, number> = {};
  safeIds.forEach((id, idx) => {
    allocation[id] = perHub + (idx === 0 ? remainder : 0);
  });
  return allocation;
}

export function parseCatalogCsv(
  csvText: string,
  warehouseIds: string[],
  defaultSupplierId = 'sup-nordic'
): CsvImportParseResult {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2) {
    return {
      rows: [],
      errors: ['CSV must contain a header row and at least one product data row.'],
      uniqueProductCount: 0,
    };
  }

  const headerMap = new Map<string, number>();
  rawRows[0].forEach((header, idx) => {
    headerMap.set(header.toLowerCase().replace(/\s+/g, '_'), idx);
  });

  const requiredCols = ['product_name', 'sku', 'design_name', 'price_usd'];
  const missingCols = requiredCols.filter((col) => !headerMap.has(col));
  if (missingCols.length > 0) {
    return {
      rows: [],
      errors: [`Missing required CSV column(s): ${missingCols.join(', ')}`],
      uniqueProductCount: 0,
    };
  }

  const getCell = (row: string[], key: string): string => {
    const idx = headerMap.get(key);
    return idx !== undefined ? (row[idx] ?? '').trim() : '';
  };

  const parsedRows: ParsedCsvRow[] = [];
  const errors: string[] = [];
  const seenProducts = new Set<string>();

  for (let i = 1; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    const lineNum = i + 1;
    const productName = getCell(row, 'product_name');
    const sku = getCell(row, 'sku').toUpperCase();
    const designName = getCell(row, 'design_name');
    const priceNum = Number(getCell(row, 'price_usd'));

    if (!productName || !sku || !designName) {
      errors.push(`Row ${lineNum}: product_name, sku, and design_name are required.`);
      continue;
    }
    if (Number.isNaN(priceNum) || priceNum <= 0) {
      errors.push(`Row ${lineNum} (${sku}): price_usd must be a positive number.`);
      continue;
    }

    const rawCategory = getCell(row, 'category') as WaxCategory;
    const category: WaxCategory = VALID_CATEGORIES.includes(rawCategory)
      ? rawCategory
      : 'Raw Fragments';

    const rawGrade = getCell(row, 'grade') as QualityGrade;
    const grade: QualityGrade = VALID_GRADES.includes(rawGrade)
      ? rawGrade
      : 'Grade A+ Lab Certified';

    const bulkPriceRaw = Number(getCell(row, 'bulk_price_usd'));
    const bulkPriceUsd =
      !Number.isNaN(bulkPriceRaw) && bulkPriceRaw > 0
        ? bulkPriceRaw
        : Math.round(priceNum * 0.78 * 100) / 100;

    const weightRaw = Number(getCell(row, 'weight_grams'));
    const weightGrams = !Number.isNaN(weightRaw) && weightRaw > 0 ? Math.round(weightRaw) : 250;

    const meltRaw = Number(getCell(row, 'melt_point_c'));
    const meltPointC = !Number.isNaN(meltRaw) && meltRaw > 30 ? meltRaw : 63.5;

    const stockRaw = Number(getCell(row, 'total_stock'));
    const totalStock = !Number.isNaN(stockRaw) && stockRaw >= 0 ? Math.round(stockRaw) : 40;

    const demandRaw = Number(getCell(row, 'daily_demand_rate'));
    const dailyDemandRate = !Number.isNaN(demandRaw) && demandRaw > 0 ? demandRaw : 3.2;

    const leadRaw = Number(getCell(row, 'lead_time_days'));
    const leadTimeDays = !Number.isNaN(leadRaw) && leadRaw >= 1 ? Math.round(leadRaw) : 6;

    const purityRaw = Number(getCell(row, 'purity_percent'));
    const purityPercent =
      !Number.isNaN(purityRaw) && purityRaw >= 80 && purityRaw <= 100 ? purityRaw : 99.1;

    const colorCandidate = getCell(row, 'color_hex');
    const colorHex = /^#[0-9a-fA-F]{6}$/.test(colorCandidate) ? colorCandidate : '#B45309';

    const autoReplenishRaw = getCell(row, 'auto_replenish').toLowerCase();
    const autoReplenish = autoReplenishRaw === '' ? true : autoReplenishRaw !== 'false';

    seenProducts.add(productName.toLowerCase());

    parsedRows.push({
      productName,
      subtitle:
        getCell(row, 'subtitle') ||
        'Lab-certified multi-design wax fragments imported for global WMS fulfillment',
      category,
      grade,
      batchCode: getCell(row, 'batch_code') || `CV-CSV-${lineNum}`,
      origin: getCell(row, 'origin') || 'Rotterdam, NL',
      purityPercent,
      variant: {
        sku,
        designName,
        cutGeometry: getCell(row, 'cut_geometry') || 'Hand-Beveled Shards',
        scentProfile: getCell(row, 'scent_profile') || 'Unscented Natural Wax',
        colorHex,
        weightGrams,
        meltPointC,
        priceUsd: priceNum,
        bulkPriceUsd,
        stockByWarehouse: distributeStockAcrossWarehouses(totalStock, warehouseIds),
        dailyDemandRate,
        leadTimeDays,
        supplierId: defaultSupplierId,
        autoReplenish,
      },
    });
  }

  return {
    rows: parsedRows,
    errors,
    uniqueProductCount: seenProducts.size,
  };
}

export function mergeImportedCsvIntoCatalog(
  existingProducts: WaxProduct[],
  parsedRows: ParsedCsvRow[],
  warehouses: WarehouseNode[]
): {
  nextProducts: WaxProduct[];
  productsCreated: number;
  variantsAdded: number;
  variantsUpdated: number;
} {
  const nextProducts = existingProducts.map((p) => ({
    ...p,
    variants: [...p.variants],
  }));

  let productsCreated = 0;
  let variantsAdded = 0;
  let variantsUpdated = 0;
  const whIds = warehouses.map((w) => w.id);

  for (let idx = 0; idx < parsedRows.length; idx += 1) {
    const row = parsedRows[idx];
    const existingProd = nextProducts.find(
      (p) => p.name.toLowerCase() === row.productName.toLowerCase()
    );

    if (existingProd) {
      const existingVariantIdx = existingProd.variants.findIndex(
        (v) => v.sku.toLowerCase() === row.variant.sku.toLowerCase()
      );
      if (existingVariantIdx >= 0) {
        const currentVar = existingProd.variants[existingVariantIdx];
        existingProd.variants[existingVariantIdx] = {
          ...currentVar,
          ...row.variant,
          id: currentVar.id,
        };
        variantsUpdated += 1;
      } else {
        existingProd.variants.push({
          ...row.variant,
          id: `var-csv-${Date.now()}-${idx}`,
        });
        variantsAdded += 1;
      }
    } else {
      const newProduct: WaxProduct = {
        id: `prod-csv-${Date.now()}-${idx}`,
        name: row.productName,
        subtitle: row.subtitle,
        category: row.category,
        grade: row.grade,
        batchCode: row.batchCode,
        origin: row.origin,
        purityPercent: row.purityPercent,
        description: `${row.subtitle}. Verified through CeraVault 14-point wax integrity and melt-point testing across ${whIds.length} WMS hubs.`,
        imageUrl: pickCategoryImage(row.category),
        featured: true,
        viewsCount: 1,
        addToCartCount: 0,
        variants: [
          {
            ...row.variant,
            id: `var-csv-${Date.now()}-${idx}`,
          },
        ],
      };
      nextProducts.unshift(newProduct);
      productsCreated += 1;
      variantsAdded += 1;
    }
  }

  return {
    nextProducts,
    productsCreated,
    variantsAdded,
    variantsUpdated,
  };
}
