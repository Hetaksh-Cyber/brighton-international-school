/**
 * Language helpers for the assistant: normalisation, tokenising for English and Hindi
 * (Devanagari and romanised "Hinglish"), language detection and query expansion.
 */
export type Lang = 'en' | 'hi';

const DEVANAGARI = /[ऀ-ॿ]/u;
const LETTER = /\p{L}/u;

/** Share of letters that are Devanagari, from 0 to 1. */
export function devanagariShare(text: string): number {
  let letters = 0;
  let deva = 0;
  for (const ch of text) {
    if (DEVANAGARI.test(ch)) {
      deva += 1;
      letters += 1;
    } else if (LETTER.test(ch)) {
      letters += 1;
    }
  }
  return letters === 0 ? 0 : deva / letters;
}

/** Common romanised Hindi words. Two or more in a message means the person writes Hinglish. */
const HINGLISH = new Set([
  'kya',
  'kyaa',
  'hai',
  'hain',
  'kitni',
  'kitna',
  'kitne',
  'kaise',
  'kab',
  'kahan',
  'kaha',
  'mujhe',
  'mera',
  'meri',
  'mere',
  'bacche',
  'bachche',
  'baccha',
  'bachcha',
  'chahiye',
  'karna',
  'karni',
  'kaun',
  'nahi',
  'nahin',
  'aur',
  'bhi',
  'ke',
  'ki',
  'ka',
  'ko',
  'se',
  'mein',
  'liye',
  'batao',
  'bataiye',
  'kripya',
  'dhanyavad',
  'shukriya',
  'namaste',
  'haan',
  'ji',
  'wala',
  'wali',
  'milega',
  'hoga',
  'hogi',
]);

/** Reply language: Hindi for Devanagari or Hinglish messages, else English. */
export function detectLang(text: string): Lang {
  if (devanagariShare(text) >= 0.3) return 'hi';
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  let hits = 0;
  for (const w of words) if (HINGLISH.has(w)) hits += 1;
  return hits >= 2 && hits / Math.max(words.length, 1) >= 0.25 ? 'hi' : 'en';
}

/** True when the Hindi is written in Latin letters, so a reply should be too. */
export function isRomanised(text: string): boolean {
  return devanagariShare(text) < 0.3;
}

const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
const HINDI_ORDINALS: Record<string, number> = {
  पहली: 1,
  दूसरी: 2,
  तीसरी: 3,
  चौथी: 4,
  पांचवीं: 5,
  पाँचवीं: 5,
  छठी: 6,
  सातवीं: 7,
  आठवीं: 8,
  नौवीं: 9,
  दसवीं: 10,
  ग्यारहवीं: 11,
  बारहवीं: 12,
};

/** "class 5", "5th" and "पांचवीं" all mean Class V on the website. */
function classNumerals(tokens: string[]): string[] {
  const out: string[] = [];
  for (const t of tokens) {
    const n = HINDI_ORDINALS[t] ?? Number(/^(\d{1,2})(st|nd|rd|th)?$/.exec(t)?.[1] ?? NaN);
    if (Number.isInteger(n) && n >= 1 && n <= 12) out.push(ROMAN[n]!);
  }
  return out;
}

const STOP_EN = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'do',
  'does',
  'for',
  'from',
  'how',
  'i',
  'in',
  'is',
  'it',
  'its',
  'me',
  'my',
  'of',
  'on',
  'or',
  'our',
  'please',
  'tell',
  'that',
  'the',
  'their',
  'there',
  'this',
  'to',
  'us',
  'was',
  'we',
  'what',
  'when',
  'where',
  'which',
  'who',
  'will',
  'with',
  'you',
  'your',
  'about',
  'any',
  'have',
  'has',
  'would',
  'should',
  'could',
  'know',
  'want',
  'get',
  'school',
  'brighton',
  'there',
  'much',
  'many',
  'some',
  'all',
  'also',
  'need',
  'give',
  'details',
  'information',
  'info',
]);
const STOP_HI = new Set([
  'का',
  'की',
  'के',
  'है',
  'हैं',
  'में',
  'से',
  'को',
  'और',
  'या',
  'क्या',
  'कैसे',
  'कब',
  'कहाँ',
  'कहां',
  'कौन',
  'मैं',
  'मेरा',
  'मेरी',
  'मेरे',
  'हम',
  'आप',
  'यह',
  'वह',
  'भी',
  'तो',
  'पर',
  'लिए',
  'कृपया',
  'बताइए',
  'बताएं',
  'बताओ',
  'कितनी',
  'कितना',
  'कितने',
  'हो',
  'था',
  'थी',
  'जी',
  'स्कूल',
  'विद्यालय',
]);

