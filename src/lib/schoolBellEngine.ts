import {
  SchoolBellConfig,
  SchoolBellPresetId,
  SchoolBellSlot,
  SchoolBellTone,
  SchoolBellType,
  SchoolHoliday,
} from '../types/erp';
import { isSundayOrHoliday } from './academicAutoGenerators';
import { formatTime12h } from './teacherAssignmentUtils';

export const BELL_RING_EVENT_NAME = 'erp:school-bell-ringing';

export interface ActiveBellRingDetail {
  id: string;
  titleHi: string;
  titleEn: string;
  type: SchoolBellType;
  tone: SchoolBellTone;
  timeLabel: string;
  source: 'AUTO' | 'MANUAL' | 'TEST';
  ringing: boolean;
}

export const BELL_TONE_LABELS: Record<
  SchoolBellTone,
  { hi: string; en: string; desc: string }
> = {
  ELECTRIC_SCHOOL_BELL: {
    hi: 'इलेक्ट्रिक स्कूल घंटी (क्लासिक)',
    en: 'Electric School Bell (Classic)',
    desc: 'Authentic Indian school metallic trill bell',
  },
  BRASS_HAND_BELL: {
    hi: 'पीतल की घंटी / गॉन्ग (Brass Gong)',
    en: 'Brass School Bell / Gong',
    desc: 'Warm resonant traditional brass bell strike',
  },
  DIGITAL_CHIME: {
    hi: 'स्मार्ट डिजिटल चाइम (Westminster)',
    en: 'Smart Digital Chime',
    desc: 'Pleasant 4-note melodic chime tone',
  },
  LONG_DISMISSAL_BELL: {
    hi: 'छुट्टी की लंबी घंटी (Long Dismissal)',
    en: 'Long Dismissal Bell (Chutti)',
    desc: 'Extended continuous dismissal bell cadence',
  },
  EMERGENCY_SIREN: {
    hi: 'आपातकालीन / विशेष सभा अलर्ट',
    en: 'Emergency / Urgent Assembly Bell',
    desc: 'Rapid high-attention alert bursts',
  },
};

export const BELL_TYPE_META: Record<
  SchoolBellType,
  { hi: string; en: string; badgeClass: string; icon: string }
> = {
  ASSEMBLY: {
    hi: 'प्रार्थना सभा',
    en: 'Assembly',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    icon: '🙏',
  },
  PERIOD: {
    hi: 'पीरियड घंटी',
    en: 'Period',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-300',
    icon: '🔔',
  },
  RECESS: {
    hi: 'मध्यांतर / लंच',
    en: 'Lunch / Recess',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    icon: '🍱',
  },
  WARNING: {
    hi: 'वार्निंग बेल',
    en: 'Warning Bell',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
    icon: '⏳',
  },
  DISMISSAL: {
    hi: 'विद्यालय छुट्टी',
    en: 'Dismissal (Chutti)',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    icon: '🏫',
  },
  EXAM: {
    hi: 'परीक्षा घंटी',
    en: 'Exam Bell',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
    icon: '📝',
  },
  CUSTOM: {
    hi: 'कस्टम अलार्म',
    en: 'Custom Bell',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    icon: '⏰',
  },
};

export const BELL_PRESET_META: Record<
  SchoolBellPresetId,
  { hi: string; en: string; timingHint: string }
> = {
  REGULAR: {
    hi: 'सामान्य विद्यालय समय',
    en: 'Regular School Day',
    timingHint: '08:30 AM – 02:30 PM (8 Periods + Lunch + Chutti)',
  },
  SUMMER_MORNING: {
    hi: 'ग्रीष्मकालीन / प्रातः पाली',
    en: 'Summer Morning Shift',
    timingHint: '07:30 AM – 12:45 PM (7 Periods + Lunch + Chutti)',
  },
  HALF_DAY_SATURDAY: {
    hi: 'शनिवार / हाफ-डे पाली',
    en: 'Saturday / Half-Day',
    timingHint: '08:30 AM – 12:30 PM (5 Periods + Chutti)',
  },
  EXAM_DAY: {
    hi: 'परीक्षा दिवस समय-सारणी',
    en: 'Examination Day Bell',
    timingHint: 'Entry, Paper Distribution, Start, Warning & Stop Writing',
  },
};

