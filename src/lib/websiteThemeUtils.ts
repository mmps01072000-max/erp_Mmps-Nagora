import {
  ErpSystemThemeId,
  WebsiteCmsConfig,
  WebsiteThemeId,
} from '../types/erp';

export const DEFAULT_WEBSITE_CMS_CONFIG: WebsiteCmsConfig = {
  websiteTheme: 'ROYAL_NAVY_CRIMSON',
  erpSystemTheme: 'AUTO_MODULE',
  admissionOpenEnabled: true,
  admissionSessionLabel: '2026-27',
  topBannerTextHi: 'सत्र 2026-27 में प्रवेश प्रारंभ (Nursery से कक्षा 10वीं तक)',
  topBannerTextEn: 'Admissions Open for Session 2026-27 (Nursery to Class 10)',
  marqueeTickerHi:
    '★ मदनी मेमोरियल पब्लिक स्कूल, नगोरा में नवीन सत्र के लिए प्रवेश प्रारंभ हैं ★ ऑनलाइन प्रवेश फॉर्म वेबसाइट पर उपलब्ध है ★ छात्र एवं अभिभावक पोर्टल 24×7 लाइव है ★',
  marqueeTickerEn:
    '★ Admissions Open at Madani Memorial Public School, Nagora ★ Online Admission Inquiry Form Live ★ 24×7 Student & Parent ERP Portal Available ★',
  headerTitleHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा',
  headerTitleEn: 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA',
  headerAddressHi: 'नगोरा, तहसील बदनावर, जिला धार (मध्य प्रदेश) - 454001',
  headerAddressEn: 'Nagora, Tehsil Badnawar, Dist. Dhar (Madhya Pradesh) - 454001',
  heroBadgeHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा — आधिकारिक वेबसाइट एवं डिजिटल पोर्टल',
  heroBadgeEn: 'Official Website & Digital Campus Portal — mmpsnagora.in',
  heroTitleHi: 'उत्कृष्ट शिक्षा, उत्तम संस्कार एवं',
  heroTitleHighlightHi: 'आधुनिक डिजिटल विद्यालय',
  heroTitleEn: 'Excellence in Education, Moral Values &',
  heroTitleHighlightEn: 'Modern Digital Campus',
  heroSubtitleHi:
    'मदनी मेमोरियल पब्लिक स्कूल (नगोरा, बदनावर, जिला धार) में नर्सरी से कक्षा 10वीं तक के विद्यार्थियों को अनुभवी शिक्षकों के मार्गदर्शन में गुणवत्तापूर्ण शिक्षा, अनुशासन, कंप्यूटर ज्ञान, खेलकूद और सुरक्षित ग्रामीण बस सुविधा प्रदान की जाती है।',
  heroSubtitleEn:
    'Madani Memorial Public School (Nagora, Tehsil Badnawar, Dist. Dhar) provides quality education from Nursery to Class 10th with experienced faculty, smart digital learning, character building, and safe village transport.',
  schoolTimingText: '8:00 AM – 2:30 PM',
  recognizedClassesText: 'Nursery – 10th',
  aboutBadgeHi: 'हमारे विद्यालय के बारे में',
  aboutBadgeEn: 'About Our Institution',
  aboutTitleHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा (बदनावर, जिला धार)',
  aboutTitleEn: 'Madani Memorial Public School, Nagora (Badnawar, Dhar)',
  aboutDescriptionHi:
    'मदनी मेमोरियल पब्लिक स्कूल, नगोरा क्षेत्र का एक अग्रणी एवं विश्वसनीय शिक्षण संस्थान है। हमारा उद्देश्य ग्रामीण एवं शहरी क्षेत्र के प्रत्येक बच्चे को आधुनिक तकनीक, मजबूत शैक्षणिक आधार (Strong Academic Foundation), नैतिक मूल्यों और अनुशासन के साथ आगे बढ़ाना है।',
  aboutDescriptionEn:
    'Madani Memorial Public School is a premier educational institution in Nagora, Tehsil Badnawar, Dist. Dhar (M.P.). Our mission is to empower every child with strong academic fundamentals, moral discipline, digital literacy, and holistic personality development.',
  principalMessageHi:
    '“हर बच्चे की प्रतिभा को निखारना और उन्हें उज्ज्वल भविष्य के लिए तैयार करना ही हमारा संकल्प है।”',
  principalMessageEn:
    '“Nurturing every student with knowledge, character, and confidence for a bright future.”',
  features: [
    {
      id: 'feat_1',
      hi: 'अनुभवी एवं समर्पित शिक्षक परिवार',
      en: 'Experienced & Dedicated Faculty',
    },
    {
      id: 'feat_2',
      hi: 'QR स्मार्ट उपस्थिति एवं डिजिटल आईडी कार्ड',
      en: 'Smart QR Attendance & Digital ID Card',
    },
    {
      id: 'feat_3',
      hi: 'कंप्यूटर शिक्षा, विज्ञान एवं पुस्तकालय सुविधा',
      en: 'Computer Lab, Science & Library',
    },
    {
      id: 'feat_4',
      hi: 'नगोरा व आसपास के गाँवों के लिए सुरक्षित वाहन सुविधा',
      en: 'Safe Bus/Van Transport for Nearby Villages',
    },
  ],
  academicSectionTitleHi: 'नर्सरी से कक्षा 10वीं तक सुव्यवस्थित शैक्षणिक संरचना',
  academicSectionTitleEn: 'Structured Academic Programs from Nursery to Class 10th',
  academicWings: [
    {
      id: 'wing_1',
      badge: 'Pre-Primary Wing',
      classes: 'Nursery, LKG & UKG',
      titleHi: 'प्री-प्राइमरी विभाग (नर्सरी, LKG, UKG)',
      titleEn: 'Early Childhood Foundation',
      descHi:
        'खेल-खेल में अक्षर ज्ञान, कविता, चित्रकला, अंग्रेजी-हिंदी वर्णमाला एवं अच्छे संस्कार।',
      descEn:
        'Activity-based learning, phonics, numbers, storytelling, and joyful classroom environment.',
    },
    {
      id: 'wing_2',
      badge: 'Primary Wing',
      classes: 'Class 1st to Class 5th',
      titleHi: 'प्राथमिक विभाग (कक्षा 1 से 5)',
      titleEn: 'Primary Education Wing',
      descHi:
        'हिंदी, अंग्रेजी, गणित, पर्यावरण अध्ययन, कंप्यूटर बेसिक्स एवं सुलेख पर विशेष ध्यान।',
      descEn:
        'Strong foundation in Languages, Mathematics, EVS, Moral Science, and Computer basics.',
    },
    {
      id: 'wing_3',
      badge: 'Middle Wing',
      classes: 'Class 6th to Class 8th',
      titleHi: 'माध्यमिक विभाग (कक्षा 6 से 8)',
      titleEn: 'Middle School Wing',
      descHi:
        'विज्ञान, गणित, सामाजिक विज्ञान, संस्कृत, अंग्रेजी ग्रामर एवं प्रैक्टिकल प्रोजेक्ट्स।',
      descEn:
        'NCERT/MPBSE aligned Science, Mathematics, Social Studies, Sanskrit, and Computer Lab.',
    },
    {
      id: 'wing_4',
      badge: 'High School Wing',
      classes: 'Class 9th & Class 10th',
      titleHi: 'हाई स्कूल विभाग (कक्षा 9 एवं 10)',
      titleEn: 'High School Board Prep',
      descHi:
        'बोर्ड परीक्षा की विशेष तैयारी, नियमित टेस्ट सीरीज, डाउट क्लासेस एवं करियर मार्गदर्शन।',
      descEn:
        'Dedicated Board Examination preparation, weekly test series, and merit mentoring.',
    },
  ],
  transportTitleHi: 'नगोरा एवं आसपास के सभी प्रमुख गाँवों से सुरक्षित स्कूल वाहन सुविधा',
  transportTitleEn: 'Connected Transport Routes Across Nagora & Surrounding Villages',
  transportDescHi:
    'छात्रों के सुरक्षित आवागमन हेतु विद्यालय द्वारा निर्धारित रूट्स एवं गाँव कैटेगरी के अनुसार किफायती शुल्क व्यवस्था उपलब्ध है।',
  transportDescEn:
    'Safe daily pick-up and drop facility with structured village-wise fee categories.',
  achievementsTitleHi: 'विद्यालय गौरव, उपलब्धियां एवं कैंपस झलकियां',
  achievementsTitleEn: 'School Achievements, Merit & Campus Highlights',
  achievements: [
    {
      id: 'ach_1',
      titleHi: 'उत्कृष्ट बोर्ड एवं वार्षिक परीक्षा परिणाम',
      titleEn: '100% Excellence in Annual & Board Results',
      subtitleHi: 'प्रथम श्रेणी में सर्वाधिक विद्यार्थियों का चयन एवं मेरिट सम्मान',
      subtitleEn: 'Highest number of First Division distinctions in the region',
      category: 'TOPPER',
      badgeText: '100% RESULT',
    },
    {
      id: 'ach_2',
      titleHi: '100% डिजिटल स्मार्ट कैंपस एवं QR उपस्थिति',
      titleEn: '100% Digital Smart Campus & QR Attendance',
      subtitleHi: 'प्रत्येक छात्र को QR डिजिटल आईडी कार्ड एवं ऑनलाइन अभिभावक पोर्टल सुविधा',
      subtitleEn: 'Live parent app for attendance, fee receipts, admit cards & results',
      category: 'CAMPUS',
      badgeText: 'DIGITAL CAMPUS',
    },
    {
      id: 'ach_3',
      titleHi: 'वार्षिक खेलकूद, विज्ञान प्रदर्शनी एवं सांस्कृतिक समारोह',
      titleEn: 'Annual Sports Meet, Science Exhibition & Cultural Events',
      subtitleHi: 'विद्यार्थियों के सर्वांगीण व्यक्तित्व विकास हेतु नियमित सह-शैक्षणिक गतिविधियां',
      subtitleEn: 'Holistic personality development through sports, debate & science fairs',
      category: 'CULTURAL',
      badgeText: 'ALL-ROUND GROWTH',
    },
  ],
  admissionFormTitleHi: 'ऑनलाइन प्रवेश पूछताछ एवं पंजीकरण फॉर्म',
  admissionFormTitleEn: 'Online Admission Inquiry & Registration Form',
  admissionFormDescHi:
    'नए प्रवेश के लिए नीचे विद्यार्थी की जानकारी भरें — आपका आवेदन सीधे विद्यालय के एडमिन पोर्टल में दर्ज हो जाएगा:',
  admissionFormDescEn:
    'Submit your child’s details below for new admission inquiry — directly received by the school office:',
  whatsappInquiryPhone: '',
  officeTimingsText: 'सोमवार से शनिवार: प्रातः 8:00 से दोपहर 3:00 बजे तक',
  footerCopyrightHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा — सर्वाधिकार सुरक्षित',
  footerCopyrightEn: 'Madani Memorial Public School, Nagora — All Rights Reserved',
  showNoticeBoard: true,
  showAboutSection: true,
  showAcademicWings: true,
  showTransportStrip: true,
  showAchievementsSection: true,
  showAdmissionForm: true,
};

