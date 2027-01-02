/**
 * Madhya Pradesh Rajya Shiksha Kendra (RSKMP — मध्य प्रदेश राज्य शिक्षा केंद्र, भोपाल)
 * Official Examination Blueprint, Question Paper Pattern, Marks Distribution &
 * Marksheet / Grading Rules Engine for Nursery to Class 8 (कक्षा नर्सरी से 8वीं तक).
 */

export type RskClassTierId =
  | 'PRE_PRIMARY' // Nursery / LKG / UKG (बालवाटिका — FLN / NEP 2020)
  | 'PRIMARY_1_2' // Class 1 & 2 (प्राथमिक आधारभूत स्तर — FLN)
  | 'PRIMARY_3_4' // Class 3 & 4 (प्राथमिक स्तर)
  | 'BOARD_5' // Class 5 (कक्षा 5वीं बोर्ड पैटर्न — राज्य शिक्षा केंद्र)
  | 'MIDDLE_6_7' // Class 6 & 7 (माध्यमिक स्तर)
  | 'BOARD_8'; // Class 8 (कक्षा 8वीं बोर्ड पैटर्न — राज्य शिक्षा केंद्र)

export type RskExamPatternId =
  | 'ANNUAL_60' // वार्षिक परीक्षा — 60 अंक (26 प्रश्न, RSK MP मुख्य पैटर्न)
  | 'HALF_YEARLY_60' // अर्धवार्षिक परीक्षा — 60 अंक (26 प्रश्न)
  | 'MONTHLY_20' // मासिक / त्रैमासिक मूल्यांकन — 20 अंक
  | 'PRE_PRIMARY_50'; // बालवाटिका (Nursery/LKG/UKG) — 50 अंक (लिखित 20 + मौखिक 20 + गतिविधि 10)

export interface RskBlueprintSectionRule {
  id: string;
  sectionCode: 'A' | 'B' | 'C' | 'D';
  subType: 'MCQ' | 'FILL_BLANK' | 'VERY_SHORT' | 'SHORT' | 'LONG' | 'ORAL_ACTIVITY';
  titleHi: string;
  titleEn: string;
  questionRangeLabel: string;
  questionCount: number;
  marksPerQuestion: number;
  totalMarks: number;
  wordLimitHi: string;
}

export interface RskClassEvaluationRule {
  tierId: RskClassTierId;
  tierNameHi: string;
  tierNameEn: string;
  classesLabel: string;
  writtenMax: number;
  projectMax: number;
  halfYearlyWeight: number;
  grandTotalMax: number;
  minPassingPercent: number;
  separateWrittenProjectPass: boolean;
  writtenMinPassMarks: number;
  projectMinPassMarks: number;
  timeAllowedHi: string;
  timeAllowedEn: string;
  reExamRuleHi: string;
  reExamRuleEn: string;
  promotionPolicyHi: string;
  defaultExamPattern: RskExamPatternId;
}

export interface RskBlueprintTemplate {
  patternId: RskExamPatternId;
  titleHi: string;
  titleEn: string;
  examHeaderHi: string;
  examHeaderEn: string;
  timeAllowedHi: string;
  maxMarks: number;
  totalQuestions: number;
  projectMarks: number;
  halfYearlyMarks: number;
  grandAnnualMarks: number;
  sections: RskBlueprintSectionRule[];
  difficultySplit: { easyPct: number; averagePct: number; difficultPct: number };
  competencySplit: {
    knowledgePct: number;
    understandingPct: number;
    applicationPct: number;
    hotsPct: number;
  };
  instructionsHi: string;
  instructionsEn: string;
}

export interface RskGradeRule {
  grade: string;
  minPct: number;
  maxPct: number;
  remarkHi: string;
  remarkEn: string;
  statusTag: 'PASS' | 'RE_EXAM';
}

export interface RskBlueprintQuestionItem {
  id: string;
  section: 'A' | 'B' | 'C' | 'D';
  qNo: string;
  questionHi: string;
  questionEn: string;
  marks: number;
  rskSubType?: RskBlueprintSectionRule['subType'];
}

/**
 * Official MP Rajya Shiksha Kendra (RSKMP) 8-Point Grading Scale (Nursery to Class 8)
 */
export const RSK_MP_GRADE_SCALE: RskGradeRule[] = [
  {
    grade: 'A+',
    minPct: 91,
    maxPct: 100,
    remarkHi: 'उत्कृष्ट (Outstanding)',
    remarkEn: 'Outstanding',
    statusTag: 'PASS',
  },
  {
    grade: 'A',
    minPct: 81,
    maxPct: 90,
    remarkHi: 'अति उत्तम (Excellent)',
    remarkEn: 'Excellent',
    statusTag: 'PASS',
  },
  {
    grade: 'B+',
    minPct: 71,
    maxPct: 80,
    remarkHi: 'उत्तम (Very Good)',
    remarkEn: 'Very Good',
    statusTag: 'PASS',
  },
  {
    grade: 'B',
    minPct: 61,
    maxPct: 70,
    remarkHi: 'अच्छा (Good)',
    remarkEn: 'Good',
    statusTag: 'PASS',
  },
  {
    grade: 'C+',
    minPct: 51,
    maxPct: 60,
    remarkHi: 'संतोषजनक (Above Average)',
    remarkEn: 'Above Average',
    statusTag: 'PASS',
  },
  {
    grade: 'C',
    minPct: 41,
    maxPct: 50,
    remarkHi: 'औसत (Average)',
    remarkEn: 'Average',
    statusTag: 'PASS',
  },
  {
    grade: 'D',
    minPct: 33,
    maxPct: 40,
    remarkHi: 'उत्तीर्ण / सामान्य (Pass)',
    remarkEn: 'Pass / Fair',
    statusTag: 'PASS',
  },
  {
    grade: 'E',
    minPct: 0,
    maxPct: 32,
    remarkHi: 'सुधार आवश्यक — पुनः परीक्षा पात्र',
    remarkEn: 'Needs Improvement (Re-Exam)',
    statusTag: 'RE_EXAM',
  },
];

/**
 * Official RSK MP Co-Scholastic & Personal-Social Qualities (प्रगति पत्रक के सह-शैक्षिक व व्यक्तिगत गुण)
 */
export const RSK_MP_CO_SCHOLASTIC_AREAS = {
  coScholastic: [
    { key: 'literary', hi: 'साहित्यिक (Literary)', en: 'Literary' },
    { key: 'cultural', hi: 'सांस्कृतिक (Cultural)', en: 'Cultural' },
    { key: 'scientific', hi: 'वैज्ञानिक (Scientific)', en: 'Scientific' },
    { key: 'creative', hi: 'सृजनात्मक (Creative)', en: 'Creative' },
    { key: 'sports', hi: 'खेलकूद, योग एवं स्काउट', en: 'Sports, Yoga & Scout' },
  ],
  personalSocial: [
    { key: 'regularity', hi: 'नियमितता (Regularity)', en: 'Regularity' },
    { key: 'punctuality', hi: 'समयबद्धता (Punctuality)', en: 'Punctuality' },
    { key: 'cleanliness', hi: 'स्वच्छता (Cleanliness)', en: 'Cleanliness' },
    { key: 'discipline', hi: 'अनुशासन एवं कर्तव्यनिष्ठा', en: 'Discipline & Duty' },
    { key: 'cooperation', hi: 'सहयोग एवं पर्यावरण संवेदनशीलता', en: 'Cooperation & Eco-Care' },
  ],
};

/**
 * Computes official MP Rajya Shiksha Kendra (RSKMP) Letter Grade from percentage.
 */
export function computeRskMpGrade(pct: number): string {
  const n = Number.isFinite(pct) ? pct : 0;
  if (n >= 91) return 'A+';
  if (n >= 81) return 'A';
  if (n >= 71) return 'B+';
  if (n >= 61) return 'B';
  if (n >= 51) return 'C+';
  if (n >= 41) return 'C';
  if (n >= 33) return 'D';
  return 'E';
}

export function getRskMpGradeInfo(pct: number): RskGradeRule {
  const grade = computeRskMpGrade(pct);
  return (
    RSK_MP_GRADE_SCALE.find((g) => g.grade === grade) ||
    RSK_MP_GRADE_SCALE[RSK_MP_GRADE_SCALE.length - 1]
  );
}

/**
 * Class-wise MP Rajya Shiksha Kendra Evaluation & Marksheet Rules (Nursery to Class 8)
 */
