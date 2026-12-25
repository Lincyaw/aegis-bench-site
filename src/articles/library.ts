import type { PresmiumDocument } from '@lincyaw/presmium/vite';
import type { Toc } from '@stefanprobst/rehype-extract-toc';
import type { MDXContent } from 'mdx/types';
import { lazy, type LazyExoticComponent } from 'react';
import { z } from 'zod';
import { ReportFrontmatter } from '../api/reportFrontmatter';
import { isLocale, type Locale } from '../i18n/locales';
import type { PageSection } from '../ui/navigation';
import { PRESENTATIONS } from './presentations';
import { SiteAddress } from './siteAddress';

/** Home pages have no automatic section navigation: keep their layouts and imports lazy. */
const DOCUMENT_LOADERS = import.meta.glob<MDXContent>([
  '/content/landing/*.mdx', '/content/benchmarks/*/*.mdx', '/content/benchmarks/*/landing/*.mdx', '/content/reports/*/*.{md,mdx}',
], { import: 'default' });
const DOCUMENT_HEADINGS = import.meta.glob<Toc>(['/content/benchmarks/*/*.mdx', '/content/reports/*/*.{md,mdx}'], { import: 'tableOfContents', eager: true });
const REPORT_FRONTMATTER = import.meta.glob<unknown>('/content/reports/*/*.{md,mdx}', { import: 'frontmatter', eager: true });
const REPORT_PATH = /^\/content\/reports\/([^/]+)\/([^/]+)\.mdx?$/;

/** Each document as a component that loads on first render; the page suspends meanwhile. */
export const DOCUMENTS: Record<string, LazyExoticComponent<MDXContent>> = Object.fromEntries(
  Object.entries(DOCUMENT_LOADERS).map(([path, load]) => [path, lazy(async () => ({ default: await load() }))]),
);

/**
 * A report written as a Presmium document (content/reports/<slug>/index.pmd) declares in report.json beside it what a
 * Markdown report's frontmatter does, but its title and summary, which are the document's own title and description.
 */
const PresentationReportFile = ReportFrontmatter.omit({ title: true, summary: true });
const PRESENTATION_REPORT_FILES = import.meta.glob<unknown>('/content/reports/*/report.json', { import: 'default', eager: true });

/** A report as the site publishes it: a Markdown or MDX document, or a Presmium document shown as its web page or slides. */
export type ReportEntry = z.infer<typeof ReportFrontmatter> & { slug: string; locale: Locale } & (
  | { kind: 'document'; path: string }
  | { kind: 'presentation'; presentation: PresmiumDocument }
);

const DOCUMENT_REPORTS: ReportEntry[] = Object.entries(REPORT_FRONTMATTER).map(([path, frontmatter]) => {
  const [, slug, locale] = path.match(REPORT_PATH) ?? [];
  if (!slug || !isLocale(locale)) {
    throw new Error(`${path} is not at content/reports/<slug>/<locale>.md or .mdx`);
  }
  return { ...ReportFrontmatter.parse(frontmatter), slug, locale, kind: 'document', path };
});

const PRESENTATION_REPORTS: ReportEntry[] = PRESENTATIONS.flatMap(presentation => {
  const [, slug] = presentation.dir.match(/^reports\/([^/]+)$/) ?? [];
  if (!slug) {
    return [];
  }
  const file = PRESENTATION_REPORT_FILES[`/content/reports/${slug}/report.json`];
  if (file === undefined) {
    throw new Error(`content/reports/${slug} has no report.json`);
  }
  if (!isLocale(presentation.lang) || !presentation.description) {
    throw new Error(`content/reports/${slug}/index.pmd needs a description and a language of the site, not ${presentation.lang}`);
  }
  if (DOCUMENT_REPORTS.some(report => report.slug === slug)) {
    throw new Error(`content/reports/${slug} holds both a Presmium document and Markdown`);
  }
  return [{ ...PresentationReportFile.parse(file), title: presentation.title, summary: presentation.description, slug, locale: presentation.lang, kind: 'presentation', presentation }];
});