export function getMergedWebsiteConfig(
  raw?: Partial<WebsiteCmsConfig>,
  activeAcademicYear?: string
): WebsiteCmsConfig {
  const session = raw?.admissionSessionLabel || activeAcademicYear || '2026-27';
  const fixPin = (val: string) => val.replace(/454660/g, '454001');
  const merged: WebsiteCmsConfig = {
    ...DEFAULT_WEBSITE_CMS_CONFIG,
    ...(raw || {}),
    headerAddressHi: fixPin(raw?.headerAddressHi || DEFAULT_WEBSITE_CMS_CONFIG.headerAddressHi),
    headerAddressEn: fixPin(raw?.headerAddressEn || DEFAULT_WEBSITE_CMS_CONFIG.headerAddressEn),
    admissionSessionLabel: session,
    features:
      raw?.features && Array.isArray(raw.features) && raw.features.length > 0
        ? raw.features
        : DEFAULT_WEBSITE_CMS_CONFIG.features,
    academicWings:
      raw?.academicWings && Array.isArray(raw.academicWings) && raw.academicWings.length > 0
        ? raw.academicWings
        : DEFAULT_WEBSITE_CMS_CONFIG.academicWings,
    achievements:
      raw?.achievements && Array.isArray(raw.achievements) && raw.achievements.length > 0
        ? raw.achievements
        : DEFAULT_WEBSITE_CMS_CONFIG.achievements,
  };
  return merged;
}

