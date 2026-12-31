import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toJpeg, toPng } from 'html-to-image';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Layers,
  Link2,
  Megaphone,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Share2,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import {
  AdmissionRequest,
  SocialAdCampaign,
  SocialPromotionConfig,
} from '../../types/erp';
import { DEFAULT_SCHOOL_CREST, generateId, resolveMediaUri } from '../../lib/mediaUtils';
import { getMergedWebsiteConfig } from '../../lib/websiteThemeUtils';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import {
  buildTrackedAdUrl,
  isValidMetaPixelId,
} from '../../lib/metaPixelUtils';
import { SubTabSelectEventDetail } from '../Layout';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';

type PromoSubTab = 'poster_studio' | 'ad_copy_links' | 'meta_leads' | 'meta_guide';
type PosterFormat = 'SQUARE_1_1' | 'STORY_9_16' | 'BANNER_16_9';
type PosterThemeId = 'ROYAL_NAVY' | 'CRIMSON_GOLD' | 'EMERALD_CAMPUS' | 'MODERN_INDIGO' | 'HERITAGE_CREAM';
type PosterPhotoMode = 'CLASSROOM' | 'CUSTOM_UPLOAD' | 'NONE';

interface PosterPreset {
  id: string;
  nameHi: string;
  nameEn: string;
  badgeText: string;
  headline: string;
  subHeadline: string;
  highlights: [string, string, string, string];
  ctaText: string;
  theme: PosterThemeId;
  photoMode: PosterPhotoMode;
}

const POSTER_THEMES: Record<
  PosterThemeId,
  {
    label: string;
    bgStyle: string;
    cardBg: string;
    accentBg: string;
    accentText: string;
    primaryText: string;
    subText: string;
    borderCol: string;
    ctaBg: string;
    ctaText: string;
    swatch: string;
  }
> = {
  ROYAL_NAVY: {
    label: 'Royal Navy & Crimson',
    bgStyle: 'linear-gradient(145deg, #071333 0%, #0B1D51 55%, #162E75 100%)',
    cardBg: 'rgba(255,255,255,0.10)',
    accentBg: '#D90429',
    accentText: '#FFFFFF',
    primaryText: '#FFFFFF',
    subText: '#DBEAFE',
    borderCol: 'rgba(251, 191, 36, 0.55)',
    ctaBg: '#FBBF24',
    ctaText: '#0F172A',
    swatch: '#0B1D51',
  },
  CRIMSON_GOLD: {
    label: 'Festive Crimson & Gold',
    bgStyle: 'linear-gradient(145deg, #5C0B1B 0%, #991B1B 52%, #0B1D51 100%)',
    cardBg: 'rgba(255,255,255,0.12)',
    accentBg: '#F59E0B',
    accentText: '#111827',
    primaryText: '#FFFFFF',
    subText: '#FEF3C7',
    borderCol: 'rgba(253, 224, 71, 0.6)',
    ctaBg: '#FFFFFF',
    ctaText: '#7F1D1D',
    swatch: '#991B1B',
  },
  EMERALD_CAMPUS: {
    label: 'Emerald Green & Gold',
    bgStyle: 'linear-gradient(145deg, #022C22 0%, #064E3B 55%, #047857 100%)',
    cardBg: 'rgba(255,255,255,0.11)',
    accentBg: '#FBBF24',
    accentText: '#064E3B',
    primaryText: '#FFFFFF',
    subText: '#D1FAE5',
    borderCol: 'rgba(251, 191, 36, 0.55)',
    ctaBg: '#FBBF24',
    ctaText: '#022C22',
    swatch: '#064E3B',
  },
  MODERN_INDIGO: {
    label: 'Smart Tech Indigo',
    bgStyle: 'linear-gradient(145deg, #1E1B4B 0%, #312E81 55%, #0369A1 100%)',
    cardBg: 'rgba(255,255,255,0.12)',
    accentBg: '#38BDF8',
    accentText: '#0F172A',
    primaryText: '#FFFFFF',
    subText: '#E0F2FE',
    borderCol: 'rgba(56, 189, 248, 0.55)',
    ctaBg: '#38BDF8',
    ctaText: '#0F172A',
    swatch: '#312E81',
  },
  HERITAGE_CREAM: {
    label: 'Classic Ivory & Maroon',
    bgStyle: 'linear-gradient(145deg, #FFFDF7 0%, #FEF3C7 100%)',
    cardBg: 'rgba(11, 29, 81, 0.06)',
    accentBg: '#0B1D51',
    accentText: '#FFFFFF',
    primaryText: '#0B1D51',
    subText: '#475569',
    borderCol: 'rgba(180, 83, 9, 0.45)',
    ctaBg: '#D90429',
    ctaText: '#FFFFFF',
    swatch: '#F59E0B',
  },
};

function buildDefaultPresets(session: string): PosterPreset[] {
  return [
    {
      id: 'admission_open',
      nameHi: '1. प्रवेश प्रारंभ (Admission Open)',
      nameEn: '1. Admissions Open',
      badgeText: `ADMISSIONS OPEN · सत्र ${session}`,
      headline: `नर्सरी से कक्षा 10वीं तक प्रवेश प्रारंभ`,
      subHeadline: 'गुणवत्तापूर्ण शिक्षा, उत्तम संस्कार एवं आधुनिक स्मार्ट डिजिटल कैंपस',
      highlights: [
        'अनुभवी एवं समर्पित शिक्षक परिवार',
        'कंप्यूटर लैब, साइंस व स्मार्ट क्लास सुविधा',
        'QR डिजिटल उपस्थिति व 24×7 अभिभावक ऐप',
        'नगोरा व आसपास के गाँवों हेतु सुरक्षित बस सुविधा',
      ],
      ctaText: 'ऑनलाइन प्रवेश फॉर्म भरें / आज ही संपर्क करें',
      theme: 'ROYAL_NAVY',
      photoMode: 'CLASSROOM',
    },
    {
      id: 'result_toppers',
      nameHi: '2. 100% परीक्षा परिणाम व मेरिट',
      nameEn: '2. 100% Result & Merit Pride',
      badgeText: `100% EXCELLENT RESULT · ${session}`,
      headline: 'क्षेत्र का गौरव — उत्कृष्ट बोर्ड एवं वार्षिक परीक्षा परिणाम',
      subHeadline: 'हर विद्यार्थी पर व्यक्तिगत ध्यान और साप्ताहिक टेस्ट सीरीज़ से पक्की सफलता',
      highlights: [
        'प्रथम श्रेणी में सर्वाधिक छात्रों का चयन',
        'कक्षा 9वीं व 10वीं बोर्ड विशेष तैयारी बैच',
        'अंग्रेज़ी ग्रामर, गणित व विज्ञान पर विशेष फोकस',
        'नियमित PTM और ऑनलाइन प्रगति पत्रक सुविधा',
      ],
      ctaText: 'अपने बच्चे के उज्ज्वल भविष्य हेतु आज ही जुड़ें',
      theme: 'CRIMSON_GOLD',
      photoMode: 'CLASSROOM',
    },
    {
      id: 'bus_transport',
      nameHi: '3. सुरक्षित ग्रामीण बस सुविधा',
      nameEn: '3. Safe Village Bus Facility',
      badgeText: 'SAFE SCHOOL TRANSPORT FACILITY',
      headline: 'नगोरा व आसपास के सभी गाँवों से सुरक्षित स्कूल वाहन सुविधा',
      subHeadline: 'किफायती शुल्क, प्रशिक्षित चालक और समय पर घर-से-स्कूल पिकअप व ड्रॉप',
      highlights: [
        'गाँव-वार निर्धारित रूट व किफायती शुल्क',
        'सुरक्षित अनुशासित वाहन एवं विश्वसनीय स्टाफ',
        'नर्सरी से 10वीं तक सभी छात्रों के लिए उपलब्ध',
        'प्रवेश पर भाई-बहन (Siblings) हेतु विशेष सुविधा',
      ],
      ctaText: 'अपने गाँव के बस रूट की जानकारी हेतु कॉल करें',
      theme: 'EMERALD_CAMPUS',
      photoMode: 'NONE',
    },
    {
      id: 'smart_campus',
      nameHi: '4. स्मार्ट डिजिटल स्कूल व पैरेंट ऐप',
      nameEn: '4. Smart Digital Campus & App',
      badgeText: '100% DIGITAL SMART SCHOOL',
      headline: 'अब मोबाइल पर देखें बच्चे की हाजिरी, फीस रसीद और रिज़ल्ट',
      subHeadline: 'आधुनिक तकनीक से जुड़ा क्षेत्र का सबसे भरोसेमंद डिजिटल विद्यालय',
      highlights: [
        'QR स्मार्ट आईडी कार्ड और लाइव अटेंडेंस',
        'ऑनलाइन होमवर्क, टाइम-टेबल व नोटिस बोर्ड',
        'डिजिटल फीस रसीद व ऑनलाइन एडमिट कार्ड',
        'कम्यूटर शिक्षा व आधुनिक स्मार्ट क्लासरूम',
      ],
      ctaText: 'मुफ्त कैंपस विज़िट के लिए QR स्कैन करें',
      theme: 'MODERN_INDIGO',
      photoMode: 'CLASSROOM',
    },
    {
      id: 'scholarship_offer',
      nameHi: '5. छात्रवृत्ति व निःशुल्क पंजीकरण',
      nameEn: '5. Scholarship & Early Registration',
      badgeText: 'LIMITED SEATS · EARLY REGISTRATION',
      headline: 'मेधावी विद्यार्थियों हेतु विशेष प्रोत्साहन एवं सरल प्रवेश प्रक्रिया',
      subHeadline: `नए शैक्षणिक सत्र ${session} के लिए सीमित सीटें — आज ही रजिस्ट्रेशन कराएं`,
      highlights: [
        'म.प्र. शासन छात्रवृत्ति व समग्र पोर्टल मार्गदर्शन',
        'आर्थिक रूप से सरल किस्तों में फीस व्यवस्था',
        'खेलकूद, विज्ञान प्रदर्शनी व सांस्कृतिक विकास',
        'पूर्णतः सुरक्षित, शांत एवं अनुशासित परिसर',
      ],
      ctaText: 'सीट बुक करने के लिए अभी फॉर्म भरें',
      theme: 'HERITAGE_CREAM',
      photoMode: 'NONE',
    },
  ];
}

