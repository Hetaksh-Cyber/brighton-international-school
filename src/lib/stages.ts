/** Content shared by more than one curriculum stage page. */
export interface StageItem {
  title: string;
  kicker?: string;
  text: string;
  list?: string[];
}
export interface StageBlock {
  kind: 'cards' | 'steps' | 'split' | 'panel' | 'videos';
  id: string;
  eyebrow?: string;
  heading: string;
  lead?: string;
  tone?: 'paper2' | 'navy';
  items?: StageItem[];
  text?: string[];
  list?: string[];
  chips?: string[];
  image?: string;
  imageAlt?: string;
  /** For split: put the photo on the right. */
  flip?: boolean;
  videos?: { id: string; title: string }[];
}
/** Weekly skill classes for Classes 9 to 12 (school site, Secondary and Senior Secondary pages). */
export const futureSkills: StageBlock = {
  kind: 'cards',
  id: 'skills',
  eyebrow: 'Future-ready skills · Classes 9 to 12',
  heading: 'Skills for higher education, work and life',
  lead: 'Weekly skill-development classes build practical competencies that complement academic study.',
  items: [
    {
      title: 'Digital literacy',
      kicker: 'Using technology well',
      text: 'Using digital tools, finding and judging information, communicating well, and staying safe and responsible online.',
    },
    {
      title: 'Excel',
      kicker: 'Managing data',
      text: 'Organising data, using formulas and functions, calculating, and presenting information in tables and charts.',
    },
    {
      title: 'Design thinking',
      kicker: 'Turning ideas into solutions',
      text: 'Identifying problems, understanding needs, brainstorming and testing possible solutions.',
    },
    {
      title: 'Soft skills',
      kicker: 'Confidence with people',
      text: 'Communication, teamwork, leadership, adaptability and handling different situations constructively.',
    },
    {
      title: 'Financial literacy',
      kicker: 'Informed money decisions',
      text: 'Budgeting, saving, spending wisely and managing money, building healthy financial habits.',
    },
  ],
};
