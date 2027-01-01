import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Palette,
  Megaphone,
  BookOpen,
  Award,
  CheckCircle2,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Eye,
  Sparkles,
  Clock,
  Sliders,
  Music,
  Upload,
  ArrowUp,
  ArrowDown,
  Volume2,
  Bus,
  ShieldCheck,
  Image as ImageIcon,
  Calendar,
  Headphones,
  Play,
  Square,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import {
  ErpSystemThemeId,
  LiveWatchStyleId,
  WebsiteActionButtonItem,
  WebsiteButtonActionType,
  WebsiteButtonColorStyle,
  WebsiteCmsConfig,
  WebsiteMelodyStyle,
  WebsiteServiceCardItem,
  WebsiteSfxStyle,
  WebsiteShowcaseCardItem,
  WebsiteThemeId,
} from '../../types/erp';
import {
  DEFAULT_NAV_LABELS,
  DEFAULT_PARENT_SERVICES,
  DEFAULT_ROYAL_ACTION_BUTTONS,
  DEFAULT_SHOWCASE_CARDS,
  DEFAULT_WEBSITE_CMS_CONFIG,
  ERP_SYSTEM_THEMES,
  getMergedWebsiteConfig,
  SHOWCASE_GRADIENT_PRESETS,
  SHOWCASE_IMAGE_PRESETS,
  WEBSITE_THEMES,
} from '../../lib/websiteThemeUtils';
import {
  compressImageToDataUri,
  DEFAULT_SCHOOL_CREST,
  formatFileSize,
  generateId,
  readFileAsDataUri,
  resolveMediaUri,
} from '../../lib/mediaUtils';
import { BrandSizeCustomizerModal } from '../BrandSizeCustomizerModal';
import { sanitizeMobile10, isValidMobile10 } from '../../lib/validationUtils';
import { SubTabSelectEventDetail } from '../Layout';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import {
  deleteCustomAudioFromIdb,
  MELODY_PRESET_OPTIONS,
  saveCustomAudioToIdb,
  SFX_PRESET_OPTIONS,
  websiteSoundEngine,
} from '../../lib/websiteSoundEngine';
import { LIVE_WATCH_STYLE_OPTIONS, LiveCalendarWatch } from '../LiveCalendarWatch';

type WebsiteSubTab =
  | 'hero_admission'
  | 'showcase_buttons'
  | 'themes'
  | 'about_principal'
  | 'academics_achievements'
  | 'contact_preview';

const ACTION_OPTIONS: Array<{ value: WebsiteButtonActionType; labelHi: string; labelEn: string }> = [
  { value: 'admission', labelHi: 'ऑनलाइन प्रवेश फॉर्म (#admission)', labelEn: 'Online Admission Form' },
  { value: 'result', labelHi: 'ऑनलाइन रिजल्ट पोर्टल (/?portal=result)', labelEn: 'Online Result Portal' },
  { value: 'student_login', labelHi: 'छात्र / अभिभावक लॉगिन', labelEn: 'Student / Parent Login' },
  { value: 'teacher_login', labelHi: 'शिक्षक / स्टाफ लॉगिन', labelEn: 'Teacher / Staff Login' },
  { value: 'admin_login', labelHi: 'एडमिन / प्राचार्य लॉगिन', labelEn: 'Admin / Principal Login' },
  { value: 'bus_driver', labelHi: 'लाइव बस GPS ट्रैकर ऐप', labelEn: 'Live Bus GPS Tracker' },
  { value: 'verify', labelHi: 'TC / रसीद सत्यापन सेक्शन', labelEn: 'Document / TC Verification' },
  { value: 'notices', labelHi: 'सूचना पटल सेक्शन', labelEn: 'Notice Board Section' },
  { value: 'about', labelHi: 'विद्यालय परिचय सेक्शन', labelEn: 'About School Section' },
  { value: 'academics', labelHi: 'शैक्षणिक विभाग सेक्शन', labelEn: 'Academic Wings Section' },
  { value: 'facilities', labelHi: 'सुविधाएं व बस रूट सेक्शन', labelEn: 'Facilities & Bus Routes' },
  { value: 'contact', labelHi: 'संपर्क सेक्शन', labelEn: 'Contact Section' },
  { value: 'custom_url', labelHi: 'कस्टम लिंक (Custom URL)', labelEn: 'Custom Web Link (URL)' },
];

const BUTTON_COLOR_OPTIONS: Array<{
  value: WebsiteButtonColorStyle;
  label: string;
  swatch: string;
}> = [
  { value: 'gold', label: 'Royal Gold', swatch: '#F59E0B' },
  { value: 'emerald', label: 'Emerald Green', swatch: '#10B981' },
  { value: 'crimson', label: 'Royal Crimson Red', swatch: '#DC2626' },
  { value: 'sapphire', label: 'Sapphire Blue', swatch: '#2563EB' },
  { value: 'violet', label: 'Royal Violet', swatch: '#7C3AED' },
  { value: 'navy', label: 'Deep Navy Gold', swatch: '#0B1D51' },
  { value: 'orange', label: 'Saffron Orange', swatch: '#EA580C' },
  { value: 'magenta', label: 'Festive Magenta', swatch: '#C026D3' },
];

