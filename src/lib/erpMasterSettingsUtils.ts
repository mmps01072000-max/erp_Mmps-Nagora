import { ErpMasterSettings } from '../types/erp';

export const DEFAULT_GRADE_SCALE: ErpMasterSettings['exams']['gradeScale'] = [
  { grade: 'A+', minPct: 91, maxPct: 100, remark: 'Outstanding / उत्कृष्ट' },
  { grade: 'A', minPct: 81, maxPct: 90, remark: 'Excellent / अति उत्तम' },
  { grade: 'B+', minPct: 71, maxPct: 80, remark: 'Very Good / उत्तम' },
  { grade: 'B', minPct: 61, maxPct: 70, remark: 'Good / अच्छा' },
  { grade: 'C+', minPct: 51, maxPct: 60, remark: 'Above Average / संतोषजनक' },
  { grade: 'C', minPct: 41, maxPct: 50, remark: 'Average / औसत' },
  { grade: 'D', minPct: 33, maxPct: 40, remark: 'Pass / उत्तीर्ण' },
  { grade: 'E', minPct: 0, maxPct: 32, remark: 'Needs Improvement / सुधार आवश्यक' },
];

export const DEFAULT_ERP_MASTER_SETTINGS: ErpMasterSettings = {
  version: 1,
  ui: {
    toggleStyle: 'VIBRANT_SPECTRUM',
    density: 'COMFORTABLE',
    colorfulTabHeaders: true,
    showHeaderThemePicker: true,
    showHeaderLanguageToggle: true,
    showHeaderViewModeToggle: true,
    showHeaderBackupButton: true,
    showInstantSaveBanner: true,
    defaultLanguage: 'hi',
    hiddenSidebarModules: [],
    customModuleLabelsEn: {},
    customModuleLabelsHi: {},
    primaryAccentHex: '#4F46E5',
    fontScalePct: 100,
    dashboardWelcomeHi: 'मदनी मेमोरियल पब्लिक स्कूल ERP में आपका स्वागत है',
    dashboardWelcomeEn: 'Welcome to Madani Memorial Public School ERP',
    headerTickerText: '',
    showHeaderTicker: false,
  },
  documents: {
    tabs: {
      proIdCard: true,
      proReportCard: true,
      proTc: true,
      certificatesStudio: true,
      bulkGenerator: true,
      bulkWhatsAppSend: true,
      customTemplates: true,
      issuedRegister: true,
    },
    buttons: {
      showPrintButton: true,
      showPdfDownloadButton: true,
      showJpegExportButton: true,
      showWhatsAppSendButton: true,
      showBulkPrintButton: true,
      showCopyVerifyLinkButton: true,
      showSavePresetButton: true,
      printLabelHi: 'सीधा प्रिंट करें (Print)',
      printLabelEn: 'Direct Print & Log',
      pdfLabelHi: 'PDF डाउनलोड करें',
      pdfLabelEn: 'Save to PDF',
      whatsappLabelHi: 'WhatsApp पर भेजें',
      whatsappLabelEn: 'WhatsApp Alert',
    },
    banner: {
      topBlessingLine: '॥ विद्या ददाति विनयम् • Education With Values ॥',
      showTopBlessingLine: true,
      showUdiseInHeader: true,
      showAffiliationInHeader: true,
      showPhoneEmailInHeader: true,
      bannerGradientFrom: '#0B1D51',
      bannerGradientTo: '#D90429',
      bannerTextColor: '#FFFFFF',
      docRefPrefix: 'MMPS/2026-27/DOC-',
      receiptPrefix: 'MMPS/FEE/',
      tcBookPrefix: 'MMPS/TC/',
      autoApplyPrincipalSeal: true,
      autoApplyPrincipalSignature: true,
      customFooterNoteHi:
        'यह मदनी मेमोरियल पब्लिक स्कूल, नागोरा (बदनावर, धार - म.प्र.) द्वारा जारी आधिकारिक डिजिटल दस्तावेज़ है।',
      customFooterNoteEn:
        'Official computer-generated document issued by Madani Memorial Public School, Nagora (Dhar, M.P.).',
    },
  },
  students: {
    autoGenerateAdmissionNo: true,
    admissionNoPrefix: 'MMPS-',
    nextAdmissionSerial: 401,
    defaultClass: 'Class 1',
    defaultSection: 'A',
    rollNoFormat: 'NUMERIC_2DIGIT',
    admissionRulesHi:
      'प्रवेश के समय जन्म प्रमाणपत्र, समग्र आईडी, आधार कार्ड एवं 2 पासपोर्ट साइज फोटो जमा करना अनिवार्य है।',
    admissionRulesEn:
      'Birth Certificate, Samagra ID, Aadhaar Card, and 2 passport-size photos are mandatory at admission.',
    udiseSchoolCategory: '1-8 Primary with Upper Primary',
    udiseManagementType: 'Private Unaided (Recognized)',
    udiseMedium: 'Hindi / English',
    requireAadharOnAdmission: false,
    requireSamagraOnAdmission: true,
    requirePhotoOnAdmission: false,
    requireMotherName: true,
    autoMatchSiblingsByPhone: true,
    protectClass678AdmNoOnUdisePull: true,
    skipMaskedUdiseFields: true,
    allowDuplicateRollWarning: true,
  },
  finance: {
    enableLateFeeFine: false,
    lateFeePerDay: 10,
    lateFeeGraceDayOfMonth: 15,
    enableAutoSiblingDiscount: false,
    siblingDiscountPercent: 10,
    allowPartialFeePayment: true,
    defaultPaymentMode: 'CASH',
    autoOpenReceiptAfterCollection: true,
    printDualReceiptCopy: true,
    receiptCopiesPerA4: 2,
    receiptTitleHi: 'शुल्क रसीद (FEE RECEIPT)',
    receiptTitleEn: 'OFFICIAL FEE RECEIPT',
    receiptFooterNoteHi: 'जमा की गई फीस वापस नहीं की जाएगी। कृपया रसीद सुरक्षित रखें।',
    receiptFooterNoteEn: 'Fees once paid are non-refundable. Please preserve this receipt.',
    cashierSignLabel: 'Cashier / Accountant (रोकड़िया)',
    showPreviousDuesOnReceipt: true,
    showTransportSeparatelyOnReceipt: true,
    showUpiQrOnDemandBill: true,
    schoolUpiId: '',
    schoolUpiMerchantName: 'Madani Memorial Public School',
    bankName: '',
    bankAccountNo: '',
    bankIfsc: '',
    bankHolderName: 'Madani Memorial Public School, Nagora',
  },
  attendance: {
    schoolStartTime: '08:00',
    lateCutoffTime: '08:15',
    halfDayCutoffTime: '11:30',
    autoMarkSundayHoliday: true,
    allowBackdatedEdit: true,
    backdateLimitDays: 7,
    lowAttendanceAlertPercent: 75,
    qrScannerBeepSound: true,
    autoWhatsAppAbsentAlert: false,
    absentAlertTemplateHi:
      'प्रिय अभिभावक, आपका बच्चा {student} ({class}) आज दिनांक {date} को विद्यालय में अनुपस्थित है। — मदनी मेमोरियल पब्लिक स्कूल, नागोरा',
    absentAlertTemplateEn:
      'Dear Parent, your ward {student} ({class}) is marked ABSENT today ({date}). — Madani Memorial Public School, Nagora',
  },
  exams: {
    defaultGradingSystem: 'MP_RSKMP',
    passingPercentage: 33,
    autoCalculateClassRank: true,
    showDivisionOnReportCard: true,
    showSamagraIdOnReportCard: true,
    showPenNumberOnReportCard: true,
    showAttendanceDaysOnReportCard: true,
    lockMarksAfterPublish: false,
    gradeScale: DEFAULT_GRADE_SCALE,
    reportCardPromotionRuleHi: 'न्यूनतम 33% अंक प्राप्त करने पर आगामी कक्षा में प्रोन्नत किया जाएगा।',
    reportCardPromotionRuleEn: 'Promoted to next class upon securing minimum 33% qualifying marks.',
    defaultCoScholasticAreas: [
      'Discipline & Conduct (अनुशासन)',
      'Cleanliness & Hygiene (स्वच्छता)',
      'Sports & Physical Ed. (खेलकूद)',
      'Art & Cultural Activity (कला एवं संस्कृति)',
    ],
  },
  security: {
    defaultPortalPassword: 'mmps123',
    portalWelcomeNoteHi: 'अभिभावक व छात्र पोर्टल में आपका स्वागत है — उपस्थिति, फीस व रिजल्ट देखें।',
    portalWelcomeNoteEn: 'Welcome to Parent & Student Portal — view Attendance, Fees & Results.',
    defaultShowSalaryInTeacherPortal: true,
    lockPreviousSessionEdits: false,
    requireConfirmBeforeDelete: true,
    enableAuditTrailLog: true,
    autoBackupReminderDays: 7,
  },
  whatsappTemplates: {
    feeReminderHi:
      'प्रिय अभिभावक, {student} ({class}) का विद्यालय शुल्क ₹{amount} बकाया है। कृपया शीघ्र जमा कराएँ। — मदनी मेमोरियल पब्लिक स्कूल, नागोरा',
    resultAlertHi:
      'बधाई हो! {student} ({class}) का परीक्षा परिणाम घोषित हो गया है। कुल प्रतिशत: {percent}% | ग्रेड: {grade}। — MMPS नागोरा',
    admissionWelcomeHi:
      'स्वागत है! {student} का प्रवेश कक्षा {class} (प्रवेश क्र. {admNo}) में सफलतापूर्वक हो गया है। — मदनी मेमोरियल पब्लिक स्कूल, नागोरा',
    holidayNoticeHi:
      'सूचना: दिनांक {date} को {reason} के कारण विद्यालय में अवकाश रहेगा। — प्रधानाचार्य, MMPS नागोरा',
  },
};

