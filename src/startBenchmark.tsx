import './ui/base.css';
import type { MDXContent } from 'mdx/types';
import { createBrowserRouter } from 'react-router-dom';
import type { BenchmarkConfig } from '../framework';
import { renderApplication } from './Application';
import { api } from './api/client';
import { LocaleNavigate, LocaleRoot } from './i18n/LocaleRouting';
import { DEFAULT_LOCALE, LOCALES, LOCALE_PREFIX, type Locale } from './i18n/locales';
import { openStandaloneBenchmark } from './mocks/standalone';
import { PageError } from './pages/site/SitePages';
import { BenchmarkLanding } from './pages/site/benchmarks/BenchmarkLanding';
import { BenchmarkSite } from './pages/site/benchmarks/BenchmarkSite';
import { benchmarkRoutes } from './pages/site/benchmarks/benchmarkRoutes';

/**
 * Entry for a repository that owns one benchmark. Only this client's requests go to its public handlers.
 * There is no worker at the host root and no dependency on a separately deployed catalogue or API server.
 */
export async function startBenchmark(config: BenchmarkConfig, landing: Partial<Record<Locale, MDXContent>>, base: string) {
  const fallback = landing[DEFAULT_LOCALE] ?? landing.en;
  if (!fallback) {
    throw new Error('Add landing/zh-CN.mdx or landing/en.mdx');
  }
  const { id, respond } = await openStandaloneBenchmark(base);
  api.use({ onRequest: ({ request }) => respond(request) });
  const site = { ...config, id, logo: config.logo && `${base}${config.logo}` };
  const router = createBrowserRouter(LOCALES.map(locale => ({
    path: LOCALE_PREFIX[locale] || '/',
    element: <LocaleRoot locale={locale} />,
    children: [{
      element: <BenchmarkSite site={site} />,
      errorElement: <PageError standalone />,
      children: [{
        errorElement: <PageError standalone />,
        children: [
          ...benchmarkRoutes(<BenchmarkLanding Content={landing[locale] ?? fallback} />, id),
          { path: '*', element: <LocaleNavigate to="/" replace /> },
        ],
      }],
    }],
  })), { basename: base });
  renderApplication(router);
}