export function getPresetBellSlots(preset: SchoolBellPresetId): SchoolBellSlot[] {
  if (preset === 'SUMMER_MORNING') {
    return [
      {
        id: 'bell_sum_asm',
        time: '07:30',
        labelHi: 'प्रार्थना सभा (Morning Assembly)',
        labelEn: 'Morning Prayer & Assembly',
        type: 'ASSEMBLY',
        tone: 'BRASS_HAND_BELL',
        ringCount: 2,
        voiceAnnouncement:
          'कृपया ध्यान दें। प्रार्थना सभा का समय हो गया है। सभी विद्यार्थी मैदान में पंक्तिबद्ध हों।',
        enabled: true,
      },
      {
        id: 'bell_sum_p1',
        time: '07:50',
        labelHi: 'पीरियड 1 प्रारंभ',
        labelEn: 'Period 1 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 1,
        voiceAnnouncement: 'पहला पीरियड प्रारंभ हो गया है। Period 1 has started.',
        enabled: true,
      },
      {
        id: 'bell_sum_p2',
        time: '08:30',
        labelHi: 'पीरियड 2 प्रारंभ',
        labelEn: 'Period 2 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 2,
        voiceAnnouncement: 'दूसरा पीरियड प्रारंभ हो गया है। Period 2 has started.',
        enabled: true,
      },
      {
        id: 'bell_sum_p3',
        time: '09:10',
        labelHi: 'पीरियड 3 प्रारंभ',
        labelEn: 'Period 3 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 3,
        voiceAnnouncement: 'तीसरा पीरियड प्रारंभ हो गया है। Period 3 has started.',
        enabled: true,
      },
      {
        id: 'bell_sum_p4',
        time: '09:50',
        labelHi: 'पीरियड 4 प्रारंभ',
        labelEn: 'Period 4 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 4,
        voiceAnnouncement: 'चौथा पीरियड प्रारंभ हो गया है। Period 4 has started.',
        enabled: true,
      },
      {
        id: 'bell_sum_recess',
        time: '10:30',
        labelHi: 'मध्यांतर अवकाश (Lunch Break)',
        labelEn: 'Lunch / Recess Break',
        type: 'RECESS',
        tone: 'DIGITAL_CHIME',
        ringCount: 2,
        voiceAnnouncement:
          'कृपया ध्यान दें। मध्यांतर अवकाश प्रारंभ हो गया है। Lunch break has started.',
        enabled: true,
      },
      {
        id: 'bell_sum_p5',
        time: '10:55',
        labelHi: 'पीरियड 5 प्रारंभ (लंच समाप्त)',
        labelEn: 'Period 5 Starts (Recess Over)',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 2,
        voiceAnnouncement:
          'मध्यांतर समाप्त। पांचवा पीरियड प्रारंभ हो गया है। सभी विद्यार्थी कक्षा में लौटें।',
        enabled: true,
      },
      {
        id: 'bell_sum_p6',
        time: '11:30',
        labelHi: 'पीरियड 6 प्रारंभ',
        labelEn: 'Period 6 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 1,
        voiceAnnouncement: 'छठा पीरियड प्रारंभ हो गया है। Period 6 has started.',
        enabled: true,
      },
      {
        id: 'bell_sum_p7',
        time: '12:05',
        labelHi: 'पीरियड 7 प्रारंभ',
        labelEn: 'Period 7 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 1,
        voiceAnnouncement: 'सातवाँ पीरियड प्रारंभ हो गया है। Period 7 has started.',
        enabled: true,
      },
      {
        id: 'bell_sum_warn',
        time: '12:40',
        labelHi: 'छुट्टी से 5 मिनट पहले वार्निंग बेल',
        labelEn: '5-Min Pack-up Warning Bell',
        type: 'WARNING',
        tone: 'DIGITAL_CHIME',
        ringCount: 1,
        voiceAnnouncement: 'पांच मिनट में विद्यालय की छुट्टी होने वाली है। अपना बैग तैयार करें।',
        enabled: true,
      },
      {
        id: 'bell_sum_chutti',
        time: '12:45',
        labelHi: 'विद्यालय छुट्टी (School Dismissal)',
        labelEn: 'Final School Dismissal Bell',
        type: 'DISMISSAL',
        tone: 'LONG_DISMISSAL_BELL',
        ringCount: 3,
        voiceAnnouncement:
          'कृपया ध्यान दें। विद्यालय की छुट्टी हो गई है। सभी विद्यार्थी शांतिपूर्वक पंक्ति में बाहर निकलें। School is over for today.',
        enabled: true,
      },
    ];
  }

  if (preset === 'HALF_DAY_SATURDAY') {
    return [
      {
        id: 'bell_sat_asm',
        time: '08:30',
        labelHi: 'प्रार्थना सभा (Saturday Assembly)',
        labelEn: 'Morning Assembly',
        type: 'ASSEMBLY',
        tone: 'BRASS_HAND_BELL',
        ringCount: 2,
        voiceAnnouncement: 'प्रार्थना सभा का समय हो गया है।',
        enabled: true,
      },
      {
        id: 'bell_sat_p1',
        time: '08:50',
        labelHi: 'पीरियड 1 प्रारंभ',
        labelEn: 'Period 1 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 1,
        voiceAnnouncement: 'पहला पीरियड प्रारंभ हो गया है।',
        enabled: true,
      },
      {
        id: 'bell_sat_p2',
        time: '09:30',
        labelHi: 'पीरियड 2 प्रारंभ',
        labelEn: 'Period 2 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 2,
        voiceAnnouncement: 'दूसरा पीरियड प्रारंभ हो गया है।',
        enabled: true,
      },
      {
        id: 'bell_sat_p3',
        time: '10:10',
        labelHi: 'पीरियड 3 प्रारंभ',
        labelEn: 'Period 3 Starts',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 3,
        voiceAnnouncement: 'तीसरा पीरियड प्रारंभ हो गया है।',
        enabled: true,
      },
      {
        id: 'bell_sat_recess',
        time: '10:50',
        labelHi: 'अल्पाहार अवकाश (Short Break)',
        labelEn: 'Short Recess Break',
        type: 'RECESS',
        tone: 'DIGITAL_CHIME',
        ringCount: 2,
        voiceAnnouncement: 'अल्पाहार अवकाश प्रारंभ हो गया है।',
        enabled: true,
      },
      {
        id: 'bell_sat_p4',
        time: '11:10',
        labelHi: 'पीरियड 4 / बाल सभा',
        labelEn: 'Period 4 / Activity Period',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 1,
        voiceAnnouncement: 'चौथा पीरियड प्रारंभ हो गया है।',
        enabled: true,
      },
      {
        id: 'bell_sat_p5',
        time: '11:50',
        labelHi: 'पीरियड 5 / खेल एवं गतिविधि',
        labelEn: 'Period 5 / Co-Curricular',
        type: 'PERIOD',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 1,
        voiceAnnouncement: 'पांचवा पीरियड प्रारंभ हो गया है।',
        enabled: true,
      },
      {
        id: 'bell_sat_chutti',
        time: '12:30',
        labelHi: 'हाफ-डे छुट्टी (Half-Day Dismissal)',
        labelEn: 'Half-Day Final Dismissal Bell',
        type: 'DISMISSAL',
        tone: 'LONG_DISMISSAL_BELL',
        ringCount: 3,
        voiceAnnouncement:
          'कृपया ध्यान दें। आज की हाफ-डे छुट्टी हो गई है। सभी विद्यार्थी सुरक्षित घर जाएं।',
        enabled: true,
      },
    ];
  }

  if (preset === 'EXAM_DAY') {
    return [
      {
        id: 'bell_ex_entry',
        time: '09:45',
        labelHi: 'परीक्षा कक्ष प्रवेश घंटी',
        labelEn: 'Exam Hall Entry Bell',
        type: 'EXAM',
        tone: 'BRASS_HAND_BELL',
        ringCount: 2,
        voiceAnnouncement:
          'कृपया ध्यान दें। सभी परीक्षार्थी अपने परीक्षा कक्ष एवं रोल नंबर सीट पर बैठ जाएं।',
        enabled: true,
      },
      {
        id: 'bell_ex_paper',
        time: '09:55',
        labelHi: 'प्रश्न-पत्र एवं उत्तरपुस्तिका वितरण',
        labelEn: 'Question Paper Reading Time',
        type: 'EXAM',
        tone: 'DIGITAL_CHIME',
        ringCount: 1,
        voiceAnnouncement: 'प्रश्न-पत्र पढ़ने का समय प्रारंभ। कृपया उत्तर न लिखें।',
        enabled: true,
      },
      {
        id: 'bell_ex_start',
        time: '10:00',
        labelHi: 'परीक्षा प्रारंभ (Start Writing)',
        labelEn: 'Exam Writing Starts',
        type: 'EXAM',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 2,
        voiceAnnouncement: 'परीक्षा प्रारंभ हो गई है। सभी विद्यार्थी लिखना शुरू करें। Best of luck.',
        enabled: true,
      },
      {
        id: 'bell_ex_1hr',
        time: '11:00',
        labelHi: 'प्रथम घंटा पूर्ण (1 Hour Completed)',
        labelEn: '1st Hour Bell',
        type: 'PERIOD',
        tone: 'BRASS_HAND_BELL',
        ringCount: 1,
        voiceAnnouncement: 'परीक्षा का एक घंटा पूर्ण हो चुका है।',
        enabled: true,
      },
      {
        id: 'bell_ex_2hr',
        time: '12:00',
        labelHi: 'दूसरा घंटा पूर्ण (2 Hours Completed)',
        labelEn: '2nd Hour Bell',
        type: 'PERIOD',
        tone: 'BRASS_HAND_BELL',
        ringCount: 2,
        voiceAnnouncement: 'परीक्षा के दो घंटे पूर्ण हो चुके हैं।',
        enabled: true,
      },
      {
        id: 'bell_ex_warn',
        time: '12:45',
        labelHi: 'अंतिम 15 मिनट शेष (Final Warning)',
        labelEn: 'Final 15 Minutes Warning Bell',
        type: 'WARNING',
        tone: 'ELECTRIC_SCHOOL_BELL',
        ringCount: 2,
        voiceAnnouncement:
          'कृपया ध्यान दें। परीक्षा समाप्त होने में अंतिम 15 मिनट शेष हैं। अपनी उत्तरपुस्तिका जांच लें।',
        enabled: true,
      },
      {
        id: 'bell_ex_stop',
        time: '13:00',
        labelHi: 'परीक्षा समाप्त / छुट्टी (Stop Writing)',
        labelEn: 'Exam Over & Dismissal Bell',
        type: 'DISMISSAL',
        tone: 'LONG_DISMISSAL_BELL',
        ringCount: 3,
        voiceAnnouncement:
          'समय समाप्त। कृपया लिखना बंद करें और अपनी उत्तरपुस्तिका पर्यवेक्षक को सौंपें।',
        enabled: true,
      },
    ];
  }

  // Default REGULAR School Day (08:30 AM – 02:30 PM)
  return [
    {
      id: 'bell_reg_asm',
      time: '08:30',
      labelHi: 'प्रार्थना सभा घंटी (Morning Assembly)',
      labelEn: 'Morning Prayer & Assembly',
      type: 'ASSEMBLY',
      tone: 'BRASS_HAND_BELL',
      ringCount: 2,
      voiceAnnouncement:
        'कृपया ध्यान दें। प्रातः कालीन प्रार्थना सभा का समय हो गया है। सभी विद्यार्थी पंक्तिबद्ध हों।',
      enabled: true,
    },
    {
      id: 'bell_reg_p1',
      time: '09:00',
      labelHi: 'पीरियड 1 प्रारंभ',
      labelEn: 'Period 1 Starts',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 1,
      voiceAnnouncement: 'पहला पीरियड प्रारंभ हो गया है। Period 1 has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_p2',
      time: '09:40',
      labelHi: 'पीरियड 2 प्रारंभ',
      labelEn: 'Period 2 Starts',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 2,
      voiceAnnouncement: 'दूसरा पीरियड प्रारंभ हो गया है। Period 2 has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_p3',
      time: '10:20',
      labelHi: 'पीरियड 3 प्रारंभ',
      labelEn: 'Period 3 Starts',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 3,
      voiceAnnouncement: 'तीसरा पीरियड प्रारंभ हो गया है। Period 3 has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_p4',
      time: '11:00',
      labelHi: 'पीरियड 4 प्रारंभ',
      labelEn: 'Period 4 Starts',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 4,
      voiceAnnouncement: 'चौथा पीरियड प्रारंभ हो गया है। Period 4 has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_recess',
      time: '11:40',
      labelHi: 'मध्यांतर / लंच ब्रेक (Recess Bell)',
      labelEn: 'Lunch / Recess Break',
      type: 'RECESS',
      tone: 'DIGITAL_CHIME',
      ringCount: 2,
      voiceAnnouncement:
        'कृपया ध्यान दें। मध्यांतर अवकाश प्रारंभ हो गया है। Lunch break has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_p5',
      time: '12:10',
      labelHi: 'पीरियड 5 प्रारंभ (लंच समाप्त)',
      labelEn: 'Period 5 Starts (Recess Over)',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 2,
      voiceAnnouncement:
        'मध्यांतर समाप्त। पांचवा पीरियड प्रारंभ हो गया है। सभी विद्यार्थी अपनी कक्षा में लौटें।',
      enabled: true,
    },
    {
      id: 'bell_reg_p6',
      time: '12:50',
      labelHi: 'पीरियड 6 प्रारंभ',
      labelEn: 'Period 6 Starts',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 1,
      voiceAnnouncement: 'छठा पीरियड प्रारंभ हो गया है। Period 6 has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_p7',
      time: '13:30',
      labelHi: 'पीरियड 7 प्रारंभ',
      labelEn: 'Period 7 Starts',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 1,
      voiceAnnouncement: 'सातवाँ पीरियड प्रारंभ हो गया है। Period 7 has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_p8',
      time: '14:00',
      labelHi: 'पीरियड 8 (अंतिम पीरियड)',
      labelEn: 'Period 8 (Last Period)',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 1,
      voiceAnnouncement: 'अंतिम आठवां पीरियड प्रारंभ हो गया है। Last period has started.',
      enabled: true,
    },
    {
      id: 'bell_reg_warn',
      time: '14:25',
      labelHi: 'छुट्टी वार्निंग बेल (5 मिनट शेष)',
      labelEn: '5-Min Pack-up Warning Bell',
      type: 'WARNING',
      tone: 'DIGITAL_CHIME',
      ringCount: 1,
      voiceAnnouncement:
        'पांच मिनट में विद्यालय की छुट्टी होने वाली है। सभी विद्यार्थी अपने बस्ते तैयार करें।',
      enabled: true,
    },
    {
      id: 'bell_reg_chutti',
      time: '14:30',
      labelHi: 'विद्यालय छुट्टी की लंबी घंटी (Chutti)',
      labelEn: 'Final School Dismissal Bell',
      type: 'DISMISSAL',
      tone: 'LONG_DISMISSAL_BELL',
      ringCount: 3,
      voiceAnnouncement:
        'कृपया ध्यान दें। विद्यालय की छुट्टी हो गई है। सभी विद्यार्थी शांतिपूर्वक पंक्ति में बाहर निकलें। School is over for today.',
      enabled: true,
    },
  ];
}

