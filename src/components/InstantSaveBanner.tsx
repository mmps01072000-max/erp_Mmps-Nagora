import React, { useState } from 'react';
import { CheckCircle2, CloudOff, Loader2, RefreshCw } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { resolveErpMasterSettings } from '../lib/erpMasterSettingsUtils';

/**
 * Compact bottom-center instant confirmation bar for ALL 45 ERP sections.
 * Shows live database save progress & instant green confirmation right where the user is working
 * so they never have to look up at the top header or guess whether their save completed.
 */
export const InstantSaveBanner: React.FC = () => {
  const { liveSaveNotice, pendingSyncCount, retryPendingCloudSync, coreDirectory } = useErp();
  const [retrying, setRetrying] = useState(false);
  const masterSettings = resolveErpMasterSettings(
    coreDirectory.customTemplateConfigs?.erpMasterSettings
  );

  if (liveSaveNotice.state === 'idle' && pendingSyncCount === 0) {
    return null;
  }

  // Respect user toggle for save toast, while ALWAYS showing offline warning if unsynced edits exist
  if (!masterSettings.ui.showInstantSaveBanner && pendingSyncCount === 0 && liveSaveNotice.state !== 'offline') {
    return null;
  }

  const effectiveState =
    liveSaveNotice.state === 'offline' || (liveSaveNotice.state === 'idle' && pendingSyncCount > 0)
      ? 'offline'
      : liveSaveNotice.state;

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await retryPendingCloudSync();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 print:hidden pointer-events-none px-3 w-full max-w-md flex justify-center"
    >
      {effectiveState === 'saving' && (
        <div className="pointer-events-auto flex items-center gap-2.5 bg-[#0F2744] text-white px-4 py-2.5 rounded-xl shadow-lg border border-white/15 text-xs sm:text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
          <span className="truncate">
            {liveSaveNotice.labelHi
              ? `${liveSaveNotice.labelHi} — डेटाबेस में सेव हो रहा है...`
              : 'डेटाबेस में सेव हो रहा है...'}
          </span>
        </div>
      )}

      {effectiveState === 'saved' && (
        <div className="pointer-events-auto flex items-center gap-2 bg-emerald-700 text-white px-4 py-2.5 rounded-xl shadow-lg border border-emerald-500/40 text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
          <span className="truncate">
            {liveSaveNotice.labelHi
              ? `${liveSaveNotice.labelHi} — डेटाबेस में पक्का सेव हो गया`
              : 'डेटाबेस में पक्का सेव हो गया'}
          </span>
        </div>
      )}

      {effectiveState === 'offline' && (
        <div className="pointer-events-auto flex items-center gap-2.5 bg-amber-950 text-amber-50 px-4 py-2.5 rounded-xl shadow-lg border border-amber-500/40 text-xs sm:text-sm font-medium">
          <CloudOff className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="leading-tight">
            फोन/PC में सुरक्षित है (नेटवर्क से सिंक बाकी)
          </span>
          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-semibold text-xs hover:bg-amber-300 disabled:opacity-60 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            {retrying ? 'सेव...' : 'अभी सेव करें'}
          </button>
        </div>
      )}
    </div>
  );
};
