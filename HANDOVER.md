# Handover guide: Brighton International School website and Prism

Prepared 6 December 2026. This guide covers what was built, how to run and host it, what it costs, how staff keep it
up to date, the problems found on the school's current website and how this build fixes them, and what the school
must supply or confirm before launch.

**Nothing has been published or deployed.** All content and photos come from the school's official website,
brightoninternational.in, as relaunched in December 2026. Where that site was unclear or contradicted itself, this
build uses neutral wording or leaves the detail out, and the point is listed in section 12 for the school to confirm.

## Contents

1. What is included
2. Why this stack
3. Running it: GitHub Pages, a pen drive, a developer machine
4. Hosting it for real, with costs
5. Switching over from the old website
6. How staff update notices and news
7. Prism, the school assistant
8. Admission enquiries
9. Privacy, security and legal
10. Problems on the school's current site, and the fixes
11. Quality checks, and what was not verified here
12. What the school must supply or confirm
13. Old address to new page map
14. Sources

## 1. What is included

- **The website.** 63 pages following the relaunched school site's structure: Home, About (management, board,
  uniform, disclosure, careers), Admissions (fee, fee payment, campus tour, parents speak, beginnings, media, code of
  conduct, enquiry), Curriculum (the five stages, across Brighton, robotics, sports, SKED, book list, board results),
  Infrastructure and library, Events, Lecture Series, Rays and Brighton Dialogues, Parents and the 15 FAQ topics,
  Alumni, Contact, Privacy and Prism. Over 100 photos from the school's site, served as AVIF and WebP.
- **A signature animation per section,** each fitted to its subject, loaded only when its section is near the screen:

  | Page              | Effect                                                                 |
  | ----------------- | ---------------------------------------------------------------------- |
  | Home              | Liquid ink reveal on the hero photo; 3D fly-through of the programmes  |
  | About             | The journey from 2010 to today as a 3D fly-through                     |
  | Admissions        | The admission procedure as a path that lights up step by step          |
  | Curriculum stages | Cards that fold in as they scroll (genie) and a path through the steps |
  | Robotics          | A team of robot cursors builds the highlights                          |
  | Infrastructure    | A hyperspace tunnel in the school's colours behind the hero            |
  | Events            | The hero photo breaks into particles on scroll                         |
  | Lecture Series    | A stage spotlight that follows the pointer                             |
  | Alumni            | A constellation of connected points                                    |
  | Contact           | The route from Raipur to the campus draws itself                       |
  | Prism             | A beam of light splits into a spectrum through a prism                 |

  Visitors who ask their device for reduced motion see none of them, phones get lighter versions, data-saver mode
  skips the heaviest, and nothing is hidden if JavaScript is off.

- **Prism,** the school assistant, on every page and on its own page: answers in English and Hindi from the school's
  published information, says so when it doesn't know and gives the office number, and has safety rules suitable for
  children (section 7).
