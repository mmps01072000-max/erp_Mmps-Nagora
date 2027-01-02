import type { CashbookExtrasState } from '../lib/cashbookExtras';

export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT' | 'ACCOUNTANT' | 'CLERK';

export type Language = 'en' | 'hi';

export type ModuleId =
  | 'core_directory'
  | 'students_data'
  | 'finance_data'
  | 'academic_ops'
  | 'access_control';

export type BrandFitMode = 'STRETCH' | 'CONTAIN';

export interface SchoolBrandSizingConfig {
  websiteWidthPct?: number;
  websiteHeightPx?: number;
  websiteFitMode?: BrandFitMode;
  websiteLogoPx?: number;
  dashboardWidthPct?: number;
  dashboardHeightPx?: number;
  dashboardFitMode?: BrandFitMode;
  loginWidthPct?: number;
  loginHeightPx?: number;
  loginFitMode?: BrandFitMode;
  headerBarWidthPx?: number;
  headerBarHeightPx?: number;
  headerBarFitMode?: BrandFitMode;
  docWidthPct?: number;
  docHeightPx?: number;
  docFitMode?: BrandFitMode;
  docLogoPx?: number;
}

export interface SchoolSettings {
  schoolName: string;
  tagLine: string;
  address: string;
  district: string;
  state: string;
  pinCode: string;
  phone: string;
  email: string;
  affiliationBoard: string;
  affiliationNo: string;
  uDiseCode: string;
  activeAcademicYear: string;
  principalName: string;
  logoPath: string;
  /** Circular crest logo compulsory on all school documents, receipts, ID cards, admit cards & certificates */
  documentLogoPath?: string;
  /** Optional manually uploaded Official Principal/School Seal image (blank for manual hand-stamping if not uploaded) */
  principalSealPath?: string;
  /** Optional manually uploaded Principal Signature image (blank for manual hand-signing if not uploaded) */
  principalSignaturePath?: string;
  /** Customizable responsive & stretch dimensions for the 2-color school name banner & round crest across Website, ERP & Documents */
  brandSizing?: SchoolBrandSizingConfig;
  /** Zero-commission School UPI QR & Bank Online Fee Payment configuration */
  onlinePaymentConfig?: SchoolOnlinePaymentConfig;
}

export interface SchoolOnlinePaymentConfig {
  enabled: boolean;
  upiId: string;
  payeeName: string;
  bankAccountName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  customQrImageUrl?: string;
  instructionsHi?: string;
  instructionsEn?: string;
  allowPartialPayment?: boolean;
}

export interface AcademicSession {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
}

export interface SchoolClass {
  id: string;
  name: string;
  order?: number;
  sections?: string[];
}

export interface SchoolSection {
  id: string;
  name: string;
  className?: string;
}

export interface SubjectItem {
  id: string;
  name: string;
  code?: string;
  className?: string;
  maxMarks?: number;
}

export type TeachingDayScope =
  | 'ALL_DAYS'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export interface TeacherClassAssignment {
  id: string;
  className: string;
  section: string;
  subject: string;
  day: TeachingDayScope;
  periodNo: number;
  startTime: string;
  endTime: string;
  canTakeAttendance?: boolean;
  canEnterMarks?: boolean;
  combinedGroupId?: string;
  combinedGroupLabel?: string;
  combinedClasses?: string[];
  combinedBatchId?: string;
}

export interface Teacher {
  id: string;
  employeeId?: string;
  name: string;
  fatherOrHusbandName?: string;
  motherName?: string;
  samagraId?: string;
  aadharNo?: string;
  dob?: string;
  phone: string;
  email?: string;
  designation?: string;
  qualification?: string;
  subjects?: string[];
  assignedClasses?: string[];
  classSubjectAssignments?: TeacherClassAssignment[];
  joiningDate?: string;
  salary?: number;
  /** Admin control: show or hide this staff member's salary on Teacher Portal (default true when undefined) */
  showSalaryInPortal?: boolean;
  photoUrl?: string;
  isActive?: boolean;
  loginUsername?: string;
  loginPassword?: string;
  payoutDetails?: TeacherPayoutDetails;
  /** UDISE+ Teacher Module optional fields */
  udiseTeacherCode?: string;
  gender?: string;
  socialCategory?: string;
  natureOfAppointment?: 'Regular' | 'Contract' | 'Guest';
  professionalQualification?: string;
}

export type PayoutVerificationStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED';

export interface PayoutAuditEntry {
  id: string;
  action: 'SUBMITTED' | 'UPDATED' | 'VERIFIED' | 'REJECTED' | 'UNLOCKED';
  actorRole: 'TEACHER' | 'ADMIN' | 'SUPER_ADMIN';
  actorName: string;
  timestamp: string;
  summary: string;
  maskedAccount?: string;
  upiId?: string;
}

export interface TeacherPayoutDetails {
  accountHolderName: string;
  bankName: string;
  branchName?: string;
  accountNumber: string;
  accountType: 'SAVINGS' | 'CURRENT';
  ifscCode: string;
  upiId?: string;
  upiQrUrl?: string;
  passbookProofUrl?: string;
  preferredMode: 'BANK_TRANSFER' | 'UPI' | 'BOTH';
  verificationStatus: PayoutVerificationStatus;
  isLocked?: boolean;
  submittedAt?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  lastChangedAt?: string;
  selfDeclared?: boolean;
  pennyDropConfirmed?: boolean;
  pennyDropUtr?: string;
  pennyDropConfirmedAt?: string;
  auditLog?: PayoutAuditEntry[];
}

export type NoticeCategory = 'NOTICE' | 'CIRCULAR' | 'ORDER' | 'EVENT';

export interface Notice {
  id: string;
  titleEn: string;
  titleHi: string;
  contentEn: string;
  contentHi: string;
  targetRole: string;
  date: string;
  isImportant: boolean;
  createdBy?: string;
  /** Official Document Category: NOTICE | CIRCULAR | ORDER | EVENT */
  category?: NoticeCategory;
  /** Official Circular / Order Reference No. e.g. MMPS/CIR/2026/014 */
  refNo?: string;
  /** Attached media or document type */
  attachmentType?: 'NONE' | 'IMAGE' | 'VIDEO' | 'PDF_ORDER';
  /** Direct data:image/... or cloud_media:... or https:// URL for photo/order/circular */
  attachmentUrl?: string;
  /** Optional filename for uploaded order/circular/image */
  attachmentName?: string;
  /** Optional YouTube / MP4 / Video link */
  videoUrl?: string;
}

export type HomeworkAttachmentType = 'PDF' | 'WORD' | 'IMAGE';

export interface HomeworkAttachment {
  id: string;
  name: string;
  fileType: HomeworkAttachmentType;
  mimeType: string;
  sizeBytes: number;
  /** Stored as 'cloud_media:<mediaId>' in Supabase/Firestore media table or direct data URI */
  url: string;
}

export interface QuestionBankHomeworkEntry {
  id: string;
  category: 'MCQ' | 'FILL_BLANK' | 'SHORT' | 'MEDIUM' | 'LONG';
  questionHi: string;
  questionEn: string;
  marks: number;
  chapter?: string;
}

export interface QuestionBankHomeworkPayload {
  bankKey: string;
  categoryScope: 'ALL' | 'MCQ' | 'FILL_BLANK' | 'SHORT' | 'MEDIUM' | 'LONG';
  totalQuestions: number;
  items: QuestionBankHomeworkEntry[];
  assignedByRole?: 'ADMIN' | 'STAFF';
  assignedFromStaffId?: string;
  instructionNote?: string;
}