export interface WebsiteThemePalette {
  id: WebsiteThemeId;
  nameHi: string;
  nameEn: string;
  descHi: string;
  descEn: string;
  previewSwatches: [string, string, string];
  pageBg: string;
  topRibbonBg: string;
  headerBg: string;
  headerTitleColor: string;
  heroBg: string;
  heroBorder: string;
  heroAccentText: string;
  primaryBtnBg: string;
  secondaryBtnBg: string;
  sectionHeadingColor: string;
  cardBorderColor: string;
  transportStripBg: string;
  footerBg: string;
  fontClass: string;
}

export const WEBSITE_THEMES: Record<WebsiteThemeId, WebsiteThemePalette> = {
  ROYAL_NAVY_CRIMSON: {
    id: 'ROYAL_NAVY_CRIMSON',
    nameHi: '1. रॉयल नेवी व क्रिमसन (Default Royal)',
    nameEn: '1. Royal Navy & Crimson (Default)',
    descHi: 'स्कूल के लोगो से मैच करता हुआ गहरा नीला, लाल और गोल्डन प्रीमियम लुक',
    descEn: 'Signature school colors: deep royal navy, crimson red & golden accents',
    previewSwatches: ['#0B1D51', '#D90429', '#FBBF24'],
    pageBg: 'bg-slate-50 text-slate-900',
    topRibbonBg: 'bg-gradient-to-r from-[#061236] via-[#0B1D51] to-[#D90429] text-white',
    headerBg: 'bg-white/95 border-blue-200/80',
    headerTitleColor: 'text-[#0B1D51]',
    heroBg: 'bg-gradient-to-br from-[#061236] via-[#0B1D51] to-[#132C7A] text-white',
    heroBorder: 'border-amber-400',
    heroAccentText: 'text-amber-300',
    primaryBtnBg: 'bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white',
    secondaryBtnBg: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    sectionHeadingColor: 'text-[#0B1D51]',
    cardBorderColor: 'border-blue-200',
    transportStripBg: 'bg-gradient-to-r from-[#0B1D51] via-[#102A71] to-[#0018A8] text-white',
    footerBg: 'bg-[#061236] text-blue-100 border-amber-400',
    fontClass: 'font-sans',
  },
  CLASSIC_HERITAGE_OLD: {
    id: 'CLASSIC_HERITAGE_OLD',
    nameHi: '2. क्लासिक ओल्ड हेरिटेज (Classic Old Vintage)',
    nameEn: '2. Classic Heritage & Old University',
    descHi: 'पारंपरिक प्रतिष्ठित विद्यालय शैली — क्रीम पेपर बैकग्राउंड, मैरून और एंटीक गोल्ड',
    descEn: 'Traditional university look with warm parchment cream, maroon & antique gold',
    previewSwatches: ['#581C1C', '#92400E', '#FEF3C7'],
    pageBg: 'bg-[#FAF6EE] text-stone-900',
    topRibbonBg: 'bg-gradient-to-r from-[#3E1010] via-[#581C1C] to-[#78350F] text-amber-100',
    headerBg: 'bg-[#FFFDF9]/95 border-amber-300',
    headerTitleColor: 'text-[#4A1212]',
    heroBg: 'bg-gradient-to-br from-[#3B0D0D] via-[#581C1C] to-[#78350F] text-amber-50',
    heroBorder: 'border-amber-500',
    heroAccentText: 'text-amber-300',
    primaryBtnBg: 'bg-gradient-to-r from-[#6B1D1D] to-[#92400E] text-amber-50',
    secondaryBtnBg: 'bg-amber-400 hover:bg-amber-300 text-stone-950',
    sectionHeadingColor: 'text-[#4A1212]',
    cardBorderColor: 'border-amber-300',
    transportStripBg: 'bg-gradient-to-r from-[#4A1212] via-[#581C1C] to-[#78350F] text-amber-50',
    footerBg: 'bg-[#2C0A0A] text-amber-100/90 border-amber-500',
    fontClass: 'font-serif',
  },
  MODERN_INDIGO_GLASS: {
    id: 'MODERN_INDIGO_GLASS',
    nameHi: '3. मॉडर्न ट्रेंडिंग स्मार्ट कैंपस (Modern Tech)',
    nameEn: '3. Modern Indigo & Cyan Tech Campus',
    descHi: 'आधुनिक इंटरनेशनल स्कूल लुक — इंडिगो, स्काई सायन और क्लीन ग्लास फिनिश',
    descEn: 'Contemporary international ed-tech look with deep indigo, electric cyan & crisp white',
    previewSwatches: ['#1E1B4B', '#0284C7', '#38BDF8'],
    pageBg: 'bg-sky-50/50 text-slate-900',
    topRibbonBg: 'bg-gradient-to-r from-indigo-950 via-blue-900 to-cyan-700 text-white',
    headerBg: 'bg-white/95 border-sky-200',
    headerTitleColor: 'text-indigo-950',
    heroBg: 'bg-gradient-to-br from-indigo-950 via-slate-900 to-sky-900 text-white',
    heroBorder: 'border-cyan-400',
    heroAccentText: 'text-cyan-300',
    primaryBtnBg: 'bg-gradient-to-r from-indigo-600 to-sky-600 text-white',
    secondaryBtnBg: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950',
    sectionHeadingColor: 'text-indigo-950',
    cardBorderColor: 'border-sky-200',
    transportStripBg: 'bg-gradient-to-r from-indigo-950 via-blue-900 to-sky-800 text-white',
    footerBg: 'bg-slate-950 text-sky-100 border-cyan-400',
    fontClass: 'font-sans',
  },
  EMERALD_ISLAMIC_ACADEMIC: {
    id: 'EMERALD_ISLAMIC_ACADEMIC',
    nameHi: '4. एमराल्ड ग्रीन व गोल्ड (Emerald Academy)',
    nameEn: '4. Emerald Green & Royal Gold Academy',
    descHi: 'शांत एवं गरिमामय गहरा हरा (Emerald Green) और सुनहरा (Royal Gold) थीम',
    descEn: 'Prestigious deep emerald green paired with warm golden highlights',
    previewSwatches: ['#064E3B', '#059669', '#FBBF24'],
    pageBg: 'bg-emerald-50/40 text-slate-900',
    topRibbonBg: 'bg-gradient-to-r from-[#022C22] via-[#064E3B] to-[#047857] text-white',
    headerBg: 'bg-white/95 border-emerald-200',
    headerTitleColor: 'text-[#064E3B]',
    heroBg: 'bg-gradient-to-br from-[#022C22] via-[#064E3B] to-[#065F46] text-white',
    heroBorder: 'border-amber-400',
    heroAccentText: 'text-amber-300',
    primaryBtnBg: 'bg-gradient-to-r from-[#047857] to-[#064E3B] text-white',
    secondaryBtnBg: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    sectionHeadingColor: 'text-[#064E3B]',
    cardBorderColor: 'border-emerald-200',
    transportStripBg: 'bg-gradient-to-r from-[#022C22] via-[#064E3B] to-[#047857] text-white',
    footerBg: 'bg-[#022C22] text-emerald-100 border-amber-400',
    fontClass: 'font-sans',
  },
  GURUKUL_SAFFRON_GOLD: {
    id: 'GURUKUL_SAFFRON_GOLD',
    nameHi: '5. भारतीय गुरुकुल केसरिया (Saffron & Royal Blue)',
    nameEn: '5. Gurukul Saffron, Crimson & Navy',
    descHi: 'ऊर्जावान केसरिया, गहरा लाल और रॉयल नेवी भारतीय शैक्षणिक थीम',
    descEn: 'Vibrant saffron-orange, crimson & deep navy Indian institutional theme',
    previewSwatches: ['#9A3412', '#EA580C', '#0B1D51'],
    pageBg: 'bg-orange-50/30 text-slate-900',
    topRibbonBg: 'bg-gradient-to-r from-[#7C2D12] via-[#C2410C] to-[#0B1D51] text-white',
    headerBg: 'bg-white/95 border-orange-200',
    headerTitleColor: 'text-[#7C2D12]',
    heroBg: 'bg-gradient-to-br from-[#7C2D12] via-[#9A3412] to-[#0B1D51] text-white',
    heroBorder: 'border-amber-300',
    heroAccentText: 'text-amber-300',
    primaryBtnBg: 'bg-gradient-to-r from-[#EA580C] to-[#0B1D51] text-white',
    secondaryBtnBg: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    sectionHeadingColor: 'text-[#7C2D12]',
    cardBorderColor: 'border-orange-200',
    transportStripBg: 'bg-gradient-to-r from-[#7C2D12] via-[#9A3412] to-[#0B1D51] text-white',
    footerBg: 'bg-[#431407] text-orange-100 border-amber-400',
    fontClass: 'font-sans',
  },
  EXECUTIVE_DARK_LUXE: {
    id: 'EXECUTIVE_DARK_LUXE',
    nameHi: '6. एग्जीक्यूटिव मिडनाइट गोल्ड (Executive Luxe)',
    nameEn: '6. Executive Midnight & Champagne Gold',
    descHi: 'प्रीमियम मिडनाइट स्लेट, रॉयल गोल्ड और क्रिस्टल व्हाइट कार्ड्स',
    descEn: 'Ultra-crisp midnight slate headers with champagne gold & high-contrast cards',
    previewSwatches: ['#090D16', '#334155', '#F59E0B'],
    pageBg: 'bg-slate-100 text-slate-900',
    topRibbonBg: 'bg-gradient-to-r from-slate-950 via-slate-900 to-amber-900 text-white',
    headerBg: 'bg-white/95 border-slate-300',
    headerTitleColor: 'text-slate-950',
    heroBg: 'bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white',
    heroBorder: 'border-amber-400',
    heroAccentText: 'text-amber-400',
    primaryBtnBg: 'bg-gradient-to-r from-slate-900 to-amber-700 text-white',
    secondaryBtnBg: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    sectionHeadingColor: 'text-slate-950',
    cardBorderColor: 'border-slate-300',
    transportStripBg: 'bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 text-white',
    footerBg: 'bg-slate-950 text-slate-200 border-amber-400',
    fontClass: 'font-sans',
  },
};

