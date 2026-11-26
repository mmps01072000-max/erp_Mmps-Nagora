import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  WifiOff,
  Check,
  Copy,
  Globe,
  X,
  QrCode,
  ExternalLink,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { SHARED_APP_URL } from '../lib/firebase';

export type PWAVariant = 'header' | 'sidebar' | 'banner' | 'card';

interface PWAInstallButtonProps {
  lang?: 'en' | 'hi';
  compact?: boolean;
  variant?: PWAVariant;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang = 'hi',
  compact = false,
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState<'install' | 'qr' | 'domain'>('install');

  // Prefer the clean production Cloud Run URL if we are inside a local/dev proxy, otherwise use current origin
  const rawOrigin = typeof window !== 'undefined' ? window.location.origin : SHARED_APP_URL;
  const liveWebUrl =
    rawOrigin.includes('localhost') || rawOrigin.includes('127.0.0.1')
      ? SHARED_APP_URL
      : rawOrigin || SHARED_APP_URL;

  const customDomainExample = 'erp.mmpsnagora.com';

  const handleCopyUrl = () => {
    if (!liveWebUrl) return;
    navigator.clipboard?.writeText(liveWebUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  const handleCopyDomain = () => {
    navigator.clipboard?.writeText(customDomainExample);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 2500);
  };

  const handleButtonClick = async () => {
    if (isInstallable && variant === 'header') {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  const handleDirectInstallInsideModal = async () => {
    if (isInstallable) {
      await install();
    }
  };

  const renderTrigger = () => {
    if (variant === 'sidebar') {
      return (
        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-600 to-amber-500 hover:from-emerald-600 hover:to-amber-600 text-white text-xs font-extrabold transition-all cursor-pointer shadow-md border border-amber-300/80 ring-2 ring-amber-300/30"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Download className="w-4 h-4 text-amber-200 shrink-0 animate-bounce" />
            <span className="truncate">
              {isInstalled
                ? lang === 'hi'
                  ? '📲 Website & डोमेन लिंक'
                  : '📲 Website & Domain Link'
                : lang === 'hi'
                ? '📲 ऐप इंस्टॉल करें (PWA)'
                : '📲 Install App (Desktop/Mobile)'}
            </span>
          </span>
          <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-mono text-amber-200 shrink-0">
            NEW
          </span>
        </button>
      );
    }

    if (variant === 'banner') {
      return (
        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 via-amber-500 to-emerald-500 hover:from-amber-500 hover:to-emerald-600 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-md border border-white/80"
        >
          <Download className="w-3.5 h-3.5 text-slate-950 shrink-0" />
          <span>
            {lang === 'hi'
              ? '📲 Install App (Desktop/Mobile) & Website Link'
              : '📲 Install App & Website Link'}
          </span>
        </button>
      );
    }

    if (variant === 'card') {
      return (
        <div className="rounded-2xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-emerald-800 text-white p-3.5 sm:px-5 sm:py-3.5 border-2 border-amber-400/80 shadow-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 no-print">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 font-extrabold shadow-sm">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">
                  {lang === 'hi' ? 'PWA ऑफ़लाइन ऐप + लाइव वेबसाइट' : 'PWA Offline App + Live Website'}
                </span>
                <span className="text-xs font-mono text-emerald-300 font-bold">
                  {isInstalled
                    ? '✓ Installed on this device'
                    : '✓ Works on Windows, Mac, Android & iPhone'}
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-white mt-0.5">
                {lang === 'hi'
                  ? 'MMPS ERP को कंप्यूटर या मोबाइल पर ऐप (PWA) की तरह इंस्टॉल करें या कस्टम डोमेन से जोड़ें'
                  : 'Install MMPS ERP on Desktop or Mobile as an Offline-Ready App & View Website Link'}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-emerald-200">
                    {lang === 'hi' ? 'वेबसाइट लिंक कॉपी हो गया!' : 'Website Link Copied!'}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-amber-300" />
                  <span>{lang === 'hi' ? 'वेबसाइट लिंक कॉपी करें' : 'Copy Website Link'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveModalTab('qr');
                setShowGuideModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-amber-200 text-xs font-bold cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'मोबाइल QR स्कैन' : 'Mobile QR Code'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveModalTab('install');
                setShowGuideModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>
                {lang === 'hi'
                  ? '📲 Install App / डोमेन सेटअप खोलें'
                  : '📲 Install App & Domain Setup'}
              </span>
            </button>
          </div>
        </div>
      );
    }

    // Default: 'header'
    return (
      <button
        type="button"
        onClick={handleButtonClick}
        title={
          lang === 'hi'
            ? 'डेस्कटॉप या मोबाइल पर ऐप की तरह इंस्टॉल करें (ऑफ़लाइन सपोर्ट + वेबसाइट लिंक)'
            : 'Install MMPS ERP on Desktop or Mobile (Offline PWA + Website Link)'
        }
        className={`inline-flex items-center gap-1.5 rounded-lg font-extrabold cursor-pointer transition-all shadow-xs whitespace-nowrap shrink-0 bg-gradient-to-r from-emerald-600 via-teal-600 to-[#0018A8] hover:opacity-95 text-white border border-amber-300 ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>
          {isInstalled
            ? lang === 'hi'
              ? '📲 Website & Domain'
              : '📲 Website Link'
            : lang === 'hi'
            ? '📲 Install App (इंस्टॉल करें)'
            : '📲 Install App'}
        </span>
      </button>
    );
  };

  return (
    <>
      {renderTrigger()}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border-2 border-blue-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-extrabold shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold leading-tight">
                    {lang === 'hi'
                      ? 'MMPS ERP — Desktop & Mobile ऐप इंस्टॉल (PWA) और वेबसाइट सेंटर'
                      : 'MMPS School ERP — Desktop & Mobile PWA Installer & Website Hub'}
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    Madani Memorial Public School (Nagora, Badnawar, Dhar - M.P.)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Sub-Tabs */}
            <div className="px-5 pt-3 bg-slate-100 border-b border-slate-200 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveModalTab('install')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer border-b-2 transition-all ${
                  activeModalTab === 'install'
                    ? 'bg-white text-[#0018A8] border-[#0018A8] shadow-2xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? '1. कंप्यूटर व मोबाइल में ऐप इंस्टॉल करें'
                    : '1. Install App (Desktop & Mobile)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModalTab('qr')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer border-b-2 transition-all ${
                  activeModalTab === 'qr'
                    ? 'bg-white text-[#D90429] border-[#D90429] shadow-2xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? '2. मोबाइल QR कोड व सीधा वेबसाइट लिंक'
                    : '2. Mobile QR Code & Direct Link'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModalTab('domain')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer border-b-2 transition-all ${
                  activeModalTab === 'domain'
                    ? 'bg-white text-emerald-700 border-emerald-600 shadow-2xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? '3. कस्टम डोमेन (erp.mmpsnagora.com)'
                    : '3. Custom Domain Setup'}
                </span>
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700 max-h-[78vh] overflow-y-auto">
              {/* Always visible Live Website Link Copy Bar */}
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-50 via-indigo-50 to-sky-50 border-2 border-blue-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 font-extrabold text-[#0B1D51]">
                    <Globe className="w-4 h-4 text-[#0018A8]" />
                    <span>
                      {lang === 'hi'
                        ? 'आपका लाइव स्कूल ERP वेबसाइट लिंक (इसे कॉपी करके Chrome या मोबाइल में खोलें):'
                        : 'Your Live School ERP Website Link (Copy & open in Chrome or Mobile):'}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                    🟢 24×7 Live Cloud Sync
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={liveWebUrl}
                    className="flex-1 h-9 px-3 rounded-lg bg-white border border-blue-300 font-mono text-xs text-slate-900 font-bold"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="h-9 px-3.5 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-300" />
                          <span>{lang === 'hi' ? 'कॉपी हो गया!' : 'Copied!'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>{lang === 'hi' ? 'लिंक कॉपी करें' : 'Copy Link'}</span>
                        </>
                      )}
                    </button>

                    <a
                      href={liveWebUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'नए टैब में खोलें' : 'Open Full Tab'}</span>
                    </a>
                  </div>
                </div>
              </div>

              {activeModalTab === 'install' && (
                <div className="space-y-4">
                  {/* Direct 1-Click Install Callout */}
                  <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-extrabold text-emerald-950 text-sm">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        <span>
                          {isInstalled
                            ? lang === 'hi'
                              ? 'यह ऐप आपके डिवाइस में पहले से इंस्टॉल है!'
                              : 'MMPS ERP is already installed on this device!'
                            : isInstallable
                            ? lang === 'hi'
                              ? '1-क्लिक में सीधा अपने कंप्यूटर / मोबाइल पर इंस्टॉल करें'
                              : '1-Click Direct App Installation Ready!'
                            : lang === 'hi'
                            ? 'कंप्यूटर या मोबाइल पर फुल-स्क्रीन ऐप (PWA) कैसे इंस्टॉल करें:'
                            : 'How to Install Full-Screen App on Computer or Phone:'}
                        </span>
                      </div>
                      <p className="text-emerald-800 text-xs">
                        {isInstallable
                          ? lang === 'hi'
                            ? 'नीचे हरे बटन पर क्लिक करते ही यह सॉफ्टवेयर आपके डेस्कटॉप/मोबाइल की होम स्क्रीन पर जुड़ जाएगा।'
                            : 'Click the green button to add MMPS School ERP to your Desktop or Home Screen.'
                          : lang === 'hi'
                          ? 'नोट: अभी आप प्रीव्यू विंडो में हैं। ऊपर दिए लाल "नए टैब में खोलें" बटन पर क्लिक करके वेबसाइट को पूरे Chrome टैब में खोलें, वहाँ 1-क्लिक Install बटन तुरंत काम करेगा!'
                          : 'Note: Inside a preview frame, click "Open Full Tab" above to open the link in Chrome/Edge and trigger 1-click native installation.'}
                      </p>
                    </div>

                    {isInstallable ? (
                      <button
                        type="button"
                        onClick={handleDirectInstallInsideModal}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shrink-0 shadow-md"
                      >
                        <Download className="w-4 h-4" />
                        <span>{lang === 'hi' ? 'अभी इंस्टॉल करें (Install Now)' : 'Install Now'}</span>
                      </button>
                    ) : (
                      <a
                        href={liveWebUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shrink-0 shadow-md"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>
                          {lang === 'hi' ? 'फुल टैब में खोलकर इंस्टॉल करें' : 'Open Tab to Install'}
                        </span>
                      </a>
                    )}
                  </div>

                  {/* Step-by-step Desktop & Mobile Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="font-extrabold text-[#0B1D51] text-xs flex items-center gap-2">
                        <Monitor className="w-4 h-4 text-[#0018A8]" />
                        <span>
                          {lang === 'hi'
                            ? 'कंप्यूटर / लैपटॉप (Chrome या Edge)'
                            : 'Desktop / Laptop (Chrome or Edge)'}
                        </span>
                      </div>
                      <ol className="space-y-1.5 text-slate-700 list-decimal list-inside">
                        <li>
                          ऊपर दिए <strong>&ldquo;नए टैब में खोलें&rdquo;</strong> पर क्लिक करें।
                        </li>
                        <li>
                          Chrome एड्रेस बार (URL पट्टी) के दाईं ओर <strong>Install (⊕ / कंप्यूटर आइकन)</strong> पर क्लिक करें।
                        </li>
                        <li>
                          <strong>Install</strong> दबाते ही आपके Desktop और Taskbar पर <strong>MMPS ERP</strong> का आइकन बन जाएगा!
                        </li>
                      </ol>
                      <p className="text-emerald-700 font-bold text-[11px] pt-1">
                        ✓ बिना ब्राउज़र खोले सीधे डेस्कटॉप सॉफ्टवेयर की तरह चलेगा।
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="font-extrabold text-[#0B1D51] text-xs flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-[#D90429]" />
                        <span>
                          {lang === 'hi'
                            ? 'मोबाइल (Android और iPhone)'
                            : 'Mobile Phone (Android & iPhone)'}
                        </span>
                      </div>
                      <ul className="space-y-1.5 text-slate-700">
                        <li>
                          • <strong>Android (Chrome):</strong> मोबाइल में लिंक खोलें → ऊपर दाईं ओर <strong>3 Dots (⋮)</strong> दबाएँ → <strong>&ldquo;Install app&rdquo;</strong> या <strong>&ldquo;Add to Home screen&rdquo;</strong> चुनें।
                        </li>
                        <li>
                          • <strong>iPhone / iPad (Safari):</strong> Safari में लिंक खोलें → नीचे <strong>Share (⬆️)</strong> दबाएँ → <strong>&ldquo;Add to Home Screen&rdquo;</strong> चुनें।
                        </li>
                      </ul>
                      <p className="text-emerald-700 font-bold text-[11px] pt-1">
                        ✓ आपके Android ऐप और वेब ऐप दोनों का डेटा एक-दूसरे से लाइव सिंक रहेगा।
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeModalTab === 'qr' && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-5">
                  <div className="p-3 bg-white rounded-2xl border-2 border-[#0B1D51] shadow-md shrink-0">
                    <QRCodeSVG value={liveWebUrl} size={148} level="M" includeMargin />
                  </div>
                  <div className="space-y-2 text-center sm:text-left">
                    <h4 className="text-sm font-extrabold text-[#0B1D51]">
                      {lang === 'hi'
                        ? 'अपने मोबाइल कैमरे से यह QR कोड स्कैन करें'
                        : 'Scan this QR Code with your Mobile Camera'}
                    </h4>
                    <p className="text-xs text-slate-600">
                      {lang === 'hi'
                        ? 'मोबाइल में लंबा URL टाइप करने की ज़रूरत नहीं है! बस अपने फ़ोन के कैमरे या Google Lens से इस QR कोड को स्कैन करें और MMPS School ERP सीधा आपके मोबाइल में खुल जाएगा।'
                        : 'No need to type the URL on your phone. Scan this QR code with your phone camera to open and install the MMPS School ERP mobile web app immediately.'}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-[#0018A8] font-bold text-[11px]">
                        ✓ प्राचार्य एवं स्टाफ लॉगिन
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                        ✓ फीस, उपस्थिति व रिपोर्ट कार्ड
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeModalTab === 'domain' && (
                <div className="space-y-3.5">
                  <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="font-extrabold text-emerald-950 text-xs flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        <span>
                          {lang === 'hi'
                            ? 'स्कूल के अपने डोमेन नाम (जैसे erp.mmpsnagora.com) पर कैसे चलाएँ:'
                            : 'How to connect your school custom domain (e.g. erp.mmpsnagora.com):'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyDomain}
                        className="px-2.5 py-1 rounded-md bg-white border border-emerald-300 text-emerald-900 font-mono text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{customDomainExample}</span>
                      </button>
                    </div>

                    <ol className="space-y-2 text-emerald-950 list-decimal list-inside text-xs">
                      <li>
                        <strong>तरीका 1 (सबसे आसान — 2 मिनट में Domain Forwarding):</strong> जहाँ से आपने स्कूल का डोमेन खरीदा है (GoDaddy / Hostinger / BigRock), वहाँ <strong>Subdomain Forwarding</strong> में जाएँ और <code>erp.mmpsnagora.com</code> को ऊपर दिए गए लाइव लिंक (<code>{liveWebUrl}</code>) पर <strong>Forward with Masking / Redirect</strong> कर दें।
                      </li>
                      <li>
                        <strong>तरीका 2 (Google Cloud Run Custom Domain Mapping):</strong> ऊपर दाईं ओर <strong>Deploy</strong> बटन से ऐप पब्लिश करने के बाद <strong>Google Cloud Console → Cloud Run → Manage Custom Domains → Add Mapping</strong> में जाकर अपना डोमेन जोड़ें। Google अपने-आप मुफ़्त <strong>HTTPS SSL लॉक</strong> चालू कर देगा।
                      </li>
                    </ol>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="px-5 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white font-extrabold cursor-pointer"
                >
                  {lang === 'hi' ? 'बंद करें (Close)' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 border-2 border-amber-300 px-3.5 py-2 text-xs font-extrabold text-white shadow-xl no-print">
      <WifiOff className="w-4 h-4 shrink-0 animate-pulse" />
      <span>Offline Mode — कैश्ड डेटा चल रहा है (इंटरनेट आते ही क्लाउड सिंक होगा)</span>
    </div>
  );
};
