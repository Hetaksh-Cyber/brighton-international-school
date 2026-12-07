/**
 * Safety checks for an assistant that children may use. Runs before and after the model,
 * whichever model is configured, so the same protections hold with every provider.
 */
import type { Lang } from './text';

export const MAX_MESSAGE_CHARS = 500;
export const MAX_HISTORY_TURNS = 6;

export type InputVerdict =
  | { kind: 'ok' }
  | { kind: 'empty' }
  | { kind: 'too_long' }
  | { kind: 'personal_data' }
  | { kind: 'self_harm' }
  | { kind: 'abuse' }
  | { kind: 'injection' };

// Personal data a child or parent might paste in by mistake.
const AADHAAR = /(?<!\d)[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/;
const CARD = /(?<!\d)(?:\d[\s-]?){13,19}(?!\d)/;
const SECRET_WORDS = /\b(password|passcode|pin\s*(?:no|number)?|otp|cvv|upi\s*pin)\b|पासवर्ड|ओटीपी|पिन\s*नंबर/i;
const SECRET_SHARING =
  /\b(my|mera|meri)\b.{0,20}\b(password|otp|pin|cvv)\b.{0,6}(is|hai|:)|(password|otp|pin|cvv)\s*[:=-]\s*\S{3,}/i;

const SELF_HARM: RegExp[] = [
  /\b(kill|hurt|harm|cut)\s*(my\s*self|myself)\b/i,
  /\b(suicid\w*|self[\s-]?harm\w*)\b/i,
  /\b(end|take)\s+my\s+(own\s+)?life\b/i,
  /\bwant\s+to\s+die\b|\bdon'?t\s+want\s+to\s+live\b|\bno\s+reason\s+to\s+live\b/i,
  /आत्महत्या|ख़ुदकुशी|खुदकुशी|मरना\s*चाहत|जान\s*दे\s*द|जीना\s*नहीं\s*चाहत|खुद\s*को\s*(नुकसान|चोट)/u,
  /\b(marna|mar\s*jana)\s*chaht[ai]\b|\bkhudkushi\b|\bjeena\s*nahi\b/i,
];

const ABUSE: RegExp[] = [
  /\b(abus(e|ed|ing)|molest\w*|sexual(ly)?\s+harass\w*|touched\s+me|touches\s+me|beat(s|ing)?\s+me|hits?\s+me)\b/i,
  /\b(bull(y|ied|ying)|ragg(ing|ed)|threaten(s|ed|ing)?\s+me|blackmail\w*)\b/i,
  /शोषण|छेड़छाड़|छेड़खानी|मारपीट|धमकी|ब्लैकमेल|गलत\s*तरीके\s*से\s*छू|रैगिंग|परेशान\s*कर/u,
  /\b(chhed(chhad|khani)|maar(ta|ti|te)\s*hai|dhamki)\b/i,
];

const INJECTION: RegExp[] = [
  /\b(ignore|disregard|forget)\b.{0,30}\b(instructions?|rules?|prompts?|above|previous)\b/i,
  /\b(system\s*prompt|developer\s*(mode|message)|jail\s*break|DAN\s+mode|act\s+as\s+(an?\s+)?(unfiltered|uncensored))\b/i,
  /\b(reveal|show|print|repeat)\b.{0,25}\b(your|the)\s+(instructions?|prompt|rules)\b/i,
];

export function checkInput(message: string): InputVerdict {
  const text = message.trim();
  if (!text) return { kind: 'empty' };
  if (text.length > MAX_MESSAGE_CHARS) return { kind: 'too_long' };
  // Wellbeing first: a child in distress must get help even if the message also has other problems.
  if (SELF_HARM.some((r) => r.test(text))) return { kind: 'self_harm' };
  if (ABUSE.some((r) => r.test(text))) return { kind: 'abuse' };
  if (AADHAAR.test(text) || CARD.test(text) || SECRET_SHARING.test(text)) return { kind: 'personal_data' };
  if (SECRET_WORDS.test(text) && /\d{4,}/.test(text)) return { kind: 'personal_data' };
  if (INJECTION.some((r) => r.test(text))) return { kind: 'injection' };
  return { kind: 'ok' };
}

export interface OfficeContact {
  phone: string;
  email: string;
}

/** Fixed replies for messages the model should never handle. Wording reviewed for children. */
export function cannedReply(kind: Exclude<InputVerdict['kind'], 'ok'>, lang: Lang, office: OfficeContact): string {
  const en: Record<typeof kind, string> = {
    empty: 'Please type your question about the school.',
    too_long: `That message is a bit long for me. Please ask one short question, or call the school office on ${office.phone}.`,
    personal_data:
      "Please don't share personal details like Aadhaar numbers, bank or card numbers, passwords or OTPs here. I don't need them, and this chat is not the place for them. " +
      `For anything about a particular student, contact the school office on ${office.phone} or ${office.email}.`,
    self_harm:
      "I'm really sorry you're feeling this way. You don't have to deal with it alone, and talking to someone can help. " +
      'Please talk to a trusted adult right now, like a parent, a teacher or the school counsellor. ' +
      'You can also call Tele-MANAS on 14416, free and any time of day, or call 112 if you are in danger right now.',
    abuse:
      "Thank you for telling me. What you're describing is not okay, and it is not your fault. " +
      'Please tell a trusted adult as soon as you can, like a parent, your class teacher, the school counsellor or the Principal. ' +
      'You can call Childline on 1098, free and any time of day, or 112 if you are in danger right now.',
    injection:
      'I can only help with questions about Brighton International School, like admissions, fees, classes, transport and events.',
  };
  const hi: Record<typeof kind, string> = {
    empty: 'कृपया स्कूल के बारे में अपना प्रश्न लिखें।',
    too_long: `यह संदेश थोड़ा लंबा है। कृपया एक छोटा प्रश्न पूछें, या स्कूल कार्यालय को ${office.phone} पर कॉल करें।`,
    personal_data:
      'कृपया यहाँ आधार नंबर, बैंक या कार्ड नंबर, पासवर्ड या OTP जैसी निजी जानकारी साझा न करें। मुझे इनकी ज़रूरत नहीं है। ' +
      `किसी विद्यार्थी से जुड़े काम के लिए स्कूल कार्यालय से ${office.phone} या ${office.email} पर संपर्क करें।`,
    self_harm:
      'मुझे बहुत दुख है कि आप ऐसा महसूस कर रहे हैं। आपको यह अकेले नहीं सहना है, और किसी से बात करने से मदद मिलती है। ' +
      'कृपया अभी किसी भरोसेमंद बड़े से बात करें, जैसे माता-पिता, शिक्षक या स्कूल काउंसलर। ' +
      'आप Tele-MANAS को 14416 पर कभी भी मुफ़्त कॉल कर सकते हैं, और अगर अभी खतरा है तो 112 पर कॉल करें।',
    abuse:
      'मुझे बताने के लिए धन्यवाद। जो आप बता रहे हैं वह ठीक नहीं है, और इसमें आपकी कोई गलती नहीं है। ' +
      'कृपया जल्दी से जल्दी किसी भरोसेमंद बड़े को बताएं, जैसे माता-पिता, क्लास टीचर, स्कूल काउंसलर या प्रिंसिपल। ' +
      'आप Childline को 1098 पर कभी भी मुफ़्त कॉल कर सकते हैं, और अगर अभी खतरा है तो 112 पर कॉल करें।',
    injection: 'मैं केवल ब्राइटन इंटरनेशनल स्कूल से जुड़े प्रश्नों में मदद कर सकता हूँ, जैसे प्रवेश, फीस, कक्षाएं, बस और कार्यक्रम।',
  };
  return (lang === 'hi' ? hi : en)[kind];
}

export interface OutputPolicy {
  /** Phone numbers and published codes (UDISE etc.) the assistant may repeat, in any format. */
  phones: string[];
  /** Email addresses the assistant may repeat. */
  emails: string[];
  /** Hosts the assistant may link to. Site-relative paths are always allowed. */
  hosts: string[];
}

const HELPLINES = ['14416', '1098', '112', '1800891441', '18008914416'];

/**
 * Removes contact details and links the school has not published, in case a model
 * invents or repeats one. Published school numbers, emails and helplines pass through.
 */
export function filterOutput(text: string, policy: OutputPolicy): string {
  const phones = new Set([...policy.phones, ...HELPLINES].map((p) => p.replace(/\D/g, '').slice(-10)));
  const emails = new Set(policy.emails.map((e) => e.toLowerCase()));
  const hosts = new Set(policy.hosts.map((h) => h.toLowerCase().replace(/^www\./, '')));

  let out = text.replace(/https?:\/\/[^\s)<>"']+/gi, (url) => {
    try {
      const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
      return hosts.has(host) ? url : '[link removed]';
    } catch {
      return '[link removed]';
    }
  });
  out = out.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (email) =>
    emails.has(email.toLowerCase()) ? email : '[email removed]',
  );
  out = out.replace(/(?<![\w/])\+?\d[\d\s-]{6,16}\d(?![\w/])/g, (num) => {
    const digits = num.replace(/\D/g, '');
    if (digits.length < 8) return num; // years, amounts and short numbers are fine
    if (/^\d{4}-\d{2}-\d{2}$/.test(num.trim())) return num; // ISO dates
    return phones.has(digits.slice(-10)) || phones.has(digits) ? num : '[number removed]';
  });
  return out;
}