export const RSK_CLASS_EVALUATION_RULES: Record<RskClassTierId, RskClassEvaluationRule> = {
  PRE_PRIMARY: {
    tierId: 'PRE_PRIMARY',
    tierNameHi: 'बालवाटिका / पूर्व-प्राथमिक (FLN · NEP 2020)',
    tierNameEn: 'Pre-Primary / Balvatika (FLN · NEP 2020)',
    classesLabel: 'Nursery, LKG, UKG',
    writtenMax: 20,
    projectMax: 30, // 20 Oral + 10 Activity/Drawing
    halfYearlyWeight: 0,
    grandTotalMax: 50,
    minPassingPercent: 33,
    separateWrittenProjectPass: false,
    writtenMinPassMarks: 7,
    projectMinPassMarks: 10,
    timeAllowedHi: '1 घंटा 30 मिनट (1.5 Hours)',
    timeAllowedEn: '1.5 Hours',
    reExamRuleHi: 'बालवाटिका में अनुत्तीर्ण (Detention) नियम लागू नहीं — समग्र प्रगति ग्रेड (A+ से C) दिया जाता है।',
    reExamRuleEn: 'No detention policy in Pre-Primary — Holistic Progress Card Grades (A+ to C).',
    promotionPolicyHi: 'सभी विद्यार्थी सतत खेल-आधारित मूल्यांकन के साथ अगली कक्षा में प्रोन्नत।',
    defaultExamPattern: 'PRE_PRIMARY_50',
  },
  PRIMARY_1_2: {
    tierId: 'PRIMARY_1_2',
    tierNameHi: 'प्राथमिक आधारभूत स्तर (कक्षा 1 व 2 — FLN)',
    tierNameEn: 'Primary Foundational Stage (Class 1 & 2 — FLN)',
    classesLabel: 'Class 1, Class 2',
    writtenMax: 60,
    projectMax: 20,
    halfYearlyWeight: 20,
    grandTotalMax: 100,
    minPassingPercent: 33,
    separateWrittenProjectPass: false,
    writtenMinPassMarks: 20,
    projectMinPassMarks: 7,
    timeAllowedHi: '2 घंटे (2 Hours)',
    timeAllowedEn: '2 Hours',
    reExamRuleHi: 'E ग्रेड (<33%) आने पर उपचारात्मक शिक्षण (Remedial Teaching) एवं पुनः मूल्यांकन।',
    reExamRuleEn: 'Remedial teaching & re-assessment for E grade (<33%).',
    promotionPolicyHi: 'वार्षिक लिखित (60) + मौखिक/प्रोजेक्ट (20) + अर्धवार्षिक (20) = 100 अंक।',
    defaultExamPattern: 'ANNUAL_60',
  },
  PRIMARY_3_4: {
    tierId: 'PRIMARY_3_4',
    tierNameHi: 'प्राथमिक स्तर (कक्षा 3 व 4 — RSK MP)',
    tierNameEn: 'Upper Primary Foundation (Class 3 & 4 — RSK MP)',
    classesLabel: 'Class 3, Class 4',
    writtenMax: 60,
    projectMax: 20,
    halfYearlyWeight: 20,
    grandTotalMax: 100,
    minPassingPercent: 33,
    separateWrittenProjectPass: false,
    writtenMinPassMarks: 20,
    projectMinPassMarks: 7,
    timeAllowedHi: '2 घंटे 30 मिनट (2.5 Hours)',
    timeAllowedEn: '2.5 Hours',
    reExamRuleHi: 'E ग्रेड आने पर पुनः परीक्षा (Re-Exam) का अवसर। 33% न्यूनतम उत्तीर्णांक।',
    reExamRuleEn: 'Re-exam opportunity for E grade (<33%). Minimum 33% required.',
    promotionPolicyHi: 'लिखित 60 + प्रोजेक्ट 20 + अर्धवार्षिक 20 = 100 अंक (RSK ग्रेडिंग A+ से E)।',
    defaultExamPattern: 'ANNUAL_60',
  },
  BOARD_5: {
    tierId: 'BOARD_5',
    tierNameHi: 'कक्षा 5वीं बोर्ड पैटर्न (राज्य शिक्षा केंद्र भोपाल)',
    tierNameEn: 'Class 5 Board Pattern (RSKMP Bhopal)',
    classesLabel: 'Class 5',
    writtenMax: 60,
    projectMax: 20,
    halfYearlyWeight: 20,
    grandTotalMax: 100,
    minPassingPercent: 33,
    separateWrittenProjectPass: true,
    writtenMinPassMarks: 20,
    projectMinPassMarks: 7,
    timeAllowedHi: '2 घंटे 30 मिनट (2.5 Hours)',
    timeAllowedEn: '2.5 Hours',
    reExamRuleHi:
      'लिखित (न्यूनतम 20/60) व प्रोजेक्ट (न्यूनतम 7/20) दोनों में पृथक-पृथक 33% अनिवार्य; अनुत्तीर्ण विषयों हेतु 2 माह में RSK पुनः परीक्षा (Re-Exam)।',
    reExamRuleEn:
      'Must pass Written (20/60) & Project (7/20) separately (33% each); RSK Re-Exam within 2 months for E-grade subjects.',
    promotionPolicyHi: 'RSK बोर्ड पैटर्न: वार्षिक लिखित 60 + प्रोजेक्ट 20 + अर्धवार्षिक 20 = 100 अंक।',
    defaultExamPattern: 'ANNUAL_60',
  },
  MIDDLE_6_7: {
    tierId: 'MIDDLE_6_7',
    tierNameHi: 'माध्यमिक स्तर (कक्षा 6 व 7 — RSK MP)',
    tierNameEn: 'Middle School Stage (Class 6 & 7 — RSK MP)',
    classesLabel: 'Class 6, Class 7',
    writtenMax: 60,
    projectMax: 20,
    halfYearlyWeight: 20,
    grandTotalMax: 100,
    minPassingPercent: 33,
    separateWrittenProjectPass: false,
    writtenMinPassMarks: 20,
    projectMinPassMarks: 7,
    timeAllowedHi: '2 घंटे 30 मिनट (2.5 Hours)',
    timeAllowedEn: '2.5 Hours',
    reExamRuleHi: 'प्रत्येक विषय में न्यूनतम 33% अनिवार्य; E ग्रेड आने पर पुनः परीक्षा (Re-Exam)।',
    reExamRuleEn: 'Minimum 33% per subject; Re-exam available for E grade subjects.',
    promotionPolicyHi: 'वार्षिक लिखित 60 + प्रोजेक्ट कार्य 20 + अर्धवार्षिक 20 = 100 अंक।',
    defaultExamPattern: 'ANNUAL_60',
  },
  BOARD_8: {
    tierId: 'BOARD_8',
    tierNameHi: 'कक्षा 8वीं बोर्ड पैटर्न (राज्य शिक्षा केंद्र भोपाल)',
    tierNameEn: 'Class 8 Board Pattern (RSKMP Bhopal)',
    classesLabel: 'Class 8',
    writtenMax: 60,
    projectMax: 20,
    halfYearlyWeight: 20,
    grandTotalMax: 100,
    minPassingPercent: 33,
    separateWrittenProjectPass: true,
    writtenMinPassMarks: 20,
    projectMinPassMarks: 7,
    timeAllowedHi: '2 घंटे 30 मिनट (2.5 Hours)',
    timeAllowedEn: '2.5 Hours',
    reExamRuleHi:
      'लिखित (न्यूनतम 20/60) व प्रोजेक्ट (न्यूनतम 7/20) में अलग-अलग 33% अनिवार्य; अनुत्तीर्ण होने पर 2 माह के भीतर RSK पुनः परीक्षा (Re-Exam)।',
    reExamRuleEn:
      'Must pass Written (20/60) & Project (7/20) separately (33% each); RSK Re-Exam within 2 months.',
    promotionPolicyHi: 'RSK बोर्ड पैटर्न: वार्षिक लिखित 60 + प्रोजेक्ट 20 + अर्धवार्षिक 20 = 100 अंक।',
    defaultExamPattern: 'ANNUAL_60',
  },
};

/**
 * Automatically detects the RSK MP class tier from any school class string (e.g. "Nursery", "Class 5", "8th", "UKG").
 */
export function detectRskClassTier(className: string): RskClassEvaluationRule {
  const c = String(className || '')
    .trim()
    .toLowerCase();
  if (
    c.includes('nursery') ||
    c.includes('lkg') ||
    c.includes('ukg') ||
    c.includes('kg') ||
    c.includes('prep') ||
    c.includes('play') ||
    c.includes('balvatika')
  ) {
    return RSK_CLASS_EVALUATION_RULES.PRE_PRIMARY;
  }
  const numMatch = c.match(/\d+/);
  const num = numMatch ? Number(numMatch[0]) : 5;
  if (num <= 2) return RSK_CLASS_EVALUATION_RULES.PRIMARY_1_2;
  if (num <= 4) return RSK_CLASS_EVALUATION_RULES.PRIMARY_3_4;
  if (num === 5) return RSK_CLASS_EVALUATION_RULES.BOARD_5;
  if (num <= 7) return RSK_CLASS_EVALUATION_RULES.MIDDLE_6_7;
  return RSK_CLASS_EVALUATION_RULES.BOARD_8;
}

/**
 * Official RSK MP Question Paper Blueprint Templates
 */
