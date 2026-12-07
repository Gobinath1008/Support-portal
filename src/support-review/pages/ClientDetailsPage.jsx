import React, { useState } from 'react';
import { Pencil, Check, X, RotateCcw } from 'lucide-react';
import {
  DEFAULT_CLIENT_INFO,
  loadClientInfo,
  saveClientInfo,
} from '../utils/clientInfoStorage';

export default function ClientDetailsPage() {
  const [clientInfo, setClientInfo] = useState(() => loadClientInfo());
  const [draft, setDraft] = useState(clientInfo);
  const [isEditing, setIsEditing] = useState(false);

  const activeData = isEditing ? draft : clientInfo;
  const webTotal =
    activeData.webSupport + activeData.webDelivery + activeData.webImplementation;
  const windowsTotal = activeData.windowsSupport;
  const totalClients = webTotal + windowsTotal;

  const handleEdit = () => {
    setDraft(clientInfo);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setDraft(clientInfo);
    setIsEditing(false);
  };

  const handleSave = () => {
    setClientInfo(draft);
    saveClientInfo(draft);
    setIsEditing(false);
  };

  const handleReset = () => {
    const reset = { ...DEFAULT_CLIENT_INFO };
    setDraft(reset);
    setClientInfo(reset);
    saveClientInfo(reset);
    setIsEditing(false);
  };

  const updateField = (field, rawValue) => {
    const parsed = parseInt(rawValue, 10);
    const nextVal = Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
    setDraft((prev) => ({ ...prev, [field]: nextVal }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Client Details</h2>
          <p className="mt-1 text-sm text-slate-600">
            Client Information summary across Web and Windows deployments (used in PPT Slide 2).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isEditing ? (
            <button
              type="button"
              onClick={handleEdit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#006B81] hover:bg-[#005668] rounded-lg transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Details</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Default</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-[#f3f7ef] rounded-2xl border border-[#d6e4cc] p-6 sm:p-10 shadow-xs">
        <h3 className="text-2xl sm:text-3xl font-bold text-[#1f5132] mb-8 font-serif">
          Client Information
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Big Circle: Total Clients */}
          <div className="lg:col-span-4 flex justify-center">
            <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-full bg-[#b8dbac] border-2 border-[#234d32] flex flex-col items-center justify-center shadow-xs">
              <span className="text-6xl font-bold text-[#1f5132] tabular-nums leading-none">
                {totalClients}
              </span>
              <span className="mt-3 text-lg font-medium text-[#1f5132]">
                Total Clients
              </span>
            </div>
          </div>

          {/* Right Containers: Web & Windows */}
          <div className="lg:col-span-8 space-y-5">
            {/* Web Container */}
            <div className="bg-[#dfebd6] border border-[#234d32] rounded-xl p-5 flex flex-col md:flex-row md:items-center gap-5">
              <div className="md:w-32 shrink-0">
                <div className="text-2xl font-bold text-[#1f5132]">Web</div>
                <div className="text-sm font-medium text-[#2d6a45] mt-0.5 tabular-nums">
                  {webTotal} clients
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                {/* Web Support */}
                <div className="bg-white border border-[#234d32] rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[140px]">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      value={draft.webSupport}
                      onChange={(e) => updateField('webSupport', e.target.value)}
                      className="w-20 text-center text-2xl font-bold text-[#1f5132] border border-slate-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#006B81]"
                    />
                  ) : (
                    <span className="text-4xl font-bold text-[#1f5132] tabular-nums leading-none">
                      {activeData.webSupport}
                    </span>
                  )}
                  <span className="mt-2 text-sm font-bold text-[#2d6a45]">
                    Support
                  </span>
                  {isEditing ? (
                    <div className="mt-2 flex items-center gap-1 text-xs">
                      <input
                        type="number"
                        min="0"
                        value={draft.webSupportAmc}
                        onChange={(e) => updateField('webSupportAmc', e.target.value)}
                        className="w-14 text-center font-bold text-slate-900 bg-[#f6b82d]/30 border border-[#d99b16] rounded px-1.5 py-0.5 focus:outline-none"
                      />
                      <span className="text-slate-700 font-medium">under AMC</span>
                    </div>
                  ) : (
                    <span className="mt-2.5 inline-block px-3 py-1 rounded-full bg-[#f6b82d] border border-[#234d32] text-xs font-bold text-slate-900 tabular-nums">
                      {activeData.webSupportAmc} under AMC
                    </span>
                  )}
                </div>

                {/* Web Delivery */}
                <div className="bg-white border border-[#234d32] rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[140px]">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      value={draft.webDelivery}
                      onChange={(e) => updateField('webDelivery', e.target.value)}
                      className="w-20 text-center text-2xl font-bold text-[#1f5132] border border-slate-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#006B81]"
                    />
                  ) : (
                    <span className="text-4xl font-bold text-[#1f5132] tabular-nums leading-none">
                      {activeData.webDelivery}
                    </span>
                  )}
                  <span className="mt-2 text-sm font-bold text-[#2d6a45]">
                    Delivery
                  </span>
                </div>

                {/* Web Implementation */}
                <div className="bg-white border border-[#234d32] rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[140px]">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      value={draft.webImplementation}
                      onChange={(e) => updateField('webImplementation', e.target.value)}
                      className="w-20 text-center text-2xl font-bold text-[#1f5132] border border-slate-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#006B81]"
                    />
                  ) : (
                    <span className="text-4xl font-bold text-[#1f5132] tabular-nums leading-none">
                      {activeData.webImplementation}
                    </span>
                  )}
                  <span className="mt-2 text-sm font-bold text-[#2d6a45]">
                    Implementation
                  </span>
                </div>
              </div>
            </div>

            {/* Windows Container */}
            <div className="bg-[#dfebd6] border border-[#234d32] rounded-xl p-5 flex flex-col md:flex-row md:items-center gap-5">
              <div className="md:w-32 shrink-0">
                <div className="text-2xl font-bold text-[#1f5132]">Windows</div>
                <div className="text-sm font-medium text-[#2d6a45] mt-0.5 tabular-nums">
                  {windowsTotal} clients
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                {/* Windows Support */}
                <div className="bg-white border border-[#234d32] rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[140px]">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      value={draft.windowsSupport}
                      onChange={(e) => updateField('windowsSupport', e.target.value)}
                      className="w-20 text-center text-2xl font-bold text-[#1f5132] border border-slate-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#006B81]"
                    />
                  ) : (
                    <span className="text-4xl font-bold text-[#1f5132] tabular-nums leading-none">
                      {activeData.windowsSupport}
                    </span>
                  )}
                  <span className="mt-2 text-sm font-bold text-[#2d6a45]">
                    Support
                  </span>
                  {isEditing ? (
                    <div className="mt-2 flex items-center gap-1 text-xs">
                      <input
                        type="number"
                        min="0"
                        value={draft.windowsSupportAmc}
                        onChange={(e) => updateField('windowsSupportAmc', e.target.value)}
                        className="w-14 text-center font-bold text-slate-900 bg-[#f6b82d]/30 border border-[#d99b16] rounded px-1.5 py-0.5 focus:outline-none"
                      />
                      <span className="text-slate-700 font-medium">under AMC</span>
                    </div>
                  ) : (
                    <span className="mt-2.5 inline-block px-3 py-1 rounded-full bg-[#f6b82d] border border-[#234d32] text-xs font-bold text-slate-900 tabular-nums">
                      {activeData.windowsSupportAmc} under AMC
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
