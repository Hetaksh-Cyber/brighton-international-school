/**
 * Progressive enhancement for the admission enquiry form. Without JavaScript the form
 * posts normally and the server redirects to the thank-you page.
 */
type Errors = Record<string, string>;

const MESSAGES: Record<string, string> = {
  parentName: 'Enter your name',
  phone: 'Enter a 10-digit Indian mobile number',
  email: 'Enter a valid email address',
  classSought: 'Choose a class',
  session: 'Choose a session',
  consent: 'Please agree so the school can contact you',
};

function showErrors(form: HTMLFormElement, errors: Errors): void {
  let first: HTMLElement | null = null;
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[name]').forEach((el) => {
    const out = el
      .getAttribute('aria-describedby')
      ?.split(' ')
      .map((id) => document.getElementById(id))
      .find((n) => n?.classList.contains('field__error'));
    const msg = errors[el.name];
    if (msg) {
      el.setAttribute('aria-invalid', 'true');
      first ??= el;
    } else {
      el.removeAttribute('aria-invalid');
    }
    if (out) out.textContent = msg ?? '';
  });
  (first as HTMLElement | null)?.focus();
}

function clientErrors(form: HTMLFormElement): Errors {
  const errors: Errors = {};
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[name]').forEach((el) => {
    if (!el.checkValidity()) errors[el.name] = MESSAGES[el.name] ?? 'Check this field';
  });
  return errors;
}

function setStatus(form: HTMLFormElement, text: string, tone: 'ok' | 'error' | 'info'): void {
  const status = form.querySelector<HTMLElement>('.form-status');
  if (!status) return;
  status.hidden = false;
  status.dataset['tone'] = tone;
  status.textContent = text;
}

export function enhanceEnquiryForm(form: HTMLFormElement): void {
  const started = form.querySelector<HTMLInputElement>('input[name="startedAt"]');
  if (started) started.value = String(Date.now());

  if (new URLSearchParams(location.search).get('error')) {
    setStatus(form, 'Some details were missing or not valid. Please check the form and send it again.', 'error');
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const errors = clientErrors(form);
    showErrors(form, errors);
    if (Object.keys(errors).length) {
      setStatus(form, 'Please fix the highlighted fields.', 'error');
      return;
    }
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (button) button.disabled = true;
    setStatus(form, 'Sending…', 'info');
    try {
      const data = Object.fromEntries(new FormData(form).entries());
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(data),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: Errors; error?: string };
      if (res.ok && body.ok) {
        form.reset();
        showErrors(form, {});
        setStatus(form, 'Thank you. The admissions office will be in touch with you soon.', 'ok');
        form.dispatchEvent(new CustomEvent('enquiry:sent', { bubbles: true }));
      } else if (body.errors) {
        showErrors(form, body.errors);
        setStatus(form, 'Please fix the highlighted fields.', 'error');
      } else {
        setStatus(form, body.error ?? 'Something went wrong. Please call the school office.', 'error');
      }
    } catch {
      setStatus(form, 'Could not send. Check your connection, or call the school office.', 'error');
    } finally {
      if (button) button.disabled = false;
    }
  });
}