export const RSK_BLUEPRINT_TEMPLATES: Record<RskExamPatternId, RskBlueprintTemplate> = {
  ANNUAL_60: {
    patternId: 'ANNUAL_60',
    titleHi: 'वार्षिक परीक्षा — RSK MP 60 अंक (26 प्रश्न) ब्लूप्रिंट',
    titleEn: 'Annual Exam — RSK MP 60 Marks (26 Questions) Blueprint',
    examHeaderHi: 'वार्षिक मूल्यांकन परीक्षा (म.प्र. राज्य शिक्षा केंद्र पैटर्न)',
    examHeaderEn: 'Annual Examination (MP Rajya Shiksha Kendra Pattern)',
    timeAllowedHi: '2 घंटे 30 मिनट (2.5 Hours)',
    maxMarks: 60,
    totalQuestions: 26,
    projectMarks: 20,
    halfYearlyMarks: 20,
    grandAnnualMarks: 100,
    sections: [
      {
        id: 'sec_mcq',
        sectionCode: 'A',
        subType: 'MCQ',
        titleHi: 'बहुविकल्पीय प्रश्न (MCQs)',
        titleEn: 'Multiple Choice Questions',
        questionRangeLabel: 'प्र. 1 से 5',
        questionCount: 5,
        marksPerQuestion: 1,
        totalMarks: 5,
        wordLimitHi: 'सही विकल्प चुनें',
      },
      {
        id: 'sec_fill',
        sectionCode: 'A',
        subType: 'FILL_BLANK',
        titleHi: 'रिक्त स्थानों की पूर्ति (Fill in the Blanks)',
        titleEn: 'Fill in the Blanks',
        questionRangeLabel: 'प्र. 6 से 10',
        questionCount: 5,
        marksPerQuestion: 1,
        totalMarks: 5,
        wordLimitHi: 'एक शब्द / अंक',
      },
      {
        id: 'sec_vsa',
        sectionCode: 'B',
        subType: 'VERY_SHORT',
        titleHi: 'अति लघु उत्तरीय प्रश्न (Very Short Answer)',
        titleEn: 'Very Short Answer Questions',
        questionRangeLabel: 'प्र. 11 से 16',
        questionCount: 6,
        marksPerQuestion: 2,
        totalMarks: 12,
        wordLimitHi: '1–2 वाक्य / 15–20 शब्द',
      },
      {
        id: 'sec_sa',
        sectionCode: 'C',
        subType: 'SHORT',
        titleHi: 'लघु उत्तरीय प्रश्न (Short Answer)',
        titleEn: 'Short Answer Questions',
        questionRangeLabel: 'प्र. 17 से 22',
        questionCount: 6,
        marksPerQuestion: 3,
        totalMarks: 18,
        wordLimitHi: '30–40 शब्द',
      },
      {
        id: 'sec_la',
        sectionCode: 'D',
        subType: 'LONG',
        titleHi: 'दीर्घ उत्तरीय प्रश्न (Long Answer)',
        titleEn: 'Long Answer Questions',
        questionRangeLabel: 'प्र. 23 से 26',
        questionCount: 4,
        marksPerQuestion: 5,
        totalMarks: 20,
        wordLimitHi: '70–100 शब्द / विस्तृत हल',
      },
    ],
    difficultySplit: { easyPct: 20, averagePct: 50, difficultPct: 30 },
    competencySplit: { knowledgePct: 20, understandingPct: 50, applicationPct: 20, hotsPct: 10 },
    instructionsHi:
      '1. सभी 26 प्रश्न हल करना अनिवार्य है (म.प्र. राज्य शिक्षा केंद्र ब्लूप्रिंट अनुसार)।\n2. प्र. 1 से 10 वस्तुनिष्ठ (1-1 अंक), प्र. 11 से 16 अति लघु (2-2 अंक), प्र. 17 से 22 लघु (3-3 अंक) तथा प्र. 23 से 26 दीर्घ उत्तरीय (5-5 अंक) हैं।\n3. स्वच्छता, सही प्रश्न क्रमांक एवं आवश्यकतानुसार नामांकित चित्र बनाएं।',
    instructionsEn:
      '1. All 26 questions are compulsory as per MP Rajya Shiksha Kendra (RSK) Blueprint.\n2. Q.1–10 carry 1 mark each, Q.11–16 carry 2 marks each, Q.17–22 carry 3 marks each, and Q.23–26 carry 5 marks each.\n3. Write neat, clear answers and draw labeled diagrams wherever required.',
  },
  HALF_YEARLY_60: {
    patternId: 'HALF_YEARLY_60',
    titleHi: 'अर्धवार्षिक परीक्षा — RSK MP 60 अंक (26 प्रश्न) ब्लूप्रिंट',
    titleEn: 'Half-Yearly Exam — RSK MP 60 Marks (26 Questions) Blueprint',
    examHeaderHi: 'अर्धवार्षिक मूल्यांकन परीक्षा (म.प्र. राज्य शिक्षा केंद्र पैटर्न)',
    examHeaderEn: 'Half-Yearly Assessment Examination (MP RSK Pattern)',
    timeAllowedHi: '2 घंटे 30 मिनट (2.5 Hours)',
    maxMarks: 60,
    totalQuestions: 26,
    projectMarks: 20,
    halfYearlyMarks: 20,
    grandAnnualMarks: 100,
    sections: [
      {
        id: 'sec_mcq',
        sectionCode: 'A',
        subType: 'MCQ',
        titleHi: 'बहुविकल्पीय प्रश्न (MCQs)',
        titleEn: 'Multiple Choice Questions',
        questionRangeLabel: 'प्र. 1 से 5',
        questionCount: 5,
        marksPerQuestion: 1,
        totalMarks: 5,
        wordLimitHi: 'सही विकल्प चुनें',
      },
      {
        id: 'sec_fill',
        sectionCode: 'A',
        subType: 'FILL_BLANK',
        titleHi: 'रिक्त स्थानों की पूर्ति (Fill in the Blanks)',
        titleEn: 'Fill in the Blanks',
        questionRangeLabel: 'प्र. 6 से 10',
        questionCount: 5,
        marksPerQuestion: 1,
        totalMarks: 5,
        wordLimitHi: 'एक शब्द / अंक',
      },
      {
        id: 'sec_vsa',
        sectionCode: 'B',
        subType: 'VERY_SHORT',
        titleHi: 'अति लघु उत्तरीय प्रश्न (Very Short Answer)',
        titleEn: 'Very Short Answer Questions',
        questionRangeLabel: 'प्र. 11 से 16',
        questionCount: 6,
        marksPerQuestion: 2,
        totalMarks: 12,
        wordLimitHi: '1–2 वाक्य',
      },
      {
        id: 'sec_sa',
        sectionCode: 'C',
        subType: 'SHORT',
        titleHi: 'लघु उत्तरीय प्रश्न (Short Answer)',
        titleEn: 'Short Answer Questions',
        questionRangeLabel: 'प्र. 17 से 22',
        questionCount: 6,
        marksPerQuestion: 3,
        totalMarks: 18,
        wordLimitHi: '30–40 शब्द',
      },
      {
        id: 'sec_la',
        sectionCode: 'D',
        subType: 'LONG',
        titleHi: 'दीर्घ उत्तरीय प्रश्न (Long Answer)',
        titleEn: 'Long Answer Questions',
        questionRangeLabel: 'प्र. 23 से 26',
        questionCount: 4,
        marksPerQuestion: 5,
        totalMarks: 20,
        wordLimitHi: '70–100 शब्द',
      },
    ],
    difficultySplit: { easyPct: 25, averagePct: 50, difficultPct: 25 },
    competencySplit: { knowledgePct: 25, understandingPct: 50, applicationPct: 15, hotsPct: 10 },
    instructionsHi:
      '1. यह प्रश्न-पत्र म.प्र. राज्य शिक्षा केंद्र के अर्धवार्षिक पाठ्यक्रम (50% सिलेबस) एवं 60 अंक ब्लूप्रिंट पर आधारित है।\n2. सभी 26 प्रश्न अनिवार्य हैं। वार्षिक परीक्षा परिणाम में अर्धवार्षिक मूल्यांकन का 20% अधिभार (20 अंक) जोड़ा जाएगा।',
    instructionsEn:
      '1. Based on MP Rajya Shiksha Kendra Half-Yearly 60-Mark Blueprint (50% syllabus).\n2. All 26 questions are compulsory. 20% weightage (20 marks) carries forward to Annual Result.',
  },
  MONTHLY_20: {
    patternId: 'MONTHLY_20',
    titleHi: 'मासिक / त्रैमासिक मूल्यांकन — RSK MP 20 अंक ब्लूप्रिंट',
    titleEn: 'Monthly / Unit Assessment — RSK MP 20 Marks Blueprint',
    examHeaderHi: 'मासिक / इकाई मूल्यांकन परीक्षा (म.प्र. राज्य शिक्षा केंद्र)',
    examHeaderEn: 'Monthly / Unit Assessment (MP RSK Pattern)',
    timeAllowedHi: '1 घंटा (1 Hour)',
    maxMarks: 20,
    totalQuestions: 10,
    projectMarks: 0,
    halfYearlyMarks: 0,
    grandAnnualMarks: 20,
    sections: [
      {
        id: 'sec_mcq',
        sectionCode: 'A',
        subType: 'MCQ',
        titleHi: 'वस्तुनिष्ठ / रिक्त स्थान (Objective)',
        titleEn: 'Objective / Fill in Blanks',
        questionRangeLabel: 'प्र. 1 से 4',
        questionCount: 4,
        marksPerQuestion: 1,
        totalMarks: 4,
        wordLimitHi: '1 शब्द / विकल्प',
      },
      {
        id: 'sec_vsa',
        sectionCode: 'B',
        subType: 'VERY_SHORT',
        titleHi: 'अति लघु उत्तरीय (Very Short)',
        titleEn: 'Very Short Answer',
        questionRangeLabel: 'प्र. 5 से 7',
        questionCount: 3,
        marksPerQuestion: 2,
        totalMarks: 6,
        wordLimitHi: '1–2 वाक्य',
      },
      {
        id: 'sec_sa',
        sectionCode: 'C',
        subType: 'SHORT',
        titleHi: 'लघु उत्तरीय (Short Answer)',
        titleEn: 'Short Answer',
        questionRangeLabel: 'प्र. 8 से 9',
        questionCount: 2,
        marksPerQuestion: 3,
        totalMarks: 6,
        wordLimitHi: '30–40 शब्द',
      },
      {
        id: 'sec_la',
        sectionCode: 'D',
        subType: 'LONG',
        titleHi: 'दीर्घ उत्तरीय (Long Answer)',
        titleEn: 'Long Answer',
        questionRangeLabel: 'प्र. 10',
        questionCount: 1,
        marksPerQuestion: 4,
        totalMarks: 4,
        wordLimitHi: '50–60 शब्द',
      },
    ],
    difficultySplit: { easyPct: 30, averagePct: 50, difficultPct: 20 },
    competencySplit: { knowledgePct: 30, understandingPct: 45, applicationPct: 15, hotsPct: 10 },
    instructionsHi:
      '1. सभी 10 प्रश्न अनिवार्य हैं। पूर्णांक 20 अंक।\n2. प्रत्येक प्रश्न के सामने उसके अंक दर्शाए गए हैं।',
    instructionsEn:
      '1. All 10 questions are compulsory. Maximum Marks: 20.\n2. Marks are indicated against each question.',
  },
  PRE_PRIMARY_50: {
    patternId: 'PRE_PRIMARY_50',
    titleHi: 'बालवाटिका (Nursery / LKG / UKG) — FLN 50 अंक पैटर्न',
    titleEn: 'Pre-Primary (Nursery / LKG / UKG) — FLN 50 Marks Pattern',
    examHeaderHi: 'बालवाटिका समग्र मूल्यांकन वर्कशीट (NEP 2020 · RSK MP FLN)',
    examHeaderEn: 'Balvatika Holistic Assessment Worksheet (NEP 2020 · RSK MP FLN)',
    timeAllowedHi: '1 घंटा 30 मिनट (1.5 Hours)',
    maxMarks: 50,
    totalQuestions: 10,
    projectMarks: 20,
    halfYearlyMarks: 0,
    grandAnnualMarks: 50,
    sections: [
      {
        id: 'sec_mcq',
        sectionCode: 'A',
        subType: 'MCQ',
        titleHi: 'चित्र पहचान / मिलान (Picture & Matching)',
        titleEn: 'Picture Recognition & Matching',
        questionRangeLabel: 'प्र. 1 से 3',
        questionCount: 3,
        marksPerQuestion: 4,
        totalMarks: 12,
        wordLimitHi: 'सही जोड़ी मिलाएं / गोला लगाएं',
      },
      {
        id: 'sec_vsa',
        sectionCode: 'B',
        subType: 'VERY_SHORT',
        titleHi: 'अक्षर / अंक लेखन व रिक्त स्थान (Writing / Tracing)',
        titleEn: 'Letter / Number Writing & Missing Fill',
        questionRangeLabel: 'प्र. 4 से 6',
        questionCount: 3,
        marksPerQuestion: 4,
        totalMarks: 12,
        wordLimitHi: 'अक्षर / गिनती लिखें',
      },
      {
        id: 'sec_sa',
        sectionCode: 'C',
        subType: 'ORAL_ACTIVITY',
        titleHi: 'मौखिक पठन व कविता (Oral Reading & Rhymes)',
        titleEn: 'Oral Recognition, Rhymes & Phonics',
        questionRangeLabel: 'प्र. 7 से 8',
        questionCount: 2,
        marksPerQuestion: 8,
        totalMarks: 16,
        wordLimitHi: 'मौखिक मूल्यांकन',
      },
      {
        id: 'sec_la',
        sectionCode: 'D',
        subType: 'ORAL_ACTIVITY',
        titleHi: 'रंग भरना / रचनात्मक गतिविधि (Coloring & Activity)',
        titleEn: 'Coloring, Craft & Motor Skill Activity',
        questionRangeLabel: 'प्र. 9 से 10',
        questionCount: 2,
        marksPerQuestion: 5,
        totalMarks: 10,
        wordLimitHi: 'चित्र में रंग भरें / गतिविधि',
      },
    ],
    difficultySplit: { easyPct: 50, averagePct: 40, difficultPct: 10 },
    competencySplit: { knowledgePct: 35, understandingPct: 35, applicationPct: 20, hotsPct: 10 },
    instructionsHi:
      '1. यह बालवाटिका (Nursery/LKG/UKG) की गतिविधि एवं आनंदमयी FLN मूल्यांकन शीट है।\n2. शिक्षक बच्चों को प्रश्न पढ़कर सुनाएं एवं मौखिक/गतिविधि के अंक साथ में दर्ज करें।',
    instructionsEn:
      '1. Joyful NEP 2020 / RSK MP FLN Worksheet for Nursery, LKG & UKG.\n2. Teachers should read prompts aloud and record Oral & Activity scores alongside written tasks.',
  },
};