export interface HomeworkItem {
  id: string;
  className: string;
  section: string;
  subject: string;
  title: string;
  description: string;
  /** Direct Hindi homework text (copy/paste friendly) */
  textHi?: string;
  /** Direct English homework text (copy/paste friendly) */
  textEn?: string;
  dueDate: string;
  assignedDate: string;
  teacherName?: string;
  attachments?: HomeworkAttachment[];
  /** Optional structured 54-Question Bank payload for Student Exam Prep Homework */
  questionBankHomework?: QuestionBankHomeworkPayload;
}

export interface BusStopCoord {
  name: string;
  lat: number;
  lng: number;
  scheduledTime?: string;
}

export interface TransportRoute {
  id: string;
  routeName: string;
  vehicleNo?: string;
  driverName?: string;
  driverPhone?: string;
  conductorName?: string;
  conductorPhone?: string;
  driverPin?: string;
  /** Maximum safe speed limit in km/h (default 50 km/h) */
  speedLimitKmh?: number;
  stops?: string[];
  stopCoords?: BusStopCoord[];
  monthlyFee?: number;
  feeGroupId?: string;
}

export type BusTripPhase = 'MORNING_PICKUP' | 'AFTERNOON_DROP' | 'SPECIAL_TRIP';

export type BusBroadcasterRole = 'DRIVER' | 'CONDUCTOR';

export type BusAlertType =
  | 'NONE'
  | 'TRAFFIC_DELAY'
  | 'BREAKDOWN'
  | 'EMERGENCY'
  | 'ARRIVING_SOON'
  | 'OVERSPEED';

export interface BusLiveTelemetry {
  routeId: string;
  routeName: string;
  vehicleNo?: string;
  driverName?: string;
  driverPhone?: string;
  conductorName?: string;
  conductorPhone?: string;
  broadcasterRole?: BusBroadcasterRole;
  broadcasterName?: string;
  isActive: boolean;
  lat: number;
  lng: number;
  speedKmh: number;
  speedLimitKmh?: number;
  isOverspeeding?: boolean;
  maxSpeedKmh?: number;
  overspeedCount?: number;
  lastOverspeedAtMs?: number;
  heading?: number;
  accuracyMeters?: number;
  tripPhase: BusTripPhase;
  currentStopIndex?: number;
  currentStopName?: string;
  nextStopName?: string;
  alertType?: BusAlertType;
  alertMessage?: string;
  trail?: Array<{ lat: number; lng: number; ts: number }>;
  startedAtMs?: number;
  updatedAtMs: number;
  isDemoMode?: boolean;
}

export interface BusLiveTrackingDoc {
  schoolId: string;
  schoolLocation?: {
    lat: number;
    lng: number;
    label?: string;
    updatedAtMs?: number;
  };
  buses: Record<string, BusLiveTelemetry>;
  updatedAtMs: number;
}

export interface RouteFeeGroup {
  id: string;
  name: string;
  monthlyFee: number;
  description?: string;
  /** Class-wise annual fee map for this village/category, e.g. { "Nursery": 5500, "Class 1": 7200 } */
  classFees?: Record<string, number>;
}

export type WebsiteThemeId =
  | 'ROYAL_NAVY_CRIMSON'
  | 'CLASSIC_HERITAGE_OLD'
  | 'MODERN_INDIGO_GLASS'
  | 'EMERALD_ISLAMIC_ACADEMIC'
  | 'GURUKUL_SAFFRON_GOLD'
  | 'EXECUTIVE_DARK_LUXE';

export type ErpSystemThemeId =
  | 'AUTO_MODULE'
  | 'CLASSIC_OLD_LEDGER'
  | 'MODERN_ROYAL_BLUE'
  | 'EMERALD_FRESH'
  | 'TRENDING_VIOLET_ROSE'
  | 'EXECUTIVE_SLATE';

export interface WebsiteWingItem {
  id: string;
  badge: string;
  classes: string;
  titleHi: string;
  titleEn: string;
  descHi: string;
  descEn: string;
}

export interface WebsiteAchievementItem {
  id: string;
  titleHi: string;
  titleEn: string;
  subtitleHi: string;
  subtitleEn: string;
  category: 'TOPPER' | 'CAMPUS' | 'SPORTS' | 'CULTURAL';
  badgeText: string;
  imageUrl?: string;
}

export interface WebsiteFeatureItem {
  id: string;
  hi: string;
  en: string;
}

export type WebsiteButtonActionType =
  | 'admission'
  | 'result'
  | 'student_login'
  | 'teacher_login'
  | 'admin_login'
  | 'bus_driver'
  | 'about'
  | 'academics'
  | 'facilities'
  | 'notices'
  | 'verify'
  | 'contact'
  | 'custom_url';

export type WebsiteButtonColorStyle =
  | 'gold'
  | 'emerald'
  | 'crimson'
  | 'sapphire'
  | 'violet'
  | 'navy'
  | 'orange'
  | 'magenta';

export interface WebsiteActionButtonItem {
  id: string;
  labelHi: string;
  labelEn: string;
  colorStyle: WebsiteButtonColorStyle;
  action: WebsiteButtonActionType;
  customUrl?: string;
  enabled: boolean;
}

export interface WebsiteShowcaseCardItem {
  id: string;
  image?: string;
  imagePosition?: string;
  accentGradient: string;
  badgeHi: string;
  badgeEn: string;
  titleHi: string;
  titleEn: string;
  subHi: string;
  subEn: string;
  ctaHi: string;
  ctaEn: string;
  action: WebsiteButtonActionType;
  customUrl?: string;
  enabled: boolean;
}

export interface WebsiteServiceCardItem {
  id: string;
  titleHi: string;
  titleEn: string;
  descHi: string;
  descEn: string;
}

export type WebsiteMelodyStyle =
  | 'ROYAL_WELCOME'
  | 'SOFT_CHIME'
  | 'MORNING_PRAYER'
  | 'FESTIVE_SHEHNAI'
  | 'CLASSICAL_PIANO'
  | 'CUSTOM_AUDIO';

export type WebsiteSfxStyle =
  | 'ROYAL_BELL'
  | 'CRYSTAL_POP'
  | 'WOOD_TAP'
  | 'DIGITAL_BEEP'
  | 'CUSTOM_SFX';

export type LiveWatchStyleId =
  | 'ROYAL_ANALOG'
  | 'LED_DIGITAL'
  | 'FLIP_DESK'
  | 'GLASS_MODERN'
  | 'HERITAGE_GOLD'
  | 'MINIMAL_COMPACT';

export interface WebsiteNavLabels {
  aboutHi: string;
  aboutEn: string;
  noticesHi: string;
  noticesEn: string;
  academicsHi: string;
  academicsEn: string;
  loginHi: string;
  loginEn: string;
  facilitiesHi: string;
  facilitiesEn: string;
  contactHi: string;
  contactEn: string;
}

