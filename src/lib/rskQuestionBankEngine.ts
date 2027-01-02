/**
 * Madhya Pradesh Rajya Shiksha Kendra (RSKMP) — Class & Subject-wise Question Bank Engine
 * Exact Standard Quota per Class + Subject (Total = 54 Questions):
 *   - 10 MCQ (बहुविकल्पीय प्रश्न — 1 अंक · Section A)
 *   - 10 Fill in the Blanks (रिक्त स्थान भरिए — 1 अंक · Section A)
 *   - 12 Short / Very Short Answer (अति लघु उत्तरीय — 2 अंक · Section B)
 *   - 12 Medium / Short Answer (लघु / मध्यम उत्तरीय — 3 अंक · Section C)
 *   - 10 Long Answer (दीर्घ उत्तरीय — 5 अंक · Section D)
 *
 * Also builds genuinely distinct 3-Set Question Papers (Set-A, Set-B, Set-C) directly
 * from the 54-question bank while strictly obeying the selected RSKMP Blueprint!
 */

import {
  detectRskClassTier,
  RSK_BLUEPRINT_TEMPLATES,
  RskBlueprintQuestionItem,
  RskExamPatternId,
  ThreeSetPaperBundle,
} from './rskMpBlueprintEngine';

export type QuestionBankCategoryId = 'MCQ' | 'FILL_BLANK' | 'SHORT' | 'MEDIUM' | 'LONG';

export interface QuestionBankCategorySpec {
  id: QuestionBankCategoryId;
  quota: number;
  section: 'A' | 'B' | 'C' | 'D';
  rskSubType: 'MCQ' | 'FILL_BLANK' | 'VERY_SHORT' | 'SHORT' | 'LONG';
  defaultMarks: number;
  labelHi: string;
  labelEn: string;
  shortLabelHi: string;
  badgeColorClass: string;
}