export interface RskBlueprintComplianceSection {
  rule: RskBlueprintSectionRule;
  actualCount: number;
  actualMarks: number;
  countMatch: boolean;
  marksMatch: boolean;
}

export interface RskBlueprintComplianceReport {
  blueprint: RskBlueprintTemplate;
  sectionSummary: {
    sectionCode: 'A' | 'B' | 'C' | 'D';
    labelHi: string;
    targetCount: number;
    actualCount: number;
    targetMarks: number;
    actualMarks: number;
    isExact: boolean;
  }[];
  totalTargetQuestions: number;
  totalActualQuestions: number;
  totalTargetMarks: number;
  totalActualMarks: number;
  isFullyCompliant: boolean;
}

export function analyzePaperAgainstRskBlueprint(
  questions: Array<{ section: 'A' | 'B' | 'C' | 'D'; marks: number }>,
  patternId: RskExamPatternId
): RskBlueprintComplianceReport {
  const blueprint = RSK_BLUEPRINT_TEMPLATES[patternId] || RSK_BLUEPRINT_TEMPLATES.ANNUAL_60;
  const secOrder: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const secLabels: Record<'A' | 'B' | 'C' | 'D', string> = {
    A: 'खंड अ (वस्तुनिष्ठ / MCQ + रिक्त स्थान)',
    B: 'खंड ब (अति लघु उत्तरीय)',
    C: 'खंड स (लघु उत्तरीय)',
    D: 'खंड द (दीर्घ उत्तरीय)',
  };

  const sectionSummary = secOrder.map((code) => {
    const rules = blueprint.sections.filter((s) => s.sectionCode === code);
    const targetCount = rules.reduce((sum, r) => sum + r.questionCount, 0);
    const targetMarks = rules.reduce((sum, r) => sum + r.totalMarks, 0);
    const matchingQs = questions.filter((q) => q.section === code);
    const actualCount = matchingQs.length;
    const actualMarks = matchingQs.reduce((sum, q) => sum + Number(q.marks || 0), 0);
    return {
      sectionCode: code,
      labelHi: secLabels[code],
      targetCount,
      actualCount,
      targetMarks,
      actualMarks,
      isExact: actualCount === targetCount && actualMarks === targetMarks,
    };
  });

  const totalActualQuestions = questions.length;
  const totalActualMarks = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  return {
    blueprint,
    sectionSummary,
    totalTargetQuestions: blueprint.totalQuestions,
    totalActualQuestions,
    totalTargetMarks: blueprint.maxMarks,
    totalActualMarks,
    isFullyCompliant:
      totalActualQuestions === blueprint.totalQuestions &&
      totalActualMarks === blueprint.maxMarks &&
      sectionSummary.every((s) => s.isExact),
  };
}

interface SubjectQuestionBank {
  mcq: Array<{ hi: string; en: string }>;
  fillBlank: Array<{ hi: string; en: string }>;
  veryShort: Array<{ hi: string; en: string }>;
  short: Array<{ hi: string; en: string }>;
  long: Array<{ hi: string; en: string }>;
}