export interface WebsiteCmsConfig {
  websiteTheme: WebsiteThemeId;
  erpSystemTheme: ErpSystemThemeId;
  admissionOpenEnabled: boolean;
  admissionSessionLabel: string;
  topBannerTextHi: string;
  topBannerTextEn: string;
  marqueeTickerHi: string;
  marqueeTickerEn: string;
  headerTitleHi: string;
  headerTitleEn: string;
  headerAddressHi: string;
  headerAddressEn: string;
  heroBadgeHi: string;
  heroBadgeEn: string;
  heroTitleHi: string;
  heroTitleHighlightHi: string;
  heroTitleEn: string;
  heroTitleHighlightEn: string;
  heroSubtitleHi: string;
  heroSubtitleEn: string;
  schoolTimingText: string;
  recognizedClassesText: string;
  aboutBadgeHi: string;
  aboutBadgeEn: string;
  aboutTitleHi: string;
  aboutTitleEn: string;
  aboutDescriptionHi: string;
  aboutDescriptionEn: string;
  principalMessageHi: string;
  principalMessageEn: string;
  features: WebsiteFeatureItem[];
  academicSectionTitleHi: string;
  academicSectionTitleEn: string;
  academicWings: WebsiteWingItem[];
  transportTitleHi: string;
  transportTitleEn: string;
  transportDescHi: string;
  transportDescEn: string;
  achievementsTitleHi: string;
  achievementsTitleEn: string;
  achievements: WebsiteAchievementItem[];
  admissionFormTitleHi: string;
  admissionFormTitleEn: string;
  admissionFormDescHi: string;
  admissionFormDescEn: string;
  whatsappInquiryPhone: string;
  officeTimingsText: string;
  footerCopyrightHi: string;
  footerCopyrightEn: string;
  showNoticeBoard: boolean;
  showAboutSection: boolean;
  showAcademicWings: boolean;
  showTransportStrip: boolean;
  showAchievementsSection: boolean;
  showAdmissionForm: boolean;
  // Extended full-website CMS controls (optional for backward compatibility)
  royalMottoHi?: string;
  royalMottoEn?: string;
  leftEmblemLabelHi?: string;
  leftEmblemLabelEn?: string;
  rightEmblemTopText?: string;
  rightEmblemLabelHi?: string;
  rightEmblemLabelEn?: string;
  marqueeBadgeHi?: string;
  marqueeBadgeEn?: string;
  showcaseTitleHi?: string;
  showcaseTitleEn?: string;
  showcaseSubtitleHi?: string;
  showcaseSubtitleEn?: string;
  showRoyalHeader?: boolean;
  showMarqueeTicker?: boolean;
  showShowcaseCarousel?: boolean;
  showHeroSection?: boolean;
  showVerificationSection?: boolean;
  showFloatingQuickDock?: boolean;
  enableSoundControls?: boolean;
  defaultClickSounds?: boolean;
  defaultMelodyStyle?: WebsiteMelodyStyle;
  defaultSfxStyle?: WebsiteSfxStyle;
  soundVolume?: number;
  customMusicDataUrl?: string;
  customMusicUrl?: string;
  customMusicName?: string;
  customSfxDataUrl?: string;
  customSfxUrl?: string;
  customSfxName?: string;
  showWebsiteClock?: boolean;
  showErpClock?: boolean;
  websiteClockStyle?: LiveWatchStyleId;
  erpClockStyle?: LiveWatchStyleId;
  clockUse24Hour?: boolean;
  clockShowSeconds?: boolean;
  royalActionButtons?: WebsiteActionButtonItem[];
  navLabels?: WebsiteNavLabels;
  showcaseCards?: WebsiteShowcaseCardItem[];
  portalPromptHi?: string;
  portalPromptEn?: string;
  studentPortalBtnTitleHi?: string;
  studentPortalBtnTitleEn?: string;
  studentPortalBtnSubHi?: string;
  studentPortalBtnSubEn?: string;
  teacherPortalBtnTitleHi?: string;
  teacherPortalBtnTitleEn?: string;
  teacherPortalBtnSubHi?: string;
  teacherPortalBtnSubEn?: string;
  adminPortalBtnTitleHi?: string;
  adminPortalBtnTitleEn?: string;
  adminPortalBtnSubHi?: string;
  adminPortalBtnSubEn?: string;
  metric2Value?: string;
  metric2LabelHi?: string;
  metric2LabelEn?: string;
  metric3LabelHi?: string;
  metric3LabelEn?: string;
  crestTagline?: string;
  boardMediumText?: string;
  noticeBoardTitleHi?: string;
  noticeBoardTitleEn?: string;
  noticeBoardSubHi?: string;
  noticeBoardSubEn?: string;
  parentServicesBadgeHi?: string;
  parentServicesBadgeEn?: string;
  parentServicesTitleHi?: string;
  parentServicesTitleEn?: string;
  parentServicesDescHi?: string;
  parentServicesDescEn?: string;
  parentServices?: WebsiteServiceCardItem[];
  verifySectionBadgeHi?: string;
  verifySectionBadgeEn?: string;
  verifySectionTitleHi?: string;
  verifySectionTitleEn?: string;
  contactSectionTitleHi?: string;
  contactSectionTitleEn?: string;
  contactEmailOverride?: string;
  socialPromotion?: SocialPromotionConfig;
  updatedAt?: string;
}

export interface SocialAdCampaign {
  id: string;
  name: string;
  platform: 'FACEBOOK' | 'INSTAGRAM' | 'BOTH_META';
  objective: 'ADMISSIONS' | 'BRAND_AWARENESS' | 'BUS_FACILITY' | 'RESULT_PRIDE' | 'SCHOLARSHIP';
  dailyBudgetInr: number;
  totalSpentInr: number;
  startDate: string;
  endDate: string;
  targetRadiusKm: number;
  targetAreas: string;
  utmCampaignSlug: string;
  status: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  notes?: string;
  createdAt: string;
}

export interface SocialPromotionConfig {
  metaPixelId?: string;
  facebookPageUrl?: string;
  instagramHandle?: string;
  youtubeChannelUrl?: string;
  websiteDomainUrl?: string;
  defaultOfferBadgeHi?: string;
  defaultOfferBadgeEn?: string;
  campaigns?: SocialAdCampaign[];
  updatedAt?: string;
}

export interface CoreDirectoryPayload {
  settings: SchoolSettings;
  sessions: AcademicSession[];
  classes: SchoolClass[];
  sections: SchoolSection[];
  subjects: SubjectItem[];
  teachers: Teacher[];
  notices: Notice[];
  homework: HomeworkItem[];
  transportRoutes: TransportRoute[];
  routeFeeGroups: RouteFeeGroup[];
  customTemplateConfigs: Record<string, unknown>;
  websiteConfig?: WebsiteCmsConfig;
}

export interface StudentDocumentChecklist {
  birthCertificate?: boolean;
  aadharCard?: boolean;
  samagraId?: boolean;
  transferCertificate?: boolean;
  marksheet?: boolean;
  passportPhoto?: boolean;
  bankPassbook?: boolean;
  casteCertificate?: boolean;
}

export interface Student {
  id: string;
  admissionNo: string;
  rollNo: string;
  firstName: string;
  lastName: string;
  className: string;
  section: string;
  fatherName: string;
  motherName: string;
  guardianPhone: string;
  address: string;
  dob: string;
  gender: string;
  bloodGroup: string;
  qrCodeToken: string;
  isFeeConcession: boolean;
  concessionPercent: number;
  photoUrl: string;
  sssmId: string;
  familyId: string;
  aadharNo: string;
  caste: string;
  busRouteId: string;
  villageCategory?: string;
  bankAccountNo: string;
  ifscCode: string;
  admissionDate?: string;
  academicYear?: string;
  status?: 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE';
  previousSchool?: string;
  documentsSubmitted?: StudentDocumentChecklist;
  tcNo?: string;
  tcIssueDate?: string;
  tcReason?: string;
  /** UDISE+ SDMS Student Profile (GP / EP / FP) optional fields */
  penNumber?: string;
  apaarId?: string;
  religion?: string;
  minorityGroup?: string;
  motherTongue?: string;
  mediumOfInstruction?: string;
  isBpl?: boolean;
  isCwsn?: boolean;
  cwsnType?: string;
  isRteStudent?: boolean;
  previousYearStatus?: 'PROMOTED' | 'NEW_ADMISSION' | 'REPEATER' | 'NOT_STUDIED';
  previousYearAttendanceDays?: number;
  previousYearPercent?: number;
  udiseVerified?: boolean;
}

