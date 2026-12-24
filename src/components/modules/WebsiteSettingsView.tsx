import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Palette,
  Megaphone,
  BookOpen,
  Award,
  Phone,
  CheckCircle2,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Eye,
  Sparkles,
  Clock,
  MapPin,
  Bus,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import {
  ErpSystemThemeId,
  WebsiteCmsConfig,
  WebsiteThemeId,
} from '../../types/erp';
import {
  DEFAULT_WEBSITE_CMS_CONFIG,
  ERP_SYSTEM_THEMES,
  getMergedWebsiteConfig,
  WEBSITE_THEMES,
} from '../../lib/websiteThemeUtils';
import { DEFAULT_SCHOOL_CREST, generateId, resolveMediaUri } from '../../lib/mediaUtils';
import { sanitizeMobile10, isValidMobile10 } from '../../lib/validationUtils';
import { SubTabSelectEventDetail } from '../Layout';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';

type WebsiteSubTab =
  | 'hero_admission'
  | 'themes'
  | 'about_principal'
  | 'academics_achievements'
  | 'contact_preview';

export const WebsiteSettingsView: React.FC = () => {
  const {
    lang,
    userRole,
    accessControl,
    activeSession,
    coreDirectory,
    mediaCache,
    updateCoreDirectory,
  } = useErp();

  const allowedWebsiteSubTabs = useMemo<WebsiteSubTab[]>(() => {
    const all: WebsiteSubTab[] = [
      'hero_admission',
      'themes',
      'about_principal',
      'academics_achievements',
      'contact_preview',
    ];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'website', id)
    );
  }, [userRole, accessControl.permissions]);

  const [subTab, setSubTab] = useState<WebsiteSubTab>(
    () => allowedWebsiteSubTabs[0] || 'hero_admission'
  );
  useReportActiveSubTab('website', subTab);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (allowedWebsiteSubTabs.length > 0 && !allowedWebsiteSubTabs.includes(subTab)) {
      setSubTab(allowedWebsiteSubTabs[0]);
    }
  }, [allowedWebsiteSubTabs, subTab]);

  const savedConfig = getMergedWebsiteConfig(
    coreDirectory.websiteConfig,
    coreDirectory.settings.activeAcademicYear || activeSession
  );

  const [draft, setDraft] = useState<WebsiteCmsConfig>(savedConfig);

  useEffect(() => {
    setDraft(
      getMergedWebsiteConfig(
        coreDirectory.websiteConfig,
        coreDirectory.settings.activeAcademicYear || activeSession
      )
    );
  }, [coreDirectory.websiteConfig, coreDirectory.settings.activeAcademicYear, activeSession]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<SubTabSelectEventDetail>;
      if (
        custom.detail?.tab === 'website' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'website', custom.detail.subTab)
      ) {
        setSubTab(custom.detail.subTab as WebsiteSubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  const updateField = <K extends keyof WebsiteCmsConfig>(
    key: K,
    value: WebsiteCmsConfig[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveWebsiteConfig = (customDraft?: WebsiteCmsConfig) => {
    const target = customDraft || draft;
    if (target.whatsappInquiryPhone && !isValidMobile10(target.whatsappInquiryPhone)) {
      setFeedback(
        lang === 'hi'
          ? 'त्रुटि: WhatsApp पूछताछ मोबाइल नंबर ठीक 10 अंकों का होना चाहिए (6, 7, 8 या 9 से शुरू होने वाला)।'
          : 'Error: WhatsApp Inquiry Mobile Number must be an exact 10-digit number.'
      );
      return;
    }

    const updated: WebsiteCmsConfig = {
      ...target,
      updatedAt: new Date().toISOString(),
    };

    updateCoreDirectory((prev) => ({
      ...prev,
      websiteConfig: updated,
    }));

    if (typeof window !== 'undefined') {
      localStorage.setItem('mmps_erp_system_theme', updated.erpSystemTheme);
      window.dispatchEvent(
        new CustomEvent('erp:theme-changed', { detail: updated.erpSystemTheme })
      );
    }

    setFeedback(
      lang === 'hi'
        ? '✓ वेबसाइट सेटिंग्स, कंटेंट और थीम सफलतापूर्वक सेव होकर लाइव वेबसाइट (mmpsnagora.in) पर अपडेट हो गए हैं!'
        : '✓ Website Settings, Content & Theme saved and published live!'
    );
  };

  const handleQuickApplyNewSessionBanner = () => {
    const sess = draft.admissionSessionLabel || activeSession || '2026-27';
    const nextDraft: WebsiteCmsConfig = {
      ...draft,
      admissionOpenEnabled: true,
      topBannerTextHi: `नवीन शैक्षणिक सत्र ${sess} में प्रवेश प्रारंभ (${draft.recognizedClassesText || 'Nursery से कक्षा 10वीं तक'})`,
      topBannerTextEn: `Admissions Open for Session ${sess} (${draft.recognizedClassesText || 'Nursery to Class 10'})`,
      marqueeTickerHi: `★ मदनी मेमोरियल पब्लिक स्कूल, नगोरा में नवीन सत्र ${sess} के लिए प्रवेश प्रारंभ हैं ★ ऑनलाइन प्रवेश फॉर्म वेबसाइट पर उपलब्ध है ★ छात्र एवं अभिभावक पोर्टल 24×7 लाइव है ★`,
      marqueeTickerEn: `★ Admissions Open for Session ${sess} at Madani Memorial Public School, Nagora ★ Submit Online Admission Form Today ★`,
    };
    setDraft(nextDraft);
    handleSaveWebsiteConfig(nextDraft);
  };

  const handleResetDefaults = () => {
    const fresh = {
      ...DEFAULT_WEBSITE_CMS_CONFIG,
      admissionSessionLabel: activeSession || '2026-27',
    };
    setDraft(fresh);
    handleSaveWebsiteConfig(fresh);
  };

  const activeWebsiteTheme =
    WEBSITE_THEMES[draft.websiteTheme] || WEBSITE_THEMES.ROYAL_NAVY_CRIMSON;

  const schoolLogo = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0B1D51] to-[#D90429] text-white flex items-center justify-center shadow-xs shrink-0">
            <Globe className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-slate-900">
              {lang === 'hi'
                ? 'वेबसाइट सेटिंग्स एवं थीम स्टूडियो (Website CMS & Theme Studio)'
                : 'Public Website Settings & Theme Studio'}
            </h1>
            <p className="text-xs text-slate-600">
              {lang === 'hi'
                ? 'यहाँ से स्कूल वेबसाइट का हर टेक्स्ट, नए सत्र का एडमिशन ओपन बैनर, वेबसाइट थीम और ERP सिस्टम थीम मैन्युअली बदलें'
                : 'Customize every website section, Admission Open session banner, public website theme, and ERP theme'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'डिफ़ॉल्ट रीसेट' : 'Reset Defaults'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('contact_preview')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'लाइव वेबसाइट प्रीव्यू' : 'Live Website Preview'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSaveWebsiteConfig()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] hover:opacity-95 text-white text-xs font-black cursor-pointer shadow-sm"
          >
            <Save className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {lang === 'hi'
                ? 'वेबसाइट पर बदलाव सेव और पब्लिश करें'
                : 'Save & Publish to Website'}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-800 hover:underline text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
        {[
          {
            id: 'hero_admission' as WebsiteSubTab,
            icon: Megaphone,
            labelHi: '1. एडमिशन ओपन व मुख्य बैनर',
            labelEn: '1. Admission Banner & Hero',
          },
          {
            id: 'themes' as WebsiteSubTab,
            icon: Palette,
            labelHi: '2. वेबसाइट व ERP थीम्स (Themes)',
            labelEn: '2. Website & ERP Themes',
          },
          {
            id: 'about_principal' as WebsiteSubTab,
            icon: BookOpen,
            labelHi: '3. विद्यालय परिचय व प्राचार्य संदेश',
            labelEn: '3. About & Principal Message',
          },
          {
            id: 'academics_achievements' as WebsiteSubTab,
            icon: Award,
            labelHi: '4. शैक्षणिक विभाग व उपलब्धियां',
            labelEn: '4. Academics & Achievements',
          },
          {
            id: 'contact_preview' as WebsiteSubTab,
            icon: Eye,
            labelHi: '5. संपर्क व लाइव वेबसाइट प्रीव्यू',
            labelEn: '5. Contact & Live Preview',
          },
        ]
          .filter((tabItem) => allowedWebsiteSubTabs.includes(tabItem.id))
          .map((tabItem) => {
          const Icon = tabItem.icon;
          const active = subTab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setSubTab(tabItem.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B1D51] text-amber-300 shadow-2xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? tabItem.labelHi : tabItem.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: ADMISSION OPEN BANNER & HERO SECTION EDITOR                  */}
      {/* =================================================================== */}
      {subTab === 'hero_admission' && (
        <div className="space-y-5">
          {/* Admission Open Quick Control Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? '📢 नए सत्र के लिए एडमिशन ओपन (Admission Open) बैनर और टिकर सेटिंग'
                    : '📢 New Session Admission Open Banner & Running Ticker'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'नया शैक्षणिक सत्र शुरू होने पर यहाँ से एक क्लिक में एडमिशन ओपन का सत्र और मैसेज अपडेट करें'
                    : 'Update the active admission session and announcement banner shown at the top of your website'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-black text-emerald-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.admissionOpenEnabled}
                    onChange={(e) => updateField('admissionOpenEnabled', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>
                    {draft.admissionOpenEnabled
                      ? lang === 'hi'
                        ? 'प्रवेश प्रारंभ (Admission Open: चालू)'
                        : 'Admission Open: ACTIVE'
                      : lang === 'hi'
                      ? 'प्रवेश बंद (Admission Closed)'
                      : 'Admission Closed'}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleQuickApplyNewSessionBanner}
                  className="px-3.5 py-2 rounded-xl bg-[#0018A8] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  {lang === 'hi'
                    ? `सत्र ${draft.admissionSessionLabel} बैनर ऑटो-अपडेट करें`
                    : `Auto-Fill Banner for Session ${draft.admissionSessionLabel}`}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'प्रवेश सत्र (Admission Session Year)'
                    : 'Admission Session Year'}
                </label>
                <input
                  value={draft.admissionSessionLabel}
                  onChange={(e) => updateField('admissionSessionLabel', e.target.value)}
                  placeholder="e.g. 2026-27 or 2027-28"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-mono font-bold text-[#D90429]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'मान्यता प्राप्त कक्षाएं (Classes Offered)'
                    : 'Recognized Classes Label'}
                </label>
                <input
                  value={draft.recognizedClassesText}
                  onChange={(e) => updateField('recognizedClassesText', e.target.value)}
                  placeholder="Nursery – 10th"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? 'विद्यालय समय (School Timing)' : 'School Timing'}
                </label>
                <input
                  value={draft.schoolTimingText}
                  onChange={(e) => updateField('schoolTimingText', e.target.value)}
                  placeholder="8:00 AM – 2:30 PM"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'टॉप एडमिशन ओपन बैनर (हिंदी में)'
                    : 'Top Admission Open Banner (Hindi)'}
                </label>
                <input
                  value={draft.topBannerTextHi}
                  onChange={(e) => updateField('topBannerTextHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'टॉप एडमिशन ओपन बैनर (English में)'
                    : 'Top Admission Open Banner (English)'}
                </label>
                <input
                  value={draft.topBannerTextEn}
                  onChange={(e) => updateField('topBannerTextEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'चलती हुई मुख्य सूचना पट्टी / Marquee Ticker (हिंदी)'
                    : 'Running Announcement Marquee Ticker (Hindi)'}
                </label>
                <input
                  value={draft.marqueeTickerHi}
                  onChange={(e) => updateField('marqueeTickerHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'चलती हुई मुख्य सूचना पट्टी / Marquee Ticker (English)'
                    : 'Running Announcement Marquee Ticker (English)'}
                </label>
                <input
                  value={draft.marqueeTickerEn}
                  onChange={(e) => updateField('marqueeTickerEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Website Header & Hero Section Text Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2.5">
              {lang === 'hi'
                ? '🏫 वेबसाइट हेडर (स्कूल का नाम व पता) और मुख्य हीरो सेक्शन (Hero Section)'
                : '🏫 Website Header Identity & Main Hero Banner Content'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  वेबसाइट हेडर स्कूल नाम (हिंदी)
                </label>
                <input
                  value={draft.headerTitleHi}
                  onChange={(e) => updateField('headerTitleHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Website Header School Name (English)
                </label>
                <input
                  value={draft.headerTitleEn}
                  onChange={(e) => updateField('headerTitleEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  वेबसाइट हेडर पता (हिंदी)
                </label>
                <input
                  value={draft.headerAddressHi}
                  onChange={(e) => updateField('headerAddressHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Website Header Address (English)
                </label>
                <input
                  value={draft.headerAddressEn}
                  onChange={(e) => updateField('headerAddressEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  हीरो मुख्य शीर्षक (Hero Main Title - हिंदी)
                </label>
                <input
                  value={draft.heroTitleHi}
                  onChange={(e) => updateField('heroTitleHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  हीरो हाईलाइट शब्द (Golden Highlight Text - हिंदी)
                </label>
                <input
                  value={draft.heroTitleHighlightHi}
                  onChange={(e) => updateField('heroTitleHighlightHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold text-amber-700"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Hero Main Title (English)
                </label>
                <input
                  value={draft.heroTitleEn}
                  onChange={(e) => updateField('heroTitleEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Hero Highlight Phrase (English)
                </label>
                <input
                  value={draft.heroTitleHighlightEn}
                  onChange={(e) => updateField('heroTitleHighlightEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold text-amber-700"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  हीरो विवरण पैराग्राफ (Hero Description - हिंदी)
                </label>
                <textarea
                  rows={2}
                  value={draft.heroSubtitleHi}
                  onChange={(e) => updateField('heroSubtitleHi', e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  Hero Description Paragraph (English)
                </label>
                <textarea
                  rows={2}
                  value={draft.heroSubtitleEn}
                  onChange={(e) => updateField('heroSubtitleEn', e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: WEBSITE THEMES & ERP SYSTEM THEMES STUDIO                    */}
      {/* =================================================================== */}
      {subTab === 'themes' && (
        <div className="space-y-6">
          {/* 1. Public Website Theme Selector */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? '🎨 1. पब्लिक स्कूल वेबसाइट थीम्स (Classic, Old Heritage, Modern, Emerald, Gurukul, Executive)'
                  : '🎨 1. Public School Website Themes'}
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? 'नीचे से अपनी पसंद की वेबसाइट थीम चुनें — सेव करते ही आपकी पब्लिक वेबसाइट (mmpsnagora.in) का पूरा लुक बदल जाएगा:'
                  : 'Choose a visual theme for your public school website:'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(Object.keys(WEBSITE_THEMES) as WebsiteThemeId[]).map((tKey) => {
                const th = WEBSITE_THEMES[tKey];
                const isSelected = draft.websiteTheme === tKey;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => {
                      const next = { ...draft, websiteTheme: tKey };
                      setDraft(next);
                      handleSaveWebsiteConfig(next);
                    }}
                    className={`text-left rounded-2xl border-2 p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-[#D90429] bg-rose-50/40 shadow-md ring-2 ring-[#D90429]/20'
                        : 'border-slate-200 hover:border-blue-400 bg-white'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {th.previewSwatches.map((hex, i) => (
                            <span
                              key={i}
                              className="w-6 h-6 rounded-lg border border-black/15 shadow-2xs inline-block"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        {isSelected && (
                          <span className="px-2.5 py-0.5 rounded-md bg-[#D90429] text-white text-[10px] font-black">
                            {lang === 'hi' ? '✓ सक्रिय थीम' : '✓ ACTIVE'}
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs sm:text-sm font-black text-slate-900">
                        {lang === 'hi' ? th.nameHi : th.nameEn}
                      </h3>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {lang === 'hi' ? th.descHi : th.descEn}
                      </p>
                    </div>

                    {/* Mini Live Header Bar Preview inside Card */}
                    <div className={`rounded-xl p-2.5 ${th.heroBg} border ${th.heroBorder}`}>
                      <div className="text-[10px] font-black truncate">{draft.headerTitleHi}</div>
                      <div className={`text-[10px] font-bold ${th.heroAccentText} truncate`}>
                        {draft.heroTitleHighlightHi}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. ERP System Workspace Theme Selector */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? '🖥️ 2. स्कूल लॉगिन ERP सिस्टम थीम्स (ERP Workspace & Sidebar Appearance)'
                  : '🖥️ 2. ERP System Workspace Themes (Inside Login)'}
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? 'स्कूल लॉगिन के अंदर के डैशबोर्ड, साइडबार और बैकग्राउंड को आकर्षक बनाने के लिए सिस्टम थीम चुनें:'
                  : 'Select an appearance theme for the logged-in ERP workspace, sidebar, and top command bar:'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(Object.keys(ERP_SYSTEM_THEMES) as ErpSystemThemeId[]).map((eKey) => {
                const eth = ERP_SYSTEM_THEMES[eKey];
                const isSelected = draft.erpSystemTheme === eKey;
                return (
                  <button
                    key={eKey}
                    type="button"
                    onClick={() => {
                      const next = { ...draft, erpSystemTheme: eKey };
                      setDraft(next);
                      handleSaveWebsiteConfig(next);
                    }}
                    className={`text-left rounded-2xl border-2 p-4 transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      isSelected
                        ? 'border-[#0018A8] bg-blue-50/50 shadow-md ring-2 ring-[#0018A8]/20'
                        : 'border-slate-200 hover:border-blue-400 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {eth.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-6 h-6 rounded-lg border border-black/15 shadow-2xs inline-block"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {isSelected && (
                        <span className="px-2.5 py-0.5 rounded-md bg-[#0018A8] text-white text-[10px] font-black">
                          {lang === 'hi' ? '✓ लागू' : '✓ APPLIED'}
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs sm:text-sm font-black text-slate-900">
                      {lang === 'hi' ? eth.nameHi : eth.nameEn}
                    </h3>
                    <p className="text-[11px] text-slate-600">{eth.descHi}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Website Section Visibility Toggles */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-black text-[#0B1D51]">
              {lang === 'hi'
                ? '👁️ वेबसाइट सेक्शन ऑन / ऑफ नियंत्रण (Show / Hide Website Sections)'
                : '👁️ Website Section Visibility Controls'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {[
                {
                  key: 'showNoticeBoard' as const,
                  labelHi: '1. विद्यालय सूचना पटल (Notice Board)',
                  labelEn: '1. Official School Notice Board',
                },
                {
                  key: 'showAboutSection' as const,
                  labelHi: '2. विद्यालय परिचय व प्राचार्य संदेश',
                  labelEn: '2. About School & Principal Desk',
                },
                {
                  key: 'showAcademicWings' as const,
                  labelHi: '3. शैक्षणिक विभाग (Nursery – 10th Wings)',
                  labelEn: '3. Academic Wings (Nursery – 10th)',
                },
                {
                  key: 'showTransportStrip' as const,
                  labelHi: '4. ग्रामीण बस रूट व वाहन सुविधा',
                  labelEn: '4. Connected Village Bus Routes',
                },
                {
                  key: 'showAchievementsSection' as const,
                  labelHi: '5. विद्यालय गौरव व उपलब्धियां (Achievements)',
                  labelEn: '5. School Achievements & Highlights',
                },
                {
                  key: 'showAdmissionForm' as const,
                  labelHi: '6. ऑनलाइन प्रवेश पूछताछ फॉर्म',
                  labelEn: '6. Online Admission Inquiry Form',
                },
              ].map((sec) => (
                <label
                  key={sec.key}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold text-slate-800"
                >
                  <span>{lang === 'hi' ? sec.labelHi : sec.labelEn}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft[sec.key])}
                    onChange={(e) => updateField(sec.key, e.target.checked)}
                    className="w-4 h-4 accent-[#0018A8]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: ABOUT SCHOOL, PRINCIPAL MESSAGE & HIGHLIGHTS                 */}
      {/* =================================================================== */}
      {subTab === 'about_principal' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2.5">
              {lang === 'hi'
                ? '📖 विद्यालय परिचय एवं प्राचार्य संदेश (About School & Principal Message)'
                : '📖 About School & Principal Desk Message'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  परिचय शीर्षक (About Heading - हिंदी)
                </label>
                <input
                  value={draft.aboutTitleHi}
                  onChange={(e) => updateField('aboutTitleHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  About Heading (English)
                </label>
                <input
                  value={draft.aboutTitleEn}
                  onChange={(e) => updateField('aboutTitleEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  विद्यालय परिचय का पूरा विवरण (About School Paragraph - हिंदी)
                </label>
                <textarea
                  rows={3}
                  value={draft.aboutDescriptionHi}
                  onChange={(e) => updateField('aboutDescriptionHi', e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  About School Detailed Paragraph (English)
                </label>
                <textarea
                  rows={3}
                  value={draft.aboutDescriptionEn}
                  onChange={(e) => updateField('aboutDescriptionEn', e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  प्राचार्य संदेश (Principal Message Quote - हिंदी)
                </label>
                <textarea
                  rows={2}
                  value={draft.principalMessageHi}
                  onChange={(e) => updateField('principalMessageHi', e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Principal Message Quote (English)
                </label>
                <textarea
                  rows={2}
                  value={draft.principalMessageEn}
                  onChange={(e) => updateField('principalMessageEn', e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
            </div>
          </div>

          {/* School Key Features / Highlights Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? '✨ विद्यालय की प्रमुख विशेषताएं (Key School Features Bullet List)'
                  : '✨ Key School Features & Highlights'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  updateField('features', [
                    ...draft.features,
                    {
                      id: generateId('feat'),
                      hi: 'नई विद्यालय विशेषता यहाँ लिखें',
                      en: 'New School Feature Highlight',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0018A8] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? '+ नई विशेषता जोड़ें' : '+ Add Highlight'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {draft.features.map((feat, idx) => (
                <div
                  key={feat.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="md:col-span-5">
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      विशेषता #{idx + 1} (हिंदी)
                    </label>
                    <input
                      value={feat.hi}
                      onChange={(e) => {
                        const next = [...draft.features];
                        next[idx] = { ...feat, hi: e.target.value };
                        updateField('features', next);
                      }}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white font-semibold"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      Feature #{idx + 1} (English)
                    </label>
                    <input
                      value={feat.en}
                      onChange={(e) => {
                        const next = [...draft.features];
                        next[idx] = { ...feat, en: e.target.value };
                        updateField('features', next);
                      }}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white font-semibold"
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          'features',
                          draft.features.filter((f) => f.id !== feat.id)
                        )
                      }
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete Feature"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: ACADEMIC WINGS, TRANSPORT & ACHIEVEMENTS EDITOR              */}
      {/* =================================================================== */}
      {subTab === 'academics_achievements' && (
        <div className="space-y-6">
          {/* Academic Wings Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2.5">
              {lang === 'hi'
                ? '🎓 शैक्षणिक विभाग एवं कक्षाएं (Pre-Primary, Primary, Middle, High School)'
                : '🎓 Academic Wings & Curriculum Cards'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {draft.academicWings.map((wing, idx) => (
                <div
                  key={wing.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">
                        Wing Badge
                      </label>
                      <input
                        value={wing.badge}
                        onChange={(e) => {
                          const next = [...draft.academicWings];
                          next[idx] = { ...wing, badge: e.target.value };
                          updateField('academicWings', next);
                        }}
                        className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">
                        Classes Covered
                      </label>
                      <input
                        value={wing.classes}
                        onChange={(e) => {
                          const next = [...draft.academicWings];
                          next[idx] = { ...wing, classes: e.target.value };
                          updateField('academicWings', next);
                        }}
                        className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-bold text-[#D90429]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">
                      विभाग का नाम (हिंदी)
                    </label>
                    <input
                      value={wing.titleHi}
                      onChange={(e) => {
                        const next = [...draft.academicWings];
                        next[idx] = { ...wing, titleHi: e.target.value };
                        updateField('academicWings', next);
                      }}
                      className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">
                      विवरण (हिंदी)
                    </label>
                    <textarea
                      rows={2}
                      value={wing.descHi}
                      onChange={(e) => {
                        const next = [...draft.academicWings];
                        next[idx] = { ...wing, descHi: e.target.value };
                        updateField('academicWings', next);
                      }}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* School Achievements / Toppers Showcase Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? '🏆 विद्यालय गौरव, टॉपर्स एवं कैंपस उपलब्धियां (School Achievements Showcase)'
                    : '🏆 School Achievements, Toppers & Campus Highlights'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'यहाँ जोड़े गए कार्ड्स वेबसाइट पर उपलब्धियों और टॉपर्स सेक्शन में दिखाई देंगे'
                    : 'Cards added here are displayed in the Achievements section on the public website'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateField('achievements', [
                    ...draft.achievements,
                    {
                      id: generateId('ach'),
                      titleHi: 'नई उपलब्धि / टॉपर सम्मान',
                      titleEn: 'New School Achievement / Merit',
                      subtitleHi: 'उपलब्धि का संक्षिप्त विवरण यहाँ लिखें',
                      subtitleEn: 'Brief description of this achievement',
                      category: 'TOPPER',
                      badgeText: 'MERIT ACHIEVEMENT',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D90429] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? '+ नई उपलब्धि / टॉपर जोड़ें' : '+ Add Achievement'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {draft.achievements.map((ach, idx) => (
                <div
                  key={ach.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={ach.badgeText}
                      onChange={(e) => {
                        const next = [...draft.achievements];
                        next[idx] = { ...ach, badgeText: e.target.value };
                        updateField('achievements', next);
                      }}
                      placeholder="Badge e.g. 100% RESULT"
                      className="h-7 px-2 border border-slate-300 rounded bg-white text-[10px] font-black text-[#D90429]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          'achievements',
                          draft.achievements.filter((a) => a.id !== ach.id)
                        )
                      }
                      className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">
                      शीर्षक (हिंदी)
                    </label>
                    <input
                      value={ach.titleHi}
                      onChange={(e) => {
                        const next = [...draft.achievements];
                        next[idx] = { ...ach, titleHi: e.target.value };
                        updateField('achievements', next);
                      }}
                      className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">
                      विवरण (हिंदी)
                    </label>
                    <textarea
                      rows={2}
                      value={ach.subtitleHi}
                      onChange={(e) => {
                        const next = [...draft.achievements];
                        next[idx] = { ...ach, subtitleHi: e.target.value };
                        updateField('achievements', next);
                      }}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: CONTACT DETAILS & LIVE PUBLIC WEBSITE PREVIEW                */}
      {/* =================================================================== */}
      {subTab === 'contact_preview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2.5">
              {lang === 'hi'
                ? '📞 वेबसाइट संपर्क, कार्यालय समय एवं फुटर सेटिंग्स'
                : '📞 Website Contact Details, Office Hours & Footer'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'WhatsApp प्रवेश पूछताछ नंबर (10 अंक)'
                    : 'WhatsApp Admission Inquiry Mobile (10 Digits)'}
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={draft.whatsappInquiryPhone}
                  onChange={(e) =>
                    updateField('whatsappInquiryPhone', sanitizeMobile10(e.target.value))
                  }
                  placeholder={coreDirectory.settings.phone || '10-digit WhatsApp No'}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-mono font-bold"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  {draft.whatsappInquiryPhone
                    ? `${draft.whatsappInquiryPhone.length}/10 अंक`
                    : 'खाली छोड़ने पर स्कूल का मुख्य फ़ोन नंबर उपयोग होगा'}
                </span>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? 'कार्यालय संपर्क समय' : 'School Office Hours'}
                </label>
                <input
                  value={draft.officeTimingsText}
                  onChange={(e) => updateField('officeTimingsText', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? 'फुटर कॉपीराइट टेक्स्ट (हिंदी)' : 'Footer Copyright (Hindi)'}
                </label>
                <input
                  value={draft.footerCopyrightHi}
                  onChange={(e) => updateField('footerCopyrightHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* LIVE INTERACTIVE PUBLIC WEBSITE PREVIEW */}
          <div className="bg-white border-2 border-[#0B1D51] rounded-2xl overflow-hidden shadow-lg">
            <div className="bg-[#0B1D51] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-300" />
                <span className="text-xs sm:text-sm font-black">
                  {lang === 'hi'
                    ? `लाइव वेबसाइट प्रीव्यू (चयनित थीम: ${activeWebsiteTheme.nameHi})`
                    : `Live Public Website Preview (${activeWebsiteTheme.nameEn})`}
                </span>
              </div>
              <span className="text-[11px] text-amber-300 font-mono">
                https://mmpsnagora.in
              </span>
            </div>

            <div className={`p-4 sm:p-6 space-y-5 ${activeWebsiteTheme.pageBg} ${activeWebsiteTheme.fontClass}`}>
              {/* Top Ribbon Preview */}
              <div className={`${activeWebsiteTheme.topRibbonBg} px-4 py-2 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2`}>
                <span className="inline-flex items-center gap-1.5 font-extrabold">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {draft.admissionOpenEnabled
                      ? lang === 'hi'
                        ? draft.topBannerTextHi
                        : draft.topBannerTextEn
                      : lang === 'hi'
                      ? `सत्र ${draft.admissionSessionLabel} — आधिकारिक विद्यालय पोर्टल`
                      : `Session ${draft.admissionSessionLabel} — Official School Portal`}
                  </span>
                </span>
                <span className="text-[11px] opacity-90">{draft.headerAddressHi}</span>
              </div>

              {/* Hero Preview */}
              <div className={`${activeWebsiteTheme.heroBg} rounded-2xl p-6 border-b-4 ${activeWebsiteTheme.heroBorder} grid grid-cols-1 lg:grid-cols-12 gap-6 items-center`}>
                <div className="lg:col-span-7 space-y-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 border border-white/20 text-xs font-extrabold">
                    <Award className="w-3.5 h-3.5 text-amber-300" />
                    <span>{lang === 'hi' ? draft.heroBadgeHi : draft.heroBadgeEn}</span>
                  </span>
                  <h2 className="text-xl sm:text-3xl font-black leading-tight">
                    {lang === 'hi' ? draft.heroTitleHi : draft.heroTitleEn}{' '}
                    <span className={activeWebsiteTheme.heroAccentText}>
                      {lang === 'hi' ? draft.heroTitleHighlightHi : draft.heroTitleHighlightEn}
                    </span>
                  </h2>
                  <p className="text-xs sm:text-sm opacity-90 leading-relaxed">
                    {lang === 'hi' ? draft.heroSubtitleHi : draft.heroSubtitleEn}
                  </p>
                </div>
                <div className="lg:col-span-5 bg-white text-slate-900 rounded-2xl p-4 border-2 border-amber-400 space-y-3">
                  <div className="flex justify-center p-2 bg-slate-50 rounded-xl">
                    <img
                      src={schoolLogo}
                      alt={draft.headerTitleEn}
                      className="h-16 w-auto object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="text-center">
                    <h3 className={`text-sm font-black ${activeWebsiteTheme.sectionHeadingColor}`}>
                      {draft.headerTitleHi}
                    </h3>
                    <p className="text-[11px] font-bold text-[#D90429]">{draft.headerAddressHi}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">School Timing</span>
                      <strong className="flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-[#D90429]" />
                        <span>{draft.schoolTimingText}</span>
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">Classes</span>
                      <strong className="block mt-0.5 text-[#0018A8]">
                        {draft.recognizedClassesText}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
