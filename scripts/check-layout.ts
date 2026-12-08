import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium, type Browser } from 'playwright';
import { DEMO_ACCOUNT, SESSION_COOKIE } from '../src/mocks/session';

/*
 * Fails when text spills out of its box, is cut without an ellipsis, or makes a page wider than the window. It serves
 * the production build, crawls the public site and the console from their entry pages by their links, and opens a few
 * pages of each kind at the two widths, in both languages, once with the demo data and once with every name and title
 * lengthened, since real names run longer than the demo's. Run `npm run build` first.
 */

const WIDTHS = [1440, 390];
const LOCALES = [{ id: 'zh', prefix: '' }, { id: 'en', prefix: '/en' }];
/** Pages of one kind, the same path with other ids, rarely lay out differently; two of each keep the crawl short. */
const PAGES_PER_KIND = 2;
const PAGES_PER_RUN = 120;
const ENTRY_PATHS = ['/', '/console', '/console/benchmarks/bench-a', '/console/benchmarks/bench-e'];
/** The tail added to every name and title when names are lengthened, in both scripts so either line breaks the way it would. */
const LONG_TAIL = ' — 一个特别长的名称 with a long English tail';
const LENGTHENED_KEYS = new Set(['name', 'title', 'shortName']);
const PREVIEW_PORT = 4183;

type Finding = { kind: string; where: string; by: number; text: string };
type Measured = { found: Finding[]; pageWider: number; links: string[] };
type Run = { width: number; locale: (typeof LOCALES)[number]; lengthened: boolean };

/**
 * Runs in the page, so it is plain script rather than code this file compiles: every visible element whose own text
 * reaches past its box and does not scroll or end in an ellipsis, how far the page reaches past the window, and the
 * page's links.
 */
const MEASURE = `(() => {
  const name = node => [node.tagName.toLowerCase(), ...[...node.classList].map(c => c.replace(/_[A-Za-z0-9-]{5}$/, '').replace(/^_/, ''))].join('.');
  const found = [];
  for (const element of document.querySelectorAll('body *')) {
    if (!element.checkVisibility() || element.closest('.visually-hidden') || element.clientWidth <= 1) {
      continue;
    }
    const ownText = [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const over = element.scrollWidth - element.clientWidth;
    const style = getComputedStyle(element);
    if (!ownText || over <= 1 || style.overflowX === 'auto' || style.overflowX === 'scroll') {
      continue;
    }
    const clipped = style.overflowX !== 'visible';
    if (clipped && style.textOverflow === 'ellipsis') {
      continue;
    }
    const where = element.parentElement ? name(element.parentElement) + ' > ' + name(element) : name(element);
    found.push({ kind: clipped ? 'cut without an ellipsis' : 'spills out of its box', where, by: over, text: element.textContent.trim().slice(0, 60) });
  }
  return { found, pageWider: document.documentElement.scrollWidth - innerWidth, links: [...document.querySelectorAll('a[href]')].map(anchor => anchor.href) };
})()`;

function lengthen(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(lengthen);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  return Object.fromEntries(Object.entries(value).map(([key, inner]) =>
    [key, typeof inner === 'string' && LENGTHENED_KEYS.has(key) ? inner + LONG_TAIL : lengthen(inner)]));
}

/** A page's kind: its path with every segment that holds an id folded, and the names of its search parameters. */
function kindOf(url: URL): string {
  const path = url.pathname.split('/').map(part => /\d|\./.test(part) ? ':id' : part).join('/');
  return `${path}?${[...url.searchParams.keys()].sort().join('&')}`;
}

async function crawl(browser: Browser, origin: string, run: Run): Promise<Map<string, Finding & { pages: string[] }>> {
  const context = await browser.newContext({ viewport: { width: run.width, height: 900 } });
  await context.addCookies([{ name: SESSION_COOKIE, value: DEMO_ACCOUNT, url: origin }]);
  if (run.lengthened) {
    // A request still in flight when the crawl moves on is dropped, and the page that made it is gone.
    await context.route(/\/data\/.*\.json(\?.*)?$/, async route => {
      try {
        const response = await route.fetch();
        const body: unknown = await response.json().catch(() => undefined);
        await (body === undefined ? route.fulfill({ response }) : route.fulfill({ response, json: lengthen(body) }));
      } catch {
        await route.abort().catch(() => undefined);
      }
    });
  }
  const page = await context.newPage();
  const queue = ENTRY_PATHS.map(path => new URL(run.locale.prefix + path, origin).href);
  const seen = new Set<string>();
  const kinds = new Map<string, number>();
  const findings = new Map<string, Finding & { pages: string[] }>();
  let opened = 0;
  for (let next = queue.shift(); next !== undefined && opened < PAGES_PER_RUN; next = queue.shift()) {
    const url = new URL(next);
    const kind = kindOf(url);
    if (seen.has(url.href) || (kinds.get(kind) ?? 0) >= PAGES_PER_KIND) {
      continue;
    }
    seen.add(url.href);
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    await page.goto(url.href, { waitUntil: 'networkidle' });
    opened += 1;
    const { found, pageWider, links } = await page.evaluate<Measured>(MEASURE);
    if (pageWider > 1) {
      found.push({ kind: 'page wider than the window', where: kind, by: pageWider, text: '' });
    }
    for (const finding of found) {
      const key = `${finding.kind} ${finding.where}`;
      const entry = findings.get(key) ?? { ...finding, pages: [] };
      if (entry.pages.length < 3) {
        entry.pages.push(url.pathname + url.search);
      }
      findings.set(key, entry);
    }
    for (const link of links) {
      const target = new URL(link);
      target.hash = '';
      const english = target.pathname === '/en' || target.pathname.startsWith('/en/');
      if (target.origin === origin && english === (run.locale.id === 'en') && !target.pathname.includes('sign-in')) {
        queue.push(target.href);
      }
    }
  }
  await context.close();
  return findings;
}

if (!existsSync('dist/index.html')) {
  console.error('No build to serve: run `npm run build` first.');
  process.exit(1);
}
// The server runs in a process of its own: lengthening the data keeps this one busy, and a server sharing it drops connections.
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'], { stdio: 'ignore' });
const origin = `http://127.0.0.1:${PREVIEW_PORT}`;
for (let tries = 0; !(await fetch(origin).then(response => response.ok, () => false)); tries += 1) {
  if (tries === 50) {
    server.kill();
    throw new Error(`The preview server did not answer at ${origin}.`);
  }
  await new Promise(resolve => setTimeout(resolve, 200));
}
const browser = await chromium.launch();
const runs = WIDTHS.flatMap(width => LOCALES.flatMap(locale => [false, true].map(lengthened => ({ width, locale, lengthened }))));
const results = await Promise.all(runs.map(run => crawl(browser, origin, run)));
await browser.close();
server.kill();

let failed = false;
runs.forEach((run, index) => {
  const findings = [...results[index].values()].sort((a, b) => b.by - a.by);
  if (findings.length === 0) {
    return;
  }
  failed = true;
  console.log(`${run.width}px, ${run.locale.id}${run.lengthened ? ', names lengthened' : ''}:`);
  for (const finding of findings) {
    console.log(`  ${finding.kind}: ${finding.where}, by ${Math.round(finding.by)}px ${JSON.stringify(finding.text)}\n    ${finding.pages.join('\n    ')}`);
  }
});
console.log(failed ? 'Layout check failed.' : `No text reaches past its box in ${runs.length} runs.`);
process.exit(failed ? 1 : 0);