export type AdmissionRequestStatus =
  | 'NEW'
  | 'FOLLOW_UP'
  | 'TEST_SCHEDULED'
  | 'APPROVED'
  | 'ADMITTED'
  | 'REJECTED';

export interface AdmissionRequest {
  id: string;
  requestNo: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  guardianPhone: string;
  whatsappPhone?: string;
  dob: string;
  gender: string;
  applyingClass: string;
  villageCategory: string;
  address: string;
  previousSchool?: string;
  previousPercentage?: string;
  aadharNo?: string;
  sssmId?: string;
  caste?: string;
  source: 'ONLINE_PORTAL' | 'WALK_IN' | 'WHATSAPP' | 'PHONE_CALL' | 'FACEBOOK_AD' | 'INSTAGRAM_AD';
  utmSource?: string;
  utmCampaign?: string;
  status: AdmissionRequestStatus;
  followUpDate?: string;
  notes?: string;
  submittedAt: string;
  admittedStudentId?: string;
}

export interface StudentsDataPayload {
  students: Student[];
  studentRouteMap: Record<string, string>;
  studentCustomFees: Record<string, number>;
  studentPreviousDues?: Record<string, number>;
  studentDiscounts?: Record<string, number>;
  admissionRequests?: AdmissionRequest[];
}

export interface SiblingFeeItem {
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  routeName?: string;
  tuitionAmount: number;
  transportAmount: number;
  previousDuesAmount: number;
  previousDuesSession?: string;
  otherAmount: number;
  discountAmount: number;
  /** Net Payable for this student before today's payment (after discount) */
  totalPayableBeforePayment?: number;
  /** Actual cash/online amount paid TODAY in this receipt */
  paidNowAmount?: number;
  /** Kept equal to paidNowAmount for backward compatibility */
  netAmount: number;
  balanceAfterPayment?: number;
}

export interface FeeRecord {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  receiptNo: string;
  amount: number;
  feeType: string;
  paymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
  paymentDate: string;
  academicYear: string;
  status: 'PAID' | 'PARTIAL' | 'PENDING';
  remarks: string;
  collectedBy: string;
  // Advanced itemized breakdown fields
  tuitionAmount?: number;
  transportAmount?: number;
  previousDuesAmount?: number;
  previousDuesSession?: string;
  otherAmount?: number;
  otherLabel?: string;
  discountAmount?: number;
  grossAmount?: number;
  balanceAfterPayment?: number;
  routeName?: string;
  installmentLabel?: string;
  isSiblingCombined?: boolean;
  siblingGroupId?: string;
  siblingItems?: SiblingFeeItem[];
}

export interface FeeStructure {
  id: string;
  className: string;
  academicYear: string;
  tuitionFee: number;
  admissionFee: number;
  examFee: number;
  annualFee: number;
  computerFee?: number;
  sportsFee?: number;
  totalAnnualFee: number;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  paymentMode: string;
  paidTo: string;
  remarks?: string;
  recordedBy?: string;
}

export interface SalaryInstallment {
  id: string;
  amount: number;
  paymentDate: string;
  paymentMode: string;
  utrNumber?: string;
  description?: string;
}

export interface SalaryRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  month: string;
  year: string;
  basicSalary: number;
  deductions: number;
  bonus: number;
  netPaid: number;
  paymentDate: string;
  paymentMode: string;
  voucherNo: string;
  status: 'PAID' | 'PENDING';
  utrNumber?: string;
  payoutTargetMasked?: string;
  payoutVerificationAtPayment?: PayoutVerificationStatus;
  /** Per-day & monthly attendance breakdown fields */
  daysInMonth?: number;
  perDaySalary?: number;
  presentDays?: number;
  absentDays?: number;
  halfDays?: number;
  leaveDays?: number;
  effectiveAbsentDays?: number;
  absentDeduction?: number;
  extraDeduction?: number;
  bonusReason?: string;
  deductionReason?: string;
  /** Net salary earned / payable on this slip before comparing against actual amount paid (netPaid) */
  payableAmount?: number;
  /** Previous cumulative due (+) or advance (-) adjusted into this slip */
  previousBalanceAdjusted?: number;
  /** Remaining unpaid balance on this slip when paid < payable */
  dueBalance?: number;
  /** Excess advance paid on this slip when paid > payable */
  advanceBalance?: number;
  /** Detailed description of when, where, how and by whom the payment was made */
  paymentDescription?: string;
  /** Multiple part-payment installments recorded within the same month's salary slip */
  installments?: SalaryInstallment[];
}

export interface SchoolIncomeRecord {
  id: string;
  voucherNo: string;
  date: string; // YYYY-MM-DD
  category: string;
  title: string;
  payerName: string;
  amount: number;
  paymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
  remarks?: string;
  academicYear?: string;
  recordedBy?: string;
}

export type OnlinePaymentAppOption =
  | 'PhonePe'
  | 'Google Pay'
  | 'Paytm'
  | 'BHIM / Bank UPI'
  | 'Bank Transfer (NEFT/IMPS)';

export interface OnlinePaymentSiblingAllocation {
  studentId: string;
  admissionNo: string;
  studentName: string;
  className: string;
  amount: number;
  balanceBefore?: number;
}

export interface OnlineFeePaymentRequest {
  id: string;
  requestNo: string;
  studentId: string;
  admissionNo: string;
  studentName: string;
  fatherName?: string;
  className: string;
  academicYear: string;
  amount: number;
  paymentApp: OnlinePaymentAppOption;
  utrNumber: string;
  paidDate: string;
  submittedAt: string;
  payerPhone?: string;
  feeMonthsNote?: string;
  screenshotDataUri?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  generatedReceiptNo?: string;
  generatedFeeRecordId?: string;
  /** Combined Family / Siblings Online Payment (1 UPI Transaction split across multiple siblings) */
  isSiblingCombined?: boolean;
  familyId?: string;
  siblingAllocations?: OnlinePaymentSiblingAllocation[];
  generatedFeeRecordIds?: string[];
}

export interface FinanceDataPayload {
  feeRecords: FeeRecord[];
  feeStructures: FeeStructure[];
  expenses: ExpenseRecord[];
  salaries: SalaryRecord[];
  incomeRecords?: SchoolIncomeRecord[];
  cashbookExtras?: CashbookExtrasState;
  onlinePaymentRequests?: OnlineFeePaymentRequest[];
}

export interface Exam {
  id: string;
  name: string;
  academicYear: string;
  className: string;
  startDate: string;
  endDate: string;
  examType?: 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL' | 'UNIT_TEST' | 'PRE_BOARD';
  shiftTime?: string;
  roomNo?: string;
  passingPercent?: number;
  status?: 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'RESULT_PUBLISHED';
}

export interface ExamScheduleItem {
  id: string;
  examId: string;
  className: string;
  subject: string;
  SubjectCode?: string;
  examDate: string; // YYYY-MM-DD
  dayName: string;
  shift: 'MORNING' | 'AFTERNOON';
  startTime: string; // e.g. 09:00 AM
  endTime: string;   // e.g. 12:00 PM
  roomNo: string;
  invigilatorName: string;
  maxTheoryMarks: number;
  maxPracticalMarks: number;
  passingMarks: number;
  syllabusNotes?: string;
}

