import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileText, Sparkles } from 'lucide-react';
import { Language, MediaDoc, Notice, SchoolSettings } from '../types/erp';
import { formatDateDMY } from '../lib/mediaUtils';
import { OfficialSchoolNoticeCard } from './OfficialSchoolNoticeCard';

interface PortalNoticeBoardListProps {
  notices: Notice[];
  settings: SchoolSettings;
  mediaCache: Record<string, MediaDoc>;
  lang: Language;
  initialOlderVisible?: number;
}

/**
 * Displays ONLY the newest notice expanded at top, while keeping all older
 * notices minimized in a compact clickable archive list (matching the public website).
 */
export const PortalNoticeBoardList: React.FC<PortalNoticeBoardListProps> = ({
  notices,
  settings,
  mediaCache,
  lang,
  initialOlderVisible = 6,
}) => {
  const [expandedOldNoticeId, setExpandedOldNoticeId] = useState<string | null>(null);
  const [showAllOld, setShowAllOld] = useState(false);

  if (!notices || notices.length === 0) {
    return (
      <p className="text-xs text-slate-500 py-4 text-center">
        {lang === 'hi' ? 'अभी कोई सक्रिय सूचना उपलब्ध नहीं है।' : 'No active notices posted yet.'}
      </p>
    );
  }

  const latestNotice = notices[0];
  const olderNotices = notices.slice(1);
  const visibleOlder = showAllOld ? olderNotices : olderNotices.slice(0, initialOlderVisible);

  return (
    <div className="space-y-3.5">
      {/* 1. Latest Notice Expanded */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#D90429] text-white text-[10.5px] font-black uppercase tracking-wide shadow-2xs">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>
              {lang === 'hi' ? 'नवीनतम सूचना (Latest Notice)' : 'Latest Official Notice'}
            </span>
          </span>
          <span className="text-[11px] font-bold text-slate-500 font-mono">
            {formatDateDMY(latestNotice.date)}
          </span>
        </div>
        <OfficialSchoolNoticeCard
          key={latestNotice.id}
          notice={latestNotice}
          settings={settings}
          mediaCache={mediaCache}
          lang={lang}
        />
      </div>

      {/* 2. Older Notices Minimized as Compact Clickable List */}
      {olderNotices.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#0B1D51] shrink-0" />
              <h4 className="text-xs font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? `पुरानी सूचनाओं की सूची (${olderNotices.length})`
                  : `Previous Notices (${olderNotices.length})`}
              </h4>
            </div>
            <span className="text-[10.5px] font-semibold text-slate-500">
              {lang === 'hi' ? 'पढ़ने के लिए क्लिक करें' : 'Click any row to view'}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {visibleOlder.map((n, idx) => {
              const isOpen = expandedOldNoticeId === n.id;
              const title = lang === 'hi' ? n.titleHi || n.titleEn : n.titleEn || n.titleHi;
              return (
                <div key={n.id} className="transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedOldNoticeId((prev) => (prev === n.id ? null : n.id))}
                    className={`w-full px-3.5 py-2 flex items-center justify-between gap-2.5 text-left cursor-pointer hover:bg-amber-50/70 transition-colors ${
                      isOpen ? 'bg-amber-50/80' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-[10.5px] font-mono font-bold text-slate-400 shrink-0 w-4">
                        {idx + 1}.
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0B1D51] font-mono text-[10px] font-bold shrink-0">
                        {formatDateDMY(n.date)}
                      </span>
                      {n.isImportant && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-[#D90429] text-[9.5px] font-black uppercase shrink-0">
                          {lang === 'hi' ? 'अति आवश्यक' : 'IMPORTANT'}
                        </span>
                      )}
                      <span className="text-xs font-bold text-slate-800 truncate">{title}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-[10.5px] font-bold text-[#0B1D51] shrink-0">
                      <span>
                        {isOpen
                          ? lang === 'hi'
                            ? 'बंद करें'
                            : 'Hide'
                          : lang === 'hi'
                          ? 'देखें'
                          : 'View'}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="p-3 bg-slate-50/80 border-t border-slate-200">
                      <OfficialSchoolNoticeCard
                        notice={n}
                        settings={settings}
                        mediaCache={mediaCache}
                        lang={lang}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {olderNotices.length > initialOlderVisible && (
            <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 text-center">
              <button
                type="button"
                onClick={() => setShowAllOld((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0018A8] hover:text-[#D90429] cursor-pointer"
              >
                {showAllOld ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'कम सूचनाएं दिखाएँ' : 'Show Fewer Notices'}</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'hi'
                        ? `सभी ${olderNotices.length} पुरानी सूचनाएं देखें`
                        : `Show All ${olderNotices.length} Previous Notices`}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
