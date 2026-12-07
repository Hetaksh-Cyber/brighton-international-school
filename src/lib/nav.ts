/**
 * The site's map. The eight main sections and their sub-pages follow the school's own relaunched site
 * (brightoninternational.in), so addresses parents already know keep working.
 */
export interface NavLink {
  label: string;
  href: string;
}
export interface NavSection extends NavLink {
  /** Two-digit number shown beside the label, as on the school's site. */
  n: string;
  /** Sub-pages shown as the row of tabs under each page's heading. */
  pages: NavLink[];
}

export const sections: NavSection[] = [
  { n: '00', label: 'Home', href: '/', pages: [] },
  {
    n: '01',
    label: 'About Brighton',
    href: '/about/',
    pages: [
      { label: 'The School', href: '/about/' },
      { label: 'Management', href: '/about/management/' },
      { label: 'Board of Advisors', href: '/about/board/' },
      { label: 'School Uniform', href: '/about/uniform/' },
      { label: 'Public Disclosure', href: '/about/disclosure/' },
      { label: 'Work at Brighton', href: '/about/careers/' },
    ],
  },
  {
    n: '02',
    label: 'Admissions',
    href: '/admissions/',
    pages: [
      { label: 'Admission 2027-28', href: '/admissions/' },
      { label: 'Enquire', href: '/admissions/enquiry/' },
      { label: 'Parents Speak', href: '/admissions/parents-speak/' },
      { label: 'Beginnings', href: '/admissions/beginnings/' },
      { label: 'Fee', href: '/admissions/fee/' },
      { label: 'Campus Tour', href: '/admissions/campus-tour/' },
      { label: 'Fee Payment', href: '/admissions/fee-payment/' },
      { label: 'Media', href: '/admissions/media/' },
      { label: 'Code of Conduct', href: '/admissions/code-of-conduct/' },
    ],
  },
  {
    n: '03',
    label: 'Curriculum',
    href: '/curriculum/',
    pages: [
      { label: 'Pre-Primary', href: '/curriculum/' },
      { label: 'Primary', href: '/curriculum/primary/' },
      { label: 'Middle', href: '/curriculum/middle/' },
      { label: 'Secondary', href: '/curriculum/secondary/' },
      { label: 'Senior Secondary', href: '/curriculum/senior-secondary/' },
      { label: 'SKED', href: '/curriculum/sked/' },
      { label: 'Across Brighton', href: '/curriculum/across-brighton/' },
      { label: 'Robotics', href: '/curriculum/robotics/' },
      { label: 'Sports', href: '/curriculum/sports/' },
      { label: 'Board Exam Results', href: '/curriculum/board-results/' },
    ],
  },
  {
    n: '04',
    label: 'Infrastructure',
    href: '/infrastructure/',
    pages: [
      { label: 'Campus', href: '/infrastructure/' },
      { label: 'Library', href: '/infrastructure/library/' },
    ],
  },
  {
    n: '05',
    label: 'Events',
    href: '/events/',
    pages: [
      { label: 'Events & Media', href: '/events/' },
      { label: 'Lecture Series', href: '/lecture-series/' },
      { label: 'News', href: '/news/' },
      { label: 'Notices', href: '/notices/' },
      { label: 'Alumni', href: '/alumni/' },
    ],
  },
  {
    n: '06',
    label: 'Rays',
    href: '/blogs/',
    pages: [
      { label: 'Rays magazine', href: '/blogs/' },
      { label: 'Brighton Dialogues', href: '/blogs/dialogues/' },
    ],
  },
  { n: '07', label: 'Contact Us', href: '/contact/', pages: [] },
];

/** Parent help pages that sit outside the eight sections but are linked from them. */
export const parentLinks: NavLink[] = [
  { label: 'Parent FAQs', href: '/parents/' },
  { label: 'Google Classroom', href: '/parents/google-classroom/' },
  { label: 'Book list', href: '/curriculum/book-list/' },
];

export const footerLinks: NavLink[] = [
  { label: 'Admissions', href: '/admissions/' },
  { label: 'Enquire now', href: '/admissions/enquiry/' },
  { label: 'Fee structure', href: '/admissions/fee/' },
  { label: 'Campus tour', href: '/admissions/campus-tour/' },
  { label: 'Curriculum', href: '/curriculum/' },
  { label: 'Board results', href: '/curriculum/board-results/' },
  { label: 'About the school', href: '/about/' },
  { label: 'Public disclosure', href: '/about/disclosure/' },
  { label: 'Parent FAQs', href: '/parents/' },
  { label: 'Careers', href: '/about/careers/' },
  { label: 'Ask Prism', href: '/prism/' },
  { label: 'Contact', href: '/contact/' },
];

/** The main section a path belongs to, for highlighting the menu and drawing the tab row. */
export function sectionFor(pathname: string): NavSection | undefined {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  if (path === '/') return sections[0];
  let best: NavSection | undefined;
  let bestLen = 0;
  for (const s of sections) {
    for (const link of [s, ...s.pages]) {
      if (link.href !== '/' && path.startsWith(link.href) && link.href.length > bestLen) {
        best = s;
        bestLen = link.href.length;
      }
    }
  }
  return best;
}

/** The tab in a section's tab row that matches a path (the longest matching address wins). */
export function currentTab(section: NavSection | undefined, pathname: string): string | undefined {
  if (!section) return undefined;
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const exact = section.pages.find((p) => p.href === path);
  if (exact) return exact.href;
  return section.pages
    .filter((p) => p.href !== section.href && path.startsWith(p.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