export function getDefaultBellConfig(
  preset: SchoolBellPresetId = 'REGULAR'
): SchoolBellConfig {
  return {
    autoEnabled: true,
    volume: 85,
    voiceEnabled: true,
    skipSundays: true,
    skipHolidays: true,
    activePreset: preset,
    slots: getPresetBellSlots(preset),
    lastUpdated: new Date().toISOString(),
  };
}

export function resolveBellConfig(
  stored?: SchoolBellConfig
): SchoolBellConfig {
  if (!stored || !Array.isArray(stored.slots) || stored.slots.length === 0) {
    return getDefaultBellConfig('REGULAR');
  }
  return {
    autoEnabled: stored.autoEnabled !== false,
    volume: Number.isFinite(Number(stored.volume))
      ? Math.max(0, Math.min(100, Number(stored.volume)))
      : 85,
    voiceEnabled: stored.voiceEnabled !== false,
    skipSundays: stored.skipSundays !== false,
    skipHolidays: stored.skipHolidays !== false,
    activePreset: stored.activePreset || 'REGULAR',
    slots: [...stored.slots].sort((a, b) => a.time.localeCompare(b.time)),
    lastUpdated: stored.lastUpdated,
  };
}

export function getLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalHHMM(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`;
}

export function getNextScheduledBell(
  config: SchoolBellConfig,
  now: Date,
  holidays: SchoolHoliday[]
): {
  isOffDay: boolean;
  offReason: string;
  nextSlot: SchoolBellSlot | null;
  secondsUntilNext: number;
} {
  const iso = getLocalIsoDate(now);
  const offCheck = isSundayOrHoliday(iso, holidays);
  const isSundayOff = config.skipSundays && now.getDay() === 0;
  const isHolOff = config.skipHolidays && offCheck.isOff && !offCheck.isSunday;

  if (isSundayOff || isHolOff) {
    return {
      isOffDay: true,
      offReason: isSundayOff
        ? 'रविवार अवकाश (Sunday Off — Auto Bell Paused)'
        : `विद्यालय अवकाश: ${offCheck.holiday?.titleHi || offCheck.holiday?.title || 'Holiday'} (Auto Bell Paused)`,
      nextSlot: null,
      secondsUntilNext: -1,
    };
  }

  const nowSeconds =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const enabledSlots = [...config.slots]
    .filter((s) => s.enabled && /^\d{2}:\d{2}$/.test(s.time))
    .sort((a, b) => a.time.localeCompare(b.time));

  for (const slot of enabledSlots) {
    const [h, m] = slot.time.split(':').map(Number);
    const slotSeconds = h * 3600 + m * 60;
    if (slotSeconds > nowSeconds) {
      return {
        isOffDay: false,
        offReason: '',
        nextSlot: slot,
        secondsUntilNext: slotSeconds - nowSeconds,
      };
    }
  }

  return {
    isOffDay: false,
    offReason: '',
    nextSlot: null,
    secondsUntilNext: -1,
  };
}

export function formatCountdown(totalSec: number): string {
  if (totalSec < 0) return '--:--:--';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
    2,
    '0'
  )}:${String(secs).padStart(2, '0')}`;
}