export const QUESTION_BANK_QUOTA_SPECS: QuestionBankCategorySpec[] = [
  {
    id: 'MCQ',
    quota: 10,
    section: 'A',
    rskSubType: 'MCQ',
    defaultMarks: 1,
    labelHi: 'बहुविकल्पीय प्रश्न (MCQ)',
    labelEn: 'Multiple Choice (MCQ)',
    shortLabelHi: '10 MCQ',
    badgeColorClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
  {
    id: 'FILL_BLANK',
    quota: 10,
    section: 'A',
    rskSubType: 'FILL_BLANK',
    defaultMarks: 1,
    labelHi: 'रिक्त स्थान भरिए (Fill in the Blanks)',
    labelEn: 'Fill in the Blanks',
    shortLabelHi: '10 रिक्त स्थान',
    badgeColorClass: 'bg-sky-100 text-sky-900 border-sky-300',
  },
  {
    id: 'SHORT',
    quota: 12,
    section: 'B',
    rskSubType: 'VERY_SHORT',
    defaultMarks: 2,
    labelHi: 'अति लघु / शॉर्ट प्रश्न (Short)',
    labelEn: 'Short Questions (2 Marks)',
    shortLabelHi: '12 Short',
    badgeColorClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  {
    id: 'MEDIUM',
    quota: 12,
    section: 'C',
    rskSubType: 'SHORT',
    defaultMarks: 3,
    labelHi: 'लघु / मध्यम प्रश्न (Medium)',
    labelEn: 'Medium Questions (3 Marks)',
    shortLabelHi: '12 Medium',
    badgeColorClass: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  {
    id: 'LONG',
    quota: 10,
    section: 'D',
    rskSubType: 'LONG',
    defaultMarks: 5,
    labelHi: 'दीर्घ उत्तरीय प्रश्न (Long)',
    labelEn: 'Long Questions (5 Marks)',
    shortLabelHi: '10 Long',
    badgeColorClass: 'bg-rose-100 text-rose-900 border-rose-300',
  },
];

export const TOTAL_BANK_TARGET_QUESTIONS = 54; // 10 + 10 + 12 + 12 + 10

export interface QuestionBankEntry {
  id: string;
  category: QuestionBankCategoryId;
  questionHi: string;
  questionEn: string;
  marks: number;
  chapter?: string;
}

export interface ClassSubjectQuestionBank {
  bankKey: string; // normalized `${className}__${subject}`
  className: string;
  subject: string;
  items: QuestionBankEntry[];
  updatedAt: string;
}

export type QuestionBankStoreMap = Record<string, ClassSubjectQuestionBank>;

export function makeQuestionBankKey(className: string, subject: string): string {
  const c = String(className || 'Class 5')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  const s = String(subject || 'Mathematics')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  return `${c}__${s}`;
}

interface Pair {
  hi: string;
  en: string;
}

interface SubjectFullBankPool {
  MCQ: Pair[];
  FILL_BLANK: Pair[];
  SHORT: Pair[];
  MEDIUM: Pair[];
  LONG: Pair[];
}

const FULL_54_SUBJECT_POOLS: Record<string, SubjectFullBankPool> = {
  Mathematics: {
    MCQ: [
      { hi: 'सबसे छोटी अभाज्य संख्या (Smallest Prime Number) कौन-सी है? (a) 0  (b) 1  (c) 2  (d) 3', en: 'Which is the smallest prime number? (a) 0  (b) 1  (c) 2  (d) 3' },
      { hi: 'त्रिभुज के तीनों अंतः कोणों का योग कितना होता है? (a) 90°  (b) 180°  (c) 270°  (d) 360°', en: 'What is the sum of interior angles of a triangle? (a) 90°  (b) 180°  (c) 270°  (d) 360°' },
      { hi: '1 किलोग्राम में कितने ग्राम होते हैं? (a) 100  (b) 500  (c) 1000  (d) 10000', en: 'How many grams are in 1 kilogram? (a) 100  (b) 500  (c) 1000  (d) 10000' },
      { hi: 'संख्या 144 का वर्गमूल क्या होगा? (a) 11  (b) 12  (c) 13  (d) 14', en: 'What is the square root of 144? (a) 11  (b) 12  (c) 13  (d) 14' },
      { hi: 'समकोण (Right Angle) की माप कितनी होती है? (a) 45°  (b) 60°  (c) 90°  (d) 180°', en: 'What is the measure of a right angle? (a) 45°  (b) 60°  (c) 90°  (d) 180°' },
      { hi: 'चतुर्भुज के चारों अंतः कोणों का योग कितना होता है? (a) 180°  (b) 270°  (c) 360°  (d) 540°', en: 'What is the sum of interior angles of a quadrilateral? (a) 180°  (b) 270°  (c) 360°  (d) 540°' },
      { hi: 'संख्या 5 का घन (Cube of 5) कितना होता है? (a) 25  (b) 75  (c) 125  (d) 150', en: 'What is the cube of 5? (a) 25  (b) 75  (c) 125  (d) 150' },
      { hi: 'सबसे छोटी पूर्ण संख्या (Whole Number) कौन-सी है? (a) -1  (b) 0  (c) 1  (d) 2', en: 'Which is the smallest whole number? (a) -1  (b) 0  (c) 1  (d) 2' },
      { hi: '1 किलोमीटर में कितने मीटर होते हैं? (a) 10  (b) 100  (c) 1000  (d) 500', en: 'How many meters are in 1 kilometer? (a) 10  (b) 100  (c) 1000  (d) 500' },
      { hi: 'भिन्न 3/4 का प्रतिशत रूप क्या होगा? (a) 25%  (b) 50%  (c) 75%  (d) 80%', en: 'What is 3/4 expressed as a percentage? (a) 25%  (b) 50%  (c) 75%  (d) 80%' },
    ],
    FILL_BLANK: [
      { hi: 'आयत का क्षेत्रफल = लंबाई × _______ होता है।', en: 'Area of a rectangle = length × _______.' },
      { hi: 'किसी भी संख्या को शून्य (0) से गुणा करने पर गुणनफल _______ प्राप्त होता है।', en: 'The product of any number and zero (0) is _______.' },
      { hi: 'वर्ग की सभी चारों भुजाएँ आपस में _______ होती हैं।', en: 'All four sides of a square are _______.' },
      { hi: 'वृत्त का व्यास, उसकी त्रिज्या का _______ होता है।', en: 'The diameter of a circle is _______ its radius.' },
      { hi: '1 घंटे में कुल _______ मिनट होते हैं।', en: 'There are _______ minutes in 1 hour.' },
      { hi: 'लाभ = विक्रय मूल्य − _______ होता है।', en: 'Profit = Selling Price − _______.' },
      { hi: '90° से कम माप वाले कोण को _______ कोण कहते हैं।', en: 'An angle measuring less than 90° is called an _______ angle.' },
      { hi: '1 लीटर में _______ मिलीलीटर होते हैं।', en: '1 litre is equal to _______ millilitres.' },
      { hi: 'किसी संख्या का योज्य तत्समक (Additive Identity) _______ होता है।', en: 'The additive identity for numbers is _______.' },
      { hi: 'समबाहु त्रिभुज का प्रत्येक कोण _______ डिग्री का होता है।', en: 'Each angle of an equilateral triangle measures _______ degrees.' },
    ],
    SHORT: [
      { hi: 'संख्या 24 और 36 का महत्तम समापवर्तक (HCF) ज्ञात कीजिए।', en: 'Find the Highest Common Factor (HCF) of 24 and 36.' },
      { hi: 'हल कीजिए: 3x + 7 = 22', en: 'Solve the equation: 3x + 7 = 22.' },
      { hi: '450 का 20% कितना होगा? ज्ञात कीजिए।', en: 'Find 20% of 450.' },
      { hi: 'एक वर्ग की भुजा 9 सेमी है। उसका परिमाप ज्ञात कीजिए।', en: 'The side of a square is 9 cm. Find its perimeter.' },
      { hi: 'भिन्न 3/4 + 5/8 का योगफल ज्ञात कीजिए।', en: 'Add the fractions: 3/4 + 5/8.' },
      { hi: 'संख्या 15 और 20 का लघुत्तम समापवर्त्य (LCM) ज्ञात कीजिए।', en: 'Find the LCM of 15 and 20.' },
      { hi: 'संख्या 48 के सभी अभाज्य गुणनखंड लिखिए।', en: 'Write all prime factors of 48.' },
      { hi: 'दशमलव संख्याओं को जोड़िए: 12.45 + 7.85।', en: 'Add the decimals: 12.45 + 7.85.' },
      { hi: 'एक त्रिभुज के दो कोण 55° और 65° हैं। तीसरा कोण ज्ञात कीजिए।', en: 'Two angles of a triangle are 55° and 65°. Find the third angle.' },
      { hi: '12 का वर्ग (12²) एवं 15 का वर्ग (15²) ज्ञात कीजिए।', en: 'Find the squares of 12 and 15.' },
      { hi: 'अनुपात 18 : 27 को सरलतम रूप में लिखिए।', en: 'Write the ratio 18 : 27 in simplest form.' },
      { hi: 'यदि 1 पेन का मूल्य ₹12 है, तो 9 पेनों का कुल मूल्य ज्ञात कीजिए।', en: 'If 1 pen costs ₹12, find the total cost of 9 pens.' },
    ],
    MEDIUM: [
      { hi: 'एक आयत की लंबाई 14 सेमी तथा चौड़ाई 9 सेमी है। उसका परिमाप व क्षेत्रफल ज्ञात कीजिए।', en: 'The length of a rectangle is 14 cm and breadth is 9 cm. Find its perimeter and area.' },
      { hi: '₹4,000 का 5% वार्षिक ब्याज की दर से 3 वर्ष का साधारण ब्याज ज्ञात कीजिए।', en: 'Find the simple interest on ₹4,000 at 5% per annum for 3 years.' },
      { hi: 'एक दुकानदार ने एक साइकिल ₹2,500 में खरीदी और ₹2,850 में बेची। लाभ एवं लाभ प्रतिशत ज्ञात कीजिए।', en: 'A shopkeeper bought a bicycle for ₹2,500 and sold it for ₹2,850. Find profit and profit %.' },
      { hi: 'यदि 6 पुस्तकों का मूल्य ₹420 है, तो ऐसी ही 11 पुस्तकों का मूल्य ज्ञात कीजिए।', en: 'If 6 books cost ₹420, find the cost of 11 such books.' },
      { hi: 'एक त्रिभुज की भुजाएँ 5 सेमी, 7 सेमी और 8 सेमी हैं। इसका परिमाप ज्ञात कर त्रिभुज का प्रकार लिखिए।', en: 'The sides of a triangle are 5 cm, 7 cm, and 8 cm. Find its perimeter and name its type.' },
      { hi: 'संख्याओं 12, 18, 22, 26 और 32 का समांतर माध्य (औसत) ज्ञात कीजिए।', en: 'Find the arithmetic mean (average) of 12, 18, 22, 26, and 32.' },
      { hi: 'एक वृत्त की त्रिज्या 7 सेमी है। इसकी परिधि एवं क्षेत्रफल ज्ञात कीजिए (π = 22/7)।', en: 'The radius of a circle is 7 cm. Find its circumference and area (π = 22/7).' },
      { hi: 'एक समकोण त्रिभुज का आधार 8 सेमी और ऊँचाई 6 सेमी है। उसका क्षेत्रफल व कर्ण ज्ञात कीजिए।', en: 'A right triangle has base 8 cm and height 6 cm. Find its area and hypotenuse.' },
      { hi: 'किसी संख्या के दोगुने में 8 जोड़ने पर 34 प्राप्त होता है। वह संख्या ज्ञात कीजिए।', en: 'Adding 8 to twice a number gives 34. Find the number.' },
      { hi: 'राम की आयु श्याम की आयु से 4 वर्ष अधिक है। यदि दोनों की आयु का योग 28 वर्ष है, तो दोनों की आयु ज्ञात कीजिए।', en: 'Ram is 4 years older than Shyam. If the sum of their ages is 28 years, find both ages.' },
      { hi: 'भाग विधि द्वारा संख्या 625 का वर्गमूल ज्ञात कीजिए।', en: 'Find the square root of 625 by division method.' },
      { hi: 'सरल कीजिए: (3x + 5y) + (4x - 2y) - (2x + y)।', en: 'Simplify: (3x + 5y) + (4x - 2y) - (2x + y).' },
    ],
    LONG: [
      { hi: 'एक आयताकार बगीचे की लंबाई 40 मीटर और चौड़ाई 25 मीटर है। इसके चारों ओर ₹15 प्रति मीटर की दर से बाड़ लगाने का कुल खर्च एवं बगीचे का क्षेत्रफल ज्ञात कीजिए।', en: 'A rectangular garden is 40 m long and 25 m wide. Find its area and total cost of fencing at ₹15 per meter.' },
      { hi: 'एक कक्षा के 5 विद्यार्थियों के गणित के अंक क्रमशः 42, 48, 55, 50 और 45 हैं। इनका औसत ज्ञात कीजिए तथा आंकड़ों को दंड-आलेख (Bar Graph) के रूप में दर्शाइए।', en: 'Marks of 5 students are 42, 48, 55, 50, and 45. Find their average and represent the data on a bar graph.' },
      { hi: 'एक घनाभ आकार की पानी की टंकी 5 मी लंबी, 4 मी चौड़ी और 3 मी गहरी है। इसका कुल आयतन (घन मीटर एवं लीटर में) ज्ञात कीजिए।', en: 'A cuboidal water tank is 5 m long, 4 m wide, and 3 m deep. Find its volume in cubic meters and litres.' },
      { hi: '₹8,000 का 10% वार्षिक चक्रवृद्धि ब्याज की दर से 2 वर्ष का मिश्रधन एवं चक्रवृद्धि ब्याज ज्ञात कीजिए।', en: 'Find the amount and compound interest on ₹8,000 for 2 years at 10% per annum.' },
      { hi: 'एक रेलगाड़ी 60 किमी/घंटा की समान चाल से चल रही है। (i) 25 मिनट में कितनी दूरी तय करेगी? (ii) 240 किमी दूरी तय करने में कितना समय लगेगा?', en: 'A train moves at 60 km/h. (i) How far will it travel in 25 minutes? (ii) Time required to cover 240 km?' },
      { hi: 'एक समलंब चतुर्भुज की समांतर भुजाएँ 16 सेमी और 12 सेमी हैं तथा उनके बीच की दूरी 8 सेमी है। इसका क्षेत्रफल ज्ञात कीजिए तथा सूत्र सिद्ध कीजिए।', en: 'Parallel sides of a trapezium are 16 cm and 12 cm with distance 8 cm between them. Find its area.' },
      { hi: 'किसी विद्यालय में कुल 500 विद्यार्थी हैं। यदि 60% लड़के और शेष लड़कियाँ हैं, तो लड़कों व लड़कियों की संख्या तथा उनका अनुपात ज्ञात कीजिए।', en: 'A school has 500 students. If 60% are boys and the rest are girls, find the number of boys, girls, and their ratio.' },
      { hi: 'पटरी और परकार की सहायता से 60°, 90° तथा 120° के कोणों की रचना कीजिए एवं रचना के पद लिखिए।', en: 'Construct angles of 60°, 90°, and 120° using ruler and compass and write steps of construction.' },
      { hi: 'एक बेलनाकार ड्रम की त्रिज्या 7 सेमी और ऊँचाई 20 सेमी है। इसका वक्र पृष्ठीय क्षेत्रफल एवं आयतन ज्ञात कीजिए (π = 22/7)।', en: 'A cylindrical drum has radius 7 cm and height 20 cm. Find its curved surface area and volume.' },
      { hi: 'एक किसान ने ₹12,000 उधार लेकर 8% वार्षिक साधारण ब्याज से 2 वर्ष 6 माह बाद लौटाया। उसे कुल कितना ब्याज व मिश्रधन चुकाना पड़ा?', en: 'A farmer borrowed ₹12,000 at 8% p.a. simple interest and repaid after 2.5 years. Find total interest and amount.' },
    ],
  },
  Science: {
    MCQ: [
      { hi: 'पौधों में भोजन बनाने की प्रक्रिया क्या कहलाती है? (a) श्वसन  (b) प्रकाश संश्लेषण  (c) वाष्पोत्सर्जन  (d) पाचन', en: 'The process by which plants make food is called: (a) Respiration  (b) Photosynthesis  (c) Transpiration  (d) Digestion' },
      { hi: 'मनुष्य के शरीर में कुल कितनी हड्डियाँ होती हैं? (a) 200  (b) 206  (c) 210  (d) 216', en: 'How many bones are in an adult human body? (a) 200  (b) 206  (c) 210  (d) 216' },
      { hi: 'विटामिन C की कमी से कौन-सा रोग होता है? (a) रतौंधी  (b) बेरी-बेरी  (c) स्कर्वी  (d) रिकेट्स', en: 'Deficiency of Vitamin C causes: (a) Night blindness  (b) Beri-beri  (c) Scurvy  (d) Rickets' },
      { hi: 'वायुमंडल में सर्वाधिक मात्रा में पाई जाने वाली गैस है: (a) ऑक्सीजन  (b) नाइट्रोजन  (c) कार्बन डाइऑक्साइड  (d) आर्गन', en: 'Most abundant gas in the atmosphere is: (a) Oxygen  (b) Nitrogen  (c) Carbon dioxide  (d) Argon' },
      { hi: 'बल (Force) का SI मात्रक क्या है? (a) मीटर  (b) किलोग्राम  (c) न्यूटन  (d) जूल', en: 'What is the SI unit of Force? (a) Meter  (b) Kilogram  (c) Newton  (d) Joule' },
      { hi: 'शुद्ध जल का क्वथनांक (Boiling Point) कितना होता है? (a) 0°C  (b) 50°C  (c) 100°C  (d) 120°C', en: 'What is the boiling point of pure water? (a) 0°C  (b) 50°C  (c) 100°C  (d) 120°C' },
      { hi: 'कोशिका का ऊर्जा गृह (Powerhouse of Cell) किसे कहते हैं? (a) केंद्रक  (b) माइटोकॉन्ड्रिया  (c) रिक्तिका  (d) हरितलवक', en: 'Which organelle is the powerhouse of the cell? (a) Nucleus  (b) Mitochondria  (c) Vacuole  (d) Chloroplast' },
      { hi: 'सूर्य से हमें कौन-सा विटामिन प्राप्त होता है? (a) विटामिन A  (b) विटामिन B  (c) विटामिन C  (d) विटामिन D', en: 'Sunlight helps our body make which vitamin? (a) Vitamin A  (b) Vitamin B  (c) Vitamin C  (d) Vitamin D' },
      { hi: 'निम्न में से कौन विद्युत का सुचालक है? (a) प्लास्टिक  (b) रबर  (c) तांबा (Copper)  (d) सूखी लकड़ी', en: 'Which of the following is a good conductor of electricity? (a) Plastic  (b) Rubber  (c) Copper  (d) Dry wood' },
      { hi: 'सौरमंडल का सबसे बड़ा ग्रह कौन-सा है? (a) पृथ्वी  (b) मंगल  (c) बृहस्पति  (d) शनि', en: 'Which is the largest planet in the solar system? (a) Earth  (b) Mars  (c) Jupiter  (d) Saturn' },
    ],
    FILL_BLANK: [
      { hi: 'जल का रासायनिक सूत्र _______ है।', en: 'The chemical formula of water is _______.' },
      { hi: 'पत्तियों का हरा रंग _______ (क्लोरोफिल) के कारण होता है।', en: 'The green colour of leaves is due to _______.' },
      { hi: 'पृथ्वी का प्राकृतिक उपग्रह _______ है।', en: 'The natural satellite of the Earth is _______.' },
      { hi: 'श्वसन क्रिया में जीव _______ गैस ग्रहण करते हैं।', en: 'Living organisms inhale _______ gas during respiration.' },
      { hi: 'लोहे में जंग लगना एक _______ परिवर्तन है।', en: 'Rusting of iron is a _______ change.' },
      { hi: 'ध्वनि _______ में संचरण (यात्रा) नहीं कर सकती।', en: 'Sound cannot travel through _______.' },
      { hi: 'अम्ल नीले लिटमस पेपर को _______ कर देते हैं।', en: 'Acids turn blue litmus paper _______.' },
      { hi: 'जीवों की संरचनात्मक एवं कार्यात्मक इकाई _______ है।', en: 'The structural and functional unit of life is the _______.' },
      { hi: 'तापमान मापने वाले यंत्र को _______ कहते हैं।', en: 'The instrument used to measure temperature is called a _______.' },
      { hi: 'चुंबक के समान ध्रुव एक-दूसरे को _______ करते हैं।', en: 'Like poles of a magnet _______ each other.' },
    ],
    SHORT: [
      { hi: 'संतुलित आहार (Balanced Diet) किसे कहते हैं?', en: 'What is a Balanced Diet?' },
      { hi: 'खरीफ और रबी फसल के दो-दो उदाहरण लिखिए।', en: 'Give two examples each of Kharif and Rabi crops.' },
      { hi: 'परागण (Pollination) क्या है? इसके प्रकार लिखिए।', en: 'What is Pollination? Name its types.' },
      { hi: 'विद्युत के दो सुचालक और दो कुचालक पदार्थों के नाम लिखिए।', en: 'Name two conductors and two insulators of electricity.' },
      { hi: 'घर्षण बल (Friction) किसे कहते हैं?', en: 'What is Friction?' },
      { hi: 'जल संरक्षण के कोई दो उपाय लिखिए।', en: 'Write any two methods of water conservation.' },
      { hi: 'भौतिक एवं रासायनिक परिवर्तन का एक-एक उदाहरण दीजिए।', en: 'Give one example each of physical and chemical change.' },
      { hi: 'सूक्ष्मजीवों के चार मुख्य वर्ग कौन-कौन से हैं?', en: 'Name the four major groups of microorganisms.' },
      { hi: 'वाष्पोत्सर्जन (Transpiration) किसे कहते हैं?', en: 'What is Transpiration?' },
      { hi: 'अम्ल और क्षार में दो अंतर लिखिए।', en: 'Write two differences between acids and bases.' },
      { hi: 'पृथ्वी के वायुमंडल के क्या लाभ हैं? दो बिंदु लिखिए।', en: 'Write two benefits of Earth’s atmosphere.' },
      { hi: 'नवीकरणीय एवं अनवीकरणीय ऊर्जा स्रोतों के दो-दो उदाहरण दीजिए।', en: 'Give two examples each of renewable and non-renewable energy.' },
    ],
    MEDIUM: [
      { hi: 'पादप कोशिका और जंतु कोशिका में कोई तीन प्रमुख अंतर लिखिए।', en: 'Write any three major differences between a plant cell and an animal cell.' },
      { hi: 'धातु और अधातु के कोई तीन भौतिक गुणों की तुलना कीजिए।', en: 'Compare any three physical properties of metals and non-metals.' },
      { hi: 'प्रकाश के परावर्तन के नियम लिखिए एवं स्वच्छ किरण आरेख बनाइए।', en: 'State the laws of reflection of light with a neat ray diagram.' },
      { hi: 'खाद्य श्रृंखला (Food Chain) क्या है? एक स्थलीय खाद्य श्रृंखला का उदाहरण दीजिए।', en: 'What is a Food Chain? Give an example of a terrestrial food chain.' },
      { hi: 'पर्यावरण प्रदूषण के मुख्य कारण एवं इसकी रोकथाम के तीन उपाय लिखिए।', en: 'Write main causes of environmental pollution and three ways to prevent it.' },
      { hi: 'सिंचाई की आधुनिक विधियाँ (ड्रिप व छिड़काव तंत्र) क्यों उपयोगी हैं? समझाइए।', en: 'Explain why modern irrigation methods (drip & sprinkler) are useful.' },
      { hi: 'संक्रामक रोग कैसे फैलते हैं? इनसे बचाव के तीन उपाय लिखिए।', en: 'How do communicable diseases spread? Write three preventive measures.' },
      { hi: 'चुंबक के तीन प्रमुख गुण लिखिए तथा दैनिक जीवन में इसका उपयोग बताइए।', en: 'Write three properties of a magnet and its uses in daily life.' },
      { hi: 'हवा में ऑक्सीजन की आवश्यकता दहन (जलने) के लिए क्यों होती है? प्रयोग सहित समझाइए।', en: 'Explain with an activity why oxygen is necessary for combustion.' },
      { hi: 'मिट्टी का अपरदन (Soil Erosion) क्या है? इसे रोकने के तीन उपाय लिखिए।', en: 'What is soil erosion? Write three methods to prevent it.' },
      { hi: 'ऊष्मा के संचरण की तीनों विधियों (चालन, संवहन, विकिरण) को संक्षेप में समझाइए।', en: 'Briefly explain conduction, convection, and radiation of heat.' },
      { hi: 'वनोन्मूलन (पेड़ों की कटाई) के तीन प्रमुख दुष्प्रभाव लिखिए।', en: 'Write three major harmful effects of deforestation.' },
    ],
    LONG: [
      { hi: 'प्रकाश संश्लेषण (Photosynthesis) की प्रक्रिया का रासायनिक समीकरण एवं नामांकित चित्र सहित विस्तार से वर्णन कीजिए।', en: 'Explain Photosynthesis in detail with chemical equation and labelled diagram.' },
      { hi: 'मानव पाचन तंत्र का स्वच्छ नामांकित चित्र बनाइए तथा आमाशय व छोटी आँत के कार्य समझाइए।', en: 'Draw a neat labelled diagram of the human digestive system and explain stomach and small intestine.' },
      { hi: 'जल चक्र (Water Cycle) का सचित्र वर्णन कीजिए। वर्षा जल संचयन (Rainwater Harvesting) का महत्व बताइए।', en: 'Describe the Water Cycle with a diagram and explain the importance of Rainwater Harvesting.' },
      { hi: 'सूक्ष्मजीव हमारे मित्र और शत्रु दोनों हैं — पाँच-पाँच उदाहरण सहित इस कथन की पुष्टि कीजिए।', en: 'Microorganisms are both friends and foes — justify with five examples each.' },
      { hi: 'मानव श्वसन तंत्र का नामांकित चित्र बनाकर अंतःश्वसन एवं उच्छ्वसन की प्रक्रिया समझाइए।', en: 'Draw a labelled diagram of human respiratory system and explain inhalation and exhalation.' },
      { hi: 'विद्युत परिपथ (Electric Circuit) का स्वच्छ आरेख बनाकर विद्युत फ्यूज एवं MCB का महत्व समझाइए।', en: 'Draw a neat electric circuit diagram and explain the importance of electric fuse and MCB.' },
      { hi: 'मानव हृदय एवं रक्त परिसंचरण तंत्र की कार्यप्रणाली का सचित्र वर्णन कीजिए।', en: 'Describe the working of the human heart and blood circulatory system with diagram.' },
      { hi: 'सौरमंडल के सभी ग्रहों के नाम क्रम से लिखकर पृथ्वी को अद्भुत ग्रह क्यों कहा जाता है, स्पष्ट कीजिए।', en: 'List all planets of the solar system in order and explain why Earth is called a unique planet.' },
      { hi: 'वायु प्रदूषण एवं ग्रीनहाउस प्रभाव (Global Warming) के कारण, प्रभाव और नियंत्रण के उपाय लिखिए।', en: 'Write causes, effects, and control measures of air pollution and global warming.' },
      { hi: 'पुष्प की संरचना का नामांकित चित्र बनाकर उसके विभिन्न भागों के कार्य विस्तार से लिखिए।', en: 'Draw a labelled diagram of a flower and explain the functions of its parts.' },
    ],
  },
  Hindi: {
    MCQ: [
      { hi: 'हिन्दी भाषा की लिपि कौन-सी है? (a) रोमन  (b) गुरुमुखी  (c) देवनागरी  (d) फ़ारसी', en: 'Which is the script of Hindi language? (a) Roman  (b) Gurmukhi  (c) Devanagari  (d) Persian' },
      { hi: '"सूर्य" शब्द का पर्यायवाची है: (a) शशि  (b) दिनकर  (c) पवन  (d) जलज', en: 'Synonym of "Surya" is: (a) Shashi  (b) Dinkar  (c) Pavan  (d) Jalaj' },
      { hi: '"उन्नति" शब्द का सही विलोम शब्द है: (a) प्रगति  (b) अवनति  (c) विकास  (d) सफलता', en: 'Antonym of "Unnati" is: (a) Pragati  (b) Avanati  (c) Vikas  (d) Safalta' },
      { hi: 'संज्ञा के मुख्यतः कितने भेद होते हैं? (a) दो  (b) तीन  (c) चार  (d) छह', en: 'How many main kinds of Noun (Sangya) are there in Hindi? (a) 2  (b) 3  (c) 4  (d) 6' },
      { hi: '"नौ दो ग्यारह होना" मुहावरे का अर्थ है: (a) गिनती करना  (b) भाग जाना  (c) मिल जाना  (d) सो जाना', en: 'Meaning of idiom "Nau do gyarah hona": (a) Count  (b) Run away  (c) Meet  (d) Sleep' },
      { hi: 'हिन्दी वर्णमाला में स्वरों की संख्या कितनी मानी जाती है? (a) 9  (b) 11  (c) 13  (d) 15', en: 'Number of vowels (Swar) in Hindi alphabet: (a) 9  (b) 11  (c) 13  (d) 15' },
      { hi: '"कमल" का पर्यायवाची शब्द नहीं है: (a) पंकज  (b) जलज  (c) नीरज  (d) जलद', en: 'Which is NOT a synonym of Lotus (Kamal)? (a) Pankaj  (b) Jalaj  (c) Neeraj  (d) Jalad' },
      { hi: 'जो शब्द संज्ञा के स्थान पर प्रयुक्त होते हैं, उन्हें कहते हैं: (a) क्रिया  (b) विशेषण  (c) सर्वनाम  (d) अव्यय', en: 'Words used in place of a noun are called: (a) Verb  (b) Adjective  (c) Pronoun  (d) Adverb' },
      { hi: 'हिन्दी दिवस प्रतिवर्ष कब मनाया जाता है? (a) 15 अगस्त  (b) 14 सितंबर  (c) 2 अक्टूबर  (d) 26 जनवरी', en: 'Hindi Diwas is celebrated every year on: (a) 15 Aug  (b) 14 Sept  (c) 2 Oct  (d) 26 Jan' },
      { hi: '"विद्या + आलय" की सही संधि क्या होगी? (a) विद्याय  (b) विद्यालय  (c) विद्याल  (d) विद्यलय', en: 'Correct Sandhi of Vidya + Alaya is: (a) Vidyay  (b) Vidyalaya  (c) Vidyal  (d) Vidyalay' },
    ],
    FILL_BLANK: [
      { hi: 'संज्ञा के स्थान पर प्रयुक्त होने वाले शब्द को _______ कहते हैं।', en: 'A word used in place of a noun is called _______.' },
      { hi: 'जिन शब्दों से किसी कार्य के करने या होने का बोध हो, उन्हें _______ कहते हैं।', en: 'Action words are called _______.' },
      { hi: 'भारत की राजभाषा _______ है।', en: 'The official language of India is _______.' },
      { hi: '"दिन" का विलोम शब्द _______ होता है।', en: 'The opposite of "Din" (Day) is _______.' },
      { hi: 'मध्य प्रदेश की राजधानी _______ है।', en: 'The capital of Madhya Pradesh is _______.' },
      { hi: 'संज्ञा या सर्वनाम की विशेषता बताने वाले शब्द _______ कहलाते हैं।', en: 'Words describing a noun or pronoun are called _______.' },
      { hi: 'दो वर्णों के मेल से होने वाले विकार को _______ कहते हैं।', en: 'The combination of two letters is called _______.' },
      { hi: '"माता-पिता" में _______ समास है।', en: '"Mata-Pita" is an example of _______ Samas.' },
      { hi: 'सत्य की सदैव _______ होती है।', en: 'Truth always _______.' },
      { hi: 'परिश्रम ही _______ की कुंजी है।', en: 'Hard work is the key to _______.' },
    ],
    SHORT: [
      { hi: 'संज्ञा की परिभाषा उदाहरण सहित लिखिए।', en: 'Define Noun (Sangya) with examples.' },
      { hi: 'निम्न शब्दों के दो-दो पर्यायवाची लिखिए: (i) जल  (ii) कमल।', en: 'Write two synonyms each for Jal and Kamal.' },
      { hi: 'विलोम शब्द लिखिए: (i) सत्य  (ii) प्रकाश  (iii) मित्र  (iv) जीवन।', en: 'Write antonyms of Satya, Prakash, Mitra, Jeevan.' },
      { hi: 'विशेषण किसे कहते हैं? दो उदाहरण लिखिए।', en: 'What is an Adjective (Visheshan)? Give two examples.' },
      { hi: 'निम्नलिखित मुहावरों के अर्थ लिखिए: (i) आँखों का तारा  (ii) ईद का चाँद होना।', en: 'Write meanings of the idioms.' },
      { hi: 'उपसर्ग और प्रत्यय में अंतर एक-एक उदाहरण सहित बताइए।', en: 'Differentiate between prefix (Upsarg) and suffix (Pratyay) with examples.' },
      { hi: 'वचन बदलिए: (i) पुस्तक  (ii) लड़का  (iii) नदी  (iv) चिड़िया।', en: 'Change the number (singular to plural).' },
      { hi: 'लिंग बदलिए: (i) बालक  (ii) शेर  (iii) कवि  (iv) अध्यापक।', en: 'Change the gender of the given words.' },
      { hi: 'अनेक शब्दों के लिए एक शब्द लिखिए: (i) जो सब कुछ जानता हो  (ii) जो ईश्वर में विश्वास रखता हो।', en: 'Write one word for the given phrases.' },
      { hi: 'विराम चिह्न किसे कहते हैं? किन्हीं चार विराम चिह्नों के नाम व चिह्न लिखिए।', en: 'What are punctuation marks? Name four with symbols.' },
      { hi: 'संधि विच्छेद कीजिए: (i) हिमालय  (ii) सूर्योदय।', en: 'Do Sandhi-Vichhed of Himalaya and Suryodaya.' },
      { hi: 'शुद्ध वर्तनी लिखिए: (i) आर्शीवाद  (ii) उज्वल  (iii) कवयत्री  (iv) परिक्षा।', en: 'Correct the spelling of the given Hindi words.' },
    ],
    MEDIUM: [
      { hi: 'काल (Tense) कितने प्रकार के होते हैं? प्रत्येक के एक-एक उदाहरण लिखिए।', en: 'Name the types of Tenses with one example each.' },
      { hi: 'समास किसे कहते हैं? तत्पुरुष एवं द्वंद्व समास को उदाहरण सहित समझाइए।', en: 'Define Samas and explain Tatpurush and Dwandwa Samas with examples.' },
      { hi: 'मुहावरे एवं लोकोक्ति में कोई तीन अंतर स्पष्ट कीजिए।', en: 'Write any three differences between Idioms and Proverbs.' },
      { hi: 'विद्यार्थी जीवन में अनुशासन के महत्व पर एक लघु अनुच्छेद लिखिए।', en: 'Write a short paragraph on Discipline in Student Life.' },
      { hi: 'स्वच्छ भारत अभियान के तीन प्रमुख उद्देश्य एवं हमारे कर्तव्य लिखिए।', en: 'Write three objectives of Swachh Bharat Abhiyan and our duties.' },
      { hi: 'वृक्ष हमारे सच्चे मित्र क्यों कहलाते हैं? तीन मुख्य कारण लिखिए।', en: 'Why are trees called our true friends? Give three reasons.' },
      { hi: 'संधि के मुख्य भेदों के नाम लिखकर स्वर संधि के तीन उदाहरण दीजिए।', en: 'Name types of Sandhi and give three examples of Swar Sandhi.' },
      { hi: 'कारक किसे कहते हैं? किन्हीं छह कारकों के नाम व विभक्ति चिह्न लिखिए।', en: 'Define Karak and write six cases with their symbols.' },
      { hi: 'समय का सदुपयोग क्यों आवश्यक है? अपने शब्दों में 60 शब्दों में लिखिए।', en: 'Why is proper use of time essential? Write in 60 words.' },
      { hi: 'अपनी पाठ्यपुस्तक की किसी एक कविता की 6 पंक्तियाँ एवं उसका भावार्थ लिखिए।', en: 'Write 6 lines of any poem from your textbook with its meaning.' },
      { hi: 'मातृभाषा हिन्दी का महत्व बताते हुए 5 प्रमुख बिंदु लिखिए।', en: 'Write 5 points explaining the importance of Hindi.' },
      { hi: 'परोपकार का महत्व विषय पर 80 शब्दों में लघु अनुच्छेद लिखिए।', en: 'Write a short paragraph in 80 words on Benevolence (Paropkar).' },
    ],
    LONG: [
      { hi: 'अपने विद्यालय के प्राचार्य महोदय को 3 दिन के बीमारी (अवकाश) हेतु प्रार्थना-पत्र लिखिए।', en: 'Write a leave application to your Principal for 3 days of sick leave.' },
      { hi: 'निम्नलिखित में से किसी एक विषय पर 150 शब्दों में निबंध लिखिए: (i) मेरा विद्यालय  (ii) पर्यावरण संरक्षण  (iii) विज्ञान के चमत्कार।', en: 'Write an essay (150 words) on: My School / Environmental Protection / Wonders of Science.' },
      { hi: 'अपने मित्र को वार्षिक परीक्षा में प्रथम श्रेणी से उत्तीर्ण होने पर बधाई-पत्र लिखिए।', en: 'Write a congratulatory letter to your friend on passing with First Division.' },
      { hi: 'अपने पिताजी को पुस्तकें एवं विद्यालय गणवेश खरीदने हेतु रुपये मँगवाने के लिए पत्र लिखिए।', en: 'Write a letter to your father requesting money for books and school uniform.' },
      { hi: 'प्राचार्य महोदय को स्थानांतरण प्रमाण-पत्र (TC) प्राप्त करने हेतु आवेदन-पत्र लिखिए।', en: 'Write an application to the Principal for issuing a Transfer Certificate (TC).' },
      { hi: '"जल ही जीवन है" अथवा "स्वच्छता का महत्व" विषय पर रूपरेखा सहित निबंध लिखिए।', en: 'Write an essay with outline on "Water is Life" or "Importance of Cleanliness".' },
      { hi: 'निम्नलिखित अपठित गद्यांश का सारांश, उपयुक्त शीर्षक तथा पूछे गए प्रश्नों के उत्तर लिखिए: (परिश्रम सफलता की कुंजी है...)।', en: 'Read the unseen passage and write title, summary, and answers.' },
      { hi: '"मेरा प्रिय त्योहार" अथवा "हमारे राष्ट्रीय पर्व" विषय पर विस्तार से निबंध लिखिए।', en: 'Write a detailed essay on "My Favourite Festival" or "National Festivals".' },
      { hi: 'प्राचार्य महोदय को शुल्क मुक्ति (फीस माफी) हेतु प्रार्थना-पत्र लिखिए।', en: 'Write an application to the Principal for fee concession.' },
      { hi: 'व्यायाम और खेलकूद का छात्र जीवन में महत्व विषय पर 150 शब्दों में निबंध लिखिए।', en: 'Write a 150-word essay on Importance of Sports & Exercise in Student Life.' },
    ],
  },
  English: {
    MCQ: [
      { hi: 'Choose the correct article: He is ___ honest boy. (a) a  (b) an  (c) the  (d) none', en: 'Choose the correct article: He is ___ honest boy. (a) a  (b) an  (c) the  (d) none' },
      { hi: 'The plural form of "Child" is: (a) Childs  (b) Childes  (c) Children  (d) Childrens', en: 'The plural form of "Child" is: (a) Childs  (b) Childes  (c) Children  (d) Childrens' },
      { hi: 'The opposite (Antonym) of "Brave" is: (a) Strong  (b) Coward  (c) Bold  (d) Kind', en: 'The opposite of "Brave" is: (a) Strong  (b) Coward  (c) Bold  (d) Kind' },
      { hi: 'Past tense of "Go" is: (a) Goed  (b) Goes  (c) Went  (d) Gone', en: 'Past tense of "Go" is: (a) Goed  (b) Goes  (c) Went  (d) Gone' },
      { hi: 'Choose the correct preposition: The book is ___ the table. (a) in  (b) on  (c) into  (d) between', en: 'Choose the correct preposition: The book is ___ the table. (a) in  (b) on  (c) into  (d) between' },
      { hi: 'How many vowels are there in the English alphabet? (a) 4  (b) 5  (c) 6  (d) 21', en: 'How many vowels are in the English alphabet? (a) 4  (b) 5  (c) 6  (d) 21' },
      { hi: 'Which word is a Noun? (a) Run  (b) Beautiful  (c) School  (d) Quickly', en: 'Which word is a Noun? (a) Run  (b) Beautiful  (c) School  (d) Quickly' },
      { hi: 'Feminine gender of "King" is: (a) Prince  (b) Queen  (c) Princess  (d) Lady', en: 'Feminine gender of "King" is: (a) Prince  (b) Queen  (c) Princess  (d) Lady' },
      { hi: 'Comparative degree of "Good" is: (a) Gooder  (b) Better  (c) Best  (d) More good', en: 'Comparative degree of "Good" is: (a) Gooder  (b) Better  (c) Best  (d) More good' },
      { hi: 'Choose the correct spelling: (a) Beutiful  (b) Beautiful  (c) Beautifull  (d) Beatiful', en: 'Choose the correct spelling: (a) Beutiful  (b) Beautiful  (c) Beautifull  (d) Beatiful' },
    ],
    FILL_BLANK: [
      { hi: 'The sun _______ in the east. (rise / rises)', en: 'The sun _______ in the east. (rise / rises)' },
      { hi: 'She _______ reading a story book right now. (is / are)', en: 'She _______ reading a story book right now. (is / are)' },
      { hi: 'We _______ respect our elders and teachers. (should / could)', en: 'We _______ respect our elders and teachers. (should / could)' },
      { hi: 'I have _______ umbrella in my bag. (a / an)', en: 'I have _______ umbrella in my bag. (a / an)' },
      { hi: 'They _______ playing cricket yesterday. (was / were)', en: 'They _______ playing cricket yesterday. (was / were)' },
      { hi: 'Rohan is taller _______ Mohan. (then / than)', en: 'Rohan is taller _______ Mohan. (then / than)' },
      { hi: 'The cat jumped _______ the wall. (over / under)', en: 'The cat jumped _______ the wall. (over / under)' },
      { hi: 'My mother _______ delicious food every day. (cook / cooks)', en: 'My mother _______ delicious food every day. (cook / cooks)' },
      { hi: 'Honesty is the _______ policy. (good / best)', en: 'Honesty is the _______ policy. (good / best)' },
      { hi: 'Birds _______ in the sky. (fly / flies)', en: 'Birds _______ in the sky. (fly / flies)' },
    ],
    SHORT: [
      { hi: 'Define Noun with two examples.', en: 'Define Noun with two examples.' },
      { hi: 'Write opposite words: (i) Happy  (ii) Tall  (iii) Clean  (iv) Fast.', en: 'Write opposites: Happy, Tall, Clean, Fast.' },
      { hi: 'Change into Plural: (i) Leaf  (ii) Tooth  (iii) Story  (iv) Box.', en: 'Change into Plural: Leaf, Tooth, Story, Box.' },
      { hi: 'Translate into English: (i) मेरा नाम अमन है। (ii) वह रोज़ स्कूल जाता है।', en: 'Translate into English: (i) My name is Aman. (ii) He goes to school daily.' },
      { hi: 'Write the three forms of verbs: (i) Write  (ii) Eat  (iii) Sing.', en: 'Write V1, V2, V3 forms of: Write, Eat, Sing.' },
      { hi: 'Change the gender: (i) Lion  (ii) Actor  (iii) Uncle  (iv) Horse.', en: 'Change gender: Lion, Actor, Uncle, Horse.' },
      { hi: 'Define Adjective with two examples.', en: 'Define Adjective with two examples.' },
      { hi: 'Make sentences using: (i) Honest  (ii) Beautiful.', en: 'Make meaningful sentences using: Honest, Beautiful.' },
      { hi: 'Rearrange words to make a sentence: (i) is / best / honesty / policy / the.', en: 'Rearrange into a meaningful sentence: is / best / honesty / policy / the.' },
      { hi: 'Write comparative and superlative degrees of: (i) Big  (ii) Wise.', en: 'Write comparative and superlative degrees of Big and Wise.' },
      { hi: 'Give one word for: (i) A person who teaches  (ii) A place where books are kept.', en: 'One word substitution: person who teaches; place where books are kept.' },
      { hi: 'Pick out the Pronouns: She gave him her pen.', en: 'Identify the Pronouns in: She gave him her pen.' },
    ],
    MEDIUM: [
      { hi: 'Change the sentences into Negative and Interrogative: (i) Ram plays football. (ii) She wrote a letter.', en: 'Change into Negative & Interrogative: (i) Ram plays football. (ii) She wrote a letter.' },
      { hi: 'Write five sentences about "My Best Friend".', en: 'Write five sentences about "My Best Friend".' },
      { hi: 'Change the voice (Active to Passive): (i) He writes a letter. (ii) The boy kicked the ball.', en: 'Change to Passive Voice: (i) He writes a letter. (ii) The boy kicked the ball.' },
      { hi: 'Write a short paragraph (60 words) on "Importance of Trees".', en: 'Write a short paragraph (60 words) on "Importance of Trees".' },
      { hi: 'Name the eight Parts of Speech with one example each.', en: 'Name the eight Parts of Speech with one example each.' },
      { hi: 'Translate into English: (i) हमें प्रतिदिन व्यायाम करना चाहिए। (ii) भारत हमारा महान देश है। (iii) सूर्य पूर्व से निकलता है।', en: 'Translate the three Hindi sentences into English.' },
      { hi: 'Write a notice for your school notice board about a Lost Water Bottle.', en: 'Draft a school notice about a Lost Water Bottle.' },
      { hi: 'Write five good habits every student should follow.', en: 'Write five good habits every student should follow.' },
      { hi: 'Fill in the blanks with correct Tense forms of verbs given in brackets (3 sentences).', en: 'Use correct tense forms of verbs in the given 3 sentences.' },
      { hi: 'Write six lines of any poem from your English Reader textbook.', en: 'Write six lines of any poem from your textbook.' },
      { hi: 'Explain the difference between Countable and Uncountable Nouns with 3 examples each.', en: 'Differentiate Countable and Uncountable Nouns with 3 examples each.' },
      { hi: 'Write a short dialogue between two friends about exam preparation.', en: 'Write a short dialogue between two friends about exam preparation.' },
    ],
    LONG: [
      { hi: 'Write an application to your Principal requesting 3 days sick leave.', en: 'Write an application to your Principal requesting 3 days sick leave.' },
      { hi: 'Write an essay (120–150 words) on: (i) My School  OR  (ii) Wonders of Science  OR  (iii) Any Great Leader.', en: 'Write an essay (120–150 words) on: My School / Wonders of Science / Any Great Leader.' },
      { hi: 'Write a letter to your friend inviting him/her to your birthday party.', en: 'Write a letter to your friend inviting him/her to your birthday party.' },
      { hi: 'Write an application to your Principal for issuing a Transfer Certificate (T.C.).', en: 'Write an application to your Principal for issuing a Transfer Certificate.' },
      { hi: 'Write a story in your own words: "The Thirsty Crow" OR "The Honest Woodcutter" with its Moral.', en: 'Write the story "The Thirsty Crow" or "The Honest Woodcutter" with moral.' },
      { hi: 'Read the unseen passage carefully and answer the five comprehension questions given below.', en: 'Read the unseen passage carefully and answer the five comprehension questions.' },
      { hi: 'Write a letter to your father describing your preparation for the Annual Examination.', en: 'Write a letter to your father describing your preparation for the Annual Exam.' },
      { hi: 'Write an essay on "Save Water, Save Earth" OR "Importance of Games and Sports".', en: 'Write an essay on "Save Water, Save Earth" or "Importance of Games and Sports".' },
      { hi: 'Write an application to your Principal requesting full fee concession.', en: 'Write an application to your Principal requesting full fee concession.' },
      { hi: 'Write a paragraph on "My Aim in Life" OR "Clean India Mission (Swachh Bharat)".', en: 'Write a detailed paragraph on "My Aim in Life" or "Clean India Mission".' },
    ],
  },
  'Social Science': {
    MCQ: [
      { hi: 'भारत का संविधान कब लागू हुआ था? (a) 15 अगस्त 1947  (b) 26 जनवरी 1950  (c) 26 नवंबर 1949  (d) 2 अक्टूबर 1950', en: 'When did the Constitution of India come into force? (a) 15 Aug 1947  (b) 26 Jan 1950  (c) 26 Nov 1949  (d) 2 Oct 1950' },
      { hi: 'मध्य प्रदेश की जीवन रेखा किस नदी को कहा जाता है? (a) गंगा  (b) यमुना  (c) नर्मदा  (d) गोदावरी', en: 'Which river is called the lifeline of Madhya Pradesh? (a) Ganga  (b) Yamuna  (c) Narmada  (d) Godavari' },
      { hi: 'पृथ्वी पर कितने महाद्वीप हैं? (a) 5  (b) 6  (c) 7  (d) 8', en: 'How many continents are on Earth? (a) 5  (b) 6  (c) 7  (d) 8' },
      { hi: '1857 की क्रांति में झाँसी का नेतृत्व किसने किया था? (a) तात्या टोपे  (b) रानी लक्ष्मीबाई  (c) मंगल पांडे  (d) नाना साहेब', en: 'Who led the 1857 revolt in Jhansi? (a) Tantia Tope  (b) Rani Lakshmibai  (c) Mangal Pandey  (d) Nana Saheb' },
      { hi: 'भारतीय संसद के कितने सदन होते हैं? (a) एक  (b) दो  (c) तीन  (d) चार', en: 'How many houses does the Indian Parliament have? (a) One  (b) Two  (c) Three  (d) Four' },
      { hi: 'क्षेत्रफल की दृष्टि से भारत का विश्व में कौन-सा स्थान है? (a) पाँचवाँ  (b) छठा  (c) सातवाँ  (d) आठवाँ', en: 'What is India’s rank in the world by area? (a) 5th  (b) 6th  (c) 7th  (d) 8th' },
      { hi: 'राष्ट्रपिता महात्मा गांधी का जन्म कहाँ हुआ था? (a) दिल्ली  (b) पोरबंदर  (c) भोपाल  (d) इंदौर', en: 'Where was Mahatma Gandhi born? (a) Delhi  (b) Porbandar  (c) Bhopal  (d) Indore' },
      { hi: 'भारत में मतदान करने की न्यूनतम आयु कितनी है? (a) 16 वर्ष  (b) 18 वर्ष  (c) 21 वर्ष  (d) 25 वर्ष', en: 'Minimum voting age in India is: (a) 16  (b) 18  (c) 21  (d) 25' },
      { hi: 'काली मिट्टी किस फसल के लिए सर्वाधिक उपयुक्त है? (a) चावल  (b) कपास  (c) चाय  (d) जूट', en: 'Black soil is best suited for growing: (a) Rice  (b) Cotton  (c) Tea  (d) Jute' },
      { hi: 'संविधान प्रारूप समिति के अध्यक्ष कौन थे? (a) डॉ. राजेंद्र प्रसाद  (b) डॉ. बी.आर. अंबेडकर  (c) पं. नेहरू  (d) सरदार पटेल', en: 'Chairman of Drafting Committee of Indian Constitution: (a) Dr. Rajendra Prasad  (b) Dr. B.R. Ambedkar  (c) Pt. Nehru  (d) Sardar Patel' },
    ],
    FILL_BLANK: [
      { hi: 'भारत के प्रथम प्रधानमंत्री _______ थे।', en: 'The first Prime Minister of India was _______.' },
      { hi: 'क्षेत्रफल की दृष्टि से भारत का सबसे बड़ा राज्य _______ है।', en: 'The largest state of India by area is _______.' },
      { hi: 'विश्व का सबसे बड़ा महासागर _______ महासागर है।', en: 'The largest ocean in the world is the _______ Ocean.' },
      { hi: 'मध्य प्रदेश को भारत का _______ प्रदेश कहा जाता है।', en: 'Madhya Pradesh is called the _______ of India.' },
      { hi: 'संविधान में नागरिकों को _______ मौलिक अधिकार प्रदान किए गए हैं।', en: 'The Constitution guarantees _______ Fundamental Rights.' },
      { hi: 'ग्राम पंचायत का प्रमुख _______ कहलाता है।', en: 'The head of a Gram Panchayat is called the _______.' },
      { hi: 'साँची का स्तूप मध्य प्रदेश के _______ जिले में स्थित है।', en: 'Sanchi Stupa is located in _______ district of Madhya Pradesh.' },
      { hi: 'पृथ्वी का सबसे ऊँचा पर्वत शिखर _______ है।', en: 'The highest mountain peak on Earth is _______.' },
      { hi: 'भारत की राष्ट्रीय मुद्रा _______ है।', en: 'The national currency of India is _______.' },
      { hi: 'वनों से हमें शुद्ध _______ गैस प्राप्त होती है।', en: 'Forests provide us pure _______ gas.' },
    ],
    SHORT: [
      { hi: 'संसाधन (Resources) किसे कहते हैं? दो उदाहरण दीजिए।', en: 'What are Resources? Give two examples.' },
      { hi: 'भारत के किन्हीं चार पड़ोसी देशों के नाम लिखिए।', en: 'Name any four neighbouring countries of India.' },
      { hi: 'मौलिक अधिकार कितने हैं? किन्हीं दो के नाम लिखिए।', en: 'How many Fundamental Rights are there? Name any two.' },
      { hi: 'ग्राम पंचायत के कोई दो मुख्य कार्य लिखिए।', en: 'Write any two main functions of a Gram Panchayat.' },
      { hi: 'मध्य प्रदेश की चार प्रमुख नदियों के नाम लिखिए।', en: 'Name four major rivers of Madhya Pradesh.' },
      { hi: 'अक्षांश एवं देशांतर रेखाएँ क्या हैं?', en: 'What are latitudes and longitudes?' },
      { hi: 'संविधान की प्रस्तावना में "धर्मनिरपेक्षता" का क्या अर्थ है?', en: 'What does Secularism mean in the Constitution?' },
      { hi: 'कृषि के दो प्रमुख प्रकार कौन-से हैं?', en: 'Name two main types of agriculture.' },
      { hi: 'ऐतिहासिक स्रोत कितने प्रकार के होते हैं? नाम लिखिए।', en: 'Name the types of historical sources.' },
      { hi: 'ग्लोब और मानचित्र में दो अंतर लिखिए।', en: 'Write two differences between a globe and a map.' },
      { hi: 'जलियाँवाला बाग हत्याकांड कब और कहाँ हुआ था?', en: 'When and where did the Jallianwala Bagh tragedy occur?' },
      { hi: 'यातायात के कोई दो नियम लिखिए।', en: 'Write any two road traffic safety rules.' },
    ],
    MEDIUM: [
      { hi: 'लोकतंत्र (Democracy) की परिभाषा एवं इसकी तीन प्रमुख विशेषताएँ लिखिए।', en: 'Define Democracy and write its three main features.' },
      { hi: '1857 के स्वतंत्रता संग्राम के तीन प्रमुख कारण लिखिए।', en: 'Write three major causes of the Revolt of 1857.' },
      { hi: 'भारत की प्रमुख मिट्टियों के नाम एवं उनकी विशेषताएँ लिखिए।', en: 'Name the major soil types of India and their characteristics.' },
      { hi: 'जलवायु एवं मौसम में कोई तीन अंतर स्पष्ट कीजिए।', en: 'Write three differences between Climate and Weather.' },
      { hi: 'न्यायपालिका की स्वतंत्रता क्यों आवश्यक है? तीन बिंदु लिखिए।', en: 'Why is an independent judiciary necessary? Give three points.' },
      { hi: 'मध्य प्रदेश के प्रमुख राष्ट्रीय उद्यानों (कान्हा, बांधवगढ़, कूनो) पर संक्षिप्त टिप्पणी लिखिए।', en: 'Write a short note on major National Parks of Madhya Pradesh.' },
      { hi: 'नागरिकों के किन्हीं पाँच मौलिक कर्तव्यों का उल्लेख कीजिए।', en: 'Mention any five Fundamental Duties of Indian citizens.' },
      { hi: 'मृदा संरक्षण के तीन प्रमुख उपाय समझाइए।', en: 'Explain three effective measures of soil conservation.' },
      { hi: 'उद्योगों की स्थिति को प्रभावित करने वाले तीन प्रमुख कारक लिखिए।', en: 'Write three main factors affecting the location of industries.' },
      { hi: 'जिला प्रशासन एवं कलेक्टर के तीन मुख्य दायित्व लिखिए।', en: 'Write three key responsibilities of District Administration.' },
      { hi: 'असहयोग आंदोलन (1920) के उद्देश्य एवं महत्व पर टिप्पणी लिखिए।', en: 'Write a note on the Non-Cooperation Movement (1920).' },
      { hi: 'संसद में कानून कैसे बनता है? संक्षेप में समझाइए।', en: 'Briefly explain how a law is made in Parliament.' },
    ],
    LONG: [
      { hi: 'भारतीय संविधान में वर्णित सभी छह मौलिक अधिकारों का विस्तार से वर्णन कीजिए।', en: 'Describe all six Fundamental Rights guaranteed by the Indian Constitution.' },
      { hi: 'भारत के स्वतंत्रता आंदोलन में महात्मा गांधी के प्रमुख आंदोलनों का विस्तार से वर्णन कीजिए।', en: 'Describe the major movements led by Mahatma Gandhi in India’s freedom struggle.' },
      { hi: 'भारत के मानचित्र में दर्शाइए: (i) मध्य प्रदेश (भोपाल)  (ii) दिल्ली  (iii) नर्मदा नदी  (iv) हिमालय पर्वत  (v) बंगाल की खाड़ी।', en: 'Locate on the map of India: Madhya Pradesh, Delhi, Narmada River, Himalayas, Bay of Bengal.' },
      { hi: 'पंचायती राज व्यवस्था की त्रि-स्तरीय संरचना (ग्राम, जनपद एवं जिला पंचायत) का वर्णन कीजिए।', en: 'Explain the three-tier structure of the Panchayati Raj system in India.' },
      { hi: 'प्राकृतिक संसाधनों के प्रकार बताते हुए उनके संरक्षण के पाँच प्रभावी उपाय लिखिए।', en: 'Explain types of natural resources and write five effective conservation measures.' },
      { hi: 'भारत के प्रमुख भौतिक विभागों (हिमालय, उत्तरी मैदान, प्रायद्वीपीय पठार, तटीय मैदान) का वर्णन कीजिए।', en: 'Describe the major physical divisions of India.' },
      { hi: 'भारत के राष्ट्रपति एवं प्रधानमंत्री की प्रमुख शक्तियों व कार्यों की तुलना कीजिए।', en: 'Compare the main powers and functions of the President and Prime Minister of India.' },
      { hi: '1857 के प्रथम स्वतंत्रता संग्राम के कारण, प्रमुख केंद्र एवं परिणामों का वर्णन कीजिए।', en: 'Describe the causes, main centres, and outcomes of the 1857 Revolt.' },
      { hi: 'कृषि भारत की अर्थव्यवस्था की रीढ़ क्यों है? भारत की प्रमुख खाद्य व नकदी फसलों का वर्णन कीजिए।', en: 'Why is agriculture the backbone of Indian economy? Describe major food and cash crops.' },
      { hi: 'मध्य प्रदेश की भौगोलिक स्थिति, प्रमुख नदियों, फसलों एवं पर्यटन स्थलों का सचित्र वर्णन कीजिए।', en: 'Describe the geography, rivers, crops, and tourist places of Madhya Pradesh.' },
    ],
  },
};

function resolveBaseSubjectKey(subject: string): string {
  const s = String(subject || '').trim().toLowerCase();
  if (s.includes('math') || s.includes('गणित')) return 'Mathematics';
  if (s.includes('sci') || s.includes('evs') || s.includes('env') || s.includes('विज्ञान') || s.includes('पर्यावरण')) {
    return 'Science';
  }
  if (s.includes('hin') || s.includes('हिन्दी') || s.includes('हिंदी')) return 'Hindi';
  if (s.includes('eng') || s.includes('अंग्रेजी') || s.includes('अंग्रेज़ी')) return 'English';
  if (s.includes('soc') || s.includes('sst') || s.includes('सामाजिक')) return 'Social Science';
  return 'CUSTOM';
}

function generateCustomSubjectPool(className: string, subject: string): SubjectFullBankPool {
  const tier = detectRskClassTier(className);
  const subLabel = subject || 'General Subject';
  const isPre = tier.tierId === 'PRE_PRIMARY';

  const mk = (count: number, cat: QuestionBankCategoryId): Pair[] =>
    Array.from({ length: count }, (_, idx) => {
      const n = idx + 1;
      if (cat === 'MCQ') {
        return {
          hi: isPre
            ? `${subLabel} (${className}) — चित्र पहचान / सही विकल्प पर गोला लगाइए #${n}: (a) ___  (b) ___  (c) ___  (d) ___`
            : `${subLabel} (${className}) — पाठ ${((idx % 5) + 1)} पर आधारित सही विकल्प चुनिए #${n}: (a) ___  (b) ___  (c) ___  (d) ___`,
          en: `${subLabel} (${className}) — Multiple Choice Question #${n} (Unit ${(idx % 5) + 1}): (a) ___  (b) ___  (c) ___  (d) ___`,
        };
      }
      if (cat === 'FILL_BLANK') {
        return {
          hi: `${subLabel} (${className}) — रिक्त स्थान भरिए #${n}: पाठ ${((idx % 5) + 1)} के अनुसार _______ सही उत्तर है।`,
          en: `${subLabel} (${className}) — Fill in the Blank #${n} (Unit ${(idx % 5) + 1}): _______ is the correct term.`,
        };
      }
      if (cat === 'SHORT') {
        return {
          hi: `${subLabel} (${className}) — अति लघु उत्तरीय प्रश्न #${n} (1–2 वाक्य / 2 अंक): पाठ ${((idx % 6) + 1)} से मुख्य बिंदु लिखिए।`,
          en: `${subLabel} (${className}) — Short Answer Question #${n} (2 Marks): Write key concept from Unit ${(idx % 6) + 1}.`,
        };
      }
      if (cat === 'MEDIUM') {
        return {
          hi: `${subLabel} (${className}) — लघु / मध्यम उत्तरीय प्रश्न #${n} (30–40 शब्द / 3 अंक): पाठ ${((idx % 6) + 1)} का मुख्य विषय उदाहरण सहित समझाइए।`,
          en: `${subLabel} (${className}) — Medium Answer Question #${n} (3 Marks): Explain main topic from Unit ${(idx % 6) + 1} with example.`,
        };
      }
      return {
        hi: `${subLabel} (${className}) — दीर्घ उत्तरीय प्रश्न #${n} (70–100 शब्द / 5 अंक): पाठ ${((idx % 5) + 1)} का विस्तारपूर्वक / सचित्र वर्णन कीजिए।`,
        en: `${subLabel} (${className}) — Long Answer Question #${n} (5 Marks): Describe Unit ${(idx % 5) + 1} in detail with illustration.`,
      };
    });

  return {
    MCQ: mk(10, 'MCQ'),
    FILL_BLANK: mk(10, 'FILL_BLANK'),
    SHORT: mk(12, 'SHORT'),
    MEDIUM: mk(12, 'MEDIUM'),
    LONG: mk(10, 'LONG'),
  };
}

/**
 * Generates a full 54-question bilingual Question Bank (10 MCQ + 10 Fill Blanks + 12 Short + 12 Medium + 10 Long)
 * for any class (Nursery–Class 8) and any assigned exam subject.
 */
export function generateDefault54QuestionBank(
  className: string,
  subject: string
): ClassSubjectQuestionBank {
  const bankKey = makeQuestionBankKey(className, subject);
  const resolved = resolveBaseSubjectKey(subject);
  const pool =
    resolved !== 'CUSTOM' && FULL_54_SUBJECT_POOLS[resolved]
      ? FULL_54_SUBJECT_POOLS[resolved]
      : generateCustomSubjectPool(className, subject);

  const items: QuestionBankEntry[] = [];
  for (const spec of QUESTION_BANK_QUOTA_SPECS) {
    const list = pool[spec.id] || [];
    for (let i = 0; i < spec.quota; i += 1) {
      const sample = list[i];
      items.push({
        id: `qb_${bankKey}_${spec.id}_${i + 1}`,
        category: spec.id,
        questionHi: sample?.hi || `${subject} (${className}) — ${spec.labelHi} #${i + 1}`,
        questionEn: sample?.en || `${subject} (${className}) — ${spec.labelEn} #${i + 1}`,
        marks: spec.defaultMarks,
        chapter: `अध्याय ${(i % 6) + 1}`,
      });
    }
  }

  return {
    bankKey,
    className,
    subject,
    items,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Counts how many questions exist in each of the 5 standard quotas (10/10/12/12/10 = 54).
 */
export function getQuestionBankQuotaSummary(items: QuestionBankEntry[]) {
  const byCategory = QUESTION_BANK_QUOTA_SPECS.map((spec) => {
    const count = items.filter((q) => q.category === spec.id).length;
    return {
      ...spec,
      count,
      isComplete: count >= spec.quota,
    };
  });
  const totalCount = items.length;
  const isFull54 = byCategory.every((c) => c.count >= c.quota);
  return { byCategory, totalCount, targetTotal: TOTAL_BANK_TARGET_QUESTIONS, isFull54 };
}

function pickDistinctSlice<T>(pool: T[], count: number, setIndex: 0 | 1 | 2, seed: number): T[] {
  const n = pool.length;
  if (n === 0 || count <= 0) return [];
  if (n >= count * 2) {
    // Rich bank (e.g. 10 MCQs for 5 needed, 12 Short for 6 needed, 10 Long for 4 needed!):
    // Set-A gets first half, Set-B gets completely distinct second half, Set-C gets interleaved mix!
    const offset = seed % n;
    const rotated = pool.map((_, i) => pool[(i + offset) % n]);
    if (setIndex === 0) return rotated.slice(0, count);
    if (setIndex === 1) return rotated.slice(count, count * 2);
    // Set-C picks every alternate index (odd indices first, then even) so it differs from BOTH Set-A & Set-B
    const interleaved: T[] = [];
    for (let i = 1; i < n && interleaved.length < count; i += 2) interleaved.push(rotated[i]);
    for (let i = 0; i < n && interleaved.length < count; i += 2) {
      if (!interleaved.includes(rotated[i])) interleaved.push(rotated[i]);
    }
    return interleaved.slice(0, count);
  }

  // Fallback when pool has fewer than 2x items: rotate deterministically per set
  const start = (setIndex * Math.max(1, Math.floor(n / 3)) + seed) % n;
  const out: T[] = [];
  for (let i = 0; i < Math.min(count, n); i += 1) {
    out.push(pool[(start + i) % n]);
  }
  return out;
}

/**
 * Generates 3 GENUINELY DISTINCT exam paper sets (Set-A, Set-B, Set-C) directly from
 * a class & subject's 54-question Question Bank matching the selected RSKMP Blueprint!
 * Because the bank has 10 MCQ, 10 Fill Blanks, 12 Short, 12 Medium, and 10 Long,
 * Set-A and Set-B receive completely different questions and Set-C receives a 3rd unique mix!
 */
export function buildThreeSetsFromQuestionBank(
  bank: ClassSubjectQuestionBank,
  patternId: RskExamPatternId,
  seed = 0
): ThreeSetPaperBundle<RskBlueprintQuestionItem> {
  const blueprint = RSK_BLUEPRINT_TEMPLATES[patternId] || RSK_BLUEPRINT_TEMPLATES.ANNUAL_60;
  const pools: Record<QuestionBankCategoryId, QuestionBankEntry[]> = {
    MCQ: bank.items.filter((i) => i.category === 'MCQ'),
    FILL_BLANK: bank.items.filter((i) => i.category === 'FILL_BLANK'),
    SHORT: bank.items.filter((i) => i.category === 'SHORT'),
    MEDIUM: bank.items.filter((i) => i.category === 'MEDIUM'),
    LONG: bank.items.filter((i) => i.category === 'LONG'),
  };

  const buildOneSet = (setCode: 'A' | 'B' | 'C', setIndex: 0 | 1 | 2): RskBlueprintQuestionItem[] => {
    const out: RskBlueprintQuestionItem[] = [];
    let qCounter = 1;

    for (const secRule of blueprint.sections) {
      const cat: QuestionBankCategoryId =
        secRule.subType === 'MCQ'
          ? 'MCQ'
          : secRule.subType === 'FILL_BLANK'
          ? 'FILL_BLANK'
          : secRule.subType === 'VERY_SHORT'
          ? 'SHORT'
          : secRule.subType === 'SHORT'
          ? 'MEDIUM'
          : secRule.subType === 'LONG'
          ? 'LONG'
          : 'MEDIUM';

      const picked = pickDistinctSlice(pools[cat], secRule.questionCount, setIndex, seed + qCounter);
      const prefixTag =
        cat === 'MCQ' ? '[बहुविकल्पीय] ' : cat === 'FILL_BLANK' ? '[रिक्त स्थान] ' : '';

      for (const item of picked) {
        const hiClean = item.questionHi.startsWith('[')
          ? item.questionHi
          : `${prefixTag}${item.questionHi}`;
        out.push({
          id: `${item.id}_set${setCode}_${qCounter}`,
          section: secRule.sectionCode,
          qNo: String(qCounter),
          questionHi: hiClean,
          questionEn: item.questionEn,
          marks: secRule.marksPerQuestion,
          rskSubType: secRule.subType,
        });
        qCounter += 1;
      }
    }

    return out;
  };

  return {
    A: buildOneSet('A', 0),
    B: buildOneSet('B', 1),
    C: buildOneSet('C', 2),
  };
}

/**
 * Admin -> Staff Subject-Wise Question Bank Assignment record
 * Stored inside coreDirectory.customTemplateConfigs.questionBankStaffAssignments
 */
export interface QuestionBankStaffAssignment {
  id: string;
  bankKey: string;
  className: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  assignedBy: string;
  assignedAt: string;
  dueDate?: string;
  instructionNote?: string;
  status: 'ASSIGNED' | 'SENT_TO_STUDENTS';
  sentToStudentsCount?: number;
  lastSentToStudentsAt?: string;
}

export function getQuestionBankScopeLabel(
  scope: 'ALL' | QuestionBankCategoryId
): { hi: string; en: string } {
  if (scope === 'ALL') {
    return {
      hi: 'संपूर्ण परीक्षा तैयारी प्रश्न बैंक (54 प्रश्न)',
      en: 'Complete Exam Prep Question Bank (54 Questions)',
    };
  }
  const spec = QUESTION_BANK_QUOTA_SPECS.find((s) => s.id === scope);
  return {
    hi: spec ? `${spec.labelHi} (${spec.shortLabelHi})` : scope,
    en: spec ? spec.labelEn : scope,
  };
}

export function filterBankItemsByScope(
  items: QuestionBankEntry[],
  scope: 'ALL' | QuestionBankCategoryId
): QuestionBankEntry[] {
  if (scope === 'ALL') return items;
  return items.filter((item) => item.category === scope);
}

/**
 * Builds a structured HomeworkItem from a Class+Subject Question Bank so Students receive
 * an interactive Exam Prep Homework card inside their Student Portal with School Logo Watermark printing.
 */
export function buildHomeworkItemFromQuestionBank(params: {
  id: string;
  bank: ClassSubjectQuestionBank;
  section?: string;
  categoryScope: 'ALL' | QuestionBankCategoryId;
  dueDate: string;
  teacherName: string;
  assignedByRole: 'ADMIN' | 'STAFF';
  assignedFromStaffId?: string;
  instructionNote?: string;
}) {
  const scopedItems = filterBankItemsByScope(params.bank.items, params.categoryScope);
  const scopeLabel = getQuestionBankScopeLabel(params.categoryScope);
  const todayIso = new Date().toISOString().split('T')[0];

  const previewLinesHi = scopedItems
    .slice(0, 8)
    .map((q, idx) => `${idx + 1}. ${q.questionHi}`)
    .join('\n');
  const previewLinesEn = scopedItems
    .slice(0, 8)
    .map((q, idx) => `${idx + 1}. ${q.questionEn || q.questionHi}`)
    .join('\n');

  const extraCount = Math.max(0, scopedItems.length - 8);
  const noteHi = params.instructionNote?.trim()
    ? `📌 शिक्षक निर्देश: ${params.instructionNote.trim()}\n\n`
    : '';

  return {
    id: params.id,
    className: params.bank.className,
    section: params.section || 'All',
    subject: params.bank.subject,
    title: `🏆 परीक्षा तैयारी प्रश्न बैंक (${params.bank.subject}) — ${scopeLabel.hi}`,
    description: `${noteHi}कुल ${scopedItems.length} महत्वपूर्ण प्रश्न (MP RSKMP ब्लूप्रिंट आधारित)। विद्यार्थी नीचे दिए गए "परीक्षा तैयारी प्रश्न बैंक खोलें" बटन से सभी प्रश्न पढ़कर याद करें व अपनी कॉपी में अभ्यास करें।`,
    textHi: `${noteHi}विषय: ${params.bank.subject} | कक्षा: ${params.bank.className} | कुल प्रश्न: ${scopedItems.length}\n${previewLinesHi}${extraCount > 0 ? `\n... (+${extraCount} और प्रश्न बैंक व्यूअर में देखें)` : ''}`,
    textEn: `Subject: ${params.bank.subject} | Class: ${params.bank.className} | Total Questions: ${scopedItems.length}\n${previewLinesEn}${extraCount > 0 ? `\n... (+${extraCount} more questions inside Question Bank viewer)` : ''}`,
    dueDate: params.dueDate || todayIso,
    assignedDate: todayIso,
    teacherName: params.teacherName,
    questionBankHomework: {
      bankKey: params.bank.bankKey,
      categoryScope: params.categoryScope,
      totalQuestions: scopedItems.length,
      items: scopedItems.map((q) => ({
        id: q.id,
        category: q.category,
        questionHi: q.questionHi,
        questionEn: q.questionEn,
        marks: q.marks,
        chapter: q.chapter,
      })),
      assignedByRole: params.assignedByRole,
      assignedFromStaffId: params.assignedFromStaffId,
      instructionNote: params.instructionNote?.trim() || undefined,
    },
  };
}