export interface ErpSystemThemePalette {
  id: ErpSystemThemeId;
  nameHi: string;
  nameEn: string;
  descHi: string;
  swatches: [string, string, string];
  sidebarBg: string;
  topBarBg: string;
  canvasBg: string;
  activeNavBg: string;
  fontClass: string;
}

export const ERP_SYSTEM_THEMES: Record<ErpSystemThemeId, ErpSystemThemePalette> = {
  AUTO_MODULE: {
    id: 'AUTO_MODULE',
    nameHi: '1. ऑटो मॉड्यूल स्मार्ट थीम (Default Auto)',
    nameEn: '1. Auto Module Smart Theme',
    descHi: 'हर मॉड्यूल (Students, Finance, Exams) के हिसाब से ऑटोमैटिक रॉयल कलर',
    swatches: ['#0B1D51', '#0018A8', '#D90429'],
    sidebarBg: 'bg-gradient-to-b from-[#061236] via-[#0B1D51] to-[#081742]',
    topBarBg: '', // uses active module topBannerGradient
    canvasBg: '', // uses active module bgCanvas
    activeNavBg: '', // uses active module activeNavGradient
    fontClass: 'font-sans',
  },
  CLASSIC_OLD_LEDGER: {
    id: 'CLASSIC_OLD_LEDGER',
    nameHi: '2. क्लासिक ओल्ड रजिस्टर (Classic Heritage)',
    nameEn: '2. Classic Heritage Ledger',
    descHi: 'पारंपरिक स्कूल रजिस्टर जैसा क्रीम पेपर बैकग्राउंड और मैरून-गोल्ड साइडबार',
    swatches: ['#4A1212', '#92400E', '#FAF6EE'],
    sidebarBg: 'bg-gradient-to-b from-[#2E0909] via-[#4A1212] to-[#581C1C]',
    topBarBg: 'from-[#3E1010] via-[#581C1C] to-[#92400E]',
    canvasBg: 'bg-[#FAF6EE]',
    activeNavBg: 'bg-gradient-to-r from-[#92400E] via-[#B45309] to-[#78350F]',
    fontClass: 'font-serif',
  },
  MODERN_ROYAL_BLUE: {
    id: 'MODERN_ROYAL_BLUE',
    nameHi: '3. मॉडर्न रॉयल ब्लू (Modern Royal)',
    nameEn: '3. Modern Royal Blue & Sky',
    descHi: 'प्रोफेशनल कॉर्पोरेट रॉयल ब्लू, स्काई कैनवास और साफ-सुथरा इंटरफ़ेस',
    swatches: ['#0018A8', '#0284C7', '#E0F2FE'],
    sidebarBg: 'bg-gradient-to-b from-[#041030] via-[#0B1D51] to-[#0018A8]',
    topBarBg: 'from-[#0B1D51] via-[#0018A8] to-[#0284C7]',
    canvasBg: 'bg-gradient-to-br from-sky-100/80 via-blue-50/70 to-indigo-100/70',
    activeNavBg: 'bg-gradient-to-r from-[#0284C7] via-[#0018A8] to-[#1D4ED8]',
    fontClass: 'font-sans',
  },
  EMERALD_FRESH: {
    id: 'EMERALD_FRESH',
    nameHi: '4. एमराल्ड ग्रीन एकेडमिक (Emerald Mint)',
    nameEn: '4. Emerald Green & Mint',
    descHi: 'आंखों को सुकून देने वाला एमराल्ड ग्रीन और मिंट कैनवास थीम',
    swatches: ['#064E3B', '#059669', '#D1FAE5'],
    sidebarBg: 'bg-gradient-to-b from-[#022C22] via-[#064E3B] to-[#065F46]',
    topBarBg: 'from-[#022C22] via-[#065F46] to-[#059669]',
    canvasBg: 'bg-gradient-to-br from-emerald-100/75 via-teal-50/75 to-cyan-100/65',
    activeNavBg: 'bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#047857]',
    fontClass: 'font-sans',
  },
  TRENDING_VIOLET_ROSE: {
    id: 'TRENDING_VIOLET_ROSE',
    nameHi: '5. ट्रेंडिंग इंडिगो व रोज़ (Trending Indigo)',
    nameEn: '5. Trending Indigo & Rose',
    descHi: 'नए जमाने का ट्रेंडिंग वायलेट-इंडिगो और क्रिमसन रोज़ ग्रेडिएंट',
    swatches: ['#3B0764', '#7C3AED', '#E11D48'],
    sidebarBg: 'bg-gradient-to-b from-[#1E1B4B] via-[#311042] to-[#3B0764]',
    topBarBg: 'from-[#1E1B4B] via-[#6D28D9] to-[#E11D48]',
    canvasBg: 'bg-gradient-to-br from-violet-100/75 via-fuchsia-50/70 to-rose-100/70',
    activeNavBg: 'bg-gradient-to-r from-[#E11D48] via-[#9333EA] to-[#4F46E5]',
    fontClass: 'font-sans',
  },
  EXECUTIVE_SLATE: {
    id: 'EXECUTIVE_SLATE',
    nameHi: '6. एग्जीक्यूटिव स्लेट व गोल्ड (Executive Dark)',
    nameEn: '6. Executive Slate & Gold',
    descHi: 'हाई-कॉन्ट्रास्ट डार्क स्लेट साइडबार और गोल्डन एक्सेंट',
    swatches: ['#0F172A', '#334155', '#D97706'],
    sidebarBg: 'bg-gradient-to-b from-slate-950 via-slate-900 to-slate-800',
    topBarBg: 'from-slate-950 via-slate-800 to-amber-700',
    canvasBg: 'bg-gradient-to-br from-slate-200/80 via-slate-100 to-amber-50/60',
    activeNavBg: 'bg-gradient-to-r from-amber-600 via-amber-700 to-slate-800',
    fontClass: 'font-sans',
  },
};