export interface ExamAttendanceRecord {
  id: string;
  examId: string;
  scheduleId?: string;
  className: string;
  section: string;
  subject: string;
  examDate: string;
  studentId: string;
  status: 'PRESENT' | 'ABSENT' | 'LEAVE' | 'UFM';
  answerSheetNo?: string;
  seatNo?: string;
  remarks?: string;
  invigilatorName?: string;
}

export interface ExamMark {
  id: string;
  examId: string;
  studentId: string;
  className: string;
  subject: string;
  maxMarks: number;
  obtainedMarks: number;
  theoryMarks?: number;
  practicalMarks?: number;
  maxTheoryMarks?: number;
  maxPracticalMarks?: number;
  isAbsent?: boolean;
  grade?: string;
  remarks?: string;
}

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE' | 'LEAVE';

export interface StudentAttendanceRecord {
  id: string;
  studentId: string;
  className: string;
  section: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  markedAt?: string;
  markedBy?: string;
  method?: 'REGISTER' | 'QR';
}

export interface TeacherAttendanceRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  reason?: string;
}

export interface CombinedClassGroup {
  id: string;
  label: string;
  classes: string[];
  section?: string;
  roomNo?: string;
}

export interface TimetableEntry {
  id: string;
  className: string;
  section: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  periodNo: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherName: string;
  teacherId?: string;
  assignmentId?: string;
  combinedGroupId?: string;
  combinedGroupLabel?: string;
  combinedClasses?: string[];
  combinedBatchId?: string;
}

export interface LeaveRequest {
  id: string;
  applicantType: 'STUDENT' | 'TEACHER';
  applicantId: string;
  applicantName: string;
  applicantPhone?: string;
  classOrRole: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string;
  createdAt: string;
}

export interface LibraryBook {
  id: string;
  accessionNo: string;
  title: string;
  author: string;
  category: string;
  totalCopies: number;
  availableCopies: number;
}

export interface LibraryIssue {
  id: string;
  bookId: string;
  bookTitle: string;
  borrowerType: 'STUDENT' | 'TEACHER';
  borrowerId: string;
  borrowerName: string;
  issueDate: string;
  dueDate: string;
  returnDate?: string;
  status: 'ISSUED' | 'RETURNED';
}

export type HolidayCategory = 'NATIONAL' | 'FESTIVAL' | 'VACATION' | 'LOCAL_ORDER';

export interface SchoolHoliday {
  id: string;
  title: string;
  titleHi?: string;
  fromDate: string; // YYYY-MM-DD
  toDate: string;   // YYYY-MM-DD (same as fromDate for single-day holiday)
  category: HolidayCategory;
  description?: string;
  academicYear?: string;
}

export interface SyllabusItem {
  id: string;
  academicYear: string;
  className: string;
  subject: string;
  term: 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL';
  chapterNo: string;
  chapterTitle: string;
  teacherName: string;
  targetDate: string;
  completionPercent: number; // 0, 25, 50, 75, 100
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'REVISION_DONE';
  remarks?: string;
}

export interface PtmEventItem {
  id: string;
  academicYear: string;
  title: string;
  titleHi?: string;
  eventType: 'PTM' | 'EXAM_ORIENTATION' | 'ANNUAL_FUNCTION' | 'SPORTS_DAY' | 'SCIENCE_FAIR' | 'STAFF_MEETING';
  date: string;
  timeSlot: string;
  targetClasses: string; // e.g. 'ALL' or 'Class 1 to Class 8'
  venue: string;
  agenda: string;
  status: 'UPCOMING' | 'COMPLETED';
}

export interface VisitorGatePassItem {
  id: string;
  passNo: string;
  passType: 'STUDENT_EARLY_LEAVE' | 'PARENT_VISITOR' | 'OFFICIAL_INSPECTION' | 'VENDOR_GUEST';
  date: string;
  inTime: string;
  outTime?: string;
  personName: string;
  phone: string;
  studentName?: string;
  className?: string;
  relationOrDesignation: string;
  purpose: string;
  approvedBy: string;
  status: 'ACTIVE_INSIDE' | 'CHECKED_OUT' | 'GATE_PASS_ISSUED';
}

export interface InventoryAssetItem {
  id: string;
  itemCode: string;
  itemName: string;
  category: 'FURNITURE' | 'COMPUTER_IT' | 'LAB_EQUIPMENT' | 'SPORTS' | 'STATIONERY' | 'ELECTRICAL';
  quantity: number;
  unit: string;
  roomOrLocation: string;
  condition: 'GOOD' | 'NEEDS_REPAIR' | 'LOW_STOCK' | 'DAMAGED';
  unitPrice?: number;
  lastUpdated: string;
  remarks?: string;
}

export type SchoolBellTone =
  | 'ELECTRIC_SCHOOL_BELL'
  | 'BRASS_HAND_BELL'
  | 'DIGITAL_CHIME'
  | 'LONG_DISMISSAL_BELL'
  | 'EMERGENCY_SIREN';

export type SchoolBellType =
  | 'ASSEMBLY'
  | 'PERIOD'
  | 'RECESS'
  | 'WARNING'
  | 'DISMISSAL'
  | 'EXAM'
  | 'CUSTOM';

export type SchoolBellPresetId =
  | 'REGULAR'
  | 'SUMMER_MORNING'
  | 'HALF_DAY_SATURDAY'
  | 'EXAM_DAY';

export interface SchoolBellSlot {
  id: string;
  time: string; // HH:MM (24-hour format)
  labelHi: string;
  labelEn: string;
  type: SchoolBellType;
  tone: SchoolBellTone;
  ringCount: number; // 1..5 (for LONG_DISMISSAL_BELL controls extended ring cycles)
  durationSec?: number;
  voiceAnnouncement?: string;
  enabled: boolean;
}

export interface SchoolBellConfig {
  autoEnabled: boolean;
  volume: number; // 0 to 100
  voiceEnabled: boolean;
  skipSundays: boolean;
  skipHolidays: boolean;
  activePreset: SchoolBellPresetId;
  slots: SchoolBellSlot[];
  lastUpdated?: string;
}

export interface OnlineResultConfig {
  isPortalEnabled: boolean;
  /** When true (default), ONLY students explicitly allowed by Admin in allowStudentIds can view results on Online Result Portal */
  strictAdminAllowOnly?: boolean;
  /** When true, allowed students can also view Result & Marksheet inside Student Portal (default false: directed to Online Result Portal) */
  allowStudentPortalResult?: boolean;
  /** Per-student Admin allow-list for viewing Result & Marksheet inside Student Portal */
  studentPortalAllowIds?: string[];
  requireFeesClear: boolean;
  requireIdentityCheck: boolean;
  publishedExamIds: string[];
  allowStudentIds: string[];
  blockStudentIds: string[];
  studentRemarks?: Record<string, string>;
  portalHeadingHi?: string;
  portalHeadingEn?: string;
  releaseDateLabel?: string;
  scheduledReleaseAt?: string;
  showCountdown?: boolean;
  showStatsRibbon?: boolean;
  showToppersPreview?: boolean;
  showGradingScale?: boolean;
  showFaqHelp?: boolean;
  tickerTextHi?: string;
  tickerTextEn?: string;
  helplineHours?: string;
  customNoticeHi?: string;
  customNoticeEn?: string;
  updatedAt?: string;
}

