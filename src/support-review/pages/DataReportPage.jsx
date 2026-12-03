import React, { useEffect, useState } from 'react';
import { FileDown, Trash2, FileText, Layers, Check } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { exportReportToPpt } from '../utils/pptExporter';

export default function DataReportPage() {
  const { reportItems, removeReportItem, clearReportItems } = useDashboard();
  const [pptDownloaded, setPptDownloaded] = useState(false);

  useEffect(() => {
    setPptDownloaded(false);
  }, [reportItems]);

  const handleDownloadPpt = async () => {
    if (reportItems.length === 0 || pptDownloaded) return;
    await exportReportToPpt(reportItems);
    setPptDownloaded(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Data Report</h2>
          <p className="mt-1 text-sm text-slate-600">
            Collected sections from your dashboard tabs. Exporting to PPT automatically includes the Cover, Client Information, and Thank You slides.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {reportItems.length > 0 && (
            <button
              type="button"
              onClick={clearReportItems}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear Report
            </button>
          )}
          <button
            type="button"
            disabled={reportItems.length === 0 || pptDownloaded}
            onClick={handleDownloadPpt}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors shadow-xs ${
              pptDownloaded
                ? 'bg-emerald-600 text-white cursor-default'
                : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
            }`}
          >
            {pptDownloaded ? (
              <>
                <Check className="w-4 h-4" />
                <span>PPT Downloaded</span>
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                <span>Download PPT ({reportItems.length})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {reportItems.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">No Report Items Added Yet</h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Visit <strong>Month-wise Defect Summary</strong>, <strong>Live Status</strong>,{' '}
            <strong>Released Summary</strong>, <strong>Raised vs Released</strong>, or{' '}
            <strong>Monthly Ticket Tracker</strong> and click <strong>Download</strong> to collect
            sections here for PPT export.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {reportItems.map((item, idx) => (
            <section
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                      <Layers className="w-3 h-3" />
                      {item.sourceTab}
                    </span>
                    <span className="text-xs text-slate-400">
                      Added {new Date(item.addedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {idx + 1}. {item.title}
                  </h3>
                  {item.subtitle && <p className="text-xs text-slate-500 mt-0.5">{item.subtitle}</p>}
                </div>

                <button
                  type="button"
                  onClick={() => removeReportItem(item.id)}
                  title="Remove from Data Report"
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {item.kpis && item.kpis.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                  {item.kpis.map((k, kIdx) => (
                    <div
                      key={kIdx}
                      className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5"
                    >
                      <p className="text-[11px] font-semibold uppercase text-slate-500">
                        {k.label}
                      </p>
                      <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                        {k.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {item.table && item.table.headers && item.table.rows && (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 font-semibold uppercase border-b border-slate-200">
                      <tr>
                        {item.table.headers.map((h, hIdx) => (
                          <th key={hIdx} className="px-3 py-2 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {item.table.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {item.notes && item.notes.length > 0 && (
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-5">
                  {item.notes.map((n, nIdx) => (
                    <li key={nIdx}>{n}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