/** Every report in every language, newest first. */
export const REPORTS: ReportEntry[] = [...DOCUMENT_REPORTS, ...PRESENTATION_REPORTS].sort((a, b) => b.date.localeCompare(a.date));

/** Whether a report is a Presmium document, whose page fills the window with the document. */
export function isPresentationReport(slug: string): boolean {
  return PRESENTATION_REPORTS.some(report => report.slug === slug);
}

export function reportsIn(locale: Locale): ReportEntry[] {
  return REPORTS.filter(report => report.locale === locale);
}

export function reportOf(slug: string, locale: Locale): ReportEntry {
  const report = REPORTS.find(candidate => candidate.slug === slug && candidate.locale === locale);
  if (!report) {
    throw new Error(`no report ${slug} in ${locale}`);
  }
  return report;
}

/** Each report document's text as its file holds it, read on demand, such as when the console revises the report. */
const REPORT_SOURCE_LOADERS = import.meta.glob<string>('/content/reports/*/*.{md,mdx}', { query: '?raw', import: 'default' });

/**
 * The file a report's document in a language is committed to: the file it is published in, or a new MDX file for a
 * report not yet published. A Markdown file stays Markdown.
 */
export function reportFileOf(slug: string, locale: Locale): string {
  const published = DOCUMENT_REPORTS.find(report => report.slug === slug && report.locale === locale);
  return published?.kind === 'document' ? published.path : `/content/reports/${slug}/${locale}.mdx`;
}

/** The published text of a report's Markdown or MDX document in a language. */
export function reportSourceOf(slug: string, locale: Locale): Promise<string> {
  const report = reportOf(slug, locale);
  if (report.kind !== 'document') {
    throw new Error(`report ${slug} is a Presmium document, not Markdown`);
  }
  return REPORT_SOURCE_LOADERS[report.path]();
}

export function siteLanding(locale: Locale) {
  const path = `/content/landing/${locale}.mdx`;
  if (!(path in DOCUMENTS)) {
    throw new Error(`Missing site home page: ${path}`);
  }
  return DOCUMENTS[path];
}

export function benchmarkDocumentPath(benchmarkId: string, locale: Locale): string {
  const path = `/content/benchmarks/${benchmarkId}/${locale}.mdx`;
  if (!(path in DOCUMENTS)) {
    throw new Error(`no page document for ${benchmarkId} in ${locale}`);
  }
  return path;
}

/** An optional, fully authored home page, independent of the catalogue document in the same language. */
export function benchmarkLandingPath(benchmarkId: string, locale: Locale): string | undefined {
  const path = `/content/benchmarks/${benchmarkId}/landing/${locale}.mdx`;
  return path in DOCUMENTS ? path : undefined;
}

/** A project can register its own site before it contributes any scores or data to the catalogue. */
const SiteFile = z.strictObject({
  name: z.string().trim().min(1),
  url: z.union([SiteAddress, z.strictObject({ 'zh-CN': SiteAddress, en: SiteAddress })]),
});
const SITE_FILES = import.meta.glob<unknown>('/content/benchmarks/*/site.json', { import: 'default', eager: true });
const SITES = Object.entries(SITE_FILES).map(([path, value]) => ({
  id: path.split('/')[3],
  ...SiteFile.parse(value),
}));

export function benchmarkSites(locale: Locale) {
  return SITES.map(({ id, name, url }) => ({ id, name, href: typeof url === 'string' ? url : url[locale] }));
}

/** A document's sections: its second-level headings with their anchors. */
export function documentSections(path: string): PageSection[] {
  return DOCUMENT_HEADINGS[path].flatMap(entry => (entry.depth === 2 && entry.id ? [{ id: entry.id, label: entry.value }] : []));
}
