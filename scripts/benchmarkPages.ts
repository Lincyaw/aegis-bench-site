import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BenchmarkFile, Catalog, Locale, PublishedRelease } from '../src/api/types';
import { I18N } from '../src/i18n/i18n';
import { LOCALES, localizedPath } from '../src/i18n/locales';
import { DATA_DIRECTORY, dataDirectoryPathOf } from '../src/mocks/records';
import { standaloneLinks } from '../src/routes/benchmarkLinks';
import { benchmarkFilesPath } from '../src/routes/site';

/**
 * A static host serves these direct links with a 200. Link previews can read the public release's title and
 * description before the browser starts the app. The same built scripts and styles serve all entries.
 */
export function writeBenchmarkPages(outDir: string) {
  const template = readFileSync(join(outDir, 'index.html'), 'utf8');
  // The default hub links of a separately deployed site must also work on a plain static host.
  for (const locale of LOCALES) {
    writeIndex(outDir, template, locale, '/', I18N[locale].t('site.title'), I18N[locale].t('site.tagline'));
  }
  const read = (path: string): unknown => JSON.parse(readFileSync(join('public', DATA_DIRECTORY, path), 'utf8'));
  const catalog = read('catalog.json') as Catalog;
  for (const id of catalog.benchmarks) {
    if (!id || id === '.' || id === '..' || id.includes('/') || id.includes('\\')) {
      throw new Error(`Invalid benchmark directory ${id}`);
    }
    const releases = read(dataDirectoryPathOf(id, 'releases.json')) as PublishedRelease[];
    const current = releases.find(release => release.status === 'current');
    if (!current) {
      continue;
    }
    const { name } = read(dataDirectoryPathOf(id, 'benchmark.json')) as BenchmarkFile;
    writeSiteIndexes(outDir, template, name, current.content.summary, id);
  }
}

/** Without a catalogue id the benchmark owns the root of the deployment. */
export function writeSiteIndexes(outDir: string, template: string, name: string, summary: Record<Locale, string>, id?: string) {
  const links = standaloneLinks(id);
  for (const locale of LOCALES) {
    const description = summary[locale];
    const pages = [
      { path: links.home, title: name },
      { path: links.runs(), title: `${I18N[locale].t('benchmarkSite.records')} · ${name}` },
      { path: benchmarkFilesPath(id), title: `${I18N[locale].t('tasks.files')} · ${name}` },
      { path: links.leaderboard(), title: `${I18N[locale].t('leaderboard.title')} · ${name}` },
    ];
    for (const { path, title } of pages) {
      writeIndex(outDir, template, locale, path, title, description);
    }
  }
}

function writeIndex(outDir: string, template: string, locale: Locale, path: string, title: string, description: string) {
  const head = renderToStaticMarkup(createElement(Fragment, null,
    createElement('title', null, title),
    createElement('meta', { name: 'description', content: description }),
    createElement('meta', { property: 'og:type', content: 'website' }),
    createElement('meta', { property: 'og:title', content: title }),
    createElement('meta', { property: 'og:description', content: description }),
  ));
  const html = template.replace(/<html lang="[^"]*"/u, `<html lang="${locale}"`).replace(/<title>[^<]*<\/title>/u, () => head);
  const directory = join(outDir, decodeURIComponent(localizedPath(locale, path)));
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'index.html'), html);
}