- **Admissions.** An enquiry form on every stage page and the admissions pages (the school's own site has none),
  and inside Prism.
- **GitHub Pages deployment** (`.github/workflows/pages.yml`) and **pen-drive start files** for Windows, Mac and
  Linux (section 3).
- **Search and sharing.** Titles and descriptions, sitemap, structured data for Google, preview images for WhatsApp.
- **Accessibility.** Built to WCAG 2.2 AA: keyboard navigation, skip link, visible focus, alt text on every photo,
  labelled form fields, screen-reader announcements in Prism.
- **Engineering.** TypeScript, type checks, ESLint, Prettier, 121 unit tests, browser tests, a site checker for broken
  links and section links, a Dockerfile, and CI.

## 2. Why this stack

| Choice                                                 | Why                                                                                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Astro**, pages pre-built to HTML                     | Fast on phones and slow connections, almost nothing to break, and the cheapest kind of site to host.                                               |
| **A small Node.js server**                             | Needed only for the assistant, the enquiry form and editor sign-in. One process, about 100 MB of memory.                                           |
| **Content in Markdown and YAML files**                 | No database to run, back up or patch. Every change is versioned in Git and can be undone.                                                          |
| **Decap CMS**                                          | Free and open source. Gives staff a simple editing screen; each save is a Git commit.                                                              |
| **Search over the school's own content, then a model** | Prism can only answer from what the school has published, which keeps answers accurate and lets staff correct it by editing text.                  |
| **Pluggable model**                                    | Claude for the best answers, a self-hosted Ollama model for zero per-question cost and data that stays on the school's server, or no model at all. |

The alternative of WordPress with chatbot plugins was ruled out: it needs a database, frequent security updates, and
paid plugins, and the chatbot plugins send every question to a third party with little control over what they say to children.

## 3. Running it: GitHub Pages, a pen drive, a developer machine

**GitHub Pages (free, for showing it).** Push the folder to a GitHub repository on `main`. In the repository's
**Settings > Pages**, set **Source** to **GitHub Actions**. The **Deploy to GitHub Pages** workflow builds the site
and Prism and publishes them at `https://<username>.github.io/<repository>/`; it runs on every push to `main` and can be
started by hand from the **Actions** tab. Links work under the repository's sub-folder, and `npm run preview:pages`
shows the same thing locally at http://localhost:4322/brighton-site/.

**A pen drive or any computer.** Double-click `start-windows.cmd`, `start-mac.command` or `start-linux.sh`. The first
start needs internet: it uses the computer's Node.js 22 or later, or downloads a portable copy into `.runtime/` and
checks it against the published checksum, then installs, builds and opens the site. Later starts are quick.

**A developer machine.** Node.js 22.12 or later:

```bash
npm ci
cp .env.example .env
npm run dev                 # http://localhost:4321
npm run verify              # types, lint, unit tests, build, site check
npx playwright install chromium && npm run test:e2e   # browser and accessibility tests
```

To try the website editor locally, run `npx decap-server` in a second terminal and open http://localhost:4321/admin/.

## 4. Hosting it for real, with costs

GitHub Pages (section 3) is right for showing the site. For the school's real website, with working enquiry forms and Prism on a model, the site is one Node.js process (`npm run build && npm start`, or the Dockerfile). It needs a server that keeps a small
folder (`data/`) between restarts, because admission enquiries are saved there.

### Recommended: a small virtual server in India, with Docker

A DigitalOcean Basic Droplet with 1 GiB memory in the Bangalore region was listed at **US$6 a month**, plus 20% for
weekly backups (checked on digitalocean.com on 4 December 2026). Any similar server in an Indian region works.

1. Create the server (Ubuntu LTS), install Docker, and point the domain at it (section 5).
2. Copy the project to the server and create `.env` from `.env.example` with real values. Set `TRUST_PROXY=1`.
3. Build and run:

   ```bash
   docker build -t brighton-site .
   docker run -d --name brighton --restart unless-stopped --env-file .env \
     -p 127.0.0.1:4321:4321 -v brighton-data:/app/data brighton-site
   ```

4. Put Caddy in front for automatic HTTPS. The whole `/etc/caddy/Caddyfile`:

   ```
   brightoninternational.in, www.brightoninternational.in {
     encode zstd gzip
     header {
       Strict-Transport-Security "max-age=31536000; includeSubDomains"
       X-Content-Type-Options "nosniff"
       Referrer-Policy "strict-origin-when-cross-origin"
       X-Frame-Options "DENY"
       Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"
     }
     @assets path /_astro/*
     header @assets Cache-Control "public, max-age=31536000, immutable"
     reverse_proxy 127.0.0.1:4321
   }
   ```

   Nginx works too: forward `Host`, `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Proto`, and add the same headers. Don't add a
   `Cross-Origin-Opener-Policy` header, because it breaks the website editor's GitHub sign-in window.

5. Turn on the server provider's backups, or copy the `brighton-data` volume off the server each week. It holds the
   enquiries.

### Simpler: a managed platform (Render, Railway and similar)

Connect the GitHub repository, set the build command `npm ci && npm run build`, start command `npm start`, add the
`.env` values in the dashboard, and attach a persistent disk mounted at `/app/data` (or set `ENQUIRY_STORE_PATH` to the
disk). Render listed its smallest paid instance at **US$7 a month** (512 MB) and persistent disks at **US$0.25 per GB a
month** (checked on render.com on 4 December 2026). Use a paid instance: free instances can't keep a disk, so enquiries
would be lost. Set `TRUST_PROXY=1`.

### Running costs at a glance

| Item                                   | Rough monthly cost                                                     |
| -------------------------------------- | ---------------------------------------------------------------------- |
| Server                                 | About US$6 to 8 (above)                                                |
| Domain                                 | The school already owns brightoninternational.in; renewal is unchanged |
| Assistant on Claude Opus 5.5 (default) | About US$0.02 per question, so about US$20 for 1,000 questions         |
| Assistant on Claude Haiku 5.5          | Well under US$1 for 1,000 questions                                    |
| Assistant on Ollama, or offline mode   | No per-question cost (Ollama needs a server with at least 8 GB memory) |
| Website editor, GitHub                 | Free                                                                   |

The assistant estimates assume about 3,000 tokens in and 400 out per question, at Anthropic's published prices of
US$4 / US$20 per million tokens for Claude Opus 5.5 and US$0.10 / US$0.50 for Claude Haiku 5.5. Set a monthly spending
limit in the Anthropic Console so the bill can never surprise the school. Prices change, so check them before quoting.

## 5. Switching over from the old website

Do these in order. Nothing here has been done yet.

1. **Copy the school's documents.** The new site links PDFs (fee structures, book lists, SKED calendars, Rays issues,
   disclosure documents) at their current addresses on the school's server. Before the domain moves, copy them into
   `public/` under the same paths so the links keep working. `npm run fetch-assets` does this for the older
   `/wp-content/uploads/` files on a computer that can reach the school's site.