const PREVIEW_BTN_STYLES: Record<WebsiteButtonColorStyle, string> = {
  gold: 'bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950',
  emerald: 'bg-gradient-to-b from-emerald-400 to-emerald-700 text-white',
  crimson: 'bg-gradient-to-b from-rose-500 to-red-800 text-white',
  sapphire: 'bg-gradient-to-b from-sky-400 to-indigo-800 text-white',
  violet: 'bg-gradient-to-b from-violet-500 to-indigo-900 text-white',
  navy: 'bg-gradient-to-b from-[#0B1D51] to-slate-950 text-amber-300',
  orange: 'bg-gradient-to-b from-orange-400 to-amber-800 text-white',
  magenta: 'bg-gradient-to-b from-fuchsia-500 to-purple-900 text-white',
};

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
      'showcase_buttons',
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
  const [uploadingCardId, setUploadingCardId] = useState<string | null>(null);
  const [testingMusic, setTestingMusic] = useState<boolean>(false);
  const [brandSizerOpen, setBrandSizerOpen] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      websiteSoundEngine.stopMusic();
    };
  }, []);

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

  const navLabels = {
    ...DEFAULT_NAV_LABELS,
    ...(draft.navLabels || {}),
  };

  const royalActionButtons =
    draft.royalActionButtons && draft.royalActionButtons.length > 0
      ? draft.royalActionButtons
      : DEFAULT_ROYAL_ACTION_BUTTONS;

  const showcaseCards =
    draft.showcaseCards && draft.showcaseCards.length > 0
      ? draft.showcaseCards
      : DEFAULT_SHOWCASE_CARDS;

  const parentServices =
    draft.parentServices && draft.parentServices.length > 0
      ? draft.parentServices
      : DEFAULT_PARENT_SERVICES;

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
        ? '✓ वेबसाइट का सारा कंटेंट, बटन, स्लाइडर कार्ड्स और थीम सफलतापूर्वक सेव होकर लाइव वेबसाइट पर अपडेट हो गए हैं!'
        : '✓ All Website Content, Buttons, Showcase Cards & Theme saved and published live!'
    );
  };

  const handleQuickApplyNewSessionBanner = () => {
    const sess = draft.admissionSessionLabel || activeSession || '2026-27';
    const nextDraft: WebsiteCmsConfig = {
      ...draft,
      admissionOpenEnabled: true,
      topBannerTextHi: `नवीन शैक्षणिक सत्र ${sess} में प्रवेश प्रारंभ (${draft.recognizedClassesText || 'Nursery से कक्षा 10वीं तक'})`,
      topBannerTextEn: `Admissions Open for Session ${sess} (${draft.recognizedClassesText || 'Nursery to Class 10'})`,
      marqueeTickerHi: `★ ${draft.headerTitleHi} में नवीन सत्र ${sess} के लिए प्रवेश प्रारंभ हैं ★ ऑनलाइन प्रवेश फॉर्म वेबसाइट पर उपलब्ध है ★ छात्र एवं अभिभावक पोर्टल 24×7 लाइव है ★`,
      marqueeTickerEn: `★ Admissions Open for Session ${sess} at ${draft.headerTitleEn} ★ Submit Online Admission Form Today ★`,
    };
    setDraft(nextDraft);
    handleSaveWebsiteConfig(nextDraft);
  };

  const handleResetDefaults = () => {
    const fresh: WebsiteCmsConfig = {
      ...DEFAULT_WEBSITE_CMS_CONFIG,
      admissionSessionLabel: activeSession || '2026-27',
    };
    setDraft(fresh);
    handleSaveWebsiteConfig(fresh);
  };

  const handleUploadCardImage = async (cardIdx: number, file?: File | null) => {
    if (!file) return;
    const targetCard = showcaseCards[cardIdx];
    if (!targetCard) return;
    try {
      setUploadingCardId(targetCard.id);
      const dataUri = await compressImageToDataUri(file, 110 * 1024);
      const next = [...showcaseCards];
      next[cardIdx] = { ...targetCard, image: dataUri };
      updateField('showcaseCards', next);
      setFeedback(
        lang === 'hi'
          ? '✓ स्लाइडर कार्ड की फोटो अपलोड हो गई है! लाइव करने के लिए ऊपर "सेव और पब्लिश करें" बटन दबाएं।'
          : '✓ Card photo uploaded! Click "Save & Publish to Website" to make it live.'
      );
    } catch {
      setFeedback(
        lang === 'hi'
          ? 'फोटो अपलोड करने में समस्या आई। कृपया JPG या PNG फोटो चुनें।'
          : 'Failed to process image. Please choose a valid JPG/PNG photo.'
      );
    } finally {
      setUploadingCardId(null);
    }
  };

  useEffect(() => {
    websiteSoundEngine.applyConfig(draft);
  }, [
    draft.defaultMelodyStyle,
    draft.defaultSfxStyle,
    draft.soundVolume,
    draft.customMusicDataUrl,
    draft.customMusicUrl,
    draft.customSfxDataUrl,
    draft.customSfxUrl,
  ]);

  const handleUploadCustomAudio = async (kind: 'music' | 'sfx', file?: File | null) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFeedback(
        lang === 'hi'
          ? 'ऑडियो फ़ाइल 10 MB से छोटी होनी चाहिए (MP3, WAV, OGG या M4A चुनें)।'
          : 'Audio file must be smaller than 10 MB (MP3, WAV, OGG, or M4A).'
      );
      return;
    }
    try {
      const dataUri = await readFileAsDataUri(file);
      if (!dataUri.startsWith('data:audio/') && !dataUri.startsWith('data:application/octet-stream')) {
        setFeedback(
          lang === 'hi'
            ? 'कृपया सही ऑडियो फ़ाइल (MP3, WAV, OGG, M4A) ही चुनें।'
            : 'Please select a valid audio file (MP3, WAV, OGG, or M4A).'
        );
        return;
      }

      const cloudSafeLimit = kind === 'music' ? 350 * 1024 : 200 * 1024;
      const slot = kind === 'music' ? 'custom_music' : 'custom_sfx';
      let storedMarker = dataUri;
      let savedInIdb = false;

      if (file.size > cloudSafeLimit) {
        await saveCustomAudioToIdb(slot, dataUri);
        storedMarker = `idb:${slot}`;
        savedInIdb = true;
      }

      if (kind === 'music') {
        websiteSoundEngine.setCustomMusicSource(dataUri);
        websiteSoundEngine.setMelodyStyle('CUSTOM_AUDIO');
        setDraft((prev) => ({
          ...prev,
          defaultMelodyStyle: 'CUSTOM_AUDIO',
          customMusicDataUrl: storedMarker,
          customMusicUrl: '',
          customMusicName: `${file.name} (${formatFileSize(file.size)})`,
        }));
      } else {
        websiteSoundEngine.setCustomSfxSource(dataUri);
        websiteSoundEngine.setSfxStyle('CUSTOM_SFX');
        setDraft((prev) => ({
          ...prev,
          defaultSfxStyle: 'CUSTOM_SFX',
          customSfxDataUrl: storedMarker,
          customSfxUrl: '',
          customSfxName: `${file.name} (${formatFileSize(file.size)})`,
        }));
      }

      setFeedback(
        lang === 'hi'
          ? `✓ "${file.name}" (${formatFileSize(file.size)}) लोड हो गई है${
              savedInIdb ? ' (इस डिवाइस में सेव — सभी डिवाइस पर चलाने के लिए 350KB से छोटी रिंगटोन या MP3 लिंक उपयोग करें)' : ' (क्लाउड सिंक के लिए तैयार)'
            }! अब ऊपर "सेव और पब्लिश करें" दबाएं।`
          : `✓ "${file.name}" loaded! Click "Save & Publish to Website" to apply.`
      );
    } catch {
      setFeedback(
        lang === 'hi'
          ? 'ऑडियो फ़ाइल पढ़ने में त्रुटि आई।'
          : 'Failed to read audio file.'
      );
    }
  };

  const handleClearCustomAudio = async (kind: 'music' | 'sfx') => {
    if (kind === 'music') {
      websiteSoundEngine.stopMusic();
      setTestingMusic(false);
      await deleteCustomAudioFromIdb('custom_music');
      websiteSoundEngine.setCustomMusicSource(null);
      setDraft((prev) => ({
        ...prev,
        defaultMelodyStyle: 'ROYAL_WELCOME',
        customMusicDataUrl: '',
        customMusicUrl: '',
        customMusicName: '',
      }));
    } else {
      await deleteCustomAudioFromIdb('custom_sfx');
      websiteSoundEngine.setCustomSfxSource(null);
      setDraft((prev) => ({
        ...prev,
        defaultSfxStyle: 'ROYAL_BELL',
        customSfxDataUrl: '',
        customSfxUrl: '',
        customSfxName: '',
      }));
    }
  };

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= arr.length) return arr;
    const next = [...arr];
    const tmp = next[idx];
    next[idx] = next[targetIdx];
    next[targetIdx] = tmp;
    return next;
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
                ? 'फुल वेबसाइट CMS एवं थीम स्टूडियो (100% Editable Website Manager)'
                : 'Complete Public Website CMS & Theme Studio'}
            </h1>
            <p className="text-xs text-slate-600">
              {lang === 'hi'
                ? 'वेबसाइट का हर एक शब्द, रॉयल बैनर, 3D बटन, स्लाइडर कार्ड्स व फोटो, साउंड/म्यूज़िक, सूचना पटल, कक्षाएं, उपलब्धियां व फुटर यहाँ से बदलें'
                : 'Edit every single text, royal banner, 3D button, showcase carousel card & photo, sound/music, notices, wings, achievements & footer'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBrandSizerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border border-yellow-200 text-xs font-black cursor-pointer shadow-xs"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi' ? 'स्कूल नाम साइज़ / स्ट्रेच' : 'Brand Size & Stretch'}
            </span>
          </button>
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
            activeBg: 'bg-gradient-to-r from-[#D90429] to-[#9B0620] text-white',
            labelHi: '1. एडमिशन, हेडर व हीरो बैनर',
            labelEn: '1. Admission, Header & Hero',
          },
          {
            id: 'showcase_buttons' as WebsiteSubTab,
            icon: Sliders,
            activeBg: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white',
            labelHi: '2. रॉयल बटन, स्लाइडर कार्ड्स व साउंड',
            labelEn: '2. Royal Buttons, Carousel & Sound',
          },
          {
            id: 'themes' as WebsiteSubTab,
            icon: Palette,
            activeBg: 'bg-gradient-to-r from-violet-600 to-indigo-700 text-white',
            labelHi: '3. थीम्स व सेक्शन ON/OFF',
            labelEn: '3. Themes & Section Toggles',
          },
          {
            id: 'about_principal' as WebsiteSubTab,
            icon: BookOpen,
            activeBg: 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white',
            labelHi: '4. सूचना पटल, परिचय व सेवाएं',
            labelEn: '4. Notices, About & Services',
          },
          {
            id: 'academics_achievements' as WebsiteSubTab,
            icon: Award,
            activeBg: 'bg-gradient-to-r from-[#0018A8] to-sky-700 text-white',
            labelHi: '5. कक्षाएं, बस व उपलब्धियां',
            labelEn: '5. Academics, Bus & Achievements',
          },
          {
            id: 'contact_preview' as WebsiteSubTab,
            icon: Eye,
            activeBg: 'bg-gradient-to-r from-[#0B1D51] to-slate-900 text-amber-300',
            labelHi: '6. फॉर्म, संपर्क व लाइव प्रीव्यू',
            labelEn: '6. Form, Contact & Live Preview',
          },
        ]
          .filter((tabItem) => allowedWebsiteSubTabs.includes(tabItem.id))
          .map((tabItem, idx) => {
            const Icon = tabItem.icon;
            const active = subTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => {
                  playRoyalTabSound();
                  setSubTab(tabItem.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap ${getRoyalGlossyTabClass(idx, active)}`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'hi' ? tabItem.labelHi : tabItem.labelEn}</span>
              </button>
            );
          })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: ADMISSION OPEN BANNER, HEADER, HERO & PORTAL LOGIN CARDS     */}
      {/* =================================================================== */}
      {subTab === 'hero_admission' && (
        <div className="space-y-5">
          {/* Admission Open Quick Control Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? '📢 1. नए सत्र के लिए एडमिशन ओपन बैनर और चलती सूचना पट्टी (Ticker)'
                    : '📢 1. Admission Open Top Banner & Running Marquee Ticker'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'वेबसाइट के सबसे ऊपर की पट्टी, सत्र और लाल रंग की चलती सूचना पट्टी का टेक्स्ट बदलें'
                    : 'Edit top utility banner, session label, and crimson running marquee text'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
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
                        ? 'प्रवेश प्रारंभ: चालू'
                        : 'Admission Open: ON'
                      : lang === 'hi'
                      ? 'प्रवेश बंद'
                      : 'Admission Closed'}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleQuickApplyNewSessionBanner}
                  className="px-3.5 py-2 rounded-xl bg-[#0018A8] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  {lang === 'hi'
                    ? `सत्र ${draft.admissionSessionLabel} बैनर ऑटो-अपडेट`
                    : `Auto-Fill Session ${draft.admissionSessionLabel}`}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  प्रवेश सत्र (Session Year)
                </label>
                <input
                  value={draft.admissionSessionLabel}
                  onChange={(e) => updateField('admissionSessionLabel', e.target.value)}
                  placeholder="2026-27"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-mono font-bold text-[#D90429]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  मान्यता प्राप्त कक्षाएं (Classes)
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
                  विद्यालय समय (School Timing)
                </label>
                <input
                  value={draft.schoolTimingText}
                  onChange={(e) => updateField('schoolTimingText', e.target.value)}
                  placeholder="8:00 AM – 2:30 PM"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  माध्यम व बोर्ड (Board & Medium)
                </label>
                <input
                  value={draft.boardMediumText || ''}
                  onChange={(e) => updateField('boardMediumText', e.target.value)}
                  placeholder="MPBSE / Hindi & English"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  टॉप एडमिशन ओपन बैनर (हिंदी)
                </label>
                <input
                  value={draft.topBannerTextHi}
                  onChange={(e) => updateField('topBannerTextHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Top Admission Open Banner (English)
                </label>
                <input
                  value={draft.topBannerTextEn}
                  onChange={(e) => updateField('topBannerTextEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  चलती सूचना पट्टी / Marquee Ticker (हिंदी)
                </label>
                <input
                  value={draft.marqueeTickerHi}
                  onChange={(e) => updateField('marqueeTickerHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Running Marquee Ticker (English)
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
                ? '🏫 2. स्कूल का नाम, पता एवं मुख्य हीरो सेक्शन (Header & Hero Content)'
                : '🏫 2. Website Header Identity & Main Hero Content'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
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
                  हीरो टॉप बैज (Hero Badge - हिंदी)
                </label>
                <input
                  value={draft.heroBadgeHi}
                  onChange={(e) => updateField('heroBadgeHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Hero Top Badge (English)
                </label>
                <input
                  value={draft.heroBadgeEn}
                  onChange={(e) => updateField('heroBadgeEn', e.target.value)}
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
                  हीरो हाईलाइट शब्द (Golden Highlight - हिंदी)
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

          {/* Hero 3 Portal Login Cards & Metrics Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2.5">
              {lang === 'hi'
                ? '🔐 3. हीरो लॉगिन कार्ड्स, क्रेस्ट टैगलाइन एवं आँकड़े (Portal Cards & Metrics)'
                : '🔐 3. Hero Portal Login Cards, Crest Tagline & Key Metrics'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  लॉगिन बटन शीर्षक पंक्ति (हिंदी)
                </label>
                <input
                  value={draft.portalPromptHi || ''}
                  onChange={(e) => updateField('portalPromptHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Portal Login Prompt Line (English)
                </label>
                <input
                  value={draft.portalPromptEn || ''}
                  onChange={(e) => updateField('portalPromptEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {/* Student Card */}
              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2">
                <div className="font-black text-[#D90429]">1. छात्र / अभिभावक लॉगिन कार्ड</div>
                <input
                  value={draft.studentPortalBtnTitleHi || ''}
                  onChange={(e) => updateField('studentPortalBtnTitleHi', e.target.value)}
                  placeholder="शीर्षक (हिंदी)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                />
                <input
                  value={draft.studentPortalBtnTitleEn || ''}
                  onChange={(e) => updateField('studentPortalBtnTitleEn', e.target.value)}
                  placeholder="Title (English)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
                <input
                  value={draft.studentPortalBtnSubHi || ''}
                  onChange={(e) => updateField('studentPortalBtnSubHi', e.target.value)}
                  placeholder="उप-शीर्षक (हिंदी)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
                <input
                  value={draft.studentPortalBtnSubEn || ''}
                  onChange={(e) => updateField('studentPortalBtnSubEn', e.target.value)}
                  placeholder="Subtitle (English)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
              </div>

              {/* Teacher Card */}
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                <div className="font-black text-[#0018A8]">2. शिक्षक / स्टाफ लॉगिन कार्ड</div>
                <input
                  value={draft.teacherPortalBtnTitleHi || ''}
                  onChange={(e) => updateField('teacherPortalBtnTitleHi', e.target.value)}
                  placeholder="शीर्षक (हिंदी)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                />
                <input
                  value={draft.teacherPortalBtnTitleEn || ''}
                  onChange={(e) => updateField('teacherPortalBtnTitleEn', e.target.value)}
                  placeholder="Title (English)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
                <input
                  value={draft.teacherPortalBtnSubHi || ''}
                  onChange={(e) => updateField('teacherPortalBtnSubHi', e.target.value)}
                  placeholder="उप-शीर्षक (हिंदी)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
                <input
                  value={draft.teacherPortalBtnSubEn || ''}
                  onChange={(e) => updateField('teacherPortalBtnSubEn', e.target.value)}
                  placeholder="Subtitle (English)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
              </div>

              {/* Admin Card */}
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-300 space-y-2">
                <div className="font-black text-amber-900">3. एडमिन / प्राचार्य लॉगिन कार्ड</div>
                <input
                  value={draft.adminPortalBtnTitleHi || ''}
                  onChange={(e) => updateField('adminPortalBtnTitleHi', e.target.value)}
                  placeholder="शीर्षक (हिंदी)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                />
                <input
                  value={draft.adminPortalBtnTitleEn || ''}
                  onChange={(e) => updateField('adminPortalBtnTitleEn', e.target.value)}
                  placeholder="Title (English)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
                <input
                  value={draft.adminPortalBtnSubHi || ''}
                  onChange={(e) => updateField('adminPortalBtnSubHi', e.target.value)}
                  placeholder="उप-शीर्षक (हिंदी)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
                <input
                  value={draft.adminPortalBtnSubEn || ''}
                  onChange={(e) => updateField('adminPortalBtnSubEn', e.target.value)}
                  placeholder="Subtitle (English)"
                  className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  लोगो कार्ड टैगलाइन (Crest Tagline)
                </label>
                <input
                  value={draft.crestTagline || ''}
                  onChange={(e) => updateField('crestTagline', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  मैट्रिक #2 मान (e.g. 100% Digital)
                </label>
                <input
                  value={draft.metric2Value || ''}
                  onChange={(e) => updateField('metric2Value', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  मैट्रिक #2 विवरण (हिंदी)
                </label>
                <input
                  value={draft.metric2LabelHi || ''}
                  onChange={(e) => updateField('metric2LabelHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  मैट्रिक #3 बस विवरण (हिंदी)
                </label>
                <input
                  value={draft.metric3LabelHi || ''}
                  onChange={(e) => updateField('metric3LabelHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: ROYAL BANNER, 3D BUTTONS, NAV RIBBON, SHOWCASE CARDS & SOUND */}
      {/* =================================================================== */}
      {subTab === 'showcase_buttons' && (
        <div className="space-y-5">
          {/* 2A. Royal Header Motto, Emblems & Sound/Music Studio */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? '👑 1. रॉयल हेडर मोटो, साइड लोगो बैज एवं स्वागत म्यूज़िक / साउंड सेटिंग'
                    : '👑 1. Royal Banner Motto, Side Emblems & Welcome Music / Sound'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'रॉयल बैनर का ऊपर वाला स्लोगन, दोनों गोल मेडल का टेक्स्ट और बैकग्राउंड म्यूज़िक यहाँ से बदलें'
                    : 'Customize royal header slogan, circular emblem labels, marquee badge, and sound engine'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  websiteSoundEngine.setMelodyStyle(draft.defaultMelodyStyle || 'ROYAL_WELCOME');
                  const next = websiteSoundEngine.toggleMusic();
                  setTestingMusic(next);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer border ${
                  testingMusic
                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                    : 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                }`}
              >
                {testingMusic ? <Volume2 className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                <span>
                  {testingMusic
                    ? lang === 'hi'
                      ? 'म्यूज़िक प्रीव्यू बंद करें'
                      : 'Stop Music Test'
                    : lang === 'hi'
                    ? 'म्यूज़िक सुनें (Test)'
                    : 'Test Music'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  रॉयल हेडर टॉप स्लोगन / मोटो (हिंदी)
                </label>
                <input
                  value={draft.royalMottoHi || ''}
                  onChange={(e) => updateField('royalMottoHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Royal Header Top Motto (English)
                </label>
                <input
                  value={draft.royalMottoEn || ''}
                  onChange={(e) => updateField('royalMottoEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">बायां मेडल टेक्स्ट (हिंदी)</label>
                <input
                  value={draft.leftEmblemLabelHi || ''}
                  onChange={(e) => updateField('leftEmblemLabelHi', e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Left Emblem (English)</label>
                <input
                  value={draft.leftEmblemLabelEn || ''}
                  onChange={(e) => updateField('leftEmblemLabelEn', e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">दायां मेडल मुख्य शब्द</label>
                <input
                  value={draft.rightEmblemTopText || ''}
                  onChange={(e) => updateField('rightEmblemTopText', e.target.value)}
                  placeholder="100% DIGITAL"
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">दायां मेडल नीचे (हिंदी)</label>
                <input
                  value={draft.rightEmblemLabelHi || ''}
                  onChange={(e) => updateField('rightEmblemLabelHi', e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Right Emblem (English)</label>
                <input
                  value={draft.rightEmblemLabelEn || ''}
                  onChange={(e) => updateField('rightEmblemLabelEn', e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ताज़ा अपडेट बैज (हिंदी)
                </label>
                <input
                  value={draft.marqueeBadgeHi || ''}
                  onChange={(e) => updateField('marqueeBadgeHi', e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Marquee Badge (English)
                </label>
                <input
                  value={draft.marqueeBadgeEn || ''}
                  onChange={(e) => updateField('marqueeBadgeEn', e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div className="flex items-end">
                <label className="w-full h-9 px-3 rounded-lg bg-amber-50 border border-amber-300 flex items-center justify-between font-bold text-amber-950 cursor-pointer">
                  <span>{lang === 'hi' ? 'साउंड व म्यूज़िक बटन दिखाएं' : 'Show Sound & Music Controls'}</span>
                  <input
                    type="checkbox"
                    checked={draft.enableSoundControls !== false}
                    onChange={(e) => updateField('enableSoundControls', e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* 2A-2. FULL CUSTOM SOUND, MUSIC & RINGTONE STUDIO */}
          <div className="bg-white border-2 border-violet-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '🎵 कस्टम साउंड, म्यूज़िक एवं अपनी पसंद की रिंगटोन स्टूडियो (Custom Ringtone Studio)'
                      : '🎵 Custom Sound, Music & Ringtone Studio'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {lang === 'hi'
                      ? '5 तैयार धुनें चुनें या अपने कंप्यूटर/मोबाइल से कोई भी MP3/WAV रिंगटोन अपलोड करें + बटन क्लिक साउंड बदलें'
                      : 'Pick from 5 built-in melodies or upload any custom MP3/WAV ringtone + customize button click SFX'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    websiteSoundEngine.applyConfig(draft);
                    const next = websiteSoundEngine.toggleMusic();
                    setTestingMusic(next);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer border ${
                    testingMusic
                      ? 'bg-rose-600 text-white border-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                  }`}
                >
                  {testingMusic ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {testingMusic
                      ? lang === 'hi'
                        ? 'म्यूज़िक बंद करें'
                        : 'Stop Music'
                      : lang === 'hi'
                      ? 'म्यूज़िक सुनें (Play Test)'
                      : 'Play Music Test'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    websiteSoundEngine.applyConfig(draft);
                    websiteSoundEngine.setSfxEnabled(true);
                    websiteSoundEngine.playClick('primary');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'क्लिक साउंड सुनें' : 'Test Click SFX'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              {/* Background Welcome Music / Custom Ringtone Box */}
              <div className="p-4 rounded-xl bg-violet-50/60 border border-violet-200 space-y-3">
                <div className="font-black text-violet-950 text-sm flex items-center gap-1.5">
                  <Music className="w-4 h-4 text-violet-700" />
                  <span>
                    {lang === 'hi'
                      ? '1. बैकग्राउंड स्वागत म्यूज़िक / अपनी रिंगटोन चुनें'
                      : '1. Background Welcome Music / Custom Ringtone'}
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'स्वागत धुन चुनें (Melody Style)' : 'Select Melody Preset'}
                  </label>
                  <select
                    value={draft.defaultMelodyStyle || 'ROYAL_WELCOME'}
                    onChange={(e) => {
                      const style = e.target.value as WebsiteMelodyStyle;
                      updateField('defaultMelodyStyle', style);
                      websiteSoundEngine.setMelodyStyle(style);
                    }}
                    className="w-full h-10 px-3 bg-white border border-violet-300 rounded-xl font-bold text-slate-900"
                  >
                    {MELODY_PRESET_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {lang === 'hi' ? opt.labelHi : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Upload Custom MP3 / Ringtone File */}
                <div className="p-3 rounded-xl bg-white border border-violet-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-800">
                      {lang === 'hi'
                        ? 'अपनी पसंद की रिंगटोन / MP3 अपलोड करें:'
                        : 'Upload Custom Ringtone / MP3 File:'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-blue-900 text-amber-300 font-black cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'ऑडियो फ़ाइल चुनें (MP3/WAV)' : 'Choose Audio File'}</span>
                        <input
                          type="file"
                          accept="audio/*,.mp3,.wav,.ogg,.m4a"
                          className="hidden"
                          onChange={(e) => {
                            void handleUploadCustomAudio('music', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {(draft.customMusicDataUrl || draft.customMusicUrl) && (
                        <button
                          type="button"
                          onClick={() => void handleClearCustomAudio('music')}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200 cursor-pointer"
                          title="Remove Custom Ringtone"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {draft.customMusicName && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[11px]">
                      🎵 {lang === 'hi' ? 'चयनित रिंगटोन:' : 'Selected Ringtone:'}{' '}
                      <span className="font-mono">{draft.customMusicName}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-500 mb-1">
                      {lang === 'hi'
                        ? 'या सीधे ऑनलाइन MP3 ऑडियो लिंक (URL) पेस्ट करें (Optional):'
                        : 'Or Paste Direct Online MP3 Audio Link (Optional):'}
                    </label>
                    <input
                      value={draft.customMusicUrl || ''}
                      onChange={(e) => {
                        const url = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          customMusicUrl: url,
                          ...(url.trim() ? { defaultMelodyStyle: 'CUSTOM_AUDIO' } : {}),
                        }));
                      }}
                      placeholder="https://example.com/school-welcome-tune.mp3"
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Button Click SFX + Volume Control Box */}
              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="font-black text-amber-950 text-sm flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-amber-700" />
                  <span>
                    {lang === 'hi'
                      ? '2. बटन क्लिक साउंड (Click SFX) एवं आवाज़ वॉल्यूम'
                      : '2. Button Click SFX & Master Volume'}
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'बटन दबाने की आवाज़ चुनें (Click Sound)' : 'Select Button Click Sound'}
                  </label>
                  <select
                    value={draft.defaultSfxStyle || 'ROYAL_BELL'}
                    onChange={(e) => {
                      const sfx = e.target.value as WebsiteSfxStyle;
                      updateField('defaultSfxStyle', sfx);
                      websiteSoundEngine.setSfxStyle(sfx);
                      websiteSoundEngine.setSfxEnabled(true);
                      websiteSoundEngine.playClick('primary');
                    }}
                    className="w-full h-10 px-3 bg-white border border-amber-300 rounded-xl font-bold text-slate-900"
                  >
                    {SFX_PRESET_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {lang === 'hi' ? opt.labelHi : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Upload Custom Click SFX */}
                <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-800">
                      {lang === 'hi'
                        ? 'कस्टम बटन क्लिक साउंड / छोटी टोन अपलोड करें:'
                        : 'Upload Custom Click Tone (Short MP3/WAV):'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white font-black cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'टोन चुनें' : 'Upload Tone'}</span>
                        <input
                          type="file"
                          accept="audio/*,.mp3,.wav,.ogg,.m4a"
                          className="hidden"
                          onChange={(e) => {
                            void handleUploadCustomAudio('sfx', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {(draft.customSfxDataUrl || draft.customSfxUrl) && (
                        <button
                          type="button"
                          onClick={() => void handleClearCustomAudio('sfx')}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200 cursor-pointer"
                          title="Remove Custom Click Sound"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {draft.customSfxName && (
                    <div className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[11px]">
                      🔔 {draft.customSfxName}
                    </div>
                  )}
                </div>

                {/* Master Volume Slider */}
                <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-1.5">
                  <div className="flex items-center justify-between font-extrabold text-slate-800">
                    <span>{lang === 'hi' ? 'मास्टर साउंड वॉल्यूम (Volume)' : 'Master Sound Volume'}</span>
                    <span className="font-mono text-[#0018A8]">
                      {Math.round((draft.soundVolume ?? 0.75) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={Math.round((draft.soundVolume ?? 0.75) * 100)}
                    onChange={(e) => {
                      const vol = Number(e.target.value) / 100;
                      updateField('soundVolume', vol);
                      websiteSoundEngine.setVolume(vol);
                    }}
                    className="w-full accent-[#D90429] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2A-3. LIVE CONTINUOUS CALENDAR & MULTI-STYLE WATCH STUDIO (WEBSITE + ERP) */}
          <div className="bg-white border-2 border-sky-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B1D51] to-cyan-600 text-white flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '⌚ लाइव कैलेंडर एवं 6 अलग-अलग घड़ी स्टाइल (Website & ERP Live Watch Studio)'
                      : '⌚ Live Continuous Calendar & 6 Watch Styles (Website + ERP)'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {lang === 'hi'
                      ? 'वेबसाइट और ERP दोनों के लिए अलग-अलग लाइव घड़ी व तारीख (Calendar) स्टाइल चुनें — क्लिक करने पर पूरा मासिक कैलेंडर भी खुलेगा'
                      : 'Pick different live ticking watch & calendar styles for your Public Website and ERP Dashboard'}
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Format & Visibility Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-sky-50 border border-sky-200 font-bold text-slate-900 cursor-pointer">
                <span>🌐 {lang === 'hi' ? 'वेबसाइट पर घड़ी/तारीख' : 'Show on Website'}</span>
                <input
                  type="checkbox"
                  checked={draft.showWebsiteClock !== false}
                  onChange={(e) => updateField('showWebsiteClock', e.target.checked)}
                  className="w-4 h-4 accent-[#0018A8]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 font-bold text-slate-900 cursor-pointer">
                <span>💻 {lang === 'hi' ? 'ERP हेडर पर घड़ी/तारीख' : 'Show on ERP Header'}</span>
                <input
                  type="checkbox"
                  checked={draft.showErpClock !== false}
                  onChange={(e) => updateField('showErpClock', e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
              </label>
              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 font-bold text-slate-900 cursor-pointer">
                <span>🕒 {lang === 'hi' ? '24-घंटे का समय (24h)' : '24-Hour Format'}</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft.clockUse24Hour)}
                  onChange={(e) => updateField('clockUse24Hour', e.target.checked)}
                  className="w-4 h-4 accent-amber-600"
                />
              </label>
              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-violet-50 border border-violet-200 font-bold text-slate-900 cursor-pointer">
                <span>⏱️ {lang === 'hi' ? 'सेकंड्स दिखाएं (Seconds)' : 'Show Live Seconds'}</span>
                <input
                  type="checkbox"
                  checked={draft.clockShowSeconds !== false}
                  onChange={(e) => updateField('clockShowSeconds', e.target.checked)}
                  className="w-4 h-4 accent-violet-600"
                />
              </label>
            </div>

            {/* Live Ticking Gallery of All 6 Watch Styles */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {LIVE_WATCH_STYLE_OPTIONS.map((wOpt) => {
                const isWebActive = (draft.websiteClockStyle || 'ROYAL_ANALOG') === wOpt.id;
                const isErpActive = (draft.erpClockStyle || 'LED_DIGITAL') === wOpt.id;
                return (
                  <div
                    key={wOpt.id}
                    className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-3 transition-all ${
                      isWebActive || isErpActive
                        ? 'border-[#0018A8] bg-blue-50/40 shadow-sm'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-black text-slate-900">
                        {lang === 'hi' ? wOpt.nameHi : wOpt.nameEn}
                      </div>
                      <div className="text-[11px] text-slate-600">{wOpt.descHi}</div>
                    </div>

                    {/* Live Ticking Preview of this Watch Style */}
                    <div className="py-2 flex justify-center bg-white rounded-xl border border-slate-200 overflow-x-auto">
                      <LiveCalendarWatch
                        styleId={wOpt.id as LiveWatchStyleId}
                        lang={lang}
                        use24Hour={Boolean(draft.clockUse24Hour)}
                        showSeconds={draft.clockShowSeconds !== false}
                        disableCalendarPopover
                      />
                    </div>

                    {/* 1-Click Assign to Website or ERP */}
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          const next: WebsiteCmsConfig = {
                            ...draft,
                            websiteClockStyle: wOpt.id,
                            showWebsiteClock: true,
                          };
                          setDraft(next);
                          handleSaveWebsiteConfig(next);
                        }}
                        className={`py-1.5 px-2 rounded-lg font-black cursor-pointer transition-colors ${
                          isWebActive
                            ? 'bg-[#D90429] text-white shadow-xs'
                            : 'bg-white border border-slate-300 text-slate-800 hover:bg-rose-50'
                        }`}
                      >
                        {isWebActive
                          ? lang === 'hi'
                            ? '✓ वेबसाइट पर लागू'
                            : '✓ Active Website'
                          : lang === 'hi'
                          ? '🌐 वेबसाइट पर लगाएं'
                          : 'Set Website'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next: WebsiteCmsConfig = {
                            ...draft,
                            erpClockStyle: wOpt.id,
                            showErpClock: true,
                          };
                          setDraft(next);
                          handleSaveWebsiteConfig(next);
                        }}
                        className={`py-1.5 px-2 rounded-lg font-black cursor-pointer transition-colors ${
                          isErpActive
                            ? 'bg-[#0018A8] text-white shadow-xs'
                            : 'bg-white border border-slate-300 text-slate-800 hover:bg-blue-50'
                        }`}
                      >
                        {isErpActive
                          ? lang === 'hi'
                            ? '✓ ERP पर लागू'
                            : '✓ Active ERP'
                          : lang === 'hi'
                          ? '💻 ERP पर लगाएं'
                          : 'Set ERP'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2B. Tactile 3D Primary Action Buttons Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? '🔘 2. रॉयल 3D मुख्य एक्शन बटन (Royal Banner 3D Action Buttons)'
                    : '🔘 2. Royal Banner 3D Action Buttons (Add, Edit, Color & Link)'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'हर बटन का नाम, रंग, क्लिक करने पर क्या खुलेगा (Action/URL), क्रम और ON/OFF सब यहाँ से बदलें'
                    : 'Customize button labels, 3D color style, click destination or custom URL, order, and visibility'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateField('royalActionButtons', [
                    ...royalActionButtons,
                    {
                      id: generateId('rbtn'),
                      labelHi: 'नया बटन',
                      labelEn: 'New Button',
                      colorStyle: 'orange',
                      action: 'contact',
                      enabled: true,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D90429] text-white text-xs font-black cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? '+ नया 3D बटन जोड़ें' : '+ Add 3D Button'}</span>
              </button>
            </div>

            <div className="space-y-3">
              {royalActionButtons.map((btn, idx) => (
                <div
                  key={btn.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
                    btn.enabled ? 'bg-slate-50 border-slate-200' : 'bg-slate-100/70 border-slate-200 opacity-70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-black shadow-2xs ${
                          PREVIEW_BTN_STYLES[btn.colorStyle] || PREVIEW_BTN_STYLES.gold
                        }`}
                      >
                        {lang === 'hi' ? btn.labelHi : btn.labelEn}
                      </span>
                      <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={btn.enabled !== false}
                          onChange={(e) => {
                            const next = [...royalActionButtons];
                            next[idx] = { ...btn, enabled: e.target.checked };
                            updateField('royalActionButtons', next);
                          }}
                          className="w-4 h-4 accent-emerald-600"
                        />
                        <span>{btn.enabled !== false ? 'ON' : 'OFF'}</span>
                      </label>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          updateField('royalActionButtons', moveItem(royalActionButtons, idx, -1))
                        }
                        className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === royalActionButtons.length - 1}
                        onClick={() =>
                          updateField('royalActionButtons', moveItem(royalActionButtons, idx, 1))
                        }
                        className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            'royalActionButtons',
                            royalActionButtons.filter((b) => b.id !== btn.id)
                          )
                        }
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete Button"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        बटन नाम (हिंदी)
                      </label>
                      <input
                        value={btn.labelHi}
                        onChange={(e) => {
                          const next = [...royalActionButtons];
                          next[idx] = { ...btn, labelHi: e.target.value };
                          updateField('royalActionButtons', next);
                        }}
                        className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Button Label (English)
                      </label>
                      <input
                        value={btn.labelEn}
                        onChange={(e) => {
                          const next = [...royalActionButtons];
                          next[idx] = { ...btn, labelEn: e.target.value };
                          updateField('royalActionButtons', next);
                        }}
                        className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        रंग स्टाइल (3D Color)
                      </label>
                      <select
                        value={btn.colorStyle}
                        onChange={(e) => {
                          const next = [...royalActionButtons];
                          next[idx] = {
                            ...btn,
                            colorStyle: e.target.value as WebsiteButtonColorStyle,
                          };
                          updateField('royalActionButtons', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-bold"
                      >
                        {BUTTON_COLOR_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        क्लिक एक्शन (Click Action)
                      </label>
                      <select
                        value={btn.action}
                        onChange={(e) => {
                          const next = [...royalActionButtons];
                          next[idx] = {
                            ...btn,
                            action: e.target.value as WebsiteButtonActionType,
                          };
                          updateField('royalActionButtons', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-bold"
                      >
                        {ACTION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {lang === 'hi' ? opt.labelHi : opt.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {btn.action === 'custom_url' && (
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        कस्टम लिंक URL (https://...)
                      </label>
                      <input
                        value={btn.customUrl || ''}
                        onChange={(e) => {
                          const next = [...royalActionButtons];
                          next[idx] = { ...btn, customUrl: e.target.value };
                          updateField('royalActionButtons', next);
                        }}
                        placeholder="https://example.com"
                        className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 2C. Golden Navigation Ribbon Labels Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2">
              {lang === 'hi'
                ? '🧭 3. गोल्डन नेविगेशन पट्टी के बटन नाम (Sticky Golden Navbar Labels)'
                : '🧭 3. Golden Sticky Navigation Bar Button Labels'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {(
                [
                  ['aboutHi', 'aboutEn', 'विद्यालय परिचय बटन (About)'],
                  ['noticesHi', 'noticesEn', 'सूचना पटल बटन (Notices)'],
                  ['academicsHi', 'academicsEn', 'शिक्षा व कक्षाएं बटन (Academics)'],
                  ['loginHi', 'loginEn', 'ERP लॉगिन बटन (Login)'],
                  ['facilitiesHi', 'facilitiesEn', 'सुविधाएं व बस बटन (Facilities)'],
                  ['contactHi', 'contactEn', 'संपर्क बटन (Contact)'],
                ] as const
              ).map(([hiKey, enKey, title]) => (
                <div key={hiKey} className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1.5">
                  <div className="font-extrabold text-amber-950 text-[11px]">{title}</div>
                  <input
                    value={navLabels[hiKey]}
                    onChange={(e) =>
                      updateField('navLabels', { ...navLabels, [hiKey]: e.target.value })
                    }
                    placeholder="हिंदी नाम"
                    className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                  />
                  <input
                    value={navLabels[enKey]}
                    onChange={(e) =>
                      updateField('navLabels', { ...navLabels, [enKey]: e.target.value })
                    }
                    placeholder="English Label"
                    className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 2D. Auto-Scrolling Showcase Carousel Cards Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? '🎠 4. ऑटो-स्क्रॉलिंग शोकेस कार्ड्स व फोटो स्टूडियो (Auto-Scrolling Showcase Carousel)'
                    : '🎠 4. Auto-Scrolling Showcase Carousel Cards & Photo Studio'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'चलते हुए बैनर कार्ड्स की फोटो अपलोड करें, शीर्षक/विवरण बदलें, नए कार्ड जोड़ें या हटाएं'
                    : 'Upload custom photos or pick presets, edit titles/badges/CTAs, reorder, add, or delete carousel cards'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateField('showcaseCards', [
                    ...showcaseCards,
                    {
                      id: generateId('scard'),
                      image: '/assets/showcase/mmps_campus.jpg',
                      imagePosition: 'object-center',
                      accentGradient: 'from-[#8B0018] via-[#B91C1C] to-[#7C2D12]',
                      badgeHi: 'विशेष सुविधा',
                      badgeEn: 'CAMPUS HIGHLIGHT',
                      titleHi: 'नया शोकेस कार्ड शीर्षक',
                      titleEn: 'New Showcase Card Title',
                      subHi: 'इस सुविधा या घोषणा का संक्षिप्त विवरण यहाँ लिखें',
                      subEn: 'Short description for this highlight card',
                      ctaHi: 'जानकारी देखें',
                      ctaEn: 'Explore Now',
                      action: 'admission',
                      enabled: true,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0018A8] text-white text-xs font-black cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? '+ नया स्लाइडर कार्ड जोड़ें' : '+ Add Showcase Card'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  स्लाइडर सेक्शन शीर्षक (हिंदी)
                </label>
                <input
                  value={draft.showcaseTitleHi || ''}
                  onChange={(e) => updateField('showcaseTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Showcase Section Title (English)
                </label>
                <input
                  value={draft.showcaseTitleEn || ''}
                  onChange={(e) => updateField('showcaseTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  स्लाइडर उप-शीर्षक (हिंदी)
                </label>
                <input
                  value={draft.showcaseSubtitleHi || ''}
                  onChange={(e) => updateField('showcaseSubtitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Showcase Section Subtitle (English)
                </label>
                <input
                  value={draft.showcaseSubtitleEn || ''}
                  onChange={(e) => updateField('showcaseSubtitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
              {showcaseCards.map((card, idx) => (
                <div
                  key={card.id}
                  className={`rounded-2xl border-2 p-4 space-y-3 text-xs ${
                    card.enabled !== false
                      ? 'border-amber-300 bg-amber-50/30'
                      : 'border-slate-200 bg-slate-100/70 opacity-75'
                  }`}
                >
                  {/* Mini Visual Card Preview */}
                  <div className="relative h-32 rounded-xl overflow-hidden border border-amber-400 bg-slate-900">
                    {card.image ? (
                      <img
                        src={card.image}
                        alt={card.titleEn}
                        className="absolute inset-0 w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div
                        className={`absolute inset-0 bg-gradient-to-br ${card.accentGradient}`}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-black/15" />
                    <div className="relative h-full p-3 flex flex-col justify-between text-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                          {lang === 'hi' ? card.badgeHi : card.badgeEn}
                        </span>
                        <div className="flex items-center gap-1">
                          <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={card.enabled !== false}
                              onChange={(e) => {
                                const next = [...showcaseCards];
                                next[idx] = { ...card, enabled: e.target.checked };
                                updateField('showcaseCards', next);
                              }}
                              className="w-3.5 h-3.5 accent-emerald-400"
                            />
                            <span>{card.enabled !== false ? 'ON' : 'OFF'}</span>
                          </label>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              updateField('showcaseCards', moveItem(showcaseCards, idx, -1))
                            }
                            className="p-1 rounded bg-black/60 text-white hover:bg-black disabled:opacity-40 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === showcaseCards.length - 1}
                            onClick={() =>
                              updateField('showcaseCards', moveItem(showcaseCards, idx, 1))
                            }
                            className="p-1 rounded bg-black/60 text-white hover:bg-black disabled:opacity-40 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'showcaseCards',
                                showcaseCards.filter((c) => c.id !== card.id)
                              )
                            }
                            className="p-1 rounded bg-red-600/90 text-white hover:bg-red-700 cursor-pointer"
                            title="Delete Card"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-black leading-snug line-clamp-1">
                          {lang === 'hi' ? card.titleHi : card.titleEn}
                        </div>
                        <div className="text-[11px] text-amber-100 line-clamp-1">
                          {lang === 'hi' ? card.subHi : card.subEn}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Image Picker + Upload + Gradient Selector */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        फोटो चुनें (Preset Photo)
                      </label>
                      <select
                        value={
                          SHOWCASE_IMAGE_PRESETS.some((p) => p.url === (card.image || ''))
                            ? card.image || ''
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value === '__custom__') return;
                          const next = [...showcaseCards];
                          next[idx] = { ...card, image: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-semibold"
                      >
                        {SHOWCASE_IMAGE_PRESETS.map((p) => (
                          <option key={p.url || 'none'} value={p.url}>
                            {lang === 'hi' ? p.labelHi : p.labelEn}
                          </option>
                        ))}
                        {card.image &&
                          !SHOWCASE_IMAGE_PRESETS.some((p) => p.url === card.image) && (
                            <option value="__custom__">अपलोड की गई कस्टम फोटो</option>
                          )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        अपनी फोटो अपलोड करें
                      </label>
                      <label className="w-full h-8 px-2.5 rounded-lg bg-[#0B1D51] hover:bg-blue-900 text-amber-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                        {uploadingCardId === card.id ? (
                          <ImageIcon className="w-3.5 h-3.5 animate-pulse" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {uploadingCardId === card.id
                            ? '...'
                            : lang === 'hi'
                            ? 'फोटो अपलोड'
                            : 'Upload Photo'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleUploadCardImage(idx, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        बैकग्राउंड रंग (Gradient)
                      </label>
                      <select
                        value={card.accentGradient}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, accentGradient: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-semibold"
                      >
                        {SHOWCASE_GRADIENT_PRESETS.map((g) => (
                          <option key={g.id} value={g.value}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Bilingual Card Text Fields */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">बैज (हिंदी)</label>
                      <input
                        value={card.badgeHi}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, badgeHi: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Badge (English)</label>
                      <input
                        value={card.badgeEn}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, badgeEn: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">मुख्य शीर्षक (हिंदी)</label>
                      <input
                        value={card.titleHi}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, titleHi: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Main Title (English)</label>
                      <input
                        value={card.titleEn}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, titleEn: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">विवरण (हिंदी)</label>
                      <input
                        value={card.subHi}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, subHi: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Subtitle (English)</label>
                      <input
                        value={card.subEn}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, subEn: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">बटन टेक्स्ट (हिंदी)</label>
                      <input
                        value={card.ctaHi}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, ctaHi: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">CTA Text (English)</label>
                      <input
                        value={card.ctaEn}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = { ...card, ctaEn: e.target.value };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">
                        कार्ड क्लिक करने पर क्या खुलेगा?
                      </label>
                      <select
                        value={card.action}
                        onChange={(e) => {
                          const next = [...showcaseCards];
                          next[idx] = {
                            ...card,
                            action: e.target.value as WebsiteButtonActionType,
                          };
                          updateField('showcaseCards', next);
                        }}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-bold"
                      >
                        {ACTION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {lang === 'hi' ? opt.labelHi : opt.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    {card.action === 'custom_url' && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500">
                          कस्टम URL
                        </label>
                        <input
                          value={card.customUrl || ''}
                          onChange={(e) => {
                            const next = [...showcaseCards];
                            next[idx] = { ...card, customUrl: e.target.value };
                            updateField('showcaseCards', next);
                          }}
                          placeholder="https://..."
                          className="w-full h-8 px-2 bg-white border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: WEBSITE THEMES, ERP THEMES & ALL SECTION ON/OFF TOGGLES      */}
      {/* =================================================================== */}
      {subTab === 'themes' && (
        <div className="space-y-6">
          {/* 1. Public Website Theme Selector */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? '🎨 1. पब्लिक स्कूल वेबसाइट थीम्स (Royal, Classic, Modern, Emerald, Gurukul, Executive)'
                  : '🎨 1. Public School Website Themes'}
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? 'एक क्लिक में अपनी पब्लिक वेबसाइट का पूरा कलर थीम और रॉयल बैनर लुक बदलें:'
                  : 'Switch your public school website visual theme in one click:'}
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
                  : '🖥️ 2. ERP System Workspace Themes'}
              </h2>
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

          {/* 3. Complete Website Section Visibility Toggles */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
              {lang === 'hi'
                ? '👁️ 3. वेबसाइट के सभी सेक्शन चालू / बंद करें (Complete Section Visibility)'
                : '👁️ 3. Complete Website Section Visibility Controls'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {[
                {
                  key: 'showRoyalHeader' as const,
                  labelHi: '1. रॉयल स्कूल हेडर बैनर व 3D बटन',
                  labelEn: '1. Royal Header Banner & 3D Buttons',
                },
                {
                  key: 'showMarqueeTicker' as const,
                  labelHi: '2. लाल ताज़ा अपडेट चलती पट्टी (Marquee)',
                  labelEn: '2. Crimson Latest Updates Marquee',
                },
                {
                  key: 'showShowcaseCarousel' as const,
                  labelHi: '3. ऑटो-स्क्रॉलिंग शोकेस कार्ड्स स्लाइडर',
                  labelEn: '3. Auto-Scrolling Showcase Carousel',
                },
                {
                  key: 'showHeroSection' as const,
                  labelHi: '4. मुख्य हीरो व 3 पोर्टल लॉगिन कार्ड्स',
                  labelEn: '4. Hero Banner & 3 Portal Login Cards',
                },
                {
                  key: 'showNoticeBoard' as const,
                  labelHi: '5. विद्यालय सूचना पटल (Notice Board)',
                  labelEn: '5. Official School Notice Board',
                },
                {
                  key: 'showAboutSection' as const,
                  labelHi: '6. विद्यालय परिचय, प्राचार्य संदेश व सेवाएं',
                  labelEn: '6. About School, Principal & Services',
                },
                {
                  key: 'showAcademicWings' as const,
                  labelHi: '7. शैक्षणिक विभाग (Nursery – 10th Wings)',
                  labelEn: '7. Academic Wings (Nursery – 10th)',
                },
                {
                  key: 'showTransportStrip' as const,
                  labelHi: '8. ग्रामीण बस रूट व वाहन सुविधा',
                  labelEn: '8. Connected Village Bus Routes',
                },
                {
                  key: 'showAchievementsSection' as const,
                  labelHi: '9. विद्यालय गौरव व उपलब्धियां (Achievements)',
                  labelEn: '9. School Achievements & Highlights',
                },
                {
                  key: 'showVerificationSection' as const,
                  labelHi: '10. ऑनलाइन TC / रसीद / प्रमाण-पत्र सत्यापन',
                  labelEn: '10. Public Document & TC Verification',
                },
                {
                  key: 'showAdmissionForm' as const,
                  labelHi: '11. ऑनलाइन प्रवेश पूछताछ फॉर्म',
                  labelEn: '11. Online Admission Inquiry Form',
                },
                {
                  key: 'showFloatingQuickDock' as const,
                  labelHi: '12. फ्लोटिंग WhatsApp, कॉल व म्यूज़िक बटन',
                  labelEn: '12. Floating WhatsApp, Call & Music Dock',
                },
                {
                  key: 'showWebsiteClock' as const,
                  labelHi: '13. वेबसाइट पर लाइव कैलेंडर व घड़ी (Watch)',
                  labelEn: '13. Live Calendar & Watch on Website',
                },
                {
                  key: 'showErpClock' as const,
                  labelHi: '14. ERP डैशबोर्ड पर लाइव कैलेंडर व घड़ी',
                  labelEn: '14. Live Calendar & Watch on ERP Header',
                },
              ].map((sec) => (
                <label
                  key={sec.key}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold text-slate-800"
                >
                  <span>{lang === 'hi' ? sec.labelHi : sec.labelEn}</span>
                  <input
                    type="checkbox"
                    checked={draft[sec.key] !== false}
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
      {/* TAB 4: NOTICE BOARD, ABOUT, PRINCIPAL, FEATURES & PARENT SERVICES   */}
      {/* =================================================================== */}
      {subTab === 'about_principal' && (
        <div className="space-y-5">
          {/* Notice Board Headings */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2">
              {lang === 'hi'
                ? '📢 1. सूचना पटल सेक्शन शीर्षक (Notice Board Section Headings)'
                : '📢 1. Official Notice Board Section Headings'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">सूचना पटल शीर्षक (हिंदी)</label>
                <input
                  value={draft.noticeBoardTitleHi || ''}
                  onChange={(e) => updateField('noticeBoardTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Notice Board Title (English)</label>
                <input
                  value={draft.noticeBoardTitleEn || ''}
                  onChange={(e) => updateField('noticeBoardTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">सूचना पटल उप-शीर्षक (हिंदी)</label>
                <input
                  value={draft.noticeBoardSubHi || ''}
                  onChange={(e) => updateField('noticeBoardSubHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Notice Board Subtitle (English)</label>
                <input
                  value={draft.noticeBoardSubEn || ''}
                  onChange={(e) => updateField('noticeBoardSubEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* About School & Principal Desk */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2.5">
              {lang === 'hi'
                ? '📖 2. विद्यालय परिचय एवं प्राचार्य संदेश (About School & Principal Message)'
                : '📖 2. About School & Principal Desk Message'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">परिचय बैज (हिंदी)</label>
                <input
                  value={draft.aboutBadgeHi}
                  onChange={(e) => updateField('aboutBadgeHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">About Badge (English)</label>
                <input
                  value={draft.aboutBadgeEn}
                  onChange={(e) => updateField('aboutBadgeEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">परिचय शीर्षक (हिंदी)</label>
                <input
                  value={draft.aboutTitleHi}
                  onChange={(e) => updateField('aboutTitleHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">About Heading (English)</label>
                <input
                  value={draft.aboutTitleEn}
                  onChange={(e) => updateField('aboutTitleEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  विद्यालय परिचय का पूरा विवरण (हिंदी)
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
                <label className="block font-bold text-slate-700 mb-1">प्राचार्य संदेश (हिंदी)</label>
                <textarea
                  rows={2}
                  value={draft.principalMessageHi}
                  onChange={(e) => updateField('principalMessageHi', e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Principal Message (English)</label>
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
                  ? '✨ 3. विद्यालय की प्रमुख विशेषताएं (Key School Features Bullet List)'
                  : '✨ 3. Key School Features & Highlights'}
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

          {/* Digital Parent & Student Portal Services Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? '📱 4. डिजिटल पैरेंट एवं छात्र सेवाएं कार्ड्स (Digital Parent Portal Services)'
                  : '📱 4. Online Student & Parent Portal Service Cards'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  updateField('parentServices', [
                    ...parentServices,
                    {
                      id: generateId('srv'),
                      titleHi: `${parentServices.length + 1}. नई ऑनलाइन सेवा`,
                      titleEn: `${parentServices.length + 1}. New Online Service`,
                      descHi: 'सेवा का संक्षिप्त विवरण यहाँ लिखें',
                      descEn: 'Brief description of this online service',
                    } as WebsiteServiceCardItem,
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D90429] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? '+ नई सेवा जोड़ें' : '+ Add Service Card'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">सेक्शन बैज (हिंदी)</label>
                <input
                  value={draft.parentServicesBadgeHi || ''}
                  onChange={(e) => updateField('parentServicesBadgeHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Section Badge (English)</label>
                <input
                  value={draft.parentServicesBadgeEn || ''}
                  onChange={(e) => updateField('parentServicesBadgeEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">सेक्शन शीर्षक (हिंदी)</label>
                <input
                  value={draft.parentServicesTitleHi || ''}
                  onChange={(e) => updateField('parentServicesTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Section Title (English)</label>
                <input
                  value={draft.parentServicesTitleEn || ''}
                  onChange={(e) => updateField('parentServicesTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">विवरण (हिंदी)</label>
                <textarea
                  rows={2}
                  value={draft.parentServicesDescHi || ''}
                  onChange={(e) => updateField('parentServicesDescHi', e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Description (English)</label>
                <textarea
                  rows={2}
                  value={draft.parentServicesDescEn || ''}
                  onChange={(e) => updateField('parentServicesDescEn', e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
              {parentServices.map((srv, idx) => (
                <div
                  key={srv.id}
                  className="p-3.5 rounded-xl bg-rose-50/40 border border-rose-200 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-[#D90429]">सेवा कार्ड #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          'parentServices',
                          parentServices.filter((s) => s.id !== srv.id)
                        )
                      }
                      className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={srv.titleHi}
                      onChange={(e) => {
                        const next = [...parentServices];
                        next[idx] = { ...srv, titleHi: e.target.value };
                        updateField('parentServices', next);
                      }}
                      placeholder="शीर्षक (हिंदी)"
                      className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                    />
                    <input
                      value={srv.titleEn}
                      onChange={(e) => {
                        const next = [...parentServices];
                        next[idx] = { ...srv, titleEn: e.target.value };
                        updateField('parentServices', next);
                      }}
                      placeholder="Title (English)"
                      className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                    />
                    <input
                      value={srv.descHi}
                      onChange={(e) => {
                        const next = [...parentServices];
                        next[idx] = { ...srv, descHi: e.target.value };
                        updateField('parentServices', next);
                      }}
                      placeholder="विवरण (हिंदी)"
                      className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      value={srv.descEn}
                      onChange={(e) => {
                        const next = [...parentServices];
                        next[idx] = { ...srv, descEn: e.target.value };
                        updateField('parentServices', next);
                      }}
                      placeholder="Description (English)"
                      className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: ACADEMIC WINGS, TRANSPORT & ACHIEVEMENTS (BILINGUAL HI + EN) */}
      {/* =================================================================== */}
      {subTab === 'academics_achievements' && (
        <div className="space-y-6">
          {/* Academic Wings Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? '🎓 1. शैक्षणिक विभाग एवं कक्षाएं (Academic Wings — Hindi & English)'
                  : '🎓 1. Academic Wings & Curriculum Cards (Bilingual)'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  updateField('academicWings', [
                    ...draft.academicWings,
                    {
                      id: generateId('wing'),
                      badge: 'New Wing',
                      classes: 'Classes',
                      titleHi: 'नया शैक्षणिक विभाग',
                      titleEn: 'New Academic Wing',
                      descHi: 'इस विभाग का विवरण यहाँ लिखें',
                      descEn: 'Description for this academic wing',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0018A8] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? '+ नया विभाग जोड़ें' : '+ Add Wing'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  शैक्षणिक सेक्शन मुख्य शीर्षक (हिंदी)
                </label>
                <input
                  value={draft.academicSectionTitleHi}
                  onChange={(e) => updateField('academicSectionTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Academic Section Heading (English)
                </label>
                <input
                  value={draft.academicSectionTitleEn}
                  onChange={(e) => updateField('academicSectionTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {draft.academicWings.map((wing, idx) => (
                <div
                  key={wing.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-[#0B1D51]">विभाग #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          'academicWings',
                          draft.academicWings.filter((w) => w.id !== wing.id)
                        )
                      }
                      className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Wing Badge</label>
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
                      <label className="block text-[10px] font-bold text-slate-500">Classes Covered</label>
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
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">विभाग नाम (हिंदी)</label>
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
                      <label className="block text-[10px] font-bold text-slate-500">Wing Title (English)</label>
                      <input
                        value={wing.titleEn}
                        onChange={(e) => {
                          const next = [...draft.academicWings];
                          next[idx] = { ...wing, titleEn: e.target.value };
                          updateField('academicWings', next);
                        }}
                        className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">विवरण (हिंदी)</label>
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
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Description (English)</label>
                      <textarea
                        rows={2}
                        value={wing.descEn}
                        onChange={(e) => {
                          const next = [...draft.academicWings];
                          next[idx] = { ...wing, descEn: e.target.value };
                          updateField('academicWings', next);
                        }}
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Transport Strip Text Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2 flex items-center gap-2">
              <Bus className="w-4 h-4 text-amber-600" />
              <span>
                {lang === 'hi'
                  ? '2. ग्रामीण बस व वाहन सुविधा पट्टी (Transport Section Content)'
                  : '2. School Transport & Connected Villages Section'}
              </span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">बस सुविधा शीर्षक (हिंदी)</label>
                <input
                  value={draft.transportTitleHi}
                  onChange={(e) => updateField('transportTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Transport Title (English)</label>
                <input
                  value={draft.transportTitleEn}
                  onChange={(e) => updateField('transportTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">बस सुविधा विवरण (हिंदी)</label>
                <textarea
                  rows={2}
                  value={draft.transportDescHi}
                  onChange={(e) => updateField('transportDescHi', e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Transport Description (English)</label>
                <textarea
                  rows={2}
                  value={draft.transportDescEn}
                  onChange={(e) => updateField('transportDescEn', e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* School Achievements / Toppers Showcase Editor */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? '🏆 3. विद्यालय गौरव, टॉपर्स एवं कैंपस उपलब्धियां (Achievements — Hindi & English)'
                    : '🏆 3. School Achievements, Toppers & Campus Highlights'}
                </h2>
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">उपलब्धि सेक्शन शीर्षक (हिंदी)</label>
                <input
                  value={draft.achievementsTitleHi}
                  onChange={(e) => updateField('achievementsTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Achievements Heading (English)</label>
                <input
                  value={draft.achievementsTitleEn}
                  onChange={(e) => updateField('achievementsTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {draft.achievements.map((ach, idx) => (
                <div
                  key={ach.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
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
                      className="flex-1 h-7 px-2 border border-slate-300 rounded bg-white text-[10px] font-black text-[#D90429]"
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
                  <input
                    value={ach.titleHi}
                    onChange={(e) => {
                      const next = [...draft.achievements];
                      next[idx] = { ...ach, titleHi: e.target.value };
                      updateField('achievements', next);
                    }}
                    placeholder="शीर्षक (हिंदी)"
                    className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-bold"
                  />
                  <input
                    value={ach.titleEn}
                    onChange={(e) => {
                      const next = [...draft.achievements];
                      next[idx] = { ...ach, titleEn: e.target.value };
                      updateField('achievements', next);
                    }}
                    placeholder="Title (English)"
                    className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-bold"
                  />
                  <textarea
                    rows={2}
                    value={ach.subtitleHi}
                    onChange={(e) => {
                      const next = [...draft.achievements];
                      next[idx] = { ...ach, subtitleHi: e.target.value };
                      updateField('achievements', next);
                    }}
                    placeholder="विवरण (हिंदी)"
                    className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                  />
                  <textarea
                    rows={2}
                    value={ach.subtitleEn}
                    onChange={(e) => {
                      const next = [...draft.achievements];
                      next[idx] = { ...ach, subtitleEn: e.target.value };
                      updateField('achievements', next);
                    }}
                    placeholder="Description (English)"
                    className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: VERIFICATION, ADMISSION FORM, CONTACT, FOOTER & LIVE PREVIEW */}
      {/* =================================================================== */}
      {subTab === 'contact_preview' && (
        <div className="space-y-6">
          {/* Document Verification & Admission Form Headings */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>
                {lang === 'hi'
                  ? '1. दस्तावेज़ सत्यापन पट्टी एवं ऑनलाइन प्रवेश फॉर्म शीर्षक'
                  : '1. Document Verification Strip & Admission Form Headings'}
              </span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">सत्यापन बैज (हिंदी)</label>
                <input
                  value={draft.verifySectionBadgeHi || ''}
                  onChange={(e) => updateField('verifySectionBadgeHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Verification Badge (English)</label>
                <input
                  value={draft.verifySectionBadgeEn || ''}
                  onChange={(e) => updateField('verifySectionBadgeEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">सत्यापन शीर्षक (हिंदी)</label>
                <input
                  value={draft.verifySectionTitleHi || ''}
                  onChange={(e) => updateField('verifySectionTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Verification Title (English)</label>
                <input
                  value={draft.verifySectionTitleEn || ''}
                  onChange={(e) => updateField('verifySectionTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">प्रवेश फॉर्म शीर्षक (हिंदी)</label>
                <input
                  value={draft.admissionFormTitleHi}
                  onChange={(e) => updateField('admissionFormTitleHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Admission Form Title (English)</label>
                <input
                  value={draft.admissionFormTitleEn}
                  onChange={(e) => updateField('admissionFormTitleEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">प्रवेश फॉर्म विवरण (हिंदी)</label>
                <input
                  value={draft.admissionFormDescHi}
                  onChange={(e) => updateField('admissionFormDescHi', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Admission Form Description (English)</label>
                <input
                  value={draft.admissionFormDescEn}
                  onChange={(e) => updateField('admissionFormDescEn', e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Contact, Office Hours & Footer Settings */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] border-b border-slate-200 pb-2.5">
              {lang === 'hi'
                ? '📞 2. वेबसाइट संपर्क, ईमेल, कार्यालय समय एवं फुटर (हिंदी + English)'
                : '📞 2. Website Contact Details, Email, Office Hours & Footer'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  संपर्क बॉक्स शीर्षक (हिंदी)
                </label>
                <input
                  value={draft.contactSectionTitleHi || ''}
                  onChange={(e) => updateField('contactSectionTitleHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Contact Box Heading (English)
                </label>
                <input
                  value={draft.contactSectionTitleEn || ''}
                  onChange={(e) => updateField('contactSectionTitleEn', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  WhatsApp / कॉल हेल्पलाइन (10 अंक)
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
                  वेबसाइट ईमेल (Optional Override)
                </label>
                <input
                  value={draft.contactEmailOverride || ''}
                  onChange={(e) => updateField('contactEmailOverride', e.target.value)}
                  placeholder={coreDirectory.settings.email || 'school@email.com'}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  कार्यालय संपर्क समय (Office Hours)
                </label>
                <input
                  value={draft.officeTimingsText}
                  onChange={(e) => updateField('officeTimingsText', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  फुटर कॉपीराइट (हिंदी)
                </label>
                <input
                  value={draft.footerCopyrightHi}
                  onChange={(e) => updateField('footerCopyrightHi', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block font-bold text-slate-700 mb-1">
                  Footer Copyright (English)
                </label>
                <input
                  value={draft.footerCopyrightEn}
                  onChange={(e) => updateField('footerCopyrightEn', e.target.value)}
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

            <div className={`space-y-0 ${activeWebsiteTheme.pageBg} ${activeWebsiteTheme.fontClass}`}>
              {/* Top Utility Bar Preview */}
              <div className="bg-slate-950 text-amber-300 px-4 py-1.5 text-[11px] font-bold flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {draft.admissionOpenEnabled
                      ? lang === 'hi'
                        ? draft.topBannerTextHi
                        : draft.topBannerTextEn
                      : `Session ${draft.admissionSessionLabel}`}
                  </span>
                </span>
                {draft.enableSoundControls !== false && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 shrink-0">
                    🎵{' '}
                    {MELODY_PRESET_OPTIONS.find((m) => m.id === (draft.defaultMelodyStyle || 'ROYAL_WELCOME'))
                      ?.labelEn || 'Royal Welcome'}
                  </span>
                )}
              </div>

              {/* Royal Header Banner Preview */}
              {draft.showRoyalHeader !== false && (
                <div className="bg-gradient-to-r from-[#6B0217] via-[#A90827] to-[#0B1D51] text-white p-5 text-center space-y-2.5 border-b-4 border-amber-400">
                  <p className="text-[11px] text-amber-200 font-bold">
                    {lang === 'hi' ? draft.royalMottoHi : draft.royalMottoEn}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-black">
                    {lang === 'hi' ? draft.headerTitleHi : draft.headerTitleEn}
                  </h2>
                  <p className="text-[11px] text-amber-100">
                    {lang === 'hi' ? draft.headerAddressHi : draft.headerAddressEn}
                  </p>
                  {draft.showWebsiteClock !== false && (
                    <div className="flex justify-center pt-1">
                      <LiveCalendarWatch
                        styleId={draft.websiteClockStyle || 'ROYAL_ANALOG'}
                        lang={lang}
                        use24Hour={Boolean(draft.clockUse24Hour)}
                        showSeconds={draft.clockShowSeconds !== false}
                        disableCalendarPopover
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {royalActionButtons
                      .filter((b) => b.enabled !== false)
                      .map((btn) => (
                        <span
                          key={btn.id}
                          className={`px-3 py-1 rounded-full text-[11px] font-black shadow-xs ${
                            PREVIEW_BTN_STYLES[btn.colorStyle] || PREVIEW_BTN_STYLES.gold
                          }`}
                        >
                          {lang === 'hi' ? btn.labelHi : btn.labelEn}
                        </span>
                      ))}
                  </div>
                </div>
              )}

              {/* Golden Nav Preview */}
              <div className="bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-3 py-2 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-black">
                <span className="px-2.5 py-1 rounded-full bg-blue-700 text-white">
                  {lang === 'hi' ? navLabels.aboutHi : navLabels.aboutEn}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-rose-700 text-white">
                  {lang === 'hi' ? navLabels.noticesHi : navLabels.noticesEn}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-700 text-white">
                  {lang === 'hi' ? navLabels.academicsHi : navLabels.academicsEn}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#0B1D51] text-amber-300">
                  {lang === 'hi' ? navLabels.loginHi : navLabels.loginEn}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-orange-700 text-white">
                  {lang === 'hi' ? navLabels.facilitiesHi : navLabels.facilitiesEn}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-purple-800 text-white">
                  {lang === 'hi' ? navLabels.contactHi : navLabels.contactEn}
                </span>
              </div>

              {/* Crimson Marquee Preview */}
              {draft.showMarqueeTicker !== false && (
                <div className="bg-[#99031C] text-amber-50 px-3 py-1.5 text-[11px] font-bold flex items-center gap-2 overflow-hidden">
                  <span className="bg-slate-950 text-amber-300 px-2 py-0.5 rounded font-black shrink-0 text-[10px]">
                    {lang === 'hi' ? draft.marqueeBadgeHi : draft.marqueeBadgeEn}
                  </span>
                  <span className="truncate">
                    {lang === 'hi' ? draft.marqueeTickerHi : draft.marqueeTickerEn}
                  </span>
                </div>
              )}

              {/* Showcase Cards Mini Preview */}
              {draft.showShowcaseCarousel !== false && (
                <div className="p-4 bg-amber-50/60 border-b border-amber-200 space-y-2">
                  <div className="text-xs font-black text-[#0B1D51]">
                    {lang === 'hi' ? draft.showcaseTitleHi : draft.showcaseTitleEn}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {showcaseCards
                      .filter((c) => c.enabled !== false)
                      .slice(0, 3)
                      .map((card) => (
                        <div
                          key={card.id}
                          className="relative h-28 rounded-xl overflow-hidden border border-amber-400 bg-slate-900"
                        >
                          {card.image ? (
                            <img
                              src={card.image}
                              alt={card.titleEn}
                              className="absolute inset-0 w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div
                              className={`absolute inset-0 bg-gradient-to-br ${card.accentGradient}`}
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                          <div className="relative h-full p-2.5 flex flex-col justify-between text-white">
                            <span className="self-start px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black">
                              {lang === 'hi' ? card.badgeHi : card.badgeEn}
                            </span>
                            <div className="text-xs font-black leading-tight line-clamp-2">
                              {lang === 'hi' ? card.titleHi : card.titleEn}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Hero Preview */}
              {draft.showHeroSection !== false && (
                <div className="p-4 sm:p-5">
                  <div
                    className={`${activeWebsiteTheme.heroBg} rounded-2xl p-5 border-b-4 ${activeWebsiteTheme.heroBorder} grid grid-cols-1 lg:grid-cols-12 gap-5 items-center`}
                  >
                    <div className="lg:col-span-7 space-y-2.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-[11px] font-extrabold">
                        <Award className="w-3.5 h-3.5 text-amber-300" />
                        <span>{lang === 'hi' ? draft.heroBadgeHi : draft.heroBadgeEn}</span>
                      </span>
                      <h2 className="text-lg sm:text-2xl font-black leading-tight">
                        {lang === 'hi' ? draft.heroTitleHi : draft.heroTitleEn}{' '}
                        <span className={activeWebsiteTheme.heroAccentText}>
                          {lang === 'hi'
                            ? draft.heroTitleHighlightHi
                            : draft.heroTitleHighlightEn}
                        </span>
                      </h2>
                      <p className="text-xs opacity-90 leading-relaxed">
                        {lang === 'hi' ? draft.heroSubtitleHi : draft.heroSubtitleEn}
                      </p>
                    </div>
                    <div className="lg:col-span-5 bg-white text-slate-900 rounded-2xl p-4 border-2 border-amber-400 space-y-2.5">
                      <div className="flex justify-center p-2 bg-slate-50 rounded-xl">
                        <img
                          src={schoolLogo}
                          alt={draft.headerTitleEn}
                          className="h-14 w-auto object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="text-center">
                        <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-amber-300 text-[9px] font-black">
                          {draft.crestTagline || 'Knowledge · Character · Excellence'}
                        </span>
                        <h3 className={`text-sm font-black mt-1 ${activeWebsiteTheme.sectionHeadingColor}`}>
                          {lang === 'hi' ? draft.headerTitleHi : draft.headerTitleEn}
                        </h3>
                        <p className="text-[11px] font-bold text-[#D90429]">
                          {lang === 'hi' ? draft.headerAddressHi : draft.headerAddressEn}
                        </p>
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
              )}
            </div>
          </div>
        </div>
      )}

      <BrandSizeCustomizerModal
        isOpen={brandSizerOpen}
        onClose={() => setBrandSizerOpen(false)}
        initialSection="website"
      />
    </div>
  );
};
