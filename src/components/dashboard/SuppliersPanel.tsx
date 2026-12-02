import React, { useMemo, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { computeSupplierScore, formatMoney } from '../../utils/commerceEngine';

export function SuppliersPanel() {
  const { suppliers, currency, recordSupplierAudit } = useStore();
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [onTimeInput, setOnTimeInput] = useState('97.5');
  const [defectInput, setDefectInput] = useState('0.4');

  const rankedSuppliers = useMemo(() => {
    return suppliers
      .map((s) => ({
        ...s,
        score: computeSupplierScore(s),
      }))
      .sort((a, b) => b.score - a.score);
  }, [suppliers]);

  const avgOnTime = (
    suppliers.reduce((sum, s) => sum + s.onTimeDeliveryRate, 0) / Math.max(1, suppliers.length)
  ).toFixed(1);

  const avgDefect = (
    suppliers.reduce((sum, s) => sum + s.defectRate, 0) / Math.max(1, suppliers.length)
  ).toFixed(2);

  const totalSpendUsd = suppliers.reduce((sum, s) => sum + s.annualSpendUsd, 0);

  const startAudit = (id: string, currentOnTime: number, currentDefect: number) => {
    setAuditingId(id);
    setOnTimeInput(String(currentOnTime));
    setDefectInput(String(currentDefect));
  };

  const handleAuditSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const onTime = Number(onTimeInput);
    const defect = Number(defectInput);
    if (Number.isNaN(onTime) || Number.isNaN(defect)) return;
    recordSupplierAudit(id, onTime, defect);
    setAuditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-200 rounded-lg p-5">
          <p className="text-xs text-zinc-500">Network On-Time Delivery</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {avgOnTime}%
          </p>
          <p className="text-xs text-zinc-500 mt-0.5">Across {suppliers.length} certified refineries</p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-lg p-5">
          <p className="text-xs text-zinc-500">Avg Wax Defect / Melt Rate</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {avgDefect}%
          </p>
          <p className="text-xs text-zinc-500 mt-0.5">Target ceiling &le; 1.00% per lot</p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-lg p-5">
          <p className="text-xs text-zinc-500">Annualized Procurement Spend</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {formatMoney(totalSpendUsd, currency)}
          </p>
          <p className="text-xs text-zinc-500 mt-0.5">Converted live to {currency}</p>
        </div>
      </div>

      {/* Supplier Performance Table */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Global Refinery &amp; Pigment Supplier Scorecard
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Composite reliability index weights on-time delivery (50%), lot purity &amp; zero-melt
            rate (35%), and lead-time speed (15%).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-zinc-500">
                <th className="py-3 px-4">Supplier &amp; Specialty</th>
                <th className="py-3 px-4 text-right">Reliability</th>
                <th className="py-3 px-4 text-right">On-Time</th>
                <th className="py-3 px-4 text-right">Defect Rate</th>
                <th className="py-3 px-4 text-right">Lead Time</th>
                <th className="py-3 px-4 text-right">Annual Spend</th>
                <th className="py-3 px-4 text-right">QA Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {rankedSuppliers.map((supplier) => (
                <React.Fragment key={supplier.id}>
                  <tr className="hover:bg-zinc-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">{supplier.name}</p>
                      <p className="text-zinc-500">
                        {supplier.region} · {supplier.specialty}
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {supplier.sustainabilityCert} · Last audit {supplier.lastAuditDate}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          supplier.score >= 92
                            ? 'text-emerald-700'
                            : supplier.score >= 82
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {supplier.score.toFixed(1)} / 100
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {supplier.onTimeDeliveryRate.toFixed(1)}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {supplier.defectRate.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-600">
                      {supplier.avgLeadTimeDays} days
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatMoney(supplier.annualSpendUsd, currency)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          startAudit(
                            supplier.id,
                            supplier.onTimeDeliveryRate,
                            supplier.defectRate
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-zinc-200 rounded hover:bg-zinc-100 whitespace-nowrap cursor-pointer"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        Log Audit
                      </button>
                    </td>
                  </tr>

                  {auditingId === supplier.id && (
                    <tr className="bg-[#FAFAFA]">
                      <td colSpan={7} className="px-6 py-4 border-t border-zinc-200">
                        <form
                          onSubmit={(e) => handleAuditSubmit(e, supplier.id)}
                          className="flex flex-wrap items-end gap-4"
                        >
                          <div>
                            <label className="block text-xs text-zinc-600 mb-1">
                              Updated On-Time Delivery (%)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="50"
                              max="100"
                              value={onTimeInput}
                              onChange={(e) => setOnTimeInput(e.target.value)}
                              className="w-36 px-2.5 py-1.5 bg-white border border-zinc-200 rounded font-mono text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-zinc-600 mb-1">
                              Updated Wax Defect / Melt (%)
                            </label>
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              max="15"
                              value={defectInput}
                              onChange={(e) => setDefectInput(e.target.value)}
                              className="w-36 px-2.5 py-1.5 bg-white border border-zinc-200 rounded font-mono text-slate-900"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
                            >
                              Save Audit
                            </button>
                            <button
                              type="button"
                              onClick={() => setAuditingId(null)}
                              className="px-3 py-1.5 text-xs text-zinc-600 border border-zinc-200 bg-white rounded hover:bg-zinc-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
