#!/usr/bin/env node
/**
 * One-command start for any computer: installs what the site needs, builds it, and runs it.
 *
 * Called by start-windows.cmd, start-mac.command and start-linux.sh (which first make sure Node.js is
 * available), or directly with `node scripts/portable/start.mjs`. Uses only Node's own modules, so it
 * runs before anything is installed.
 *
 * Safe to move between computers (for example on a pen drive):
 * - Installed packages are tagged with the operating system, processor and Node version they were
 *   installed for. Plugging the drive into a different kind of computer reinstalls them once.
 * - The built site is tagged with a fingerprint of the source files, so editing content rebuilds it.
 * - `npm ci --no-bin-links` avoids symlinks, which FAT32 and exFAT drives cannot store.
 *
 * Options:
 *   --lan        Let other devices on the same network open the site (default: this computer only)
 *   --port N     Use port N (default 4321, or the next free one)
 *   --no-open    Don't open the browser
 *   --rebuild    Reinstall and rebuild even if nothing changed
 *   --check      Only check that this computer can run the site, then stop
 *   --help       Show this help
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIN_NODE = [22, 12];
const DEFAULT_PORT = 4321;
const INSTALL_STAMP = join(ROOT, 'node_modules', '.portable-install.json');
const BUILD_STAMP = join(ROOT, 'dist', '.portable-build.json');
/** Everything that changes the built site. */
const BUILD_INPUTS = ['src', 'public', 'astro.config.mjs', 'package-lock.json', 'tsconfig.json'];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const color = process.stdout.isTTY && !process.env['NO_COLOR'];
const paint = (code, text) => (color ? `\u001b[${code}m${text}\u001b[0m` : text);
const step = (text) => console.info(`\n${paint('1;34', '>')} ${paint('1', text)}`);
const ok = (text) => console.info(`  ${paint('32', 'OK')} ${text}`);
const note = (text) => console.info(`  ${text}`);

function fail(message, hint) {
  console.error(`\n${paint('1;31', 'Could not start the website.')}\n  ${message}`);
  if (hint) console.error(`  ${hint}`);
  console.error('\n  The README (section "Run it on any computer") lists fixes for common problems.\n');
  process.exit(1);
}

if (flag('--help') || flag('-h')) {
  const source = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  console.info(source.slice(source.indexOf('Options:'), source.indexOf('*/')).replace(/^ \* ?/gm, ''));
  process.exit(0);
}

process.chdir(ROOT);
console.info(paint('1', '\nBrighton International School website, with Prism the school assistant'));
note(`Folder: ${ROOT}`);

// 1. Node.js version -------------------------------------------------------------------------------
step('Checking Node.js');
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < MIN_NODE[0] || (major === MIN_NODE[0] && minor < MIN_NODE[1])) {
  fail(
    `This computer has Node.js ${process.versions.node}, and the site needs ${MIN_NODE.join('.')} or newer.`,
    'Start the site with the start file for your computer instead; it can fetch a suitable Node.js into this folder.',
  );
}
ok(`Node.js ${process.versions.node} on ${process.platform} (${process.arch})`);

// 2. Settings file ---------------------------------------------------------------------------------
step('Checking settings');
if (!existsSync('.env')) {
  copyFileSync('.env.example', '.env');
  ok('Created .env from .env.example. Prism answers from the website text until an AI key is added there.');
} else {
  ok('Using the settings in .env');
}

if (flag('--check')) {
  console.info(`\n${paint('32', 'This computer can run the site.')} Start it without --check to install and run.\n`);
  process.exit(0);
}

// 3. Packages ----------------------------------------------------------------------------------------
step('Checking installed packages');
const lockHash = hashFiles(['package-lock.json']);
const wantInstall = { platform: process.platform, arch: process.arch, node: major, lock: lockHash };
const haveInstall = readJson(INSTALL_STAMP);
if (flag('--rebuild') || !sameJson(haveInstall, wantInstall)) {
  if (haveInstall && (haveInstall.platform !== process.platform || haveInstall.arch !== process.arch)) {
    note(`Packages were installed for ${haveInstall.platform} (${haveInstall.arch}); reinstalling for this computer.`);
  }
  note('Installing packages. The first time needs an internet connection and takes a few minutes.');
  rmSync('node_modules', { recursive: true, force: true });
  runNpm(['ci', '--omit=dev', '--no-bin-links', '--no-audit', '--no-fund', '--loglevel=error']);
  writeFileSync(INSTALL_STAMP, JSON.stringify(wantInstall, null, 2));
  ok('Packages installed');
} else {
  ok('Packages already installed for this computer');
}

