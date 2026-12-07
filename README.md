# Brighton International School, Raipur: website and Prism

A rebuilt website for Brighton International School, with **Prism**, a school assistant that answers parents'
questions in English and Hindi from the school's own published information.

- **Website:** 63 pages built with [Astro](https://astro.build) 7. Content and photos come from the school's official
  website. Each section has its own animation, and visitors who turn on reduced motion get a still page. The website URL is https://hetaksh-cyber.github.io/brighton-international-school/
- **Prism:** searches the website's own text and answers with links to the pages it used. It runs in the browser with
  no paid key. On a Node server it can also use a model (Claude, or a free self-hosted Ollama model).
- **Details:** [HANDOVER.md](HANDOVER.md) covers hosting, costs, Prism's safety rules, the problems found on the
  current school site and how this build fixes them, and what the school must confirm.

## Put it online with GitHub Pages (free)

The site and Prism run together from one address: `https://<your-username>.github.io/<repository-name>/`.

1. Push this folder to a GitHub repository, on the `main` branch.
2. On GitHub, open the repository's **Settings > Pages**. Under **Build and deployment > Source**, choose
   **GitHub Actions**.
3. Open the **Actions** tab. The **Deploy to GitHub Pages** run starts on every push to `main`. If it isn't running,
   open it and press **Run workflow**. It usually takes a few minutes.
4. When the run turns green, the link appears on the run's page and under **Settings > Pages**.

On GitHub Pages the site is a demo: every page carries a banner saying it is not the school's official website, search
engines are asked not to index it, and the enquiry forms send nothing (they show the office number instead). Prism
answers in the browser from the site's own text.

## Run it from a pen drive or any computer

Copy the folder, then double-click the start file for the computer:

| Computer | Start file                                                    |
| -------- | ------------------------------------------------------------- |
| Windows  | `start-windows.cmd`                                           |
| Mac      | `start-mac.command` (first time: right-click, then **Open**)  |
| Linux    | `start-linux.sh` (or run `bash start-linux.sh` in a terminal) |

The first start needs internet once. If the computer has no Node.js 22 or later, the start file downloads a portable
copy into the folder (`.runtime/`), checks it against the published checksum, and installs nothing on the computer itself. It then installs
the site's packages, builds it and opens it in the browser. Later starts skip the install and the build unless files
changed. Options: `--lan` shows it to other devices on the same Wi-Fi, `--port 5000` picks a port, `--check` only checks
the computer.

## For developers

Requires Node.js 22.12 or later.

```bash
npm ci
cp .env.example .env      # works as is; Prism quotes the website until a model is set
npm run dev               # http://localhost:4321
```

| Command                           | What it does                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Development server with live reload                                                               |
| `npm run build` / `npm start`     | Production build (site and Prism's search index), then run it on the Node server                  |
| `npm run build:pages`             | The static GitHub Pages copy in `dist-pages/`. The workflow runs this                             |
| `npm run preview:pages`           | Serves `dist-pages/` the way GitHub Pages will, under `/brighton-site/`, at http://localhost:4322 |
| `npm run build:demo`              | A static copy in `dist-demo/` whose links point at files, for hosts that don't serve folders      |
| `npm run verify`                  | Type check, lint, unit tests, build and site check. The CI workflow runs this on every push       |
| `npm test`                        | Unit tests (Vitest): search, Hindi, guardrails, Prism's answers on the built site, redirects      |
| `npm run test:e2e`                | Browser and accessibility tests (Playwright and axe). Run `npx playwright install chromium` first |
| `npm run check:site`              | Every built page: broken links and section links, titles, one `h1`, alt text, CSP hashes          |
| `npm run lint` / `npm run format` | ESLint / Prettier                                                                                 |

### Layout

```
src/
  pages/          One file per page, plus /api/chat/ and /api/enquiry/ for the Node server
  components/     Page shell, header, Prism's chat window, enquiry form, video and photo blocks
  effects/        The section animations (ink, fly-through, tunnel, swarm, constellation, route, beam and others)
  data/           YAML facts: contact, fees, leadership, results, Rays issues (checked at build time)
  content/        Markdown: FAQ, notices, news, Prism's extra answers
  lib/ai/         Prism: text handling, search, guardrails, prompt, model providers
  assets/         Photos from the school's website, resized to AVIF and WebP at build time
scripts/
  build-kb.mjs    Builds Prism's search index from the built pages
  check-site.mjs  The site check
  demo/           GitHub Pages and demo export, and the in-browser Prism
  portable/       The pen-drive start files' logic
.github/workflows pages.yml (deploy to GitHub Pages) and ci.yml (checks)
```

### Configuration

Settings for the Node server are environment variables, listed in [.env.example](.env.example). Never commit `.env`.
GitHub Pages needs no settings and no keys.