export interface AcademicOpsPayload {
  exams: Exam[];
  examSchedules?: ExamScheduleItem[];
  examAttendance?: ExamAttendanceRecord[];
  examMarks: ExamMark[];
  studentAttendance: StudentAttendanceRecord[];
  teacherAttendance: TeacherAttendanceRecord[];
  timetableEntries: TimetableEntry[];
  combinedClassGroups?: CombinedClassGroup[];
  leaveRequests: LeaveRequest[];
  libraryBooks: LibraryBook[];
  libraryIssues: LibraryIssue[];
  holidays?: SchoolHoliday[];
  syllabusItems?: SyllabusItem[];
  ptmEvents?: PtmEventItem[];
  visitorGatePasses?: VisitorGatePassItem[];
  inventoryAssets?: InventoryAssetItem[];
  bellConfig?: SchoolBellConfig;
  onlineResultConfig?: OnlineResultConfig;
}

export interface RoleDefinition {
  role: UserRole;
  label: string;
  description: string;
}

export interface CredentialRecord {
  id: string;
  entityType: 'TEACHER' | 'STUDENT';
  entityId: string;
  name: string;
  username: string;
  password: string;
  roleOrClass: string;
  isActive: boolean;
  updatedAt: string;
}

export const DEFAULT_PORTAL_PASSWORD = 'Mmps@123';

export interface PortalSelfServicePermissions {
  allowStudentPasswordChange: boolean;
  allowStudentProfileEdit: boolean;
  allowTeacherPasswordChange: boolean;
  allowTeacherProfileEdit: boolean;
}

export const DEFAULT_PORTAL_PERMISSIONS: PortalSelfServicePermissions = {
  allowStudentPasswordChange: false,
  allowStudentProfileEdit: false,
  allowTeacherPasswordChange: false,
  allowTeacherProfileEdit: false,
};

export interface AccessControlPayload {
  roles: RoleDefinition[];
  permissions: Record<string, string[]>;
  credentials: CredentialRecord[];
  portalPermissions?: PortalSelfServicePermissions;
  superAdminConfigured: boolean;
  updatedAt: string;
}

