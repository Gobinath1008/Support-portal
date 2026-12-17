import React, { useEffect, useMemo, useState } from 'react';
import { FileDown, FileText, Layers, Check, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { exportReportToPpt } from '../utils/pptExporter';
import {
  REPORT_PAGE_ORDER,
  isPageFilterApplied,
  buildOrderedSupportReviewReport,
} from '../utils/reportBuilder';
import NoDataBanner from '../components/NoDataBanner';

export default function DataReportPage() {
  const { data, filters, meetingSlides } = useDashboard();
  const [pptDownloaded, setPptDownloaded] = useState(false);
  const [alertMessage, setAlertMessage] = useState(null);

  const { items: orderedItems, missingPages } = useMemo(
    () => buildOrderedSupportReviewReport(data, filters),
    [data, filters]
  );
  const exportableMeetingSlides = meetingSlides.filter(
    (slide) => slide.title.trim() || slide.content.trim()
  );
  const readyFilterCount = REPORT_PAGE_ORDER.filter((page) =>
    isPageFilterApplied(filters?.[page.filterKey || page.key])
  ).length;
  const reportSectionCount = orderedItems.length || readyFilterCount;
  const totalReportCount = REPORT_PAGE_ORDER.length + exportableMeetingSlides.length;
  const readyReportCount = reportSectionCount + exportableMeetingSlides.length;

  useEffect(() => {
    setPptDownloaded(false);
    setAlertMessage(null);
  }, [filters, data]);

  if (!data) {
    return <NoDataBanner />;
  }

  const canDownload = missingPages.length === 0 && orderedItems.length === 6;

  const handleDownloadPpt = async () => {
    if (missingPages.length > 0) {
      const msg = `Filter apply pannala: ${missingPages.join(', ')}. Ella 6 pages-layum filter apply pannuna thaan PPT download panna mudiyum.`;
      setAlertMessage(msg);
      window.alert(msg);
      return;
    }
    if (pptDownloaded) return;
    await exportReportToPpt(orderedItems, meetingSlides);
    setPptDownloaded(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Download Report</h2>
          <p className="mt-1 text-sm text-slate-600">
            All 6 filtered sections and your editable meeting slides are combined in order for PPT export.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPpt}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors shadow-xs shrink-0 ${
            pptDownloaded
              ? 'bg-emerald-600 text-white cursor-default'
              : canDownload
                ? 'bg-[#006B81] text-white hover:bg-[#005567] cursor-pointer'
                : 'bg-slate-200 text-slate-600 hover:bg-slate-300 cursor-pointer'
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
              <span>Download PPT ({readyReportCount}/{totalReportCount})</span>
            </>
          )}
        </button>
      </div>

      {/* Filter Completion Alert / Checklist */}
      {missingPages.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-bold">
                {alertMessage || 'Please apply filters on all 6 pages before downloading the PPT:'}
              </p>
              <p className="text-xs text-amber-800 mt-1">
                Missing filters on: <strong>{missingPages.join(', ')}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-1">
            {REPORT_PAGE_ORDER.map((page, idx) => {
              const ready = isPageFilterApplied(filters?.[page.filterKey || page.key]);
              return (
                <div
                  key={page.key}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium ${
                    ready
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-white border-amber-300 text-amber-900'
                  }`}
                >
                  {ready ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span className="truncate">
                    {idx + 1}. {page.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {orderedItems.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <div className="w-14 h-14 rounded-full bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto mb-4">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">Complete Filters on All 6 Pages</h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-lg mx-auto">
            Apply filters on <strong>1. Month-wise Defect Summary</strong>,{' '}
            <strong>2. IOP</strong>, <strong>3. Live Stoppage Summary</strong>,{' '}
            <strong>4. Released Summary</strong>, <strong>5. Raised vs Released</strong>, and{' '}
            <strong>6. Monthly Ticket Tracker</strong>.
            Once all 6 have filters applied, you can download the ordered PPT here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {orderedItems.map((item, idx) => (
            <section
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E6F3F6] text-[#006B81]">
                    <Layers className="w-3 h-3" />
                    Slide {idx + 1}: {item.sourceTab}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {idx + 1}. {item.title}
                  </h3>
                  {item.subtitle && <p className="text-xs text-slate-500 mt-0.5">{item.subtitle}</p>}
                </div>
              </div>

              {item.kpis && item.kpis.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                  {item.kpis.map((k, kIdx) => (
                    <div
                      key={kIdx}
                      className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5"
                    >
                      <p className="text-xs font-semibold text-slate-500">
                        {k.label}
                      </p>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-lg font-bold text-slate-900">{k.value}</span>
                        {k.badge && (
                          <span className="text-xs font-semibold text-slate-500">{k.badge}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {item.table && (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs border-collapse [&_th]:border-r [&_th]:border-slate-800 [&_th:last-child]:border-r-0 [&_td]:border-r [&_td]:border-slate-200 [&_td:last-child]:border-r-0 [&_tbody_td]:h-9">
                    <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                      <tr>
                        {item.table.headers.map((h, hIdx) => (
                          <th key={hIdx} className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {item.table.rows.map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx === item.table.rows.length - 1 ? 'bg-slate-100 font-bold' : ''}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      <section className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Additional Slides Included in PPT</h3>
          <p className="mt-1 text-sm text-slate-600">
            {exportableMeetingSlides.length} editable meeting slide
            {exportableMeetingSlides.length === 1 ? '' : 's'} will be added after the report sections.
            Edit them from the Additional Slides tab.
          </p>
        </div>
        {exportableMeetingSlides.map((slide, index) => (
          <section
            key={slide.id}
            className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs"
          >
            <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E6F3F6] text-[#006B81]">
              Slide {REPORT_PAGE_ORDER.length + index + 1}
            </span>
            <h4 className="mt-2 text-sm font-bold text-slate-900">
              {slide.title.trim() || 'Meeting Update'}
            </h4>
            {slide.content.trim() && (
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                {slide.content}
              </p>
            )}
          </section>
        ))}
      </section>
    </div>
  );
}