// =============================================================================
// WEB AUDIO API MULTI-TONE SCHOOL BELL SYNTHESIZER + BILINGUAL VOICE ENGINE
// =============================================================================

let sharedAudioCtx: AudioContext | null = null;
let activeNodes: Array<AudioNode & { stop?: () => void }> = [];
let activeTimers: number[] = [];

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export async function unlockBellAudio(): Promise<boolean> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function isBellAudioUnlocked(): boolean {
  return Boolean(sharedAudioCtx && sharedAudioCtx.state === 'running');
}

export function emitBellRingEvent(detail: ActiveBellRingDetail | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<ActiveBellRingDetail | null>(BELL_RING_EVENT_NAME, {
      detail,
    })
  );
}

export function stopSchoolBell(): void {
  activeTimers.forEach((id) => window.clearTimeout(id));
  activeTimers = [];

  activeNodes.forEach((node) => {
    try {
      if (typeof node.stop === 'function') node.stop();
      node.disconnect();
    } catch {
      // Ignore already stopped nodes
    }
  });
  activeNodes = [];

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancel errors
    }
  }

  emitBellRingEvent(null);
}

function scheduleElectricBurst(
  ctx: AudioContext,
  masterGain: GainNode,
  startAt: number,
  duration: number
) {
  // Realistic metallic electric school bell hammer trill (~22 Hz AM modulation on bell partials)
  const partials = [880, 1345, 2110, 2980, 4120];
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(22, startAt);
  lfoGain.gain.setValueAtTime(0.45, startAt);

  const burstGain = ctx.createGain();
  burstGain.gain.setValueAtTime(0.001, startAt);
  burstGain.gain.linearRampToValueAtTime(0.55, startAt + 0.03);
  burstGain.gain.setValueAtTime(0.55, Math.max(startAt + 0.05, startAt + duration - 0.08));
  burstGain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);

  lfo.connect(lfoGain);
  lfoGain.connect(burstGain.gain);
  burstGain.connect(masterGain);

  lfo.start(startAt);
  lfo.stop(startAt + duration + 0.05);
  activeNodes.push(lfo, lfoGain, burstGain);

  partials.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const pGain = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, startAt);
    pGain.gain.setValueAtTime(0.32 / (idx + 1), startAt);
    osc.connect(pGain);
    pGain.connect(burstGain);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.05);
    activeNodes.push(osc, pGain);
  });
}

