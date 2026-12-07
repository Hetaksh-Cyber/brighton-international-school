/**
 * Client side of Prism, the school assistant. Conversation stays in memory and is gone on reload.
 * {name} and {role} in the strings below are filled from the widget's data attributes (site.yaml).
 */
import { enhanceEnquiryForm } from './enquiry-form';

type Lang = 'en' | 'hi';
interface Turn {
  role: 'user' | 'assistant';
  content: string;
}
interface Reply {
  reply: string;
  sources: { title: string; url: string }[];
  lang: Lang;
  actions: ('enquiry' | 'call')[];
}

const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    launch: 'Ask {name}',
    title: '{name}',
    sub: '{role}, answering from the school website',
    typing: '{name} is typing',
    close: 'Close {name}',
    label: 'Your question',
    placeholder: 'Type your question',
    privacy: 'Privacy',
    note: "Please don't share personal details. {name} can make mistakes, so check important details with the office.",
    hello: "Hello! I'm {name}. Ask me about admissions, fees, buses, timings or anything else about the school.",
    formIntro: 'Leave your number and the admissions office will contact you.',
    admission: 'How do admissions work?',
    fees: 'What are the fees?',
    timings: 'What are the school timings?',
    bus: 'Is there a school bus?',
    sources: 'Read more:',
    enquire: 'Leave my number',
    call: 'Call the school',
    error: 'Sorry, I could not answer just now. Please try again, or call the school office.',
  },
  hi: {
    launch: '{name} से पूछें',
    title: '{name}',
    sub: '{role}, जवाब स्कूल की वेबसाइट से',
    typing: '{name} लिख रहा है',
    close: '{name} बंद करें',
    label: 'आपका प्रश्न',
    placeholder: 'अपना प्रश्न लिखें',
    privacy: 'गोपनीयता',
    note: 'कृपया निजी जानकारी साझा न करें। {name} से गलती हो सकती है, ज़रूरी बातें कार्यालय से पक्का करें।',
    hello: 'नमस्ते! मैं {name} हूँ। प्रवेश, फीस, बस, समय या स्कूल की किसी भी जानकारी के बारे में पूछिए।',
    formIntro: 'अपना नंबर छोड़ें, प्रवेश कार्यालय आपसे संपर्क करेगा।',
    admission: 'प्रवेश की प्रक्रिया क्या है?',
    fees: 'फीस कितनी है?',
    timings: 'स्कूल का समय क्या है?',
    bus: 'क्या स्कूल बस की सुविधा है?',
    sources: 'और पढ़ें:',
    enquire: 'मेरा नंबर छोड़ें',
    call: 'स्कूल को कॉल करें',
    error: 'माफ़ कीजिए, अभी जवाब नहीं दे पाया। फिर से कोशिश करें, या स्कूल कार्यालय को कॉल करें।',
  },
};