2. **Check every old page has a home.** `npm run build && npm run check:legacy-urls` compares the old site's page list
   with the new site and its redirects.
3. **Decide about the Teach Club blog** (`/teachclub/`, about 80 posts by the Managing Director). It is a separate
   WordPress install and was linked, not migrated. Before the domain moves, either move it to a subdomain such as
   `teachclub.brightoninternational.in` and update the link in `src/data/site.yaml`, or export its posts so they can be
   added. If nothing is done, it goes offline at the switch.
4. **Stage it first.** Deploy to a temporary address with `NOINDEX=1` and `SITE_URL` set to that address (both are
   read at build time, so build with them set), and let the school review every page. Submit the enquiry form once
   with JavaScript turned off: a "Forbidden" page means the proxy isn't passing `X-Forwarded-Host` and
   `X-Forwarded-Proto`.
5. **Switch the domain.** Lower the DNS TTL to 300 seconds a day before. Point the `A` record for the domain and `www`
   at the new server. Keep the old hosting running for at least two weeks.
6. **After the switch.** Set `SITE_URL=https://brightoninternational.in` and `NOINDEX=0`, rebuild, then submit `https://brightoninternational.in/sitemap-index.xml` in Google Search
   Console, update the website link in the school's Google Business Profile, and spot-check a few old links from
   WhatsApp groups.

## 6. How staff update notices and news

Staff use the editor at `/admin/`. It has three sections:

- **Notices.** Title, date, optional expiry date, text, optional attachment. Expired notices disappear at the next rebuild.
- **News.** Title, date, summary, photo, text.
- **Assistant knowledge.** Questions and answers the assistant should know (section 7).

Each save goes through Draft, In review and Ready, so a coordinator can approve before anything goes live. Publishing
saves a commit to GitHub, which rebuilds the site.