function scheduleBrassGongStrike(
  ctx: AudioContext,
  masterGain: GainNode,
  startAt: number,
  decaySec: number
) {
  // Warm inharmonic brass school bell partials with natural exponential decay
  const ratios = [1, 2.0, 2.756, 3.92, 5.404];
  const baseFreq = 523.25; // C5 resonant bell
  ratios.forEach((ratio, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * ratio, startAt);
    const amp = 0.45 / Math.pow(idx + 1, 0.85);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(amp, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      startAt + decaySec / Math.pow(idx + 1, 0.35)
    );
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(startAt);
    osc.stop(startAt + decaySec + 0.1);
    activeNodes.push(osc, gain);
  });
}

function scheduleDigitalChime(
  ctx: AudioContext,
  masterGain: GainNode,
  startAt: number
) {
  // Pleasant Westminster-style 4-note school chime (E5 - C5 - D5 - G4)
  const notes = [659.25, 523.25, 587.33, 392.0];
  notes.forEach((freq, idx) => {
    const t = startAt + idx * 0.42;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    harmonic.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    harmonic.frequency.setValueAtTime(freq * 2, t);

    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.18, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);

    osc.connect(g);
    harmonic.connect(hGain);
    hGain.connect(g);
    g.connect(masterGain);

    osc.start(t);
    harmonic.start(t);
    osc.stop(t + 1.0);
    harmonic.stop(t + 1.0);
    activeNodes.push(osc, harmonic, hGain, g);
  });
}