export function resolveErpMasterSettings(raw: unknown): ErpMasterSettings {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<ErpMasterSettings>;
  return {
    version: 1,
    updatedAt: src.updatedAt,
    ui: {
      ...DEFAULT_ERP_MASTER_SETTINGS.ui,
      ...(src.ui || {}),
      hiddenSidebarModules: Array.isArray(src.ui?.hiddenSidebarModules)
        ? src.ui.hiddenSidebarModules
        : DEFAULT_ERP_MASTER_SETTINGS.ui.hiddenSidebarModules,
      customModuleLabelsEn: {
        ...DEFAULT_ERP_MASTER_SETTINGS.ui.customModuleLabelsEn,
        ...(src.ui?.customModuleLabelsEn || {}),
      },
      customModuleLabelsHi: {
        ...DEFAULT_ERP_MASTER_SETTINGS.ui.customModuleLabelsHi,
        ...(src.ui?.customModuleLabelsHi || {}),
      },
    },
    documents: {
      tabs: {
        ...DEFAULT_ERP_MASTER_SETTINGS.documents.tabs,
        ...(src.documents?.tabs || {}),
      },
      buttons: {
        ...DEFAULT_ERP_MASTER_SETTINGS.documents.buttons,
        ...(src.documents?.buttons || {}),
      },
      banner: {
        ...DEFAULT_ERP_MASTER_SETTINGS.documents.banner,
        ...(src.documents?.banner || {}),
      },
    },
    students: {
      ...DEFAULT_ERP_MASTER_SETTINGS.students,
      ...(src.students || {}),
    },
    finance: {
      ...DEFAULT_ERP_MASTER_SETTINGS.finance,
      ...(src.finance || {}),
    },
    attendance: {
      ...DEFAULT_ERP_MASTER_SETTINGS.attendance,
      ...(src.attendance || {}),
    },
    exams: {
      ...DEFAULT_ERP_MASTER_SETTINGS.exams,
      ...(src.exams || {}),
      gradeScale:
        Array.isArray(src.exams?.gradeScale) && src.exams.gradeScale.length > 0
          ? src.exams.gradeScale
          : DEFAULT_GRADE_SCALE,
      defaultCoScholasticAreas:
        Array.isArray(src.exams?.defaultCoScholasticAreas) &&
        src.exams.defaultCoScholasticAreas.length > 0
          ? src.exams.defaultCoScholasticAreas
          : DEFAULT_ERP_MASTER_SETTINGS.exams.defaultCoScholasticAreas,
    },
    security: {
      ...DEFAULT_ERP_MASTER_SETTINGS.security,
      ...(src.security || {}),
    },
    whatsappTemplates: {
      ...DEFAULT_ERP_MASTER_SETTINGS.whatsappTemplates,
      ...(src.whatsappTemplates || {}),
    },
  };
}