**One-time setup** (needs whoever owns the school's GitHub account):

1. Put the project in a private GitHub repository owned by the school, and set `repo:` in `public/admin/config.yml`.
2. Create a GitHub OAuth App (GitHub Settings, Developer settings, OAuth Apps). Homepage URL: the site address.
   Authorization callback URL: `https://brightoninternational.in/api/cms-auth/callback/`.
3. Put its client ID and secret in the server's `.env` as `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET`.
4. Add each staff editor as a collaborator on the repository.
5. Rebuild on every commit: on Render or Railway this is automatic. On a VPS, add a deploy step to the GitHub Actions
   workflow (SSH in, `git pull`, rebuild the container), or run a nightly rebuild with cron. A nightly rebuild also
   removes expired notices on time.

**Facts that change once a year** (fees, contact numbers, leadership, results, book lists, gallery) live in
`src/data/*.yaml`. They are checked at build time, so a typo stops the build rather than breaking a page. These are best
edited by the developer, or can be added to the editor later.

## 7. Prism, the school assistant

### Where it runs

- **On GitHub Pages and from the pen drive's static copy:** in the visitor's browser. It searches the site's own text
  (`prism/kb.json`, built from the pages) and quotes the best passage with links. No key, no server, no cost.
- **On the Node server:** the same search, then a model writes the answer from those passages (below). With no model
  set it quotes passages, like the browser version.

### How it answers

1. Safety checks on the question (below).
2. Search over every page, FAQ, notice, news item, fee table and fact sheet, plus the Assistant knowledge entries.
   Hindi, Hinglish and English all work: "class 5 ki fees", "कक्षा पांचवीं की फीस" and "Class V fees" find the same table.
3. If nothing relevant is found, it says it doesn't know and offers the office number. It never guesses.
4. Otherwise a model writes a short answer **from those passages only**, in the language the parent wrote in, with
   links to the pages it used.
5. The answer is checked before it is shown: any phone number, email or web address that is not the school's own is
   removed.
6. If the model is unavailable, refuses, or times out, the assistant quotes the best matching passage instead, so
   parents always get an answer or the office number.

Questions about admissions also show a "Leave my number" button that opens the enquiry form inside the chat.

### Choosing the model (in `.env`)

| Setting                                                        | Result                                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `ANTHROPIC_API_KEY` set                                        | Claude. Default model `claude-opus-5-5` at `ANTHROPIC_EFFORT=low`, which suits short factual answers.                                      |
| `AI_PROVIDER=openai` with `OPENAI_BASE_URL` and `OPENAI_MODEL` | Any OpenAI-compatible server. For Ollama: install it on the server, run `ollama pull llama3.1:8b`, and use the defaults in `.env.example`. |
| Nothing set, or `AI_PROVIDER=none`                             | Offline mode: quotes the matching passage. Free and predictable.                                                                           |

**Getting a Claude key.** On the school's own computer, sign in at console.anthropic.com with a school account (this is
a developer account, separate from a claude.ai subscription), add billing, set a monthly spending limit, and create an
API key. Put it in the server's `.env` only, never in the code.

**Refusal fallbacks are on by default.** If Claude declines a question, Anthropic's API automatically retries it on its
fallback model. This keeps innocent questions from dead-ending. Set `ANTHROPIC_FALLBACKS=0` only if a different model
is chosen that doesn't support it.

**Cheaper model.** Set `ANTHROPIC_MODEL=claude-haiku-5-5` to cut the cost to a fraction (section 4). Opus is the tested
default, so try a few dozen real questions in English and Hindi on staging before switching.

### Safety rules for children

- Messages over 500 characters are refused, and only the last six turns are kept.
- Self-harm or distress: a caring reply with Tele-MANAS (14416), Childline (1098) and emergency (112), and a suggestion
  to talk to a trusted adult or the school counsellor. The model is not called.
- Abuse or bullying: a reply pointing to Childline, 112 and the school, without the model.
- Personal data: if someone types an Aadhaar number, card number, password or OTP, the assistant asks them not to share
  it and does not process the message.