function scheduleEmergencyAlert(
  ctx: AudioContext,
  masterGain: GainNode,
  startAt: number,
  cycles: number
) {
  for (let i = 0; i < cycles; i += 1) {
    const t = startAt + i * 0.65;
    scheduleElectricBurst(ctx, masterGain, t, 0.42);
  }
}

function speakAnnouncementText(text: string, volume01: number): void {
  if (!text.trim() || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.trim());
    utter.volume = Math.max(0.1, Math.min(1, volume01));
    utter.rate = 0.96;
    utter.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    const preferredVoice =
      (hasDevanagari &&
        voices.find((v) => v.lang.toLowerCase().startsWith('hi'))) ||
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (preferredVoice) {
      utter.voice = preferredVoice;
      utter.lang = preferredVoice.lang;
    } else {
      utter.lang = hasDevanagari ? 'hi-IN' : 'en-IN';
    }
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}

export async function playSchoolBell(params: {
  id?: string;
  titleHi: string;
  titleEn: string;
  type: SchoolBellType;
  tone: SchoolBellTone;
  ringCount?: number;
  volume?: number; // 0-100
  voiceEnabled?: boolean;
  voiceAnnouncement?: string;
  timeLabel?: string;
  source?: 'AUTO' | 'MANUAL' | 'TEST';
}): Promise<boolean> {
  stopSchoolBell();

  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    return false;
  }
  if (ctx.state !== 'running') return false;

  const vol01 = Math.max(0.05, Math.min(1, (params.volume ?? 85) / 100));
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(vol01, ctx.currentTime);
  masterGain.connect(ctx.destination);
  activeNodes.push(masterGain);

  const count = Math.max(1, Math.min(6, Math.round(params.ringCount || 1)));
  const now = ctx.currentTime + 0.04;
  let totalBellDurationSec = 2.0;

  if (params.tone === 'ELECTRIC_SCHOOL_BELL') {
    for (let i = 0; i < count; i += 1) {
      scheduleElectricBurst(ctx, masterGain, now + i * 1.45, 1.05);
    }
    totalBellDurationSec = count * 1.45 + 0.2;
  } else if (params.tone === 'BRASS_HAND_BELL') {
    for (let i = 0; i < count; i += 1) {
      scheduleBrassGongStrike(ctx, masterGain, now + i * 1.35, 2.3);
    }
    totalBellDurationSec = count * 1.35 + 1.4;
  } else if (params.tone === 'DIGITAL_CHIME') {
    const chimeCycles = Math.min(3, count);
    for (let i = 0; i < chimeCycles; i += 1) {
      scheduleDigitalChime(ctx, masterGain, now + i * 2.35);
    }
    totalBellDurationSec = chimeCycles * 2.35 + 0.4;
  } else if (params.tone === 'LONG_DISMISSAL_BELL') {
    // Signature Indian School Chutti Bell: 2 brisk rings + 1 long 3.4s continuous dismissal bell!
    scheduleElectricBurst(ctx, masterGain, now, 0.85);
    scheduleElectricBurst(ctx, masterGain, now + 1.15, 0.85);
    scheduleElectricBurst(ctx, masterGain, now + 2.3, 3.4);
    if (count >= 4) {
      scheduleBrassGongStrike(ctx, masterGain, now + 5.9, 2.4);
      totalBellDurationSec = 8.0;
    } else {
      totalBellDurationSec = 6.0;
    }
  } else if (params.tone === 'EMERGENCY_SIREN') {
    const bursts = Math.max(5, count * 2);
    scheduleEmergencyAlert(ctx, masterGain, now, bursts);
    totalBellDurationSec = bursts * 0.65 + 0.5;
  }

  const eventDetail: ActiveBellRingDetail = {
    id: params.id || `ring_${Date.now()}`,
    titleHi: params.titleHi,
    titleEn: params.titleEn,
    type: params.type,
    tone: params.tone,
    timeLabel: params.timeLabel || formatTime12h(getLocalHHMM()),
    source: params.source || 'MANUAL',
    ringing: true,
  };
  emitBellRingEvent(eventDetail);

  // Trigger optional Hindi/English voice announcement right after bell completes
  if (params.voiceEnabled && params.voiceAnnouncement?.trim()) {
    const speechDelayMs = Math.round(totalBellDurationSec * 1000) + 150;
    const tId = window.setTimeout(() => {
      speakAnnouncementText(params.voiceAnnouncement!, vol01);
    }, speechDelayMs);
    activeTimers.push(tId);
  }

  // Clear live ringing banner cleanly after bell + announcement window
  const clearMs =
    Math.round(totalBellDurationSec * 1000) +
    (params.voiceEnabled && params.voiceAnnouncement?.trim() ? 6500 : 1200);
  const clearTimer = window.setTimeout(() => {
    emitBellRingEvent(null);
  }, clearMs);
  activeTimers.push(clearTimer);

  return true;
}