const RSK_SUBJECT_BANKS: Record<string, SubjectQuestionBank> = {
  Mathematics: {
    mcq: [
      {
        hi: 'परिमेय संख्याओं का योज्य तत्समक (Additive Identity) होता है: (A) 1  (B) 0  (C) -1  (D) 2',
        en: 'The additive identity for rational numbers is: (A) 1  (B) 0  (C) -1  (D) 2',
      },
      {
        hi: 'यदि किसी वर्ग की भुजा 6 सेमी है, तो उसका परिमाप होगा: (A) 12 सेमी  (B) 18 सेमी  (C) 24 सेमी  (D) 36 सेमी',
        en: 'If the side of a square is 6 cm, its perimeter will be: (A) 12 cm  (B) 18 cm  (C) 24 cm  (D) 36 cm',
      },
      {
        hi: 'त्रिभुज के तीनों अंतः कोणों का योग होता है: (A) 90°  (B) 180°  (C) 270°  (D) 360°',
        en: 'The sum of the three interior angles of a triangle is: (A) 90°  (B) 180°  (C) 270°  (D) 360°',
      },
      {
        hi: 'संख्या 144 का वर्गमूल है: (A) 11  (B) 12  (C) 13  (D) 14',
        en: 'The square root of 144 is: (A) 11  (B) 12  (C) 13  (D) 14',
      },
      {
        hi: '3/4 को प्रतिशत में बदलने पर प्राप्त होगा: (A) 25%  (B) 50%  (C) 75%  (D) 80%',
        en: 'Converting 3/4 into percentage gives: (A) 25%  (B) 50%  (C) 75%  (D) 80%',
      },
    ],
    fillBlank: [
      { hi: 'किसी संख्या और उसके व्युत्क्रम का गुणनफल सदैव ______ होता है।', en: 'The product of a non-zero number and its reciprocal is always ______.' },
      { hi: '1 किलोमीटर में ______ मीटर होते हैं।', en: 'There are ______ metres in 1 kilometre.' },
      { hi: 'आयत का क्षेत्रफल = लंबाई × ______ होता है।', en: 'Area of a rectangle = Length × ______.' },
      { hi: 'सबसे छोटी अभाज्य संख्या ______ है।', en: 'The smallest prime number is ______.' },
      { hi: 'घड़ी में 3:00 बजे दोनों सुइयों के बीच ______ का कोण बनता है।', en: 'At 3:00, the angle between the hands of a clock is ______.' },
    ],
    veryShort: [
      { hi: 'समीकरण 2x + 7 = 19 को हल कीजिए।', en: 'Solve the equation: 2x + 7 = 19.' },
      { hi: 'संख्या 36 और 48 का महत्तम समापवर्तक (HCF) ज्ञात कीजिए।', en: 'Find the HCF of 36 and 48.' },
      { hi: '250 का 20% ज्ञात कीजिए।', en: 'Find 20% of 250.' },
      { hi: 'एक समबाहु त्रिभुज की परिभाषा लिखिए।', en: 'Define an equilateral triangle.' },
      { hi: 'मान ज्ञात कीजिए: 3/5 + 7/10।', en: 'Evaluate: 3/5 + 7/10.' },
      { hi: 'संख्या 64 का घनमूल (Cube Root) ज्ञात कीजिए।', en: 'Find the cube root of 64.' },
    ],
    short: [
      { hi: 'एक आयताकार मैदान की लंबाई 45 मी. और चौड़ाई 30 मी. है। इसका परिमाप एवं क्षेत्रफल ज्ञात कीजिए।', en: 'A rectangular field is 45 m long and 30 m wide. Find its perimeter and area.' },
      { hi: '₹4,000 पर 5% वार्षिक ब्याज की दर से 3 वर्ष का साधारण ब्याज ज्ञात कीजिए।', en: 'Find the Simple Interest on ₹4,000 at 5% per annum for 3 years.' },
      { hi: 'यदि 12 कॉपियों का मूल्य ₹180 है, तो 18 कॉपियों का मूल्य ज्ञात कीजिए।', en: 'If 12 notebooks cost ₹180, find the cost of 18 notebooks.' },
      { hi: 'अभाज्य गुणनखंड विधि से 729 का वर्गमूल ज्ञात कीजिए।', en: 'Find the square root of 729 using prime factorisation.' },
      { hi: 'एक वृत्त की त्रिज्या 7 सेमी है। इसकी परिधि और क्षेत्रफल ज्ञात कीजिए (π = 22/7)।', en: 'The radius of a circle is 7 cm. Find its circumference and area (π = 22/7).' },
      { hi: 'सरल कीजिए: (3x + 4y) + (5x - 2y) - (2x + y)।', en: 'Simplify: (3x + 4y) + (5x - 2y) - (2x + y).' },
    ],
    long: [
      { hi: 'किसी त्रिभुज के कोणों का अनुपात 2 : 3 : 4 है। त्रिभुज के तीनों कोणों का मान ज्ञात कीजिए एवं त्रिभुज का प्रकार बताइए।', en: 'The angles of a triangle are in the ratio 2 : 3 : 4. Find all three angles and state the type of triangle.' },
      { hi: 'एक दुकानदार ने एक साइकिल ₹3,200 में खरीदी और ₹3,680 में बेच दी। उसे कुल कितना लाभ और कितने प्रतिशत लाभ हुआ?', en: 'A shopkeeper bought a bicycle for ₹3,200 and sold it for ₹3,680. Find his total profit and profit percentage.' },
      { hi: 'निम्नलिखित आंकड़ों का माध्य (Mean) एवं बहुलक (Mode) ज्ञात कीजिए: 12, 15, 18, 15, 20, 15, 25, 16।', en: 'Find the Mean and Mode of the following data: 12, 15, 18, 15, 20, 15, 25, 16.' },
      { hi: 'एक कमरे की लंबाई 8 मी., चौड़ाई 6 मी. और ऊँचाई 4 मी. है। इसकी चारों दीवारों पर ₹15 प्रति वर्ग मीटर की दर से सफेदी कराने का खर्च ज्ञात कीजिए।', en: 'A room is 8 m long, 6 m wide and 4 m high. Find the cost of whitewashing its four walls at ₹15 per sq. metre.' },
    ],
  },
  Science: {
    mcq: [
      { hi: 'प्रकाश संश्लेषण की प्रक्रिया में पौधे कौन-सी गैस छोड़ते हैं? (A) CO₂  (B) ऑक्सीजन  (C) नाइट्रोजन  (D) हाइड्रोजन', en: 'Which gas is released by plants during photosynthesis? (A) CO₂  (B) Oxygen  (C) Nitrogen  (D) Hydrogen' },
      { hi: 'विटामिन C की कमी से कौन-सा रोग होता है? (A) रतौंधी  (B) बेरी-बेरी  (C) स्कर्वी  (D) रिकेट्स', en: 'Deficiency of Vitamin C causes: (A) Night blindness  (B) Beri-Beri  (C) Scurvy  (D) Rickets' },
      { hi: 'बल (Force) का SI मात्रक है: (A) मीटर  (B) न्यूटन  (C) जूल  (D) वाट', en: 'The SI unit of Force is: (A) Metre  (B) Newton  (C) Joule  (D) Watt' },
      { hi: 'कोशिका का ऊर्जा गृह (Powerhouse) किसे कहते हैं? (A) केंद्रक  (B) माइटोकॉन्ड्रिया  (C) रिक्तिका  (D) राइबोसोम', en: 'Which organelle is known as the powerhouse of the cell? (A) Nucleus  (B) Mitochondria  (C) Vacuole  (D) Ribosome' },
      { hi: 'निम्नलिखित में से विद्युत का सुचालक है: (A) रबर  (B) प्लास्टिक  (C) ताँबा  (D) सूखी लकड़ी', en: 'Which of the following is a good conductor of electricity? (A) Rubber  (B) Plastic  (C) Copper  (D) Dry wood' },
    ],
    fillBlank: [
      { hi: 'वायुमंडल में सर्वाधिक मात्रा में ______ गैस पाई जाती है।', en: '______ gas is present in the largest amount in the atmosphere.' },
      { hi: 'मानव शरीर का सामान्य तापमान ______ °C होता है।', en: 'The normal body temperature of a human being is ______ °C.' },
      { hi: 'पौधों में जल का संवहन ______ ऊतक द्वारा होता है।', en: 'Water in plants is transported by ______ tissue.' },
      { hi: 'जल का रासायनिक सूत्र ______ है।', en: 'The chemical formula of water is ______.' },
      { hi: 'ध्वनि का संचरण ______ में नहीं हो सकता।', en: 'Sound cannot travel through ______.' },
    ],
    veryShort: [
      { hi: 'प्रकाश संश्लेषण किसे कहते हैं? समीकरण लिखिए।', en: 'What is photosynthesis? Write its equation.' },
      { hi: 'खरीफ एवं रबी की दो-दो फसलों के नाम लिखिए।', en: 'Write two examples each of Kharif and Rabi crops.' },
      { hi: 'भौतिक परिवर्तन और रासायनिक परिवर्तन का एक-एक उदाहरण दीजिए।', en: 'Give one example each of physical change and chemical change.' },
      { hi: 'घर्षण बल किसे कहते हैं?', en: 'What is frictional force?' },
      { hi: 'संतुलित आहार से आप क्या समझते हैं?', en: 'What do you understand by a balanced diet?' },
      { hi: 'दो नवीकरणीय ऊर्जा स्रोतों के नाम लिखिए।', en: 'Name two renewable sources of energy.' },
    ],
    short: [
      { hi: 'पादप कोशिका एवं जंतु कोशिका में कोई तीन अंतर लिखिए।', en: 'Write any three differences between a plant cell and an animal cell.' },
      { hi: 'धातु और अधातु के तीन भौतिक गुणों की तुलना कीजिए।', en: 'Compare any three physical properties of metals and non-metals.' },
      { hi: 'जल संरक्षण के कोई तीन प्रमुख उपाय लिखिए।', en: 'Write any three important methods of water conservation.' },
      { hi: 'सूक्ष्मजीव हमारे लिए किस प्रकार मित्रवत (उपयोगी) हैं? तीन बिंदु लिखिए।', en: 'How are microorganisms useful to us? Write three points.' },
      { hi: 'अम्ल और क्षार में तीन अंतर स्पष्ट कीजिए।', en: 'State three differences between acids and bases.' },
      { hi: 'विद्युत परिपथ में फ्यूज का क्या महत्व है?', en: 'What is the importance of a fuse in an electric circuit?' },
    ],
    long: [
      { hi: 'मानव पाचन तंत्र का स्वच्छ एवं नामांकित चित्र बनाकर प्रमुख अंगों के कार्य समझाइए।', en: 'Draw a neat labeled diagram of the Human Digestive System and explain the functions of its main organs.' },
      { hi: 'पर्यावरण प्रदूषण के मुख्य प्रकार (वायु, जल एवं मृदा प्रदूषण) तथा उनकी रोकथाम के उपाय विस्तार से लिखिए।', en: 'Explain the main types of environmental pollution (air, water, soil) and measures to control them.' },
      { hi: 'प्रकाश के परावर्तन के नियम लिखिए तथा समतल दर्पण द्वारा बनने वाले प्रतिबिंब की विशेषताएँ बताइए।', en: 'State the laws of reflection of light and list the characteristics of an image formed by a plane mirror.' },
      { hi: 'फसल उत्पादन के प्रमुख चरणों (मिट्टी तैयार करना, बुआई, सिंचाई, कटाई व भंडारण) का संक्षिप्त वर्णन कीजिए।', en: 'Briefly describe the main steps of crop production (soil preparation, sowing, irrigation, harvesting & storage).' },
    ],
  },
  Hindi: {
    mcq: [
      { hi: '‘वर दे, वीणावादिनी वर दे’ कविता के रचयिता हैं: (A) मैथिलीशरण गुप्त  (B) सूर्यकांत त्रिपाठी निराला  (C) महादेवी वर्मा  (D) सुभद्रा कुमारी चौहान', en: 'Who is the poet of "Var De Veenavadini Var De"? (A) M. Gupt  (B) Suryakant Tripathi Nirala  (C) Mahadevi Verma  (D) S.K. Chauhan' },
      { hi: 'मध्य प्रदेश की जीवन रेखा किस नदी को कहा जाता है? (A) गंगा  (B) नर्मदा  (C) यमुना  (D) कावेरी', en: 'Which river is known as the lifeline of Madhya Pradesh? (A) Ganga  (B) Narmada  (C) Yamuna  (D) Kaveri' },
      { hi: '‘सूर्य’ शब्द का पर्यायवाची नहीं है: (A) दिनकर  (B) भास्कर  (C) रवि  (D) शशि', en: 'Which is NOT a synonym of Surya? (A) Dinkar  (B) Bhaskar  (C) Ravi  (D) Shashi' },
      { hi: 'संज्ञा के मुख्य भेद कितने होते हैं? (A) दो  (B) तीन  (C) चार  (D) छह', en: 'How many main kinds of Noun (Sangya) are there in Hindi? (A) 2  (B) 3  (C) 4  (D) 6' },
      { hi: '‘ईमानदार’ शब्द का विलोम शब्द है: (A) सच्चा  (B) बेईमान  (C) बुद्धिमान  (D) परिश्रमी', en: 'What is the antonym of "Imaandar"? (A) Sachcha  (B) Beimaan  (C) Buddhimaan  (D) Parishrami' },
    ],
    fillBlank: [
      { hi: 'हिन्दी भाषा की लिपि ______ है।', en: 'The script of the Hindi language is ______.' },
      { hi: 'संज्ञा के स्थान पर प्रयुक्त होने वाले शब्दों को ______ कहते हैं।', en: 'Words used in place of a noun are called ______.' },
      { hi: '‘नौ दो ग्यारह होना’ मुहावरे का अर्थ ______ है।', en: 'The idiom "Nau do gyarah hona" means ______.' },
      { hi: 'प्रतिवर्ष 14 सितम्बर को ______ दिवस मनाया जाता है।', en: 'Every year on 14th September, ______ Day is celebrated.' },
      { hi: 'उपसर्ग शब्द के ______ में जुड़ते हैं।', en: 'Prefixes (Upsarg) are added at the ______ of a word.' },
    ],
    veryShort: [
      { hi: 'कवि माँ सरस्वती से क्या वरदान माँग रहा है?', en: 'What boon does the poet ask from Goddess Saraswati?' },
      { hi: 'विशेषण की परिभाषा उदाहरण सहित लिखिए।', en: 'Define Adjective (Visheshan) with examples.' },
      { hi: 'तत्सम एवं तद्भव शब्द के दो-दो उदाहरण लिखिए।', en: 'Write two examples each of Tatsam and Tadbhav words.' },
      { hi: 'निम्न शब्दों का संधि-विच्छेद कीजिए: विद्यालय, हिमालय।', en: 'Perform Sandhi-Vichchhed: Vidyalaya, Himalaya.' },
      { hi: 'मध्य प्रदेश के किन्हीं दो ऐतिहासिक पर्यटन स्थलों के नाम लिखिए।', en: 'Name any two historical tourist places of Madhya Pradesh.' },
      { hi: 'मुहावरे का वाक्य में प्रयोग कीजिए: ‘आँखों का तारा’।', en: 'Use the idiom "Aankhon ka taara" in a sentence.' },
    ],
    short: [
      { hi: 'संधि किसे कहते हैं? स्वर संधि के मुख्य प्रकारों के नाम लिखिए।', en: 'What is Sandhi? Name the main types of Swar Sandhi.' },
      { hi: 'वृक्ष हमारे जीवन के लिए क्यों आवश्यक हैं? कोई तीन कारण लिखिए।', en: 'Why are trees essential for our life? Write any three reasons.' },
      { hi: 'काल (Tense) कितने प्रकार के होते हैं? प्रत्येक का एक-एक उदाहरण लिखिए।', en: 'How many types of Tense (Kaal) are there? Give one example of each.' },
      { hi: 'अपनी पाठ्यपुस्तक की किसी एक कविता की चार पंक्तियाँ शुद्ध वर्तनी में लिखिए।', en: 'Write four lines of any poem from your textbook with correct spelling.' },
      { hi: 'समास की परिभाषा लिखकर द्वंद्व व द्विगु समास के दो-दो उदाहरण दीजिए।', en: 'Define Samas and give two examples each of Dwandwa and Dwigu Samas.' },
      { hi: 'स्वच्छ भारत अभियान का हमारे विद्यालय और गाँव पर क्या प्रभाव पड़ा है? संक्षेप में लिखिए।', en: 'Write briefly about the impact of Swachh Bharat Abhiyan on our school and village.' },
    ],
    long: [
      { hi: 'अपने विद्यालय के प्राचार्य महोदय को 3 दिन के बीमारी के अवकाश (छुट्टी) हेतु प्रार्थना-पत्र लिखिए।', en: 'Write an application to your School Principal requesting 3 days of sick leave.' },
      { hi: 'निम्नलिखित में से किसी एक विषय पर लगभग 100 शब्दों में निबंध लिखिए: (अ) मेरा विद्यालय  (ब) पर्यावरण संरक्षण  (स) विज्ञान के चमत्कार।', en: 'Write an essay (approx. 100 words) on any ONE: (a) My School  (b) Environment Conservation  (c) Wonders of Science.' },
      { hi: 'अपठित गद्यांश पढ़कर दिए गए प्रश्नों के उत्तर लिखिए: "समय अमूल्य धन है। जो विद्यार्थी समय का सदुपयोग करते हैं, वे जीवन में अवश्य सफल होते हैं। बीता हुआ समय कभी लौटकर नहीं आता। अतः हमें प्रतिदिन समय-सारणी बनाकर अध्ययन करना चाहिए।" — (1) गद्यांश का उचित शीर्षक लिखिए (2) कौन विद्यार्थी सफल होते हैं? (3) हमें अध्ययन कैसे करना चाहिए?', en: 'Read the unseen Hindi passage above and answer: (1) Suitable title (2) Which students succeed? (3) How should we study?' },
      { hi: 'दीपावली अथवा स्वतंत्रता दिवस पर्व के महत्व एवं मनाने की विधि का सुंदर वर्णन कीजिए।', en: 'Describe the significance and celebration of Diwali or Independence Day.' },
    ],
  },
  English: {
    mcq: [
      { hi: 'Fill correct article: He is ___ honest boy. (A) a  (B) an  (C) the  (D) none', en: 'Choose the correct article: He is ___ honest boy. (A) a  (B) an  (C) the  (D) none' },
      { hi: 'What is the plural of "Child"? (A) Childs  (B) Childes  (C) Children  (D) Childrens', en: 'What is the plural of "Child"? (A) Childs  (B) Childes  (C) Children  (D) Childrens' },
      { hi: 'Choose the opposite of "Brave": (A) Strong  (B) Coward  (C) Kind  (D) Wise', en: 'Choose the antonym of "Brave": (A) Strong  (B) Coward  (C) Kind  (D) Wise' },
      { hi: 'The past tense of "Write" is: (A) Writed  (B) Written  (C) Wrote  (D) Writing', en: 'The past tense of "Write" is: (A) Writed  (B) Written  (C) Wrote  (D) Writing' },
      { hi: 'Kanha Kisli National Park is located in: (A) Bihar  (B) Madhya Pradesh  (C) Gujarat  (D) Assam', en: 'Kanha Kisli National Park is located in: (A) Bihar  (B) Madhya Pradesh  (C) Gujarat  (D) Assam' },
    ],
    fillBlank: [
      { hi: 'The sun ______ in the east. (rise / rises)', en: 'The sun ______ in the east. (rise / rises)' },
      { hi: 'She has been reading ______ morning. (since / for)', en: 'She has been reading ______ morning. (since / for)' },
      { hi: 'The book is lying ______ the table. (on / in)', en: 'The book is lying ______ the table. (on / in)' },
      { hi: 'Opposite gender of "King" is ______.', en: 'The feminine gender of "King" is ______.' },
      { hi: 'Comparative degree of "Good" is ______.', en: 'The comparative degree of "Good" is ______.' },
    ],
    veryShort: [
      { hi: 'Change into Negative: "Rohan plays cricket daily."', en: 'Change into Negative sentence: "Rohan plays cricket daily."' },
      { hi: 'Write the rhyming words for: (a) Light  (b) Tree.', en: 'Write two rhyming words each for: (a) Light  (b) Tree.' },
      { hi: 'Define Noun with two examples.', en: 'Define Noun and give two examples.' },
      { hi: 'Rearrange to make a meaningful sentence: "school / I / my / love".', en: 'Rearrange the words into a meaningful sentence: "school / I / my / love".' },
      { hi: 'Write Past and Past Participle forms of: Go, Eat.', en: 'Write the Past and Past Participle forms of: Go, Eat.' },
      { hi: 'Translate into English: "यह मेरा विद्यालय है। मैं रोज़ स्कूल जाता हूँ।"', en: 'Translate into English: "यह मेरा विद्यालय है। मैं रोज़ स्कूल जाता हूँ।"' },
    ],
    short: [
      { hi: 'Write 4 lines of any poem from your English textbook.', en: 'Write four lines of any poem from your English textbook.' },
      { hi: 'Change the Voice: (1) Ram reads a book. (2) She wrote a letter.', en: 'Change into Passive Voice: (1) Ram reads a book. (2) She wrote a letter.' },
      { hi: 'Write three sentences about "Importance of Trees".', en: 'Write three meaningful sentences on "Importance of Trees".' },
      { hi: 'Fill in the blanks with Prepositions (in, at, to): (1) I go ___ school. (2) He lives ___ Nagora. (3) The school starts ___ 8 AM.', en: 'Fill correct prepositions (in, at, to): (1) I go ___ school. (2) He lives ___ Nagora. (3) School starts ___ 8 AM.' },
      { hi: 'Write one word for the following: (1) One who teaches students (2) One who treats patients (3) A place where books are kept.', en: 'Give one word for: (1) One who teaches (2) One who treats patients (3) A place where books are kept.' },
      { hi: 'Punctuate the following sentence: "ravi and meera went to bhopal on monday"', en: 'Rewrite with correct punctuation: "ravi and meera went to bhopal on monday"' },
    ],
    long: [
      { hi: 'Write an application to the Principal of your school requesting 3 days leave as you have to attend your sister\'s wedding.', en: 'Write an application to your Principal requesting 3 days leave for your sister\'s wedding.' },
      { hi: 'Write a paragraph / essay (80–100 words) on ANY ONE: (a) My School  (b) My Best Friend  (c) A Great Leader.', en: 'Write a short essay (80–100 words) on ANY ONE: (a) My School  (b) My Best Friend  (c) A Great Leader.' },
      { hi: 'Read the passage and answer: "Trees are our best friends. They give us fresh air, fruits, wood and shade. They also bring rain and prevent soil erosion. We must plant more trees." — (1) Who are our best friends? (2) What do trees give us? (3) Write opposite of "fresh".', en: 'Read the unseen passage carefully and answer all 3 questions below it.' },
      { hi: 'Write a letter to your friend inviting him/her to your birthday party.', en: 'Write a friendly letter inviting your friend to attend your birthday party.' },
    ],
  },
  'Social Science': {
    mcq: [
      { hi: 'भारतीय संविधान कब लागू हुआ? (A) 15 अगस्त 1947  (B) 26 जनवरी 1950  (C) 26 नवम्बर 1949  (D) 2 अक्टूबर 1950', en: 'When did the Constitution of India come into force? (A) 15 Aug 1947  (B) 26 Jan 1950  (C) 26 Nov 1949  (D) 2 Oct 1950' },
      { hi: 'मध्य प्रदेश की राजधानी है: (A) इंदौर  (B) उज्जैन  (C) भोपाल  (D) ग्वालियर', en: 'The capital of Madhya Pradesh is: (A) Indore  (B) Ujjain  (C) Bhopal  (D) Gwalior' },
      { hi: 'सौरमंडल का सबसे बड़ा ग्रह है: (A) पृथ्वी  (B) मंगल  (C) बृहस्पति  (D) शनि', en: 'The largest planet in the Solar System is: (A) Earth  (B) Mars  (C) Jupiter  (D) Saturn' },
      { hi: '1857 के स्वतंत्रता संग्राम में झाँसी का नेतृत्व किसने किया? (A) रानी लक्ष्मीबाई  (B) तात्या टोपे  (C) नाना साहेब  (D) कुँवर सिंह', en: 'Who led the 1857 revolt in Jhansi? (A) Rani Lakshmibai  (B) Tatya Tope  (C) Nana Saheb  (D) Kunwar Singh' },
      { hi: 'ग्राम पंचायत का मुखिया कहलाता है: (A) कलेक्टर  (B) सरपंच  (C) विधायक  (D) सांसद', en: 'The head of a Gram Panchayat is called: (A) Collector  (B) Sarpanch  (C) MLA  (D) MP' },
    ],
    fillBlank: [
      { hi: 'भारत के संविधान के जनक डॉ. ______ को कहा जाता है।', en: 'Dr. ______ is known as the Father of the Indian Constitution.' },
      { hi: 'पृथ्वी के लगभग ______ प्रतिशत भाग पर जल है।', en: 'About ______ percent of the Earth is covered with water.' },
      { hi: 'साँची का प्रसिद्ध स्तूप ______ राज्य में स्थित है।', en: 'The famous Sanchi Stupa is located in ______ state.' },
      { hi: 'भारत में मतदान की न्यूनतम आयु ______ वर्ष है।', en: 'The minimum voting age in India is ______ years.' },
      { hi: 'सौरमंडल के केंद्र में ______ स्थित है।', en: 'The ______ is located at the centre of the Solar System.' },
    ],
    veryShort: [
      { hi: 'लोकतंत्र (Democracy) किसे कहते हैं?', en: 'What is Democracy?' },
      { hi: 'पृथ्वी को ‘नीला ग्रह’ क्यों कहा जाता है?', en: 'Why is Earth called the "Blue Planet"?' },
      { hi: 'भारतीय नागरिकों के किन्हीं दो मौलिक अधिकारों के नाम लिखिए।', en: 'Name any two Fundamental Rights of Indian citizens.' },
      { hi: 'नवीकरणीय एवं अनवीकरणीय संसाधन के दो-दो उदाहरण लिखिए।', en: 'Give two examples each of renewable and non-renewable resources.' },
      { hi: 'ग्राम सभा किसे कहते हैं?', en: 'What is a Gram Sabha?' },
      { hi: 'मध्य प्रदेश की दो प्रमुख नदियों के नाम लिखिए।', en: 'Name any two major rivers of Madhya Pradesh.' },
    ],
    short: [
      { hi: 'ग्राम पंचायत के कोई तीन प्रमुख कार्य लिखिए।', en: 'Write any three important functions of a Gram Panchayat.' },
      { hi: '1857 के स्वतंत्रता संग्राम के तीन प्रमुख कारण लिखिए।', en: 'Write three major causes of the Revolt of 1857.' },
      { hi: 'मृदा अपरदन क्या है? इसे रोकने के तीन उपाय लिखिए।', en: 'What is soil erosion? Write three ways to prevent it.' },
      { hi: 'संसद के दोनों सदनों (लोकसभा और राज्यसभा) में तीन अंतर लिखिए।', en: 'Write three differences between Lok Sabha and Rajya Sabha.' },
      { hi: 'भारतीय संविधान की प्रमुख तीन विशेषताएँ लिखिए।', en: 'Write three salient features of the Indian Constitution.' },
      { hi: 'कृषि के प्रमुख प्रकारों (निर्वाह कृषि एवं वाणिज्यिक कृषि) को समझाइए।', en: 'Explain subsistence farming and commercial farming.' },
    ],
    long: [
      { hi: 'भारत के स्वतंत्रता आंदोलन में महात्मा गांधी के योगदान का विस्तार से वर्णन कीजिए।', en: 'Describe the contribution of Mahatma Gandhi in India\'s Freedom Struggle.' },
      { hi: 'भारतीय नागरिकों के प्रमुख मौलिक अधिकारों एवं मौलिक कर्तव्यों का वर्णन कीजिए।', en: 'Describe the Fundamental Rights and Fundamental Duties of Indian citizens.' },
      { hi: 'भारत के मानचित्र (या विवरण) में निम्नलिखित को दर्शाइए/समझाइए: (1) मध्य प्रदेश (2) हिमालय पर्वत (3) नर्मदा नदी (4) अरब सागर (5) बंगाल की खाड़ी।', en: 'Explain/locate the following in India: (1) Madhya Pradesh (2) Himalayas (3) Narmada River (4) Arabian Sea (5) Bay of Bengal.' },
      { hi: 'वन संरक्षण क्यों आवश्यक है? वन्यजीव एवं वनों की सुरक्षा के पाँच उपाय लिखिए।', en: 'Why is forest conservation essential? Write five measures to protect forests and wildlife.' },
    ],
  },
};