- Attempts to change its instructions are refused.
- It answers only from the school's own content. Anything else gets "I don't know" and the office number.
- Conversations are not stored. Only counts and errors are logged, never message text.
- Rate limits: 20 questions a minute and 200 an hour per visitor.

### Teaching it new answers

Most answers come from the website itself, so updating a page updates the assistant. For anything parents ask that
isn't on a page (for example, "Is there a hostel?"), add an entry under **Assistant knowledge** in the editor. If the
school doesn't want something answered, leave it out; the assistant will say it doesn't know.

## 8. Admission enquiries

- Enquiries from the website form and from the chat are saved on the server in `data/enquiries.jsonl` (readable only
  by the server's user).
- **Download as a spreadsheet.** Set `ADMIN_TOKEN` in `.env` to a random value of at least 24 characters
  (`openssl rand -hex 24`), then:

  ```bash
  curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" https://brightoninternational.in/api/enquiries/ -o enquiries.csv
  ```

  The CSV opens in Excel and Google Sheets with Hindi text intact.

- **Instant delivery (optional).** Set `ENQUIRY_WEBHOOK_URL` to a Google Apps Script web app, Zapier or a CRM, and
  each enquiry is also sent there as JSON. Hook it to an email or a Google Sheet for the admissions office.
- **Spam protection.** A hidden trap field, a minimum fill time, rate limits (5 per 10 minutes per visitor), and
  cross-site form posts are blocked. Phone numbers are checked as valid Indian mobiles.
- The admission session choices update themselves each year: from October they offer next year's session.

## 9. Privacy, security and legal

- **Privacy policy.** A new policy, replacing the school's generic template, written for India's Digital Personal Data Protection Act, 2023, covering enquiries,
  the assistant and children. **The school's lawyer must review it before launch.** The retention periods (enquiries
  kept until the end of the admission session, logs for 30 days) are a proposal for the school to confirm.
- **Consent.** The enquiry form requires a consent tick linked to the privacy policy.
- **Photos of students** are those already published on the school's site. The school should confirm it holds parental
  consent for each, and for board toppers' names and photos on the results page.
- **Security.** Every page carries a strict Content Security Policy: scripts and styles only from the site itself,
  each inline one allowed by its hash, and the site checker fails the build check if one is missing. Server responses
  add `nosniff`, no framing and a referrer policy; the reverse proxy adds HTTPS-only (HSTS) and the same headers to
  pages (section 4). Secrets live only in environment variables, the container runs as a non-root user, the editor
  script is pinned with an integrity hash, form posts from other sites are rejected, and the enquiry export uses a
  constant-time token check and guards against spreadsheet formula injection.
- **Internal Complaints Committee.** The school's disclosure page publishes the external member's personal Gmail
  address. It is not republished here; complaints are routed through the office.
- **GitHub Pages copy.** It is a public demo: every page carries a banner saying it is not the school's official
  website and asks search engines not to index it, and forms send nothing. The Content Security Policy is left out of
  that copy because its in-browser Prism needs one extra script; the Node server build keeps it.
- **Model provider.** With Claude, questions are processed by Anthropic under its commercial terms. The school should
  read those terms, or choose Ollama or offline mode to keep everything on its own server.

## 10. Problems on the school's current site, and the fixes

Found by reading every page of the relaunched brightoninternational.in on 6 December 2026, without submitting forms
or probing the server. Every fix below was checked in this build.

