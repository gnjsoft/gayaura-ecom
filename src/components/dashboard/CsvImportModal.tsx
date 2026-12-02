import React, { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { getSampleCatalogCsv, parseCatalogCsv } from '../../utils/catalogCsv';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function CsvImportModal({ open, onClose }: CsvImportModalProps) {
  const { warehouses, suppliers, importCatalogFromCsv } = useStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [submitErrors, setSubmitErrors] = useState<string[]>([]);

  const warehouseIds = useMemo(() => warehouses.map((w) => w.id), [warehouses]);

  const preview = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseCatalogCsv(csvText, warehouseIds, suppliers[0]?.id ?? 'sup-nordic');
  }, [csvText, warehouseIds, suppliers]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setSubmitErrors([]);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    const sample = getSampleCatalogCsv();
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ceravault-catalog-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleLoadSample = () => {
    setCsvText(getSampleCatalogCsv());
    setFileName('sample-wax-catalog.csv');
    setSubmitErrors([]);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) {
      setSubmitErrors(['Upload a .csv file or paste CSV rows before importing.']);
      return;
    }
    const result = importCatalogFromCsv(csvText);
    if (!result.ok) {
      setSubmitErrors(result.errors);
      return;
    }
    setCsvText('');
    setFileName(null);
    setSubmitErrors([]);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
    >
      <div className="bg-white border border-zinc-200 rounded-xl max-w-2xl w-full shadow-xl my-auto overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 id="csv-import-title" className="font-display text-lg font-medium text-slate-900">
              Import Wax Catalog via CSV
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Rows sharing the same product name group automatically as multi-design variants.
              Existing SKUs update price &amp; stock in place.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import modal"
            className="p-1 text-zinc-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleImportSubmit} className="p-6 space-y-5">
          {/* File Drop / Picker & Template Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#FAFAFA] border border-zinc-200 rounded-lg">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-slate-700 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 truncate">
                  {fileName ? `Loaded: ${fileName}` : 'Choose a .csv catalog file'}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Required columns: product_name, sku, design_name, price_usd
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                aria-label="Upload CSV catalog file"
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-zinc-300 rounded-md hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Choose File
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-md hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Template
              </button>
            </div>
          </div>

          {/* Direct Paste / Preview Editor */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="csv-raw-input" className="text-xs font-medium text-slate-900">
                CSV Content (Upload or Paste Directly)
              </label>
              <button
                type="button"
                onClick={handleLoadSample}
                className="text-xs font-medium text-amber-800 hover:text-amber-900 cursor-pointer"
              >
                Load Sample 2-Design CSV
              </button>
            </div>
            <textarea
              id="csv-raw-input"
              rows={7}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setSubmitErrors([]);
              }}
              placeholder="product_name,category,sku,design_name,price_usd,total_stock&#10;Solis Saffron Beeswax Cubes,Raw Fragments,CV-SL-CUB-250,Saffron Gold Facets,38,80"
              className="w-full p-3 text-xs font-mono bg-white border border-zinc-200 rounded-md text-slate-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* Live Validation & Parse Preview */}
          {preview && (
            <div className="p-3.5 rounded-lg border border-zinc-200 bg-[#FAFAFA] text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-900">
                  Ready to import:{' '}
                  <span className="font-mono tabular-nums">
                    {preview.uniqueProductCount} product(s) · {preview.rows.length} design variant(s)
                  </span>
                </span>
                {preview.errors.length === 0 ? (
                  <span className="text-emerald-700 font-medium">Validation passed</span>
                ) : (
                  <span className="text-red-700 font-medium">
                    {preview.errors.length} row issue(s)
                  </span>
                )}
              </div>

              {preview.errors.length > 0 && (
                <ul className="text-red-700 space-y-0.5 list-disc pl-4">
                  {preview.errors.slice(0, 4).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {submitErrors.length > 0 && (
            <div
              role="alert"
              className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md space-y-1"
            >
              {submitErrors.map((err, i) => (
                <p key={i}>{err}</p>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-zinc-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-200 rounded-md hover:bg-zinc-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!preview || preview.rows.length === 0}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              Import into Catalog &amp; WMS
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