export const SocialPromotionView: React.FC = () => {
  const {
    lang,
    userRole,
    accessControl,
    activeSession,
    coreDirectory,
    studentsData,
    mediaCache,
    updateCoreDirectory,
  } = useErp();

  const allowedPromoSubTabs = useMemo<PromoSubTab[]>(() => {
    const all: PromoSubTab[] = ['poster_studio', 'ad_copy_links', 'meta_leads', 'meta_guide'];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'promotion', id)
    );
  }, [userRole, accessControl.permissions]);

  const webConfig = useMemo(
    () =>
      getMergedWebsiteConfig(
        coreDirectory.websiteConfig,
        coreDirectory.settings.activeAcademicYear || activeSession
      ),
    [coreDirectory.websiteConfig, coreDirectory.settings.activeAcademicYear, activeSession]
  );

  const savedPromo: SocialPromotionConfig = webConfig.socialPromotion || {};
  const sessionLabel = webConfig.admissionSessionLabel || activeSession || '2026-27';
  const schoolLogo = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );
  const schoolPhone =
    (webConfig.whatsappInquiryPhone || '').trim() ||
    (coreDirectory.settings.phone || '').trim() ||
    '';
  const schoolAddressHi =
    webConfig.headerAddressHi || 'नगोरा, तहसील बदनावर, जिला धार (मध्य प्रदेश) - 454001';
  const schoolAddressEn =
    webConfig.headerAddressEn || 'Nagora, Tehsil Badnawar, Dist. Dhar (Madhya Pradesh) - 454001';
  const baseDomain = (savedPromo.websiteDomainUrl || 'https://mmpsnagora.in').trim();

  const [subTab, setSubTab] = useState<PromoSubTab>(() => {
    try {
      const pending = sessionStorage.getItem('mmps_pending_subtab');
      if (pending) {
        const parsed = JSON.parse(pending) as SubTabSelectEventDetail;
        if (
          parsed.tab === 'promotion' &&
          parsed.subTab &&
          isSubTabAllowedForRole(userRole, accessControl.permissions, 'promotion', parsed.subTab)
        ) {
          sessionStorage.removeItem('mmps_pending_subtab');
          return parsed.subTab as PromoSubTab;
        }
      }
    } catch {
      // ignore
    }
    return allowedPromoSubTabs[0] || 'poster_studio';
  });
  useReportActiveSubTab('promotion', subTab);

  useEffect(() => {
    if (allowedPromoSubTabs.length > 0 && !allowedPromoSubTabs.includes(subTab)) {
      setSubTab(allowedPromoSubTabs[0]);
    }
  }, [allowedPromoSubTabs, subTab]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<SubTabSelectEventDetail>;
      if (
        custom.detail?.tab === 'promotion' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'promotion', custom.detail.subTab)
      ) {
        setSubTab(custom.detail.subTab as PromoSubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  // ---------------------------------------------------------------------------
  // TAB 1 STATE: HD POSTER STUDIO
  // ---------------------------------------------------------------------------
  const presets = useMemo(() => buildDefaultPresets(sessionLabel), [sessionLabel]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('admission_open');
  const [posterFormat, setPosterFormat] = useState<PosterFormat>('SQUARE_1_1');
  const [posterTheme, setPosterTheme] = useState<PosterThemeId>('ROYAL_NAVY');
  const [photoMode, setPhotoMode] = useState<PosterPhotoMode>('CLASSROOM');
  const [customPhotoUri, setCustomPhotoUri] = useState<string>('');
  const [badgeText, setBadgeText] = useState<string>(presets[0].badgeText);
  const [headline, setHeadline] = useState<string>(presets[0].headline);
  const [subHeadline, setSubHeadline] = useState<string>(presets[0].subHeadline);
  const [highlights, setHighlights] = useState<[string, string, string, string]>(presets[0].highlights);
  const [ctaText, setCtaText] = useState<string>(presets[0].ctaText);
  const [posterPhone, setPosterPhone] = useState<string>(schoolPhone);
  const [showQrOnPoster, setShowQrOnPoster] = useState<boolean>(true);
  const [posterUtmPlatform, setPosterUtmPlatform] = useState<'facebook_ad' | 'instagram_ad'>('instagram_ad');
  const [posterCampaignSlug, setPosterCampaignSlug] = useState<string>('admission_2026');
  const [exportingFormat, setExportingFormat] = useState<'PNG' | 'JPG' | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const posterCanvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!posterPhone && schoolPhone) {
      setPosterPhone(schoolPhone);
    }
  }, [schoolPhone, posterPhone]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const applyPreset = (preset: PosterPreset) => {
    setSelectedPresetId(preset.id);
    setBadgeText(preset.badgeText);
    setHeadline(preset.headline);
    setSubHeadline(preset.subHeadline);
    setHighlights([...preset.highlights] as [string, string, string, string]);
    setCtaText(preset.ctaText);
    setPosterTheme(preset.theme);
    setPhotoMode(preset.photoMode);
    setPosterCampaignSlug(`${preset.id}_${sessionLabel.replace(/[^0-9]/g, '')}`);
  };

  const handleUploadCustomPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomPhotoUri(reader.result);
        setPhotoMode('CUSTOM_UPLOAD');
      }
    };
    reader.readAsDataURL(file);
  };

  const posterQrUrl = useMemo(
    () =>
      buildTrackedAdUrl({
        baseUrl: baseDomain,
        platform: posterUtmPlatform,
        campaignSlug: posterCampaignSlug,
        scrollToForm: true,
      }),
    [baseDomain, posterUtmPlatform, posterCampaignSlug]
  );

  const handleDownloadPoster = async (format: 'PNG' | 'JPG') => {
    if (!posterCanvasRef.current) return;
    setExportingFormat(format);
    try {
      const node = posterCanvasRef.current;
      const fileSlug = `MMPS_${posterFormat.toLowerCase()}_${posterCampaignSlug || 'ad'}`;
      const dataUrl =
        format === 'PNG'
          ? await toPng(node, { pixelRatio: 2.5, cacheBust: true })
          : await toJpeg(node, { pixelRatio: 2.5, quality: 0.95, cacheBust: true });
      const link = document.createElement('a');
      link.download = `${fileSlug}.${format.toLowerCase()}`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(
        lang === 'hi'
          ? `HD विज्ञापन पोस्टर (${format}) डाउनलोड हो गया — अब Facebook / Instagram पर अपलोड करें।`
          : `HD Ad Poster (${format}) downloaded — ready to upload to Facebook & Instagram.`
      );
    } catch {
      showToast(
        lang === 'hi'
          ? 'पोस्टर डाउनलोड में त्रुटि आई — कृपया दोबारा प्रयास करें।'
          : 'Could not export poster image — please try again.'
      );
    } finally {
      setExportingFormat(null);
    }
  };

  // ---------------------------------------------------------------------------
  // TAB 2 STATE: UTM LINK BUILDER & COPY LIBRARY
  // ---------------------------------------------------------------------------
  const [utmPlatform, setUtmPlatform] = useState<
    'facebook_ad' | 'instagram_ad' | 'instagram_bio' | 'facebook_page' | 'whatsapp'
  >('facebook_ad');
  const [utmCampaignName, setUtmCampaignName] = useState<string>(`admission_${sessionLabel.replace(/[^0-9]/g, '')}`);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const generatedUtmUrl = useMemo(
    () =>
      buildTrackedAdUrl({
        baseUrl: baseDomain,
        platform: utmPlatform,
        campaignSlug: utmCampaignName,
        scrollToForm: true,
      }),
    [baseDomain, utmPlatform, utmCampaignName]
  );

  const copyText = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast(lang === 'hi' ? `${label} कॉपी हो गया।` : `${label} copied to clipboard.`);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {
      showToast(lang === 'hi' ? 'कॉपी नहीं हो सका।' : 'Copy failed.');
    }
  };

  const villageNamesText = useMemo(() => {
    const names = (coreDirectory.routeFeeGroups || [])
      .map((g) => g.name)
      .filter((n) => n && !/local/i.test(n))
      .slice(0, 6);
    return names.length > 0 ? names.join(', ') : 'नगोरा, बदनावर एवं आसपास के सभी गाँव';
  }, [coreDirectory.routeFeeGroups]);

  const adCopyTemplates = useMemo(() => {
    const phoneLine = schoolPhone ? `संपर्क / WhatsApp: ${schoolPhone}` : 'संपर्क: विद्यालय कार्यालय, नगोरा';
    return [
      {
        id: 'copy_admission_hi',
        titleHi: '1. मुख्य प्रवेश विज्ञापन (Hindi — Facebook & Instagram Feed)',
        titleEn: '1. Primary Admission Ad Copy (Hindi)',
        targetPlatform: 'Facebook + Instagram Feed / Reels',
        text: `प्रवेश प्रारंभ — शैक्षणिक सत्र ${sessionLabel}\nमदनी मेमोरियल पब्लिक स्कूल, नगोरा (तहसील बदनावर, जिला धार - 454001)\n\nनर्सरी से कक्षा 10वीं तक गुणवत्तापूर्ण शिक्षा, उत्तम संस्कार और आधुनिक डिजिटल कैंपस:\n- अनुभवी एवं समर्पित शिक्षक परिवार\n- कंप्यूटर लैब, विज्ञान एवं स्मार्ट क्लासरूम\n- QR डिजिटल उपस्थिति और 24×7 ऑनलाइन अभिभावक पोर्टल\n- सुरक्षित ग्रामीण बस सुविधा (${villageNamesText})\n\nऑनलाइन प्रवेश पूछताछ फॉर्म भरें:\n${generatedUtmUrl}\n\n${phoneLine}\n#MadaniMemorialPublicSchool #Nagora #Badnawar #DharMP #AdmissionsOpen`,
      },
      {
        id: 'copy_admission_en',
        titleHi: '2. अंग्रेज़ी प्रवेश विज्ञापन (English — Instagram & FB)',
        titleEn: '2. English Admission Ad Copy (FB & Instagram)',
        targetPlatform: 'Instagram + Facebook Sponsored Post',
        text: `Admissions Open for Session ${sessionLabel} (Nursery to Class 10th)\nMadani Memorial Public School, Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) - 454001\n\nGive your child strong academic fundamentals, moral discipline, and modern digital learning:\n- Experienced & Caring Faculty\n- Smart Classroom, Computer Lab & Library\n- Live Parent Portal (Attendance, Fee Receipts, Admit Cards & Results)\n- Safe Bus/Van Transport across Nagora & nearby villages\n\nApply Online in 1 Minute:\n${generatedUtmUrl}\n\n${schoolPhone ? `Call / WhatsApp: ${schoolPhone}` : 'Visit School Office, Nagora (8:00 AM - 2:30 PM)'}\n#MadaniMemorialPublicSchool #Nagora #Badnawar #DharSchools #Admissions2026`,
      },
      {
        id: 'copy_bus_hi',
        titleHi: '3. ग्रामीण बस सुविधा प्रचार (Nearby Villages Targeting)',
        titleEn: '3. Safe Rural Bus Facility Ad Copy',
        targetPlatform: 'Facebook Local Radius Ad (15–20 km)',
        text: `अब गाँव से शहर जैसी आधुनिक शिक्षा — सुरक्षित स्कूल वाहन सुविधा के साथ!\nमदनी मेमोरियल पब्लिक स्कूल, नगोरा (बदनावर, जिला धार - 454001)\n\nहमारे प्रमुख वाहन रूट: ${villageNamesText}\n- नर्सरी से कक्षा 10वीं तक प्रवेश प्रारंभ (${sessionLabel})\n- किफायती शुल्क व भाई-बहन (Siblings) के लिए विशेष सुविधा\n- नियमित पढ़ाई, साप्ताहिक टेस्ट एवं डिजिटल पैरेंट ऐप\n\nअपने गाँव के बस रूट व फीस की जानकारी के लिए अभी फॉर्म भरें:\n${generatedUtmUrl}\n${phoneLine}`,
      },
      {
        id: 'copy_reel_script',
        titleHi: '4. 30-सेकंड Instagram Reel / Facebook Video स्क्रिप्ट',
        titleEn: '4. 30-Second Instagram Reel / FB Video Script',
        targetPlatform: 'Instagram Reels + Facebook Reels',
        text: `[0-5 सेकंड — स्कूल गेट व प्रार्थना सभा दिखाएं]\n"क्या आप बदनावर-नगोरा क्षेत्र में अपने बच्चे के लिए एक सुरक्षित और आधुनिक स्कूल खोज रहे हैं?"\n\n[6-18 सेकंड — क्लासरूम, कंप्यूटर लैब व छात्रों को दिखाएं]\n"मदनी मेमोरियल पब्लिक स्कूल, नगोरा में नर्सरी से कक्षा 10वीं तक अनुभवी शिक्षकों, स्मार्ट पढ़ाई, QR हाजिरी और 24×7 पैरेंट पोर्टल के साथ बच्चों का सर्वांगीण विकास होता है।"\n\n[19-30 सेकंड — स्कूल बस व एडमिशन बैनर दिखाएं]\n"सत्र ${sessionLabel} के लिए प्रवेश प्रारंभ हैं। नीचे दिए लिंक पर क्लिक करें या ${schoolPhone || 'विद्यालय कार्यालय'} पर आज ही संपर्क करें!"\nलिंक: ${generatedUtmUrl}`,
      },
    ];
  }, [sessionLabel, villageNamesText, generatedUtmUrl, schoolPhone]);

  const localHashtags =
    '#MadaniMemorialPublicSchool #MMPSNagora #Nagora #Badnawar #DharMP #BadnawarNews #DharDistrict #MPBoardSchool #AdmissionsOpen2026 #BestSchoolInBadnawar #MadhyaPradeshEducation #SmartSchoolNagora #SchoolAdmissionMP';

  // ---------------------------------------------------------------------------
  // TAB 3 STATE: META PIXEL, SOCIAL HANDLES, CAMPAIGNS & LIVE LEADS
  // ---------------------------------------------------------------------------
  const [pixelIdInput, setPixelIdInput] = useState<string>(savedPromo.metaPixelId || '');
  const [fbPageInput, setFbPageInput] = useState<string>(savedPromo.facebookPageUrl || '');
  const [igHandleInput, setIgHandleInput] = useState<string>(savedPromo.instagramHandle || '');
  const [ytChannelInput, setYtChannelInput] = useState<string>(savedPromo.youtubeChannelUrl || '');
  const [domainInput, setDomainInput] = useState<string>(savedPromo.websiteDomainUrl || 'https://mmpsnagora.in');

  useEffect(() => {
    setPixelIdInput(savedPromo.metaPixelId || '');
    setFbPageInput(savedPromo.facebookPageUrl || '');
    setIgHandleInput(savedPromo.instagramHandle || '');
    setYtChannelInput(savedPromo.youtubeChannelUrl || '');
    setDomainInput(savedPromo.websiteDomainUrl || 'https://mmpsnagora.in');
  }, [
    savedPromo.metaPixelId,
    savedPromo.facebookPageUrl,
    savedPromo.instagramHandle,
    savedPromo.youtubeChannelUrl,
    savedPromo.websiteDomainUrl,
  ]);

  const [campName, setCampName] = useState('');
  const [campPlatform, setCampPlatform] = useState<SocialAdCampaign['platform']>('BOTH_META');
  const [campObjective, setCampObjective] = useState<SocialAdCampaign['objective']>('ADMISSIONS');
  const [campDailyBudget, setCampDailyBudget] = useState<string>('200');
  const [campSpent, setCampSpent] = useState<string>('0');
  const [campStartDate, setCampStartDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [campEndDate, setCampEndDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [campRadius, setCampRadius] = useState<string>('20');
  const [campAreas, setCampAreas] = useState<string>('Nagora, Badnawar, Kanwan, Multhan, Kheda (Dhar)');
  const [campSlug, setCampSlug] = useState<string>('admission_2026');

  const [leadSourceFilter, setLeadSourceFilter] = useState<string>('ALL');
  const [leadSearch, setLeadSearch] = useState<string>('');

  const campaigns: SocialAdCampaign[] = savedPromo.campaigns || [];

  const handleSaveSocialSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPixel = pixelIdInput.trim();
    if (cleanPixel && !isValidMetaPixelId(cleanPixel)) {
      showToast(
        lang === 'hi'
          ? 'कृपया सही Meta Pixel ID दर्ज करें (केवल 10 से 20 अंकों की संख्या)।'
          : 'Please enter a valid numeric Meta Pixel ID (10–20 digits).'
      );
      return;
    }

    const updatedPromo: SocialPromotionConfig = {
      ...savedPromo,
      metaPixelId: cleanPixel,
      facebookPageUrl: fbPageInput.trim(),
      instagramHandle: igHandleInput.trim().replace(/^@+/, ''),
      youtubeChannelUrl: ytChannelInput.trim(),
      websiteDomainUrl: domainInput.trim() || 'https://mmpsnagora.in',
      updatedAt: new Date().toISOString(),
    };

    updateCoreDirectory((prev) => ({
      ...prev,
      websiteConfig: {
        ...getMergedWebsiteConfig(prev.websiteConfig, prev.settings.activeAcademicYear),
        socialPromotion: updatedPromo,
        updatedAt: new Date().toISOString(),
      },
    }));

    showToast(
      lang === 'hi'
        ? 'Meta Pixel और Facebook/Instagram लिंक्स सफलतापूर्वक क्लाउड में सेव हो गए।'
        : 'Meta Pixel & Facebook/Instagram handles saved to Cloud.'
    );
  };

  const handleAddCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    const newCampaign: SocialAdCampaign = {
      id: generateId('camp'),
      name: campName.trim(),
      platform: campPlatform,
      objective: campObjective,
      dailyBudgetInr: Math.max(0, Number(campDailyBudget) || 0),
      totalSpentInr: Math.max(0, Number(campSpent) || 0),
      startDate: campStartDate,
      endDate: campEndDate,
      targetRadiusKm: Math.max(1, Number(campRadius) || 15),
      targetAreas: campAreas.trim(),
      utmCampaignSlug:
        (campSlug || campName)
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_') || 'admission_ad',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    };

    updateCoreDirectory((prev) => ({
      ...prev,
      websiteConfig: {
        ...getMergedWebsiteConfig(prev.websiteConfig, prev.settings.activeAcademicYear),
        socialPromotion: {
          ...savedPromo,
          campaigns: [newCampaign, ...(savedPromo.campaigns || [])],
          updatedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      },
    }));

    setCampName('');
    setCampSpent('0');
    showToast(
      lang === 'hi' ? 'नया विज्ञापन कैंपेन सफलतापूर्वक जुड़ गया।' : 'New Ad Campaign saved.'
    );
  };

  const handleUpdateCampaignStatus = (id: string, status: SocialAdCampaign['status']) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      websiteConfig: {
        ...getMergedWebsiteConfig(prev.websiteConfig, prev.settings.activeAcademicYear),
        socialPromotion: {
          ...savedPromo,
          campaigns: (savedPromo.campaigns || []).map((c) => (c.id === id ? { ...c, status } : c)),
          updatedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleUpdateCampaignSpend = (id: string, nextSpent: number) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      websiteConfig: {
        ...getMergedWebsiteConfig(prev.websiteConfig, prev.settings.activeAcademicYear),
        socialPromotion: {
          ...savedPromo,
          campaigns: (savedPromo.campaigns || []).map((c) =>
            c.id === id ? { ...c, totalSpentInr: Math.max(0, nextSpent) } : c
          ),
          updatedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleDeleteCampaign = (id: string) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      websiteConfig: {
        ...getMergedWebsiteConfig(prev.websiteConfig, prev.settings.activeAcademicYear),
        socialPromotion: {
          ...savedPromo,
          campaigns: (savedPromo.campaigns || []).filter((c) => c.id !== id),
          updatedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const allInquiries: AdmissionRequest[] = studentsData.admissionRequests || [];
  const fbInstaLeads = useMemo(
    () =>
      allInquiries.filter(
        (r) => r.source === 'FACEBOOK_AD' || r.source === 'INSTAGRAM_AD'
      ),
    [allInquiries]
  );
  const totalAdSpend = useMemo(
    () => campaigns.reduce((sum, c) => sum + (Number(c.totalSpentInr) || 0), 0),
    [campaigns]
  );
  const costPerLead =
    fbInstaLeads.length > 0 && totalAdSpend > 0
      ? Math.round(totalAdSpend / fbInstaLeads.length)
      : 0;

  const filteredLeads = useMemo(() => {
    return allInquiries.filter((r) => {
      if (leadSourceFilter !== 'ALL' && r.source !== leadSourceFilter) return false;
      if (leadSearch.trim()) {
        const q = leadSearch.trim().toLowerCase();
        const hay = `${r.studentName} ${r.fatherName} ${r.guardianPhone} ${r.applyingClass} ${r.utmCampaign || ''} ${r.requestNo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allInquiries, leadSourceFilter, leadSearch]);

  const theme = POSTER_THEMES[posterTheme];
  const resolvedPosterPhoto =
    photoMode === 'CUSTOM_UPLOAD' && customPhotoUri
      ? customPhotoUri
      : photoMode === 'CLASSROOM'
      ? '/promo-classroom.jpg'
      : '';

  // Poster aspect dimensions for crisp preview & exact 2.5x PNG/JPG export
  const posterBoxStyle: React.CSSProperties =
    posterFormat === 'SQUARE_1_1'
      ? { width: 460, height: 460 }
      : posterFormat === 'STORY_9_16'
      ? { width: 340, height: 604 }
      : { width: 540, height: 304 };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-8">
      {/* Top Workspace Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {lang === 'hi'
              ? 'डिजिटल मार्केटिंग · Facebook · Instagram · Meta Pixel · ऑनलाइन लीड ट्रैकर'
              : 'Digital Marketing · Facebook · Instagram · Meta Pixel · Admission Lead Tracker'}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 tracking-tight">
            {lang === 'hi'
              ? 'Facebook & Instagram विज्ञापन और स्कूल प्रचार केंद्र'
              : 'Facebook & Instagram Ads & School Promotion Studio'}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            {lang === 'hi'
              ? 'यहाँ से 1-क्लिक में HD विज्ञापन पोस्टर बनाएं, तैयार हिंदी/अंग्रेज़ी विज्ञापन टेक्स्ट कॉपी करें, Meta Pixel जोड़ें और Facebook/Instagram से आने वाले प्रवेश फॉर्म सीधे ट्रैक करें।'
              : 'Create HD social ad posters, copy ready-made bilingual ad captions, connect Meta Pixel, and capture Facebook & Instagram admission inquiries automatically.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="https://adsmanager.facebook.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#132C7A] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'Meta Ads Manager खोलें' : 'Open Meta Ads Manager'}</span>
          </a>
          <a
            href="https://business.facebook.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'Meta Business Suite' : 'Meta Business Suite'}</span>
          </a>
        </div>
      </div>

      {/* Toast Feedback */}
      {toastMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-3 text-sm font-medium flex items-center justify-between gap-3">
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            {lang === 'hi' ? 'बंद करें' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Segmented Sub-Tab Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1">
        {(
          [
            {
              id: 'poster_studio',
              icon: ImageIcon,
              hi: '1. HD विज्ञापन पोस्टर स्टूडियो',
              en: '1. HD Ad Poster Studio',
            },
            {
              id: 'ad_copy_links',
              icon: Link2,
              hi: '2. विज्ञापन टेक्स्ट, हैशटैग व लिंक',
              en: '2. Ad Copy, Hashtags & UTM Links',
            },
            {
              id: 'meta_leads',
              icon: TrendingUp,
              hi: '3. Meta Pixel, कैंपेन व लीड ट्रैकर',
              en: '3. Meta Pixel, Campaigns & Leads',
            },
            {
              id: 'meta_guide',
              icon: Target,
              hi: '4. FB/Insta Ad चलाने की गाइड',
              en: '4. Step-by-Step Meta Ads Guide',
            },
          ] as const
        )
          .filter((tab) => allowedPromoSubTabs.includes(tab.id))
          .map((tab, idx) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playRoyalTabSound();
                setSubTab(tab.id);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer ${getRoyalGlossyTabClass(idx, active)}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{lang === 'hi' ? tab.hi : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: HD AD POSTER STUDIO (1:1 FEED, 9:16 REEL/STORY, 16:9 BANNER)   */}
      {/* ===================================================================== */}
      {subTab === 'poster_studio' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'hi' ? 'विज्ञापन टेम्पलेट और साइज चुनें' : 'Choose Ad Template & Format'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'hi'
                  ? 'बदलाव करते ही दाईं ओर लाइव पोस्टर अपडेट होगा — फिर HD PNG या JPG डाउनलोड करें।'
                  : 'Edits update the live creative immediately — export HD PNG or JPG in 1 click.'}
              </p>
            </div>

            {/* Format Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'पोस्टर साइज (Platform Size)' : 'Platform Aspect Ratio'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'SQUARE_1_1', label: '1:1 Feed', sub: 'FB & Insta Post' },
                    { id: 'STORY_9_16', label: '9:16 Story', sub: 'Reel / Status' },
                    { id: 'BANNER_16_9', label: '16:9 Banner', sub: 'FB Link Ad' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setPosterFormat(fmt.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      posterFormat === fmt.id
                        ? 'border-[#0B1D51] bg-blue-50 text-[#0B1D51]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">{fmt.label}</div>
                    <div className="text-[11px] opacity-75">{fmt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Ready Presets */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'तैयार प्रचार विषय (Campaign Template)' : 'Campaign Template'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-3 py-2 rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer ${
                      selectedPresetId === p.id
                        ? 'border-[#0B1D51] bg-[#0B1D51] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'hi' ? p.nameHi : p.nameEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Theme & Background Photo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'hi' ? 'रंग थीम (Color Theme)' : 'Color Theme'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(POSTER_THEMES) as PosterThemeId[]).map((tKey) => (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => setPosterTheme(tKey)}
                      title={POSTER_THEMES[tKey].label}
                      className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                        posterTheme === tKey
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/40"
                        style={{ backgroundColor: POSTER_THEMES[tKey].swatch }}
                      />
                      <span>{POSTER_THEMES[tKey].label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'hi' ? 'बैकग्राउंड फ़ोटो (School Photo)' : 'Campus Photo Backdrop'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPhotoMode('CLASSROOM')}
                    className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                      photoMode === 'CLASSROOM'
                        ? 'border-[#0B1D51] bg-blue-50 text-[#0B1D51]'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {lang === 'hi' ? 'स्मार्ट क्लास' : 'Classroom'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoMode('NONE')}
                    className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                      photoMode === 'NONE'
                        ? 'border-[#0B1D51] bg-blue-50 text-[#0B1D51]'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {lang === 'hi' ? 'केवल ग्राफिक' : 'Graphic Only'}
                  </button>
                  <label className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>{lang === 'hi' ? 'अपनी फ़ोटो' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadCustomPhoto}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Editable Text Fields */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'शीर्ष रिबन (Top Ribbon Text)' : 'Top Offer / Session Ribbon'}
                </label>
                <input
                  type="text"
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1D51]/20 focus:border-[#0B1D51]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'मुख्य हेडलाइन (Main Headline)' : 'Main Headline'}
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1D51]/20 focus:border-[#0B1D51]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'उप-शीर्षक (Sub-Headline)' : 'Sub-Headline'}
                </label>
                <input
                  type="text"
                  value={subHeadline}
                  onChange={(e) => setSubHeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1D51]/20 focus:border-[#0B1D51]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'hi' ? '4 मुख्य विशेषताएं (Key Highlights)' : '4 Key Highlights'}
                </label>
                {highlights.map((item, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const next = [...highlights] as [string, string, string, string];
                      next[idx] = e.target.value;
                      setHighlights(next);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B1D51]"
                  />
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'hi' ? 'कॉल-टू-एक्शन पट्टी (CTA)' : 'Call-To-Action Strip'}
                  </label>
                  <input
                    type="text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#0B1D51]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'hi' ? 'संपर्क / WhatsApp नंबर' : 'Contact / WhatsApp No.'}
                  </label>
                  <input
                    type="text"
                    value={posterPhone}
                    onChange={(e) => setPosterPhone(e.target.value)}
                    placeholder="e.g. 98260-XXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0B1D51]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showQrOnPoster}
                    onChange={(e) => setShowQrOnPoster(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>
                    {lang === 'hi' ? 'स्कैन QR कोड (Admission Link) दिखाएं' : 'Show Admission QR Code'}
                  </span>
                </label>

                <select
                  value={posterUtmPlatform}
                  onChange={(e) =>
                    setPosterUtmPlatform(e.target.value as 'facebook_ad' | 'instagram_ad')
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white"
                >
                  <option value="instagram_ad">QR Track: Instagram Ad</option>
                  <option value="facebook_ad">QR Track: Facebook Ad</option>
                </select>
              </div>
            </div>
          </div>

          {/* Right Live Creative Canvas & Export Actions */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center space-y-5">
            <div className="w-full flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'hi' ? 'लाइव HD विज्ञापन प्रीव्यू' : 'Live HD Creative Preview'}
                </h2>
                <p className="text-xs text-slate-500">
                  {posterFormat === 'SQUARE_1_1'
                    ? '1080 × 1080 px · Instagram & Facebook Feed'
                    : posterFormat === 'STORY_9_16'
                    ? '1080 × 1920 px · Instagram Story, Reels & WhatsApp Status'
                    : '1200 × 628 px · Facebook Sponsored Link Banner'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exportingFormat !== null}
                  onClick={() => void handleDownloadPoster('PNG')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#132C7A] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {exportingFormat === 'PNG' ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'hi' ? 'HD PNG डाउनलोड' : 'Download HD PNG'}</span>
                </button>
                <button
                  type="button"
                  disabled={exportingFormat !== null}
                  onClick={() => void handleDownloadPoster('JPG')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {exportingFormat === 'JPG' ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'hi' ? 'HD JPG डाउनलोड' : 'Download HD JPG'}</span>
                </button>
              </div>
            </div>

            {/* Exportable Poster Canvas */}
            <div className="w-full overflow-x-auto flex justify-center py-2 bg-slate-100/80 rounded-xl border border-slate-200/80">
              <div
                ref={posterCanvasRef}
                style={{
                  ...posterBoxStyle,
                  background: theme.bgStyle,
                  color: theme.primaryText,
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  padding: posterFormat === 'BANNER_16_9' ? '16px 20px' : '20px',
                  boxSizing: 'border-box',
                  fontFamily: '"Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif',
                }}
              >
                {/* Optional Background Photo with Measured Contrast Scrim */}
                {resolvedPosterPhoto && (
                  <>
                    <img
                      src={resolvedPosterPhoto}
                      alt="Madani Memorial Public School Campus"
                      referrerPolicy="no-referrer"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        opacity: posterTheme === 'HERITAGE_CREAM' ? 0.14 : 0.24,
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background:
                          posterTheme === 'HERITAGE_CREAM'
                            ? 'linear-gradient(180deg, rgba(255,253,247,0.88) 0%, rgba(254,243,199,0.92) 100%)'
                            : 'linear-gradient(180deg, rgba(7,19,51,0.72) 0%, rgba(7,19,51,0.86) 100%)',
                        pointerEvents: 'none',
                      }}
                    />
                  </>
                )}

                {/* Ornamental Border Frame */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 8,
                    border: `1.5px solid ${theme.borderCol}`,
                    borderRadius: 10,
                    pointerEvents: 'none',
                  }}
                />

                {/* Top Header: School Identity + Offer Ribbon */}
                <div style={{ position: 'relative', zIndex: 2 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginBottom: posterFormat === 'BANNER_16_9' ? 8 : 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div
                        style={{
                          width: posterFormat === 'BANNER_16_9' ? 40 : 48,
                          height: posterFormat === 'BANNER_16_9' ? 40 : 48,
                          borderRadius: 10,
                          backgroundColor: '#FFFFFF',
                          padding: 3,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <img
                          src={schoolLogo}
                          alt="School Crest"
                          referrerPolicy="no-referrer"
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: posterFormat === 'BANNER_16_9' ? 14 : 15,
                            fontWeight: 800,
                            lineHeight: 1.2,
                            letterSpacing: '-0.01em',
                          }}
                        >
                          मदनी मेमोरियल पब्लिक स्कूल, नगोरा
                        </div>
                        <div
                          style={{
                            fontSize: 10,
                            fontWeight: 600,
                            color: theme.subText,
                            marginTop: 2,
                          }}
                        >
                          {schoolAddressHi}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        backgroundColor: theme.accentBg,
                        color: theme.accentText,
                        fontSize: 9.5,
                        fontWeight: 800,
                        padding: '5px 9px',
                        borderRadius: 6,
                        letterSpacing: '0.03em',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {badgeText}
                    </div>
                  </div>

                  {/* Hero Headline */}
                  <div
                    style={{
                      fontSize:
                        posterFormat === 'STORY_9_16'
                          ? 22
                          : posterFormat === 'BANNER_16_9'
                          ? 18
                          : 21,
                      fontWeight: 800,
                      lineHeight: 1.22,
                      textWrap: 'balance',
                    }}
                  >
                    {headline}
                  </div>
                  <div
                    style={{
                      fontSize: posterFormat === 'BANNER_16_9' ? 11 : 12,
                      color: theme.subText,
                      marginTop: 5,
                      lineHeight: 1.4,
                    }}
                  >
                    {subHeadline}
                  </div>
                </div>

                {/* Middle Highlights Grid */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    display: 'grid',
                    gridTemplateColumns:
                      posterFormat === 'STORY_9_16' ? '1fr' : '1fr 1fr',
                    gap: posterFormat === 'BANNER_16_9' ? 6 : 8,
                    marginTop: posterFormat === 'BANNER_16_9' ? 8 : 12,
                    marginBottom: posterFormat === 'BANNER_16_9' ? 8 : 12,
                  }}
                >
                  {highlights.filter(Boolean).map((point, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: theme.cardBg,
                        border: `1px solid ${theme.borderCol}`,
                        borderRadius: 8,
                        padding: posterFormat === 'BANNER_16_9' ? '6px 9px' : '8px 10px',
                        fontSize: posterFormat === 'BANNER_16_9' ? 10.5 : 11.5,
                        fontWeight: 600,
                        lineHeight: 1.35,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 6,
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 800,
                          color: posterTheme === 'HERITAGE_CREAM' ? '#D90429' : '#FBBF24',
                          flexShrink: 0,
                        }}
                      >
                        ✓
                      </span>
                      <span>{point}</span>
                    </div>
                  ))}
                </div>

                {/* Bottom CTA + Contact + Scannable QR */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    paddingTop: 10,
                    borderTop: `1px solid ${theme.borderCol}`,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: 'inline-block',
                        backgroundColor: theme.ctaBg,
                        color: theme.ctaText,
                        fontSize: posterFormat === 'BANNER_16_9' ? 10.5 : 11.5,
                        fontWeight: 800,
                        padding: '5px 11px',
                        borderRadius: 6,
                        marginBottom: 6,
                      }}
                    >
                      {ctaText}
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 700 }}>
                      {posterPhone ? `Call / WhatsApp: ${posterPhone}` : schoolAddressEn}
                    </div>
                    <div style={{ fontSize: 10, color: theme.subText, marginTop: 2 }}>
                      {baseDomain.replace(/^https?:\/\//, '')} · Nursery to Class 10th
                    </div>
                  </div>

                  {showQrOnPoster && (
                    <div
                      style={{
                        backgroundColor: '#FFFFFF',
                        padding: 5,
                        borderRadius: 8,
                        textAlign: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <QRCodeSVG
                        value={posterQrUrl}
                        size={posterFormat === 'BANNER_16_9' ? 52 : 62}
                        level="M"
                      />
                      <div
                        style={{
                          fontSize: 7.5,
                          fontWeight: 800,
                          color: '#0B1D51',
                          marginTop: 2,
                          letterSpacing: '0.02em',
                        }}
                      >
                        SCAN TO APPLY
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="w-full text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
              <span>
                {lang === 'hi'
                  ? 'इस पोस्टर का QR कोड सीधे आपके ऑनलाइन एडमिशन फॉर्म से जुड़ा है (ऑटो-ट्रैकिंग सहित)।'
                  : 'The QR code on this poster opens your tracked Online Admission Form directly.'}
              </span>
              <span className="font-mono text-[11px] text-slate-500 truncate max-w-xs">
                {posterQrUrl}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: AD COPY LIBRARY, LOCAL HASHTAGS & UTM TRACKED AD LINKS         */}
      {/* ===================================================================== */}
      {subTab === 'ad_copy_links' && (
        <div className="space-y-6">
          {/* UTM Tracked Ad Link Builder */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'hi'
                    ? 'स्मार्ट ट्रैक एडमिशन लिंक जनरेटर (UTM Ad Link Builder)'
                    : 'Smart Tracked Admission Link Builder (UTM)'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'hi'
                    ? 'इस लिंक को Facebook या Instagram Ad के "Website URL / Learn More" बटन में लगाएं — फॉर्म भरते ही ERP खुद बताएगा कि छात्र Facebook Ad से आया या Instagram से!'
                    : 'Paste this URL in your Facebook or Instagram Ad button — every submitted form automatically tags itself as Facebook Ad or Instagram Ad inside ERP.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'प्लेटफ़ॉर्म चुनें (Platform)' : 'Select Platform'}
                </label>
                <select
                  value={utmPlatform}
                  onChange={(e) =>
                    setUtmPlatform(
                      e.target.value as
                        | 'facebook_ad'
                        | 'instagram_ad'
                        | 'instagram_bio'
                        | 'facebook_page'
                        | 'whatsapp'
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-900 bg-white"
                >
                  <option value="facebook_ad">Facebook Sponsored Ad (Paid)</option>
                  <option value="instagram_ad">Instagram Sponsored Ad / Reel (Paid)</option>
                  <option value="instagram_bio">Instagram Profile Bio Link</option>
                  <option value="facebook_page">Facebook School Page Post</option>
                  <option value="whatsapp">WhatsApp Broadcast / Status</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'कैंपेन का नाम (Campaign Slug)' : 'Campaign Name / Slug'}
                </label>
                <input
                  type="text"
                  value={utmCampaignName}
                  onChange={(e) => setUtmCampaignName(e.target.value)}
                  placeholder="admission_2026_badnawar"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono text-slate-900"
                />
              </div>

              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => void copyText('utm_link', generatedUtmUrl, 'Tracked Ad Link')}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#132C7A] text-white text-xs font-semibold cursor-pointer"
                >
                  {copiedId === 'utm_link' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'hi' ? 'ट्रैक्ड लिंक कॉपी करें' : 'Copy Tracked Link'}</span>
                </button>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 font-mono text-xs text-slate-800 break-all">
              {generatedUtmUrl}
            </div>
          </div>

          {/* Ready-Made Ad Captions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {adCopyTemplates.map((tpl) => {
              const waShare = buildWhatsAppUrl('', tpl.text);
              return (
                <div
                  key={tpl.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 font-medium">{tpl.targetPlatform}</div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                      {lang === 'hi' ? tpl.titleHi : tpl.titleEn}
                    </h3>
                    <pre className="mt-3 whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                      {tpl.text}
                    </pre>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => void copyText(tpl.id, tpl.text, 'Ad Caption')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#132C7A] text-white text-xs font-semibold cursor-pointer"
                    >
                      {copiedId === tpl.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{lang === 'hi' ? 'टेक्स्ट कॉपी करें' : 'Copy Ad Text'}</span>
                    </button>
                    <a
                      href={waShare}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'WhatsApp पर शेयर करें' : 'Share on WhatsApp'}</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Local Hashtags Pack */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                {lang === 'hi'
                  ? 'नगोरा, बदनावर और धार लोकल हैशटैग पैक (Instagram & FB)'
                  : 'Local Nagora, Badnawar & Dhar Hashtag Pack'}
              </h3>
              <p className="text-xs font-mono text-slate-600 leading-relaxed">{localHashtags}</p>
            </div>
            <button
              type="button"
              onClick={() => void copyText('hashtags', localHashtags, 'Hashtags')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedId === 'hashtags' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{lang === 'hi' ? 'सभी हैशटैग कॉपी करें' : 'Copy All Hashtags'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: META PIXEL, SOCIAL HANDLES, CAMPAIGNS & LIVE AD LEADS          */}
      {/* ===================================================================== */}
      {subTab === 'meta_leads' && (
        <div className="space-y-6">
          {/* KPI Summary Row (Strict Tabular Numerals, Clean Single-Elevation Grid) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">
                {lang === 'hi' ? 'FB / Insta Ad से आए प्रवेश फॉर्म' : 'FB / Instagram Ad Leads'}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {fbInstaLeads.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'hi' ? 'ऑटो UTM लिंक द्वारा कैप्चर' : 'Auto-captured via UTM links'}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">
                {lang === 'hi' ? 'कुल ऑनलाइन प्रवेश पूछताछ' : 'Total Admission Inquiries'}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {allInquiries.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'hi' ? 'वेबसाइट + सोशल मीडिया + वॉक-इन' : 'Website, Social & Walk-in'}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">
                {lang === 'hi' ? 'कुल विज्ञापन खर्च (Ad Spend)' : 'Total Logged Ad Spend'}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                ₹{totalAdSpend.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {campaigns.length} {lang === 'hi' ? 'कैंपेन दर्ज' : 'campaigns tracked'}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">
                {lang === 'hi' ? 'प्रति एडमिशन लीड लागत' : 'Cost Per Ad Lead'}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {costPerLead > 0 ? `₹${costPerLead.toLocaleString('en-IN')}` : '—'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {savedPromo.metaPixelId && isValidMetaPixelId(savedPromo.metaPixelId)
                  ? `Meta Pixel Active (${savedPromo.metaPixelId})`
                  : lang === 'hi'
                  ? 'Meta Pixel अभी सेट नहीं है'
                  : 'Meta Pixel not connected yet'}
              </div>
            </div>
          </div>

          {/* Meta Pixel & Social Media Handles Configuration */}
          <form
            onSubmit={handleSaveSocialSettings}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'hi'
                    ? 'Meta Pixel ID और स्कूल सोशल मीडिया अकाउंट्स जोड़ें'
                    : 'Connect Meta Pixel ID & School Social Media Handles'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'hi'
                    ? 'Meta Pixel ID सेव करते ही आपकी वेबसाइट पर Facebook/Instagram ट्रैकिंग चालू हो जाएगी और पब्लिक वेबसाइट पर FB/Instagram फॉलो बटन दिखने लगेंगे।'
                    : 'Saving your Meta Pixel ID activates real PageView & Admission Lead conversion tracking on your public website and adds official social links.'}
                </p>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#132C7A] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'सेटिंग्स सेव करें' : 'Save Integration'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Meta Pixel ID (Facebook / Instagram Ads)
                </label>
                <input
                  type="text"
                  value={pixelIdInput}
                  onChange={(e) => setPixelIdInput(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="e.g. 123456789012345"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono text-slate-900"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {lang === 'hi'
                    ? 'Meta Events Manager → Data Sources से 15–16 अंकों का Pixel ID कॉपी करें।'
                    : 'Copy your 15–16 digit Pixel ID from Meta Events Manager.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Facebook Page URL
                </label>
                <input
                  type="url"
                  value={fbPageInput}
                  onChange={(e) => setFbPageInput(e.target.value)}
                  placeholder="https://www.facebook.com/mmpsnagora"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instagram Username
                </label>
                <input
                  type="text"
                  value={igHandleInput}
                  onChange={(e) => setIgHandleInput(e.target.value)}
                  placeholder="mmpsnagora"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  YouTube Channel URL (Optional)
                </label>
                <input
                  type="url"
                  value={ytChannelInput}
                  onChange={(e) => setYtChannelInput(e.target.value)}
                  placeholder="https://www.youtube.com/@mmpsnagora"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official School Website Domain
                </label>
                <input
                  type="url"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="https://mmpsnagora.in"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono text-slate-900"
                />
              </div>
            </div>
          </form>

          {/* Ad Campaigns Log & Budget Tracker */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'hi'
                  ? 'विज्ञापन कैंपेन और बजट रजिस्टर (FB / Insta Ad Campaigns)'
                  : 'Facebook & Instagram Ad Campaign Log'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'hi'
                  ? 'अपना हर Facebook/Instagram Ad यहाँ दर्ज करें ताकि रोज़ाना खर्च और उससे मिले एडमिशन फॉर्म का पूरा हिसाब रहे।'
                  : 'Record your Meta campaigns, daily budget, and village targeting radius to track real cost per admission inquiry.'}
              </p>
            </div>

            <form
              onSubmit={handleAddCampaign}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-4"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'कैंपेन का नाम' : 'Campaign Name'}
                </label>
                <input
                  type="text"
                  required
                  value={campName}
                  onChange={(e) => setCampName(e.target.value)}
                  placeholder="Admission 2026 — Badnawar 20km"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'प्लेटफ़ॉर्म' : 'Platform'}
                </label>
                <select
                  value={campPlatform}
                  onChange={(e) => setCampPlatform(e.target.value as SocialAdCampaign['platform'])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="BOTH_META">Facebook + Instagram (Both)</option>
                  <option value="FACEBOOK">Facebook Only</option>
                  <option value="INSTAGRAM">Instagram Only</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'उद्देश्य (Objective)' : 'Objective'}
                </label>
                <select
                  value={campObjective}
                  onChange={(e) => setCampObjective(e.target.value as SocialAdCampaign['objective'])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="ADMISSIONS">Admission Inquiries</option>
                  <option value="BUS_FACILITY">Village Bus Promotion</option>
                  <option value="RESULT_PRIDE">Result & Toppers Brand</option>
                  <option value="SCHOLARSHIP">Scholarship / Registration</option>
                  <option value="BRAND_AWARENESS">Local Brand Awareness</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'दैनिक बजट (₹ / Day)' : 'Daily Budget (₹/Day)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={campDailyBudget}
                  onChange={(e) => setCampDailyBudget(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'hi' ? 'टारगेट एरिया (गाँव / तहसील)' : 'Target Area / Villages'}
                </label>
                <input
                  type="text"
                  value={campAreas}
                  onChange={(e) => setCampAreas(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'hi' ? 'शुरू तिथि' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    value={campStartDate}
                    onChange={(e) => setCampStartDate(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'hi' ? 'अंतिम तिथि' : 'End Date'}
                  </label>
                  <input
                    type="date"
                    value={campEndDate}
                    onChange={(e) => setCampEndDate(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'hi' ? 'दायरा (km)' : 'Radius (km)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={campRadius}
                    onChange={(e) => setCampRadius(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'hi' ? 'कुल खर्च (₹)' : 'Total Spent (₹)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={campSpent}
                    onChange={(e) => setCampSpent(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#132C7A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'कैंपेन जोड़ें' : 'Add Campaign'}</span>
                </button>
              </div>
            </form>

            {campaigns.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
                {lang === 'hi'
                  ? 'अभी कोई विज्ञापन कैंपेन दर्ज नहीं है — ऊपर फॉर्म भरकर अपना पहला Facebook/Instagram Ad कैंपेन जोड़ें।'
                  : 'No ad campaigns logged yet — add your first Facebook/Instagram campaign above.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'कैंपेन' : 'Campaign'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'प्लेटफ़ॉर्म' : 'Platform'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'अवधि व दायरा' : 'Dates & Area'}</th>
                      <th className="py-2.5 px-3 text-right">{lang === 'hi' ? 'दैनिक बजट' : 'Daily Budget'}</th>
                      <th className="py-2.5 px-3 text-right">{lang === 'hi' ? 'कुल खर्च (₹)' : 'Total Spent (₹)'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'स्थिति' : 'Status'}</th>
                      <th className="py-2.5 px-3 text-right">{lang === 'hi' ? 'क्रिया' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {campaigns.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{c.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            utm_campaign={c.utmCampaignSlug}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">
                          {c.platform === 'BOTH_META'
                            ? 'FB + Instagram'
                            : c.platform === 'FACEBOOK'
                            ? 'Facebook'
                            : 'Instagram'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          <div className="font-mono text-[11px]">
                            {c.startDate} → {c.endDate}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                            {c.targetRadiusKm} km · {c.targetAreas}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                          ₹{c.dailyBudgetInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            value={c.totalSpentInr}
                            onChange={(e) =>
                              handleUpdateCampaignSpend(c.id, Number(e.target.value) || 0)
                            }
                            className="w-24 px-2 py-1 rounded border border-slate-200 text-right font-mono tabular-nums text-xs text-slate-900"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={c.status}
                            onChange={(e) =>
                              handleUpdateCampaignStatus(
                                c.id,
                                e.target.value as SocialAdCampaign['status']
                              )
                            }
                            className="px-2 py-1 rounded border border-slate-200 text-xs font-semibold bg-white text-slate-800"
                          >
                            <option value="DRAFT">Draft</option>
                            <option value="ACTIVE">Active</option>
                            <option value="PAUSED">Paused</option>
                            <option value="COMPLETED">Completed</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteCampaign(c.id)}
                            className="p-1.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete campaign"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Live Social & Online Admission Inquiries Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'hi'
                    ? 'सोशल मीडिया व वेबसाइट से प्राप्त प्रवेश लीड्स (Admission Leads)'
                    : 'Social Media & Online Admission Leads'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'hi'
                    ? 'जैसे ही कोई अभिभावक Facebook/Instagram Ad लिंक से फॉर्म भरेगा, वह तुरंत यहाँ दिखेगा।'
                    : 'Every parent who submits the website form from a Facebook or Instagram ad appears here automatically.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder={lang === 'hi' ? 'नाम या मोबाइल खोजें...' : 'Search lead...'}
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs w-48"
                  />
                </div>
                <select
                  value={leadSourceFilter}
                  onChange={(e) => setLeadSourceFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-800"
                >
                  <option value="ALL">All Sources ({allInquiries.length})</option>
                  <option value="FACEBOOK_AD">Facebook Ad</option>
                  <option value="INSTAGRAM_AD">Instagram Ad</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="ONLINE_PORTAL">Direct Website</option>
                  <option value="WALK_IN">Walk-In</option>
                </select>
              </div>
            </div>

            {filteredLeads.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
                {lang === 'hi'
                  ? 'इस फ़िल्टर में अभी कोई प्रवेश पूछताछ नहीं है।'
                  : 'No admission leads match the current filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'दिनांक व क्र.' : 'Date & Ref'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'छात्र / अभिभावक' : 'Student & Parent'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'कक्षा व गाँव' : 'Class & Village'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'स्रोत (Source)' : 'Ad Source'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'स्थिति' : 'Status'}</th>
                      <th className="py-2.5 px-3 text-right">{lang === 'hi' ? 'संपर्क' : 'Follow-up'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLeads.slice(0, 30).map((req) => {
                      const followMsg = `नमस्ते ${req.fatherName || req.studentName} जी,\nमदनी मेमोरियल पब्लिक स्कूल, नगोरा में ${req.studentName} (${req.applyingClass}) के प्रवेश हेतु आपकी पूछताछ (${req.requestNo}) प्राप्त हुई है। कृपया विद्यालय कार्यालय पधारें या इसी नंबर पर जानकारी प्राप्त करें।`;
                      return (
                        <tr key={req.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 tabular-nums">
                            <div>{req.submittedAt}</div>
                            <div className="text-slate-400">{req.requestNo}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{req.studentName}</div>
                            <div className="text-[11px] text-slate-500">
                              {req.fatherName || '—'} · <span className="font-mono">{req.guardianPhone}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            <div className="font-medium">{req.applyingClass}</div>
                            <div className="text-[11px] text-slate-500">{req.villageCategory}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-800">
                              {req.source === 'FACEBOOK_AD'
                                ? 'Facebook Ad'
                                : req.source === 'INSTAGRAM_AD'
                                ? 'Instagram Ad'
                                : req.source === 'WHATSAPP'
                                ? 'WhatsApp'
                                : req.source === 'WALK_IN'
                                ? 'Walk-In'
                                : 'Website Portal'}
                            </div>
                            {req.utmCampaign && (
                              <div className="text-[11px] font-mono text-slate-500">
                                {req.utmCampaign}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-semibold text-slate-700">
                            {req.status}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <a
                              href={buildWhatsAppUrl(req.guardianPhone, followMsg)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: STEP-BY-STEP PRACTICAL META ADS GUIDE (HINDI + ENGLISH)        */}
      {/* ===================================================================== */}
      {subTab === 'meta_guide' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {lang === 'hi'
                  ? 'मदनी मेमोरियल पब्लिक स्कूल के लिए Facebook & Instagram Ads कैसे चलाएं (5 आसान चरण)'
                  : 'How to Run Facebook & Instagram Ads for Madani Memorial Public School (5 Simple Steps)'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {lang === 'hi'
                  ? 'Facebook और Instagram पर Paid Ads सीधे Meta Ads Manager से चलते हैं (क्योंकि बिलिंग और विज्ञापन स्वीकृति Meta के हाथ में होती है)। आपका यह ERP सिस्टम विज्ञापन पोस्टर, टेक्स्ट, स्मार्ट ट्रैकिंग लिंक और Meta Pixel सब कुछ 1-क्लिक में तैयार कर देता है।'
                  : 'Paid ads on Facebook & Instagram are billed and approved directly inside Meta Ads Manager. This ERP studio prepares your HD creatives, bilingual ad copy, tracked UTM links, and live Meta Pixel conversion tracking in one place.'}
              </p>
            </div>

            <div className="divide-y divide-slate-200">
              {[
                {
                  num: '01',
                  titleHi: 'Facebook Page और Instagram Professional Account को आपस में जोड़ें',
                  titleEn: 'Link Your School Facebook Page & Instagram Professional Account',
                  descHi:
                    'अपने स्कूल का आधिकारिक Facebook Page ("Madani Memorial Public School, Nagora") और Instagram Business Account बनाएं और Meta Business Suite में दोनों को Connect करें। फिर Meta Events Manager से अपना Pixel ID कॉपी करके इस मॉड्यूल के Tab 3 में सेव करें।',
                  descEn:
                    'Create your official School Facebook Page and Instagram Professional Account, link them inside Meta Business Suite, then paste your Meta Pixel ID in Tab 3.',
                  actionLabel: lang === 'hi' ? 'Meta Business Suite खोलें' : 'Open Meta Business Suite',
                  href: 'https://business.facebook.com/',
                },
                {
                  num: '02',
                  titleHi: 'Tab 1 से 1:1 (Feed) और 9:16 (Story/Reel) HD विज्ञापन पोस्टर डाउनलोड करें',
                  titleEn: 'Download 1:1 Feed & 9:16 Story/Reel HD Posters from Tab 1',
                  descHi:
                    'इसी मॉड्यूल के पहले टैब (HD विज्ञापन पोस्टर स्टूडियो) में जाएं, अपना पसंदीदा विषय (Admission Open / Bus Facility / 100% Result) चुनें, अपनी स्कूल बिल्डिंग या क्लासरूम फ़ोटो लगाएं और HD PNG डाउनलोड करें।',
                  descEn:
                    'Use Tab 1 to generate crisp 1080×1080 Feed and 1080×1920 Reel/Story creatives featuring your school crest, highlights, phone number, and scannable Admission QR.',
                  onClickTab: 'poster_studio' as PromoSubTab,
                  actionLabel: lang === 'hi' ? 'पोस्टर स्टूडियो खोलें' : 'Go to Poster Studio',
                },
                {
                  num: '03',
                  titleHi: 'Tab 2 से तैयार हिंदी/अंग्रेज़ी विज्ञापन टेक्स्ट और UTM लिंक कॉपी करें',
                  titleEn: 'Copy Ready Bilingual Ad Copy & Tracked UTM Link from Tab 2',
                  descHi:
                    'दूसरे टैब में जाकर "Facebook Sponsored Ad" या "Instagram Sponsored Ad" चुनकर अपना स्मार्ट एडमिशन लिंक कॉपी करें। इस लिंक को Meta Ad के "Website URL" बॉक्स में डालने से हर एडमिशन फॉर्म अपने-आप ERP में "Facebook Ad" या "Instagram Ad" टैग के साथ सेव होगा।',
                  descEn:
                    'Copy your bilingual caption and UTM-tracked website link from Tab 2 and paste it as the Destination Website URL inside your Meta Ad.',
                  onClickTab: 'ad_copy_links' as PromoSubTab,
                  actionLabel: lang === 'hi' ? 'टेक्स्ट व लिंक टैब खोलें' : 'Open Ad Copy & Links',
                },
                {
                  num: '04',
                  titleHi: 'Meta Ads Manager में सटीक लोकल टारगेटिंग सेट करें (कम खर्च, ज़्यादा प्रवेश)',
                  titleEn: 'Set Hyper-Local Targeting in Meta Ads Manager (Low Cost, High Admissions)',
                  descHi:
                    'Objective चुनें: "Leads" या "Traffic" · Location Pin डालें: Nagora, Tehsil Badnawar, Dist. Dhar (15 से 20 km दायरा ताकि केवल आसपास के गाँवों के अभिभावकों को ही विज्ञापन दिखे) · Age: 24 से 48 वर्ष (माता-पिता) · Daily Budget: शुरुआत ₹150 से ₹300 प्रतिदिन से करें।',
                  descEn:
                    'Select Objective: Leads or Traffic · Location: Drop pin on Nagora / Badnawar (15–20 km radius) · Age: 24–48 (Parents) · Starter Budget: ₹150–₹300/day.',
                  actionLabel: lang === 'hi' ? 'Meta Ads Manager खोलें' : 'Open Meta Ads Manager',
                  href: 'https://adsmanager.facebook.com/',
                },
                {
                  num: '05',
                  titleHi: 'Facebook Link Preview टेस्ट करें और ERP में लाइव लीड्स पर तुरंत कॉल/WhatsApp करें',
                  titleEn: 'Verify Rich Social Card & Follow Up on Incoming Leads Instantly',
                  descHi:
                    'आपकी वेबसाइट में OpenGraph सोशल शेयर कार्ड पहले से जुड़ चुका है ताकि लिंक शेयर करते ही स्कूल की फ़ोटो और एडमिशन विवरण सुंदर कार्ड में दिखे। जैसे ही Tab 3 में नई लीड आए, 1-क्लिक WhatsApp बटन से अभिभावक को तुरंत जवाब दें।',
                  descEn:
                    'Your website now includes OpenGraph rich preview cards for Facebook/WhatsApp. Check Tab 3 daily and use 1-Click WhatsApp follow-up on every inquiry.',
                  actionLabel: lang === 'hi' ? 'FB Link Preview जांचें' : 'Test Facebook Link Preview',
                  href: 'https://developers.facebook.com/tools/debug/',
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="py-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-4 max-w-3xl">
                    <span className="font-mono text-sm font-bold text-[#0B1D51] bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5 shrink-0 tabular-nums">
                      {step.num}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {lang === 'hi' ? step.titleHi : step.titleEn}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {lang === 'hi' ? step.descHi : step.descEn}
                      </p>
                    </div>
                  </div>

                  {step.href ? (
                    <a
                      href={step.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold whitespace-nowrap shrink-0 self-start"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{step.actionLabel}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => step.onClickTab && setSubTab(step.onClickTab)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#132C7A] text-white text-xs font-semibold whitespace-nowrap shrink-0 self-start cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{step.actionLabel}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Budget Planning Table (Realistic Local MP School Guidance) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0B1D51]" />
              <span>
                {lang === 'hi'
                  ? 'बदनावर-नगोरा क्षेत्र के लिए अनुमानित Meta Ads बजट गाइड'
                  : 'Recommended Local Meta Ads Budget Guide (Nagora / Badnawar Area)'}
              </span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 px-3">{lang === 'hi' ? 'प्लान' : 'Campaign Tier'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'hi' ? 'दैनिक बजट' : 'Daily Budget'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'hi' ? '15 दिन का कुल खर्च' : '15-Day Spend'}</th>
                    <th className="py-2.5 px-3">{lang === 'hi' ? 'अनुमानित स्थानीय पहुँच (15–20 km)' : 'Estimated Local Reach'}</th>
                    <th className="py-2.5 px-3">{lang === 'hi' ? 'उपयुक्त समय' : 'Best Used For'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Starter Local Boost</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">₹150 / day</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">₹2,250</td>
                    <td className="py-2.5 px-3 tabular-nums">12,000 – 25,000 local parents</td>
                    <td className="py-2.5 px-3">Brand awareness & village bus routes</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Admission Season Drive</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">₹300 / day</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">₹4,500</td>
                    <td className="py-2.5 px-3 tabular-nums">28,000 – 55,000 local parents</td>
                    <td className="py-2.5 px-3">Peak March–July admission inquiries</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Full District + Reels Push</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">₹500 / day</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">₹7,500</td>
                    <td className="py-2.5 px-3 tabular-nums">50,000 – 95,000+ views</td>
                    <td className="py-2.5 px-3">Board toppers & video Reels campaign</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