export interface MediaDoc {
  schoolId: string;
  mediaId: string;
  entityType: 'STUDENT' | 'TEACHER' | 'SCHOOL_LOGO' | 'HOMEWORK_FILE';
  entityKey: string;
  dataUri: string;
  memberUids?: string[];
  updatedByUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorizedEmailDoc {
  id: string;
  email: string;
  displayName?: string;
  role: UserRole;
  isActive: boolean;
  addedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MemberDoc {
  userId: string;
  schoolId: string;
  email: string;
  displayName: string;
  role: UserRole;
  authEmailKey: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  loginId?: string;
  entityType?: 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT' | 'STAFF';
  entityId?: string;
  photoUrl?: string;
  roleOrClass?: string;
}

export type DocumentBorderStyle =
  | 'ROYAL_DOUBLE'
  | 'GOLD_ORNAMENTAL'
  | 'MODERN_EXECUTIVE'
  | 'TRICOLOR_ACADEMIC'
  | 'MINIMAL_LETTERHEAD'
  | 'VINTAGE_SCROLL'
  | 'HERITAGE_FILIGREE'
  | 'NONE';

export type DocumentHeaderLayout =
  | 'CENTERED'
  | 'LEFT_LOGO'
  | 'DUAL_EMBLEM'
  | 'COMPACT'
  | 'ROYAL_BANNER_TEXT';

export type DocumentWatermarkMode = 'NONE' | 'LOGO' | 'TEXT' | 'BOTH' | 'TILED_TEXT';

export type DocumentColorTheme =
  | 'MMPS_ROYAL'
  | 'CLASSIC_BW'
  | 'GOLD_NAVY'
  | 'EMERALD_GOLD'
  | 'MAROON_HERITAGE'
  | 'VIOLET_IMPERIAL'
  | 'TEAL_ACADEMIC'
  | 'SAFFRON_PATRIOTIC';

export type DocumentPaperSize = 'A4_PORTRAIT' | 'A4_LANDSCAPE' | 'A5_PORTRAIT' | 'LEGAL_PORTRAIT';

export type DocumentFontStyle =
  | 'SERIF_FORMAL'
  | 'SANS_MODERN'
  | 'ROYAL_CALLIGRAPHY'
  | 'EXECUTIVE_BOOK'
  | 'MONO_LEDGER'
  | 'HINDI_DEVANAGARI_BOLD';

export type DocumentTableStyle =
  | 'ROYAL_GRID'
  | 'STRIPED_LEDGER'
  | 'MINIMAL_CLEAN'
  | 'BOLD_BOX';

export type DocumentLogoBannerMode =
  | 'CREST_AND_BANNER'
  | 'BANNER_ONLY'
  | 'CREST_AND_TEXT'
  | 'DUAL_CREST_TEXT';

export type DocumentIdCardDesign =
  | 'ROYAL_CREST'
  | 'MODERN_GRADIENT'
  | 'TRICOLOR_RIBBON'
  | 'CLASSIC_MINIMAL';

export interface PrintStudioConfig {
  borderStyle: DocumentBorderStyle;
  headerLayout: DocumentHeaderLayout;
  showLogo: boolean;
  logoSize: 'SM' | 'MD' | 'LG';
  logoBannerMode?: DocumentLogoBannerMode;
  logoZoomPct?: number; // 50 to 160 (default 100)
  bannerZoomPct?: number; // 60 to 180 (default 115)
  bannerWidthPct?: number; // 50 to 100 (default 100)
  bannerFitMode?: BrandFitMode; // 'STRETCH' | 'CONTAIN' (default 'STRETCH')
  headerLogoOpacity?: number; // 0.20 to 1.00 (default 1.0)
  logoTransparentBlend?: boolean; // true = mix-blend-multiply so white background disappears
  watermarkMode: DocumentWatermarkMode;
  watermarkText: string;
  watermarkOpacity: number; // 0.02 to 0.35
  watermarkSizePx?: number; // 140 to 480 (default 320)
  colorTheme: DocumentColorTheme;
  paperSize: DocumentPaperSize;
  fontStyle: DocumentFontStyle;
  fontSizePct?: number; // 80 to 140 (default 100)
  contentZoomPct?: number; // 70 to 135 (default 100)
  lineHeightScale?: number; // 1.25 to 2.2 (default 1.6)
  pagePaddingPx?: number; // 12 to 48 (default 28)
  tableStyle?: DocumentTableStyle;
  tableCellPadding?: 'COMPACT' | 'NORMAL' | 'RELAXED';
  idCardDesign?: DocumentIdCardDesign;
  docLang: 'EN' | 'HI' | 'BILINGUAL';
  showQrVerify: boolean;
  showSchoolStamp: boolean;
  showStudentPhoto: boolean;
  showSignatures: boolean;
  leftSignLabel: string;
  centerSignLabel: string;
  rightSignLabel: string;
  fourthSignLabel?: string;
  signatureColumns?: 2 | 3 | 4;
  sealSizePx?: number; // 48 to 130
  signatureHeightPx?: number; // 28 to 80
  stampCustomTopText?: string;
  stampCustomBottomText?: string;
  footerTagline: string;
  // Pro Document & Print Customizer Extensions (100% backward compatible)
  schoolNameHi?: string;
  topBlessingLine?: string;
  showTopBlessingLine?: boolean;
  showTopMetaRow?: boolean;
  topMetaLeftText?: string;
  topMetaCenterText?: string;
  topMetaRightText?: string;
  showRefDateRibbon?: boolean;
  refNoLabel?: string;
  sessionLabel?: string;
  dateLabel?: string;
  headerTitleScalePct?: number; // 75 to 150
  titleBadgeStyle?: 'PILL' | 'RIBBON' | 'BOXED' | 'UNDERLINE' | 'GRADIENT_BANNER';
  useCustomColors?: boolean;
  customPrimaryColor?: string;
  customSecondaryColor?: string;
  customGoldColor?: string;
  customPaperBg?: string;
  headerGradientEnabled?: boolean;
  headerGradientFrom?: string;
  headerGradientTo?: string;
  headerTextColor?: string;
  borderThicknessPx?: number; // 1 to 8
  watermarkAngleDeg?: number; // -60 to 60
  marginTopPx?: number;
  marginBottomPx?: number;
  marginLeftPx?: number;
  marginRightPx?: number;
  qrSizePx?: number; // 38 to 88
  qrPosition?: 'FOOTER_LEFT' | 'HEADER_RIGHT' | 'BOTH';
  useUploadedBannerImage?: boolean;
}

export interface CustomDocumentTemplate {
  id: string;
  titleEn: string;
  titleHi: string;
  category: 'CERTIFICATE' | 'LETTER' | 'NOTICE' | 'STAFF' | 'CUSTOM';
  subject: string;
  body: string;
  updatedAt: string;
}

export interface IssuedDocumentLog {
  id: string;
  refNo: string;
  templateId: string;
  templateTitle: string;
  recipientType: 'STUDENT' | 'TEACHER' | 'GENERAL' | 'BULK_CLASS';
  recipientName: string;
  recipientMeta: string;
  phone?: string;
  issueDate: string;
  issuedBy: string;
  remarks?: string;
}

export interface SchoolTenantDoc {
  id: string;
  code: string;
  schoolName: string;
  tagLine?: string;
  address: string;
  district: string;
  state: string;
  pinCode?: string;
  phone: string;
  email?: string;
  uDiseCode?: string;
  affiliationBoard?: string;
  principalName: string;
  adminLoginId: string;
  adminPassword: string;
  isPrimary?: boolean;
  isActive: boolean;
  planName?: string;
  validUntil?: string;
  createdAt: string;
}

export type ProDocTarget = 'id_card' | 'report_card' | 'tc';

export type ProDocFontFamily =
  | 'SANS_MODERN'
  | 'SERIF_CLASSIC'
  | 'DEVANAGARI_HINDI'
  | 'FORMAL_TIMES'
  | 'GEOMETRIC_CLEAN'
  | 'ROYAL_BOOK';

export type ProDocBgMode = 'SOLID' | 'GRADIENT' | 'IMAGE';

export type ProDocPatternStyle =
  | 'NONE'
  | 'DOTS'
  | 'GRID'
  | 'DIAGONAL'
  | 'ROYAL_CORNERS'
  | 'GUILLOCHE';

export type ProDocBorderFrame =
  | 'DOUBLE_OFFICIAL'
  | 'ORNAMENTAL_GOLD'
  | 'MODERN_CLEAN'
  | 'BOLD_SOLID'
  | 'CLASSIC_LEDGER'
  | 'NONE';

export interface ProDocFieldRow {
  id: string;
  key: string;
  labelEn: string;
  labelHi: string;
  visible: boolean;
  customValue?: string;
  isCustom?: boolean;
}

export interface ProReportColumn {
  id: string;
  key: string;
  labelEn: string;
  labelHi: string;
  visible: boolean;
  align: 'left' | 'center' | 'right';
  widthPct?: number;
  isCustom?: boolean;
  customDefault?: string;
}

export interface ProDocSharedDesign {
  templateId: string;
  docLang: 'EN' | 'HI' | 'BILINGUAL';
  bgMode: ProDocBgMode;
  bgColor: string;
  bgGradientFrom: string;
  bgGradientTo: string;
  bgGradientAngle: number;
  bgImageUrl: string;
  bgImageOpacity: number;
  patternStyle: ProDocPatternStyle;
  patternOpacity: number;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  borderFrame: ProDocBorderFrame;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  pagePadding: number;
  headerLayout: 'BANNER_2COLOR' | 'LEFT_LOGO' | 'CENTER_LOGO' | 'DUAL_LOGO' | 'BANNER_STRIP';
  headerBgColor: string;
  headerTextColor: string;
  headerSubTextColor: string;
  schoolNameEn: string;
  schoolNameHi: string;
  subHeading: string;
  showSubHeading?: boolean;
  docTitleEn: string;
  docTitleHi: string;
  showLogo: boolean;
  logoSize: number;
  bannerHeightPx?: number;
  bannerTransparentBlend?: boolean;
  customLogoUrl: string;
  showWatermark: boolean;
  watermarkMode: 'LOGO' | 'TEXT' | 'BOTH';
  watermarkText: string;
  watermarkOpacity: number;
  watermarkSize: number;
  fontFamily: ProDocFontFamily;
  headingFontSize: number;
  titleFontSize: number;
  bodyFontSize: number;
  rowPaddingY: number;
  showQrCode: boolean;
  showSchoolStamp: boolean;
  leftSignLabel: string;
  centerSignLabel: string;
  rightSignLabel: string;
  customSignatureUrl: string;
  footerNote: string;
}

export interface IdCardStudioDesign extends ProDocSharedDesign {
  orientation: 'VERTICAL' | 'HORIZONTAL';
  cardWidthMm: number;
  cardHeightMm: number;
  photoShape: 'ROUNDED' | 'CIRCLE' | 'SQUARE';
  photoSizePx: number;
  photoBorderColor: string;
  detailColumns: 1 | 2;
  showBloodBadge: boolean;
  showBarcodeStrip: boolean;
  validUptoText: string;
  rows: ProDocFieldRow[];
}

export interface ReportCardStudioDesign extends ProDocSharedDesign {
  paperOrientation: 'PORTRAIT' | 'LANDSCAPE';
  tableHeaderBg: string;
  tableHeaderText: string;
  tableStripeBg: string;
  tableBorderColor: string;
  studentInfoColumns: 2 | 3;
  studentInfoRows: ProDocFieldRow[];
  columns: ProReportColumn[];
  showAttendanceSummary: boolean;
  showCoScholastic: boolean;
  showGradingScale: boolean;
  showRankAndDivision: boolean;
  showRemarksBox: boolean;
  showStudentPhoto: boolean;
  coScholasticRows: Array<{ id: string; label: string; grade: string; visible: boolean }>;
  // MP Government / RSKMP / MPBSE Official Format Metadata
  mpGovtMode?: boolean;
  showBoardHeaderLine?: boolean;
  showUdiseLine?: boolean;
  boardHeaderLine?: string;
  udiseCode?: string;
  recognitionNo?: string;
  districtBlock?: string;
  mediumLabel?: string;
  gradingSystem?: 'MP_RSKMP' | 'CBSE_9PT';
  promotedToClass?: string;
  photoWidthPx?: number;
  photoHeightPx?: number;
}

export interface TcStudioDesign extends ProDocSharedDesign {
  paperOrientation: 'PORTRAIT' | 'LANDSCAPE';
  layoutColumns: 1 | 2;
  showRowNumbers: boolean;
  tableBorderColor: string;
  tableStripeBg: string;
  showStudentPhoto: boolean;
  showDeclarationNote: boolean;
  declarationTextEn: string;
  declarationTextHi: string;
  rows: ProDocFieldRow[];
  // MP Government / Shiksha Portal Official TC Metadata
  mpGovtMode?: boolean;
  showBoardHeaderLine?: boolean;
  showUdiseLine?: boolean;
  boardHeaderLine?: string;
  udiseCode?: string;
  recognitionNo?: string;
  districtBlock?: string;
  mediumLabel?: string;
  bookNo?: string;
  showBeoCountersign?: boolean;
  photoWidthPx?: number;
  photoHeightPx?: number;
}

export interface ProDocumentStudioPreset {
  id: string;
  name: string;
  target: ProDocTarget;
  savedAt: string;
  design: IdCardStudioDesign | ReportCardStudioDesign | TcStudioDesign;
}

export interface ProDocumentStudioStore {
  idCard: IdCardStudioDesign;
  reportCard: ReportCardStudioDesign;
  tc: TcStudioDesign;
  savedPresets: ProDocumentStudioPreset[];
}

export type ActiveTab =
  | 'dashboard'
  | 'smart_hub'
  | 'students'
  | 'attendance'
  | 'finance'
  | 'accounts'
  | 'exams'
  | 'faculty'
  | 'academics'
  | 'operations'
  | 'documents'
  | 'udise_plus'
  | 'mp_registers'
  | 'reports'
  | 'website'
  | 'promotion'
  | 'schools'
  | 'settings'
  | 'admin';

export type ToggleColorTheme = 'VIBRANT_SPECTRUM' | 'ROYAL_INDIGO' | 'EMERALD_MINT' | 'SUNSET_GOLD';

export interface ErpMasterSettings {
  version: 1;
  updatedAt?: string;

  /** Visual & Interface Controls (live wired to Layout) */
  ui: {
    toggleStyle: ToggleColorTheme;
    density: 'COMPACT' | 'COMFORTABLE' | 'SPACIOUS';
    colorfulTabHeaders: boolean;
    showHeaderThemePicker: boolean;
    showHeaderLanguageToggle: boolean;
    showHeaderViewModeToggle: boolean;
    showHeaderBackupButton: boolean;
    showInstantSaveBanner: boolean;
    defaultLanguage: 'hi' | 'en';
    hiddenSidebarModules: ActiveTab[];
    customModuleLabelsEn: Partial<Record<ActiveTab, string>>;
    customModuleLabelsHi: Partial<Record<ActiveTab, string>>;
    primaryAccentHex: string;
    fontScalePct: number;
    dashboardWelcomeHi: string;
    dashboardWelcomeEn: string;
    headerTickerText: string;
    showHeaderTicker: boolean;
  };

  /** Complete Document Controls: Tabs, Buttons, Banners, Headings, Columns/Rows & Signatures */
  documents: {
    // Document Studio Inner Tabs visibility
    tabs: {
      proIdCard: boolean;
      proReportCard: boolean;
      proTc: boolean;
      certificatesStudio: boolean;
      bulkGenerator: boolean;
      bulkWhatsAppSend: boolean;
      customTemplates: boolean;
      issuedRegister: boolean;
    };
    // Document Action Buttons visibility & custom labels
    buttons: {
      showPrintButton: boolean;
      showPdfDownloadButton: boolean;
      showJpegExportButton: boolean;
      showWhatsAppSendButton: boolean;
      showBulkPrintButton: boolean;
      showCopyVerifyLinkButton: boolean;
      showSavePresetButton: boolean;
      printLabelHi: string;
      printLabelEn: string;
      pdfLabelHi: string;
      pdfLabelEn: string;
      whatsappLabelHi: string;
      whatsappLabelEn: string;
    };
    // Universal Banner & Heading Rules
    banner: {
      topBlessingLine: string;
      showTopBlessingLine: boolean;
      showUdiseInHeader: boolean;
      showAffiliationInHeader: boolean;
      showPhoneEmailInHeader: boolean;
      bannerGradientFrom: string;
      bannerGradientTo: string;
      bannerTextColor: string;
      docRefPrefix: string;
      receiptPrefix: string;
      tcBookPrefix: string;
      autoApplyPrincipalSeal: boolean;
      autoApplyPrincipalSignature: boolean;
      customFooterNoteHi: string;
      customFooterNoteEn: string;
    };
  };

  /** Students, Admission & UDISE+ Rules */
  students: {
    autoGenerateAdmissionNo: boolean;
    admissionNoPrefix: string;
    nextAdmissionSerial: number;
    defaultClass: string;
    defaultSection: string;
    rollNoFormat: 'NUMERIC_2DIGIT' | 'NUMERIC_SIMPLE' | 'CLASS_PREFIX';
    admissionRulesHi: string;
    admissionRulesEn: string;
    udiseSchoolCategory: string;
    udiseManagementType: string;
    udiseMedium: string;
    requireAadharOnAdmission: boolean;
    requireSamagraOnAdmission: boolean;
    requirePhotoOnAdmission: boolean;
    requireMotherName: boolean;
    autoMatchSiblingsByPhone: boolean;
    protectClass678AdmNoOnUdisePull: boolean;
    skipMaskedUdiseFields: boolean;
    allowDuplicateRollWarning: boolean;
  };

  /** Finance, Fees & Receipt Rules */
  finance: {
    enableLateFeeFine: boolean;
    lateFeePerDay: number;
    lateFeeGraceDayOfMonth: number;
    enableAutoSiblingDiscount: boolean;
    siblingDiscountPercent: number;
    allowPartialFeePayment: boolean;
    defaultPaymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
    autoOpenReceiptAfterCollection: boolean;
    printDualReceiptCopy: boolean;
    receiptCopiesPerA4: 1 | 2 | 3;
    receiptTitleHi: string;
    receiptTitleEn: string;
    receiptFooterNoteHi: string;
    receiptFooterNoteEn: string;
    cashierSignLabel: string;
    showPreviousDuesOnReceipt: boolean;
    showTransportSeparatelyOnReceipt: boolean;
    showUpiQrOnDemandBill: boolean;
    schoolUpiId: string;
    schoolUpiMerchantName: string;
    bankName: string;
    bankAccountNo: string;
    bankIfsc: string;
    bankHolderName: string;
  };

  /** Attendance & Smart Bell Controls */
  attendance: {
    schoolStartTime: string;
    lateCutoffTime: string;
    halfDayCutoffTime: string;
    autoMarkSundayHoliday: boolean;
    allowBackdatedEdit: boolean;
    backdateLimitDays: number;
    lowAttendanceAlertPercent: number;
    qrScannerBeepSound: boolean;
    autoWhatsAppAbsentAlert: boolean;
    absentAlertTemplateHi: string;
    absentAlertTemplateEn: string;
  };

  /** Exams, Grading & Marksheet Rules */
  exams: {
    defaultGradingSystem: 'MP_RSKMP' | 'CBSE_9PT';
    passingPercentage: number;
    autoCalculateClassRank: boolean;
    showDivisionOnReportCard: boolean;
    showSamagraIdOnReportCard: boolean;
    showPenNumberOnReportCard: boolean;
    showAttendanceDaysOnReportCard: boolean;
    lockMarksAfterPublish: boolean;
    gradeScale: Array<{ grade: string; minPct: number; maxPct: number; remark: string }>;
    reportCardPromotionRuleHi: string;
    reportCardPromotionRuleEn: string;
    defaultCoScholasticAreas: string[];
  };

  /** Portals, Roles & Security */
  security: {
    defaultPortalPassword: string;
    portalWelcomeNoteHi: string;
    portalWelcomeNoteEn: string;
    defaultShowSalaryInTeacherPortal: boolean;
    lockPreviousSessionEdits: boolean;
    requireConfirmBeforeDelete: boolean;
    enableAuditTrailLog: boolean;
    autoBackupReminderDays: number;
  };

  /** Editable WhatsApp Message Templates */
  whatsappTemplates: {
    feeReminderHi: string;
    resultAlertHi: string;
    admissionWelcomeHi: string;
    holidayNoticeHi: string;
  };
}