function generatePrePrimaryQuestions(subject: string): RskBlueprintQuestionItem[] {
  const s = subject.toLowerCase();
  const isMath = s.includes('math') || s.includes('गणित');
  const isHindi = s.includes('hindi') || s.includes('हिन्दी');

  const items: Array<{ section: 'A' | 'B' | 'C' | 'D'; hi: string; en: string; marks: number; subType: RskBlueprintSectionRule['subType'] }> = isMath
    ? [
        { section: 'A', hi: 'चित्र गिनकर सही संख्या से मिलान कीजिए (1 से 10)।', en: 'Count the pictures and match with the correct number (1 to 10).', marks: 4, subType: 'MCQ' },
        { section: 'A', hi: 'सबसे बड़ी संख्या पर गोला (○) लगाइए: (4, 9, 2) | (7, 3, 8)।', en: 'Circle the biggest number: (4, 9, 2) | (7, 3, 8).', marks: 4, subType: 'MCQ' },
        { section: 'A', hi: 'समान आकृति (गोल, त्रिकोण, चौकोर) का मिलान कीजिए।', en: 'Match the same shapes (Circle, Triangle, Square).', marks: 4, subType: 'MCQ' },
        { section: 'B', hi: 'छूटी हुई गिनती लिखिए: 1, __, 3, __, 5, __, 7, __, 9, __।', en: 'Write missing numbers: 1, __, 3, __, 5, __, 7, __, 9, __.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'B', hi: 'बाद की संख्या (What comes after) लिखिए: 4 → __, 7 → __, 9 → __, 12 → __।', en: 'Write what comes after: 4 → __, 7 → __, 9 → __, 12 → __.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'B', hi: 'सरल जोड़ (Picture Addition): 2 + 1 = __, 3 + 2 = __, 4 + 1 = __, 2 + 2 = __।', en: 'Simple Addition: 2 + 1 = __, 3 + 2 = __, 4 + 1 = __, 2 + 2 = __.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'C', hi: 'मौखिक गिनती सुनाइए (1 से 50 तक) एवं 2 का पहाड़ा।', en: 'Oral Counting (1 to 50) & Number Recognition.', marks: 8, subType: 'ORAL_ACTIVITY' },
        { section: 'C', hi: 'वस्तुओं की पहचान (बड़ा-छोटा, लंबा-नाटा, कम-ज़्यादा) मौखिक बताइए।', en: 'Oral Concept Check: Big–Small, Tall–Short, More–Less.', marks: 8, subType: 'ORAL_ACTIVITY' },
        { section: 'D', hi: '5 सेब या तारे गिनकर उनमें सुंदर रंग भरिए।', en: 'Count and colour 5 apples or stars neatly.', marks: 5, subType: 'ORAL_ACTIVITY' },
        { section: 'D', hi: 'बिंदुओं को मिलाकर (Dot-to-Dot) 1 से 10 तक चित्र पूरा कीजिए।', en: 'Join the dots (1 to 10) to complete the picture.', marks: 5, subType: 'ORAL_ACTIVITY' },
      ]
    : isHindi
    ? [
        { section: 'A', hi: 'चित्र देखकर सही अक्षर से जोड़ी मिलाइए (अ, आ, इ, क, म)।', en: 'Look at the pictures and match with the correct Hindi letter.', marks: 4, subType: 'MCQ' },
        { section: 'A', hi: 'समान स्वर/व्यंजन पर गोला लगाइए।', en: 'Circle the matching vowel/consonant.', marks: 4, subType: 'MCQ' },
        { section: 'A', hi: 'अलग दिखने वाले अक्षर पर क्रॉस (✕) लगाइए।', en: 'Cross out the odd letter in each row.', marks: 4, subType: 'MCQ' },
        { section: 'B', hi: 'अ से अः तक स्वर सुंदर अक्षरों में लिखिए।', en: 'Write Hindi vowels (अ to अः) neatly.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'B', hi: 'रिक्त स्थान भरिए: क, __, ग, __, ङ | च, __, ज, __, ञ।', en: 'Fill in the missing Hindi consonants.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'B', hi: 'दो अक्षर वाले सरल शब्द जोड़कर लिखिए: क + ल = __, घ + र = __, न + ल = __, फ + ल = __।', en: 'Join two letters to form simple words (कल, घर, नल, फल).', marks: 4, subType: 'VERY_SHORT' },
        { section: 'C', hi: 'मौखिक बाल-कविता (मछली जल की रानी है / तितली उड़ी) हाव-भाव सहित सुनाइए।', en: 'Recite any Hindi Rhyme with actions (Oral).', marks: 8, subType: 'ORAL_ACTIVITY' },
        { section: 'C', hi: 'फ्लैश-कार्ड देखकर अक्षर, फलों व रंगों के नाम मौखिक बताइए।', en: 'Oral recognition of letters, fruits & colours via flash cards.', marks: 8, subType: 'ORAL_ACTIVITY' },
        { section: 'D', hi: 'आम (Mango) एवं कमल के चित्र में सुंदर रंग भरिए।', en: 'Colour the Mango and Lotus pictures neatly.', marks: 5, subType: 'ORAL_ACTIVITY' },
        { section: 'D', hi: 'बिंदुओं पर पेंसिल चलाकर (Tracing) अक्षर बनाइए।', en: 'Trace the dotted letters carefully.', marks: 5, subType: 'ORAL_ACTIVITY' },
      ]
    : [
        { section: 'A', hi: 'चित्र देखकर सही अक्षर (A to Z) से मिलान कीजिए।', en: 'Match the picture with the correct starting alphabet (A to Z).', marks: 4, subType: 'MCQ' },
        { section: 'A', hi: 'बड़े अक्षर (Capital) को छोटे अक्षर (Small) से मिलाइए।', en: 'Match Capital letters (A, B, C, D) with Small letters (a, b, c, d).', marks: 4, subType: 'MCQ' },
        { section: 'A', hi: 'स्वर (Vowels — A, E, I, O, U) पर गोला लगाइए।', en: 'Circle the Vowels (A, E, I, O, U).', marks: 4, subType: 'MCQ' },
        { section: 'B', hi: 'छूटे हुए अक्षर लिखिए: A, __, C, __, E, __, G, __, I, __।', en: 'Fill in the missing letters: A, __, C, __, E, __, G, __, I, __.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'B', hi: 'A से P तक सुंदर लिखावट में लिखिए।', en: 'Write Capital letters from A to P neatly.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'B', hi: 'तीन अक्षर वाले सरल शब्द लिखिए: C_T, B_T, S_N, D_G।', en: 'Complete simple 3-letter words: C_T, B_T, S_N, D_G.', marks: 4, subType: 'VERY_SHORT' },
        { section: 'C', hi: 'मौखिक कविता (Twinkle Twinkle / Johnny Johnny) सुनाइए।', en: 'Oral Rhymes Recitation with actions.', marks: 8, subType: 'ORAL_ACTIVITY' },
        { section: 'C', hi: 'Phonics ध्वनि, रंगों, फलों व जानवरों के नाम मौखिक बताइए।', en: 'Oral Phonics & Recognition of Colours, Fruits & Animals.', marks: 8, subType: 'ORAL_ACTIVITY' },
        { section: 'D', hi: 'दिए गए चित्र (Apple / Ball / Flower) में सुंदर रंग भरिए।', en: 'Colour the given picture neatly inside the lines.', marks: 5, subType: 'ORAL_ACTIVITY' },
        { section: 'D', hi: 'बिंदुओं को मिलाकर आकृति एवं अक्षर पूरा कीजिए।', en: 'Trace the dotted pattern and alphabet cleanly.', marks: 5, subType: 'ORAL_ACTIVITY' },
      ];

  return items.map((item, idx) => ({
    id: `rsk_pre_${idx + 1}_${Date.now()}`,
    section: item.section,
    qNo: String(idx + 1),
    questionHi: item.hi,
    questionEn: item.en,
    marks: item.marks,
    rskSubType: item.subType,
  }));
}

/**
 * Generates a complete, ready-to-edit & print bilingual question paper matching the exact
 * selected MP Rajya Shiksha Kendra (RSKMP) Blueprint (e.g., 60 Marks / 26 Questions).
 */
export function generateRskBlueprintQuestions(
  className: string,
  subject: string,
  patternId: RskExamPatternId
): RskBlueprintQuestionItem[] {
  const tier = detectRskClassTier(className);
  if (patternId === 'PRE_PRIMARY_50' || tier.tierId === 'PRE_PRIMARY') {
    return generatePrePrimaryQuestions(subject);
  }

  const blueprint = RSK_BLUEPRINT_TEMPLATES[patternId] || RSK_BLUEPRINT_TEMPLATES.ANNUAL_60;
  const subKey =
    Object.keys(RSK_SUBJECT_BANKS).find(
      (k) => k.toLowerCase() === subject.trim().toLowerCase()
    ) ||
    (subject.toLowerCase().includes('math') || subject.includes('गणित')
      ? 'Mathematics'
      : subject.toLowerCase().includes('sci') || subject.toLowerCase().includes('evs') || subject.includes('विज्ञान') || subject.includes('पर्यावरण')
      ? 'Science'
      : subject.toLowerCase().includes('hin') || subject.includes('हिन्दी') || subject.includes('हिंदी')
      ? 'Hindi'
      : subject.toLowerCase().includes('soc') || subject.includes('सामाजिक')
      ? 'Social Science'
      : subject.toLowerCase().includes('eng') || subject.includes('अंग्रेजी')
      ? 'English'
      : 'Science');

  const bank = RSK_SUBJECT_BANKS[subKey] || RSK_SUBJECT_BANKS.Mathematics;
  const out: RskBlueprintQuestionItem[] = [];
  let qCounter = 1;

  for (const secRule of blueprint.sections) {
    const sourcePool =
      secRule.subType === 'MCQ'
        ? bank.mcq
        : secRule.subType === 'FILL_BLANK'
        ? bank.fillBlank
        : secRule.subType === 'VERY_SHORT'
        ? bank.veryShort
        : secRule.subType === 'SHORT'
        ? bank.short
        : bank.long;

    for (let i = 0; i < secRule.questionCount; i += 1) {
      const sample = sourcePool[i];
      const prefixTag =
        secRule.subType === 'MCQ'
          ? '[बहुविकल्पीय] '
          : secRule.subType === 'FILL_BLANK'
          ? '[रिक्त स्थान] '
          : '';
      out.push({
        id: `rsk_${patternId}_${qCounter}_${i}_${Date.now()}`,
        section: secRule.sectionCode,
        qNo: String(qCounter),
        questionHi: sample
          ? `${prefixTag}${sample.hi}`
          : `${prefixTag}${subject} (${className}) — ${secRule.titleHi} #${i + 1}`,
        questionEn: sample
          ? sample.en
          : `${subject} (${className}) — ${secRule.titleEn} #${i + 1}`,
        marks: secRule.marksPerQuestion,
        rskSubType: secRule.subType,
      });
      qCounter += 1;
    }
  }

  return out;
}

export type QuestionPaperSetCode = 'A' | 'B' | 'C';

export interface ThreeSetQuestionItemBase {
  id: string;
  section: 'A' | 'B' | 'C' | 'D';
  qNo: string;
  questionHi: string;
  questionEn: string;
  marks: number;
  rskSubType?: string;
}

export interface ThreeSetPaperBundle<T extends ThreeSetQuestionItemBase> {
  A: T[];
  B: T[];
  C: T[];
}

function detectQuestionBucketKey(q: ThreeSetQuestionItemBase): string {
  if (q.rskSubType) return `${q.section}__${q.rskSubType}`;
  const hi = q.questionHi || '';
  if (q.section === 'A') {
    if (hi.includes('[रिक्त स्थान]') || hi.includes('_____') || hi.includes('रिक्त स्थान')) {
      return 'A__FILL_BLANK';
    }
    return 'A__MCQ';
  }
  return `${q.section}__M${q.marks}`;
}

function permuteGroupForSet<T>(items: T[], setCode: 'B' | 'C', seed: number): T[] {
  const n = items.length;
  if (n <= 1) return [...items];
  if (n === 2) {
    // Set-B swaps [1, 0], Set-C alternates based on seed so both differ cleanly
    return setCode === 'B' ? [items[1], items[0]] : seed % 2 === 0 ? [items[1], items[0]] : [items[0], items[1]];
  }

  // Deterministic anti-cheating derangement so Set-B and Set-C differ from Set-A and from each other
  const shiftB = Math.max(1, (1 + (seed % (n - 1))) % n || 1);
  let shiftC = Math.max(2, (shiftB + 1 + (seed % Math.max(1, n - 2))) % n);
  if (shiftC === 0 || shiftC === shiftB) {
    shiftC = (shiftB + 1) % n || 1;
  }

  if (setCode === 'B') {
    // Cyclic shift by shiftB (guaranteed zero fixed points)
    return items.map((_, idx) => items[(idx + shiftB) % n]);
  }

  // For Set-C, reverse + shiftC to maximize distance from both Set-A and Set-B
  const reversed = [...items].reverse();
  const shifted = reversed.map((_, idx) => reversed[(idx + shiftC) % n]);
  // Ensure index 0 differs from both Set-A[0] and Set-B[0] whenever n >= 3
  const bFirst = items[shiftB % n];
  if (shifted[0] === items[0] || shifted[0] === bFirst) {
    const swapIdx = shifted.findIndex((el) => el !== items[0] && el !== bFirst);
    if (swapIdx > 0) {
      const tmp = shifted[0];
      shifted[0] = shifted[swapIdx];
      shifted[swapIdx] = tmp;
    }
  }
  return shifted;
}

/**
 * Generates 3 distinct exam paper sets (Set-A, Set-B, Set-C) from any master question list
 * while preserving exact RSKMP section order (A/B/C/D), sub-types (MCQ / Fill Blank / VSA / SA / LA),
 * and marks distribution so all 3 sets have identical blueprint difficulty and total marks.
 */
export function generateThreeExamPaperSets<T extends ThreeSetQuestionItemBase>(
  masterQuestions: T[],
  seed = 0
): ThreeSetPaperBundle<T> {
  const sectionOrder: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

  const buildSet = (setCode: QuestionPaperSetCode): T[] => {
    const result: T[] = [];
    let qCounter = 1;

    for (const sec of sectionOrder) {
      const secItems = masterQuestions.filter((q) => q.section === sec);
      if (secItems.length === 0) continue;

      // Group contiguous/same-type buckets within this section (e.g. MCQ vs Fill-Blank in Sec A)
      const bucketOrder: string[] = [];
      const bucketMap = new Map<string, T[]>();
      for (const item of secItems) {
        const key = detectQuestionBucketKey(item);
        if (!bucketMap.has(key)) {
          bucketOrder.push(key);
          bucketMap.set(key, []);
        }
        bucketMap.get(key)!.push(item);
      }

      for (const key of bucketOrder) {
        const group = bucketMap.get(key) || [];
        const ordered =
          setCode === 'A'
            ? [...group]
            : permuteGroupForSet(group, setCode, seed + sec.charCodeAt(0));

        for (const item of ordered) {
          const cleanBaseId = item.id.replace(/_set[ABC]$/i, '');
          result.push({
            ...item,
            id: `${cleanBaseId}_set${setCode}`,
            qNo: String(qCounter),
          });
          qCounter += 1;
        }
      }
    }

    return result;
  };

  return {
    A: buildSet('A'),
    B: buildSet('B'),
    C: buildSet('C'),
  };
}