// 4. Build -------------------------------------------------------------------------------------------
step('Checking the built website');
const wantBuild = { inputs: hashFiles(BUILD_INPUTS), install: wantInstall };
if (flag('--rebuild') || !sameJson(readJson(BUILD_STAMP), wantBuild) || !existsSync('dist/server/entry.mjs')) {
  note('Building the website. This takes a minute or two.');
  const astro = join(ROOT, 'node_modules', 'astro', 'bin', 'astro.mjs');
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' };
  const built = spawnSync(process.execPath, [astro, 'build', '--silent'], { stdio: 'inherit', env });
  if (built.status !== 0) fail('The build stopped with an error (shown above).');
  writeFileSync(BUILD_STAMP, JSON.stringify(wantBuild, null, 2));
  ok('Website built');
} else {
  ok('Website already built and up to date');
}

// 5. Run ---------------------------------------------------------------------------------------------
step('Starting the website');
const lan = flag('--lan');
const host = lan ? '0.0.0.0' : '127.0.0.1';
const requested = Number(option('--port') ?? process.env['PORT'] ?? DEFAULT_PORT);
if (!Number.isInteger(requested) || requested < 1 || requested > 65535)
  fail(`"${option('--port')}" is not a port number.`);
const port = await freePort(host, requested);
if (port !== requested) note(`Port ${requested} is busy, so using ${port}.`);

mkdirSync('data', { recursive: true });
const server = spawn(process.execPath, ['--env-file-if-exists=.env', 'dist/server/entry.mjs'], {
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, HOST: host, PORT: String(port), NODE_ENV: 'production' },
});
server.on('exit', (code) => {
  if (code && code !== 0) fail(`The website server stopped (exit code ${code}).`);
  process.exit(0);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));

const url = `http://localhost:${port}/`;
if (!(await waitForServer(`http://127.0.0.1:${port}/`, 60_000))) {
  server.kill();
  fail('The website server did not respond within a minute.');
}
console.info(`\n  ${paint('1;32', 'The website is running:')} ${paint('1', url)}`);
if (lan) {
  for (const address of lanAddresses()) note(`On other devices on this network: http://${address}:${port}/`);
}
note('Prism, the school assistant, is the button at the bottom right of every page.');
note(`Keep this window open while you use the site. Press ${paint('1', 'Ctrl+C')} here to stop it.\n`);
if (!flag('--no-open')) openBrowser(url);

// ---------------------------------------------------------------------------------------------------

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** A fingerprint of file contents and names, so a copy to another drive still matches. */
function hashFiles(paths) {
  const hash = createHash('sha256');
  const visit = (path) => {
    if (!existsSync(path)) return;
    if (statSync(path).isDirectory()) {
      for (const name of readdirSync(path).sort()) if (name !== '.DS_Store') visit(join(path, name));
    } else {
      hash.update(relative(ROOT, path).replaceAll('\\', '/'));
      hash.update('\0');
      hash.update(readFileSync(path));
      hash.update('\0');
    }
  };
  paths.forEach((p) => visit(join(ROOT, p)));
  return hash.digest('hex').slice(0, 16);
}

/** Runs npm with the same Node that runs this script, whether system-wide or portable. */
function runNpm(npmArgs) {
  const nodeDir = dirname(process.execPath);
  const candidates = [
    join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'), // Windows, and the portable runtime
    join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), // macOS and Linux installs
  ];
  const cli = candidates.find((c) => existsSync(c));
  const result = cli
    ? spawnSync(process.execPath, [cli, ...npmArgs], { stdio: 'inherit' })
    : spawnSync('npm', npmArgs, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) fail('npm, the package installer that comes with Node.js, could not be found.');
  if (result.status !== 0) {
    fail('Installing packages failed (details above).', 'Check the internet connection and run the start file again.');
  }
}

function freePort(hostName, first) {
  const tryPort = (p) =>
    new Promise((resolve) => {
      const probe = createServer();
      probe.once('error', () => resolve(false));
      probe.listen(p, hostName, () => probe.close(() => resolve(true)));
    });
  return (async () => {
    for (let p = first; p < first + 20; p++) if (await tryPort(p)) return p;
    fail(`Ports ${first} to ${first + 19} are all in use.`, 'Close other local servers, or choose one with --port.');
  })();
}

async function waitForServer(target, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(target, { signal: AbortSignal.timeout(2000) });
      if (res.status < 500) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
}

function openBrowser(target) {
  const [cmd, cmdArgs] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '""', target]]
      : process.platform === 'darwin'
        ? ['open', [target]]
        : ['xdg-open', [target]];
  try {
    const child = spawn(cmd, cmdArgs, { stdio: 'ignore', detached: true });
    child.on('error', () => note(`Open ${target} in your browser.`));
    child.unref();
  } catch {
    note(`Open ${target} in your browser.`);
  }
}