| Problem on the school's site                                                                              | Where                              | In this build                                                                                   |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| No enquiry form anywhere; "Apply" and "Enquire" jump to a section with no form                            | Admissions, footer                 | Enquiry form on the admissions and stage pages and inside Prism, with consent and clear errors  |
| "Apply" buttons with no link                                                                              | Careers; Transfer Certificate      | Careers opens an email to the careers address; the TC button opens the withdrawal form          |
| "The full timetable will be added here once confirmed by the school" left live                            | Primary, Middle, Secondary, Senior | Placeholder removed; the page says where to get the timetable                                   |
| Hero photo shows as a thin strip over an empty gradient on desktop                                        | Infrastructure, Across Brighton    | Full-frame hero photos                                                                          |
| Privacy policy is a generic template (purchase history, advertising cookies, forums); nothing on children | Privacy                            | New policy covering children, enquiries, Prism, WhatsApp, YouTube and maps; legal review listed |
| External ICC member's personal Gmail published                                                            | Disclosure                         | Not republished; routed through the school                                                      |
| PTA row links to a SKED calendar                                                                          | Disclosure                         | Says where to get PTA details until the school sends them                                       |
| Filter buttons announced as tabs but not built as tabs                                                    | Disclosure                         | A plain button group                                                                            |
| Mindspark (30 to 31 October) over, but "Register here" links still shown                                  | Events                             | Shown as held; no registration links                                                            |
| Sparkles called "biennial" in a heading and annual in its text                                            | Events, Middle                     | No frequency claimed; listed to confirm                                                         |
| Typos in speaker roles (Desinger, Enterprenuer, Phyical), a speaker listed twice, page address "7642-2"   | Lecture Series                     | Corrected and de-duplicated                                                                     |
| Four robotics wins listed twice; "Anjenya", "india"                                                       | Robotics                           | De-duplicated and corrected                                                                     |
| "100% results in Class XII year on year", contradicted by the school's own table (95% in 2022-23)         | Senior Secondary                   | Stated as the results show it                                                                   |
| "Information Practice" vs "Informatics Practices"; HSBA stream not explained                              | Senior Secondary                   | One spelling; HSBA explained                                                                    |
| "Full playlist" link with a truncated id (broken)                                                         | Middle, Secondary                  | Points to the school's YouTube channel                                                          |
| Two video buttons with the same accessible name; thumbnails with no text alternative                      | Secondary, Parents Speak, Events   | Every video named                                                                               |
| Press clippings all described as "press clipping N"                                                       | Media                              | Each clipping described                                                                         |
| Bus fee bands leave gaps (2 to 3 km, 5 to 6 km, 10 to 11 km)                                              | Fee                                | Note that the office confirms the band; listed to confirm                                       |
| Hero invites visits "weekdays 9 am to 3 pm" while tours run at other times; map slow to load              | Contact                            | Office hours and tour times listed apart; map loads when asked for                              |
| Phone numbers and emails as plain text                                                                    | Fee payment, Sports camp           | Tap to call, WhatsApp or email                                                                  |
| Cricket Academy has no way to enquire; camp dates carry no year                                           | Sports                             | Enquiry route added; dates labelled as the latest published                                     |
| "Take a Campus Tour" sent to the contact page                                                             | Home                               | Goes to the campus tour page                                                                    |
| Rays "every quarter since 2013" while issues are one to three a year with gaps; one issue without a cover | Rays                               | Claim dropped; every issue gets a typeset cover and says it opens a PDF                         |
| Brighton Dialogues "every month" while the latest is July 2024; the excerpt is cut off                    | Dialogues                          | Full July 2024 article; no frequency claimed                                                    |
| SKED calendars only for 2025-26 and only Nursery to Class VIII                                            | SKED                               | Says so plainly; listed to confirm                                                              |
| Alumni portal linked over plain http                                                                      | Alumni                             | Kept as the school gives it, marked as leaving the site; listed to fix                          |
| Partners in Progress "three to four times a year" vs "four a year"                                        | About, Across Brighton             | Uses four a year, as the stage pages do; listed to confirm                                      |
| Children's names in board results, BEST lists and achievement clippings                                   | Results, Media                     | Figures only, no children's names                                                               |

## 11. Quality checks, and what was not verified here

Passed on this build:

- `astro check`, ESLint and Prettier: clean.
- 121 unit tests: search and Hindi handling, guardrails, output filtering, enquiry validation, the engine's fallbacks,
  every redirect, and Prism asked 11 real questions against the built site (admissions, fees, uniform, location,
  management, fee payment, a Class VI fee, and "Is there a hostel?", which it correctly declines).
- Site check: 63 pages, 6,941 internal links and 200 links to page sections, none broken; every page has a title,
  description, one `h1` and alt text on every image, and a Content Security Policy covering its inline scripts and
  styles.
- The GitHub Pages build, rehearsed from a clean copy exactly as the workflow runs it (`npm ci`, then
  `npm run build:pages` with a repository sub-folder), and served the way GitHub Pages serves it: every page, Prism's
  index and the 404 page load under the sub-folder.

**Not verified here:** the browser tests, the automatic accessibility checks (axe), and how the animations look on a
real screen, because a test browser could not be installed where this was built. Run them once on a normal computer
before the pitch (`npx playwright install chromium && npm run test:e2e`), or start the CI workflow by hand from the
Actions tab, which runs them. Live Claude answers were not exercised (no key); Prism was tested in its search-only
mode, which is what GitHub Pages uses.

## 12. What the school must supply or confirm

### Must supply

- Access to the domain's DNS, and agreement on who hosts the site.
- A GitHub account for the repository, and the staff who will edit.
- An Anthropic API key with a spending limit, or a decision to use Ollama or search-only mode.
- Where enquiries should go (an email, a Google Sheet, a CRM).
- Details of the Parent Teacher Association for the disclosure page.
- SKED calendars for 2026-27, and for Classes IX to XII if they exist.
- Exact campus coordinates (latitude and longitude) for the map and Google.
- An https address for the alumni portal.

### Must confirm

| Item                       | What the school's site says                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Campus area                | 8 acres (Infrastructure, Home); 20,748.6 sq m, about 5 acres (Disclosure); sports space "4 acres" and "more than four acres" |
| Tennis court               | Infrastructure lists a clay tennis court; the Sports page does not                                                           |
| Minimum age for Nursery    | The Pre-Primary and Admissions pages disagree; this build follows Admissions                                                 |
| Sparkles                   | Called biennial and annual on different pages                                                                                |
| Partners in Progress       | "Three to four times a year" (About) and "four a year" (Across Brighton)                                                     |
| Principal's qualifications | Given differently on Management and Disclosure                                                                               |
| Mrs Asha Sharma's title    | "Head Mistress" (Management) and "Head Master" (Disclosure)                                                                  |
| Bus fee bands              | Gaps between bands                                                                                                           |
| Board results              | Years not published (Class X 2019-20 and before 2017-18; Class XII before 2020-21)                                           |
| Achievement clippings      | Left out because several show children's names and photos; does the school want them back, with consent?                     |
| Board of Advisors          | Bios may be dated                                                                                                            |
| Privacy policy             | Legal review, retention periods and the policy date (section 9)                                                              |
| Photos of students         | Parental consent for each photo already published on the school's site                                                       |

## 13. Old address to new page map