/** Hindi and Hinglish terms mapped to the English words used on the website. */
const GLOSSARY: Record<string, string> = {
  // English: words parents use that the website says differently.
  'where is': 'address location directions campus',
  'how to reach': 'address directions',
  located: 'address location',
  location: 'address directions',
  address: 'location directions',
  timings: 'timing hours',
  timing: 'timings hours',
  hours: 'timings',
  bus: 'buses transport conveyance',
  buses: 'bus transport conveyance',
  transport: 'bus buses conveyance',
  process: 'procedure steps',
  procedure: 'process steps',
  results: 'result board',
  uniform: 'uniforms shirt',
  'school start': 'timings hours',
  'what time': 'timings hours',
  'how many students': 'students per class section',
  'class size': 'students per class section',
  'admissions work': 'procedure process steps',
  'admission work': 'procedure process steps',
  'how to apply': 'admission procedure steps',
  pay: 'payment',
  payment: 'pay',
  principal: 'leadership',
  'is there': 'available',
  फीस: 'fee fees',
  फ़ीस: 'fee fees',
  शुल्क: 'fee fees',
  fees: 'fee',
  fee: 'fees',
  प्रवेश: 'admission admissions',
  दाखिला: 'admission admissions',
  एडमिशन: 'admission admissions',
  dakhila: 'admission',
  admission: 'admissions',
  admissions: 'admission',
  आवेदन: 'admission application form',
  फॉर्म: 'form',
  फार्म: 'form',
  बस: 'bus conveyance transport',
  वाहन: 'bus conveyance transport',
  परिवहन: 'bus conveyance transport',
  परीक्षा: 'exam examination test',
  pariksha: 'exam examination test',
  टेस्ट: 'test exam',
  'प्रवेश परीक्षा': 'best entrance test',
  परिणाम: 'result results',
  रिजल्ट: 'result results',
  result: 'results',
  समय: 'timings hours time',
  टाइमिंग: 'timings hours',
  samay: 'timings hours',
  पता: 'address location',
  स्थान: 'address location',
  नंबर: 'phone contact number',
  फोन: 'phone contact',
  संपर्क: 'contact phone email',
  प्रधानाचार्य: 'principal',
  प्रिंसिपल: 'principal',
  प्राचार्य: 'principal',
  वर्दी: 'uniform',
  यूनिफॉर्म: 'uniform',
  ड्रेस: 'uniform',
  किताब: 'book books',
  किताबें: 'book books',
  पुस्तक: 'book books',
  पुस्तकें: 'book books',
  पुस्तकालय: 'library',
  लाइब्रेरी: 'library',
  खेल: 'sports games',
  क्रिकेट: 'cricket academy',
  तैराकी: 'swimming pool',
  कक्षा: 'class',
  कक्षाएं: 'classes',
  नर्सरी: 'nursery',
  ग्यारहवीं: 'class xi',
  बारहवीं: 'class xii',
  दसवीं: 'class x',
  छुट्टी: 'holiday leave',
  अवकाश: 'holiday leave',
  उपस्थिति: 'attendance',
  नौकरी: 'careers job vacancy',
  भर्ती: 'careers job vacancy',
  शिक्षक: 'teacher teachers faculty',
  टीचर: 'teacher teachers',
  भोजन: 'lunch tiffin canteen',
  टिफिन: 'tiffin lunch',
  खाना: 'lunch tiffin canteen',
  कैंटीन: 'canteen',
  अंग्रेजी: 'english',
  रोबोटिक्स: 'robotics',
  कंप्यूटर: 'computer',
  सुविधा: 'facilities infrastructure campus',
  सुविधाएं: 'facilities infrastructure campus',
  कैंपस: 'campus infrastructure',
  परिसर: 'campus infrastructure',
  प्रयोगशाला: 'lab laboratory',
  लैब: 'lab laboratory',
  सुरक्षा: 'safety security cctv',
  डॉक्टर: 'medical doctor',
  चिकित्सा: 'medical care',
  दवाई: 'medical',
  भुगतान: 'payment pay',
  ऑनलाइन: 'online',
  वापसी: 'refund',
  रिफंड: 'refund',
  सीट: 'seats admission',
  kitni: 'fee',
  kab: 'date when',
  छात्रावास: 'hostel boarding',
  हॉस्टल: 'hostel boarding',
};

/** Light English stemming so "fees" matches "fee" and "classes" matches "class". */
function stem(word: string): string {
  if (!/^[a-z]+$/.test(word) || word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('sses')) return word.slice(0, -2);
  if (word.endsWith('es') && /(ch|sh|x|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1);
  return word;
}

/** Lowercase, Unicode-normalise and split into word tokens (letters, digits and Devanagari marks). */
export function words(text: string): string[] {
  return (
    text
      .normalize('NFC')
      .toLowerCase()
      .match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  );
}

/** Tokens for indexing and search: stop words removed, English lightly stemmed. */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const w of words(text)) {
    if (STOP_EN.has(w) || STOP_HI.has(w) || HINGLISH.has(w)) continue;
    out.push(stem(w));
  }
  return out;
}

export interface QueryAnalysis {
  /** Tokens to search with: the question's own, class numerals and English for Hindi terms. */
  tokens: string[];
  /** Latin-script content words (4+ letters) the glossary didn't cover, to check against the index. */
  checkWords: string[];
}

export function analyseQuery(text: string): QueryAnalysis {
  const base = words(text);
  const extra: string[] = [];
  const joined = base.join(' ');
  const covered = new Set<string>();
  for (const [term, english] of Object.entries(GLOSSARY)) {
    if (term.includes(' ') ? joined.includes(term) : base.includes(term)) {
      extra.push(english);
      covered.add(term);
    }
  }
  const own = tokenize(text);
  const checkWords = own.filter((t) => /^[a-z]{4,}$/.test(t) && !covered.has(t));
  return { tokens: [...own, ...classNumerals(base), ...tokenize(extra.join(' '))], checkWords };
}

/** Tokens for a question: the question's own tokens plus English equivalents of Hindi terms. */
export function queryTokens(text: string): string[] {
  return analyseQuery(text).tokens;
}

/** Collapse Markdown to plain text for indexing and for quoting in answers. */
export function stripMarkdown(md: string): string {
  return md
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_`~]{1,3}([^*_`~]+)[*_`~]{1,3}/g, '$1')
    .replace(/\|/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
