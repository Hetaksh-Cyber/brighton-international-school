import { describe, expect, it, vi } from 'vitest';
import { Bm25Index, type KbDoc } from '~/lib/ai/bm25';
import { answer, type EngineDeps } from '~/lib/ai/engine';
import type { Provider } from '~/lib/ai/types';

const docs: KbDoc[] = [
  {
    id: 'fact:fees',
    title: 'Fee structure',
    url: '/admissions/fees/',
    text: 'Annual school fees, per year:\nClass IV: ₹80,500 per year.\nClass V: ₹82,000 per year.',
  },
  {
    id: 'page:admissions',
    title: 'Admission process',
    url: '/admissions/',
    text: 'Apply online, then sit the BEST entrance test. Admission is confirmed after document verification.',
  },
  { id: 'page:bus', title: 'Transport', url: '/campus/', text: 'The school runs AC and non-AC buses across Raipur.' },
];

function deps(provider: Provider | null = null): EngineDeps {
  return {
    index: new Bm25Index(docs),
    provider,
    office: { phone: '+91 99934 66111', email: 'info@brightoninternational.in' },
    policy: { phones: ['+919993466111'], emails: ['info@brightoninternational.in'], hosts: [] },
    prompt: {
      assistantName: 'Prism',
      assistantNameHi: 'प्रिज़्म',
      schoolName: 'Test School',
      city: 'Raipur',
      officePhone: '+91 99934 66111',
      officeEmail: 'info@brightoninternational.in',
    },
    minScore: 0.5,
  };
}

describe('answer (offline)', () => {
  it('answers a class-specific fee question with just that line', async () => {
    const reply = await answer({ message: 'fees for class 5?' }, deps());
    expect(reply.answeredBy).toBe('extractive');
    expect(reply.reply).toContain('Class V: ₹82,000');
    expect(reply.reply).not.toContain('Class IV');
    expect(reply.sources[0]?.url).toBe('/admissions/fees/');
  });

  it('offers the enquiry form for admission questions', async () => {
    const reply = await answer({ message: 'How do I apply for admission?' }, deps());
    expect(reply.actions).toContain('enquiry');
  });

  it('says it does not know rather than guessing', async () => {
    const reply = await answer({ message: 'Is there a hostel?' }, deps());
    expect(reply.reply).toMatch(/couldn't find/);
    expect(reply.reply).toContain('+91 99934 66111');
    expect(reply.sources).toEqual([]);
  });

  it('answers in Hindi when asked in Hindi', async () => {
    const reply = await answer({ message: 'बस की सुविधा है?' }, deps());
    expect(reply.lang).toBe('hi');
    expect(reply.sources[0]?.url).toBe('/campus/');
  });

  it('uses the language chosen in the widget', async () => {
    const reply = await answer({ message: 'hello', lang: 'hi' }, deps());
    expect(reply.reply).toContain('नमस्ते');
  });

  it('never sends crisis messages to the model', async () => {
    const generate = vi.fn();
    const reply = await answer({ message: 'I want to end my life' }, deps({ name: 'mock', generate }));
    expect(generate).not.toHaveBeenCalled();
    expect(reply.reply).toContain('14416');
  });
});

describe('the assistant introduces itself as Prism', () => {
  it('greets by name', async () => {
    const reply = await answer({ message: 'Hello' }, deps());
    expect(reply.reply).toContain("I'm Prism");
    expect(reply.answeredBy).toBe('guardrail');
  });

  it('says its name when asked, in English and Hindi', async () => {
    expect((await answer({ message: 'What is your name?' }, deps())).reply).toContain('Prism');
    expect((await answer({ message: 'आप कौन हैं?' }, deps())).reply).toContain('प्रिज़्म');
  });

  it('tells the model its name', async () => {
    const generate = vi.fn(async () => 'Annual fees for Class V are ₹82,000.');
    await answer({ message: 'fees for class 5?' }, deps({ name: 'test', generate }));
    const call = (generate.mock.calls[0] as unknown as [{ system: string }])[0];
    expect(call.system).toMatch(/^You are Prism, the website assistant for Test School/);
  });
});

describe('answer (with a model)', () => {
  it('passes retrieved context and filters the output', async () => {
    const generate = vi.fn().mockResolvedValue('Class V is ₹82,000 a year. Call 98765 43210.');
    const reply = await answer({ message: 'fees for class 5' }, deps({ name: 'mock', generate }));
    expect(reply.answeredBy).toBe('mock');
    expect(reply.reply).toBe('Class V is ₹82,000 a year. Call [number removed].');
    const input = generate.mock.calls[0]![0] as { system: string; messages: { content: string }[] };
    expect(input.system).toContain('Answer only from the school information');
    expect(input.messages.at(-1)?.content).toContain('<context>');
  });

  it('falls back to the offline answer when the model declines or fails', async () => {
    const declined = await answer(
      { message: 'fees for class 5' },
      deps({ name: 'mock', generate: vi.fn().mockResolvedValue(null) }),
    );
    expect(declined.answeredBy).toBe('extractive');
    const failed = await answer(
      { message: 'fees for class 5' },
      deps({ name: 'mock', generate: vi.fn().mockRejectedValue(new Error('down')) }),
    );
    expect(failed.answeredBy).toBe('extractive');
  });

  it('sends a clean, alternating history', async () => {
    const generate = vi.fn().mockResolvedValue('ok');
    await answer(
      {
        message: 'and for class 5?',
        history: [
          { role: 'assistant', content: 'Hello' },
          { role: 'user', content: 'what are the fees' },
          { role: 'assistant', content: 'Here are the fees' },
          { role: 'user', content: 'dangling' },
        ],
      },
      deps({ name: 'mock', generate }),
    );
    const roles = (generate.mock.calls[0]![0] as { messages: { role: string }[] }).messages.map((m) => m.role);
    expect(roles).toEqual(['user', 'assistant', 'user']);
  });
});