On the Node server, every old WordPress address below returns a permanent (301) redirect, with or without the
trailing slash, so links in WhatsApp groups, Google and printed circulars keep working. (GitHub Pages can't send
redirects; it serves the demo at its own address, where old links don't apply.)

| Old address                                              | New page                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------- |
| `/about-us/`                                             | `/about/`                                                            |
| `/the-school/`                                           | `/about/`                                                            |
| `/about-us/management/`                                  | `/about/management/`                                                 |
| `/about-us/board/`                                       | `/about/board/`                                                      |
| `/15-years-celebration/`                                 | `/about/#fifteen-years`                                              |
| `/school-management-committee/`                          | `/about/management/#smc`                                             |
| `/posh/`                                                 | `/about/disclosure/#icc`                                             |
| `/mandatory-public-disclosure/`                          | `/about/disclosure/`                                                 |
| `/media/`                                                | `/admissions/media/`                                                 |
| `/board-results/`                                        | `/curriculum/board-results/`                                         |
| `/book-list/`                                            | `/curriculum/book-list/`                                             |
| `/robotics/`                                             | `/curriculum/robotics/`                                              |
| `/library/`                                              | `/infrastructure/library/`                                           |
| `/bls/`                                                  | `/lecture-series/`                                                   |
| `/admission-at-brighton/`                                | `/admissions/`                                                       |
| `/fee/`                                                  | `/admissions/fee/`                                                   |
| `/best/`                                                 | `/admissions/#best`                                                  |
| `/class-xi-admissions/`                                  | `/admissions/#class-xi`                                              |
| `/uniform/`                                              | `/about/uniform/`                                                    |
| `/fee-payment/`                                          | `/admissions/fee-payment/`                                           |
| `/gallery/`                                              | `/infrastructure/#tour`                                              |
| `/coc/`                                                  | `/admissions/code-of-conduct/`                                       |
| `/googleclassroom/`                                      | `/parents/google-classroom/`                                         |
| `/dialogue/`                                             | `/blogs/dialogues/`                                                  |
| `/beginnings/`                                           | `/admissions/beginnings/`                                            |
| `/faq/`                                                  | `/parents/`                                                          |
| `/faq-attendance/`                                       | `/parents/faq/faq-attendance/`                                       |
| `/faq-medical-care/`                                     | `/parents/faq/faq-medical-care/`                                     |
| `/lunch-tiffin-policy/`                                  | `/parents/faq/lunch-tiffin-policy/`                                  |
| `/faq-school-canteen/`                                   | `/parents/faq/faq-school-canteen/`                                   |
| `/faq-bus-conveyance/`                                   | `/parents/faq/faq-bus-conveyance/`                                   |
| `/faq-parent-teacher-communication/`                     | `/parents/faq/faq-parent-teacher-communication/`                     |
| `/faq-partners-in-progress-meet/`                        | `/parents/faq/faq-partners-in-progress-meet/`                        |
| `/faq-school-curriculum/`                                | `/parents/faq/faq-school-curriculum/`                                |
| `/faq-examination/`                                      | `/parents/faq/faq-examination/`                                      |
| `/faq-grammar-books/`                                    | `/parents/faq/faq-grammar-books/`                                    |
| `/faq-computer-robotics/`                                | `/parents/faq/faq-computer-robotics/`                                |
| `/faq-english-communication/`                            | `/parents/faq/faq-english-communication/`                            |
| `/faq-discipline/`                                       | `/parents/faq/faq-discipline/`                                       |
| `/faq-hygiene-at-school/`                                | `/parents/faq/faq-hygiene-at-school/`                                |
| `/faq-mobile-phones-expensive-stationery-and-ornaments/` | `/parents/faq/faq-mobile-phones-expensive-stationery-and-ornaments/` |
| `/mindspark/`                                            | `/events/#mindspark`                                                 |
| `/rays/`                                                 | `/blogs/`                                                            |
| `/bca/`                                                  | `/curriculum/sports/#academy`                                        |
| `/sports-camp/`                                          | `/curriculum/sports/#camp`                                           |
| `/career/`                                               | `/about/careers/`                                                    |
| `/privacy-policy/`                                       | `/privacy/`                                                          |

Before the switch, `npm run check:legacy-urls` confirms against the old site that no old page is missed (section 5).

## 14. Sources

- School content and photos: the school's official website, https://brightoninternational.in, read in December 2026 (relaunched site captured on 6 December 2026).
- Hosting prices: https://www.digitalocean.com/pricing/droplets and https://render.com/pricing, read 4 December 2026.
- Claude model prices: Anthropic's published model pricing, as of December 2026.
- Helplines: Tele-MANAS 14416 (Ministry of Health and Family Welfare), Childline 1098, emergency 112.
- Law: Digital Personal Data Protection Act, 2023; Sexual Harassment of Women at Workplace Act, 2013 (POSH); CBSE
  mandatory public disclosure requirements.
