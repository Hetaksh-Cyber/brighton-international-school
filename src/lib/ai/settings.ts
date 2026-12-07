/** The school's contact details and output policy for the assistant, shared by the server and the demo build. */
import type { EngineDeps } from './engine';
import { site } from '~/lib/data';

export type AssistantSettings = Pick<EngineDeps, 'office' | 'policy' | 'prompt'>;

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

export function assistantSettings(siteUrl: string): AssistantSettings {
  const hosts = [hostOf(siteUrl), ...Object.values(site.links), ...Object.values(site.social), site.mapUrl].map((u) =>
    u && u.includes('://') ? hostOf(u) : u,
  );
  return {
    office: { phone: site.phones[0]!.number, email: site.emails[0]!.address },
    policy: {
      phones: [...site.phones.map((p) => p.tel), site.whatsapp, site.udise, site.schoolCode, site.affiliationNo],
      emails: site.emails.map((e) => e.address),
      hosts: hosts.filter((h): h is string => Boolean(h)),
    },
    prompt: {
      assistantName: site.assistant.name,
      assistantNameHi: site.assistant.nameHi,
      schoolName: site.name,
      city: site.city,
      officePhone: site.phones[0]!.number,
      officeEmail: site.emails[0]!.address,
    },
  };
}