const URL_RE = /(https?:\/\/[^\s<>"')]+|\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/)/gi;

/** Plain text with safe links; never inserts HTML from the server. */
function renderText(target: HTMLElement, text: string): void {
  const clean = text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ');
  let last = 0;
  for (const match of clean.matchAll(URL_RE)) {
    const url = match[0];
    const index = match.index;
    if (url.startsWith('/') && index > 0 && /\S/.test(clean[index - 1] ?? '')) continue; // part of a word, not a path
    target.append(clean.slice(last, index));
    const a = document.createElement('a');
    a.href = url;
    a.textContent = url;
    if (url.startsWith('http')) {
      a.rel = 'noopener noreferrer';
      a.target = '_blank';
    }
    target.append(a);
    last = index + url.length;
  }
  target.append(clean.slice(last));
}

export function initChat(root: HTMLElement): void {
  const launcher = root.querySelector<HTMLButtonElement>('[data-chat-open]')!;
  const panel = root.querySelector<HTMLElement>('.chat-panel')!;
  const log = root.querySelector<HTMLElement>('[data-chat-log]')!;
  const form = root.querySelector<HTMLFormElement>('[data-chat-form]')!;
  const input = form.querySelector<HTMLTextAreaElement>('textarea')!;
  const send = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const typing = root.querySelector<HTMLElement>('[data-chat-typing]')!;
  const template = root.querySelector<HTMLTemplateElement>('[data-enquiry-template]')!;
  const phone = root.dataset['phone'] ?? '';
  const history: Turn[] = [];
  let lang: Lang = document.documentElement.lang === 'hi' ? 'hi' : 'en';
  let formShown = false;
  let busy = false;

  const persona: Record<Lang, { name: string; role: string }> = {
    en: { name: root.dataset['name'] ?? 'Prism', role: root.dataset['role'] ?? '' },
    hi: { name: root.dataset['nameHi'] ?? root.dataset['name'] ?? 'Prism', role: root.dataset['roleHi'] ?? '' },
  };
  const t = (key: string) =>
    (STRINGS[lang][key] ?? key).replaceAll('{name}', persona[lang].name).replaceAll('{role}', persona[lang].role);

  function applyLang(): void {
    root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset['i18n']!);
    });
    root
      .querySelectorAll<HTMLElement>('[data-i18n-label]')
      .forEach((el) => el.setAttribute('aria-label', t(el.dataset['i18nLabel']!)));
    root
      .querySelectorAll<HTMLElement>('[data-i18n-placeholder]')
      .forEach((el) => el.setAttribute('placeholder', t(el.dataset['i18nPlaceholder']!)));
    root.querySelectorAll<HTMLButtonElement>('[data-q]').forEach((b) => {
      b.textContent = t(b.dataset['q']!);
      b.lang = lang;
    });
    root
      .querySelectorAll<HTMLButtonElement>('[data-lang]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset['lang'] === lang)));
    panel.lang = lang;
  }

  function open(): void {
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    input.focus();
  }
  function close(): void {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  }

  function scrollDown(): void {
    log.scrollTop = log.scrollHeight;
  }

  function addMessage(role: 'user' | 'bot', text: string, extra?: (el: HTMLElement) => void): HTMLElement {
    const el = document.createElement('div');
    el.className = `msg msg--${role}`;
    const p = document.createElement('p');
    renderText(p, text);
    el.append(p);
    extra?.(el);
    log.append(el);
    scrollDown();
    return el;
  }

  function showEnquiryForm(): void {
    if (formShown) {
      document.getElementById('chat-enquiry')?.querySelector<HTMLInputElement>('input')?.focus();
      return;
    }
    formShown = true;
    const node = template.content.cloneNode(true) as DocumentFragment;
    const wrapper = node.firstElementChild as HTMLElement;
    wrapper.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset['i18n']!);
    });
    log.append(node);
    const enquiry = log.querySelector<HTMLFormElement>('#chat-enquiry');
    if (enquiry) {
      enhanceEnquiryForm(enquiry);
      enquiry.querySelector<HTMLInputElement>('input')?.focus();
    }
    scrollDown();
  }

  function decorate(el: HTMLElement, reply: Reply): void {
    if (reply.sources.length) {
      const p = document.createElement('p');
      p.className = 'sources';
      p.append(`${t('sources')} `);
      for (const s of reply.sources) {
        const a = document.createElement('a');
        a.href = s.url;
        a.textContent = s.title;
        p.append(a);
      }
      el.append(p);
    }
    if (reply.actions.length) {
      const row = document.createElement('div');
      row.className = 'msg-actions';
      if (reply.actions.includes('enquiry')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = t('enquire');
        b.addEventListener('click', showEnquiryForm);
        row.append(b);
      }
      if (phone) {
        const a = document.createElement('a');
        a.href = `tel:${phone}`;
        a.textContent = t('call');
        row.append(a);
      }
      el.append(row);
    }
  }

  async function ask(question: string): Promise<void> {
    const text = question.trim();
    if (!text || busy) return;
    busy = true;
    send.disabled = true;
    root.querySelector('[data-chips]')?.remove();
    addMessage('user', text);
    typing.hidden = false;
    scrollDown();
    try {
      const res = await fetch('/api/chat/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: text, history: history.slice(-12), lang }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<Reply> & { error?: string };
      if (!res.ok || !body.reply) {
        addMessage('bot', body.error ?? t('error')).classList.add('msg--error');
      } else {
        const reply = body as Reply;
        addMessage('bot', reply.reply, (el) => decorate(el, reply));
        history.push({ role: 'user', content: text }, { role: 'assistant', content: reply.reply });
      }
    } catch {
      addMessage('bot', t('error')).classList.add('msg--error');
    } finally {
      typing.hidden = true;
      busy = false;
      send.disabled = false;
      input.focus();
    }
  }

  launcher.addEventListener('click', open);
  // Any button on the page marked data-ask="question" opens the chat and asks it (used on /prism/).
  document.addEventListener('click', (e) => {
    const trigger = (e.target as HTMLElement).closest<HTMLElement>('[data-ask]');
    if (!trigger || root.contains(trigger)) return;
    open();
    void ask(trigger.dataset['ask'] ?? '');
  });
  root.querySelector('[data-chat-close]')?.addEventListener('click', close);
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) =>
    b.addEventListener('click', () => {
      lang = b.dataset['lang'] === 'hi' ? 'hi' : 'en';
      applyLang();
    }),
  );
  log.addEventListener('click', (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-q]');
    if (chip) void ask(chip.textContent ?? '');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = input.value;
    input.value = '';
    input.style.height = '';
    void ask(value);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 112)}px`;
  });
  applyLang();
}
