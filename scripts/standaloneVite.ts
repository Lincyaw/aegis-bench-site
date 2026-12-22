import mdx from '@mdx-js/rollup';
import react from '@vitejs/plugin-react';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';
import sirv from 'sirv';
import type { UserConfig } from 'vite';
import { z } from 'zod';
import type { BenchmarkConfig } from '../framework';
import { SiteAddress } from '../src/articles/siteAddress';
import { DATA_DIRECTORY } from '../src/mocks/records';
import { publishBenchmark } from './benchmarkData';
import { writeSiteIndexes } from './benchmarkPages';

const localized = (value: z.ZodType<string>) => z.strictObject({ 'zh-CN': value.optional(), en: value.optional() });
const siteOptions = z.strictObject({
  name: z.string().trim().min(1).optional(),
  logo: z.string().min(1).refine(path => !path.startsWith('/') && !path.includes('..') && !/[:\\?#]/u.test(path),
    'Use a path relative to assets/').optional(),
  navigation: z.array(z.enum(['home', 'runs', 'leaderboard'])).refine(tabs => new Set(tabs).size === tabs.length,
    'Each navigation tab can appear only once').optional(),
  hubUrl: z.union([SiteAddress, localized(SiteAddress)]).optional(),
  description: localized(z.string().trim().min(1)).optional(),
});

/** The standalone repository supplies its own content, assets and data. All paths follow Vite's deployment base. */
export function benchmarkSite(config: BenchmarkConfig): UserConfig {
  const site = siteOptions.parse(config);
  let data: string;
  let icon: string | undefined;
  return {
    publicDir: 'assets',
    plugins: [
      { ...mdx({ remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSlug] }), enforce: 'pre' },
      react({ include: /\.(mdx|tsx|ts|jsx|js)$/u }),
      {
        name: 'aegis-benchmark',
        configResolved(resolved) {
          data = join(resolved.root, DATA_DIRECTORY);
          if (site.logo) {
            if (!existsSync(join(resolved.publicDir, site.logo))) {
              throw new Error(`Missing logo: assets/${site.logo}`);
            }
            icon = resolved.base + site.logo;
          }
        },
        transformIndexHtml() {
          return icon ? [{ tag: 'link', attrs: { rel: 'icon', href: icon } }] : [];
        },
        configureServer(server) {
          server.middlewares.use(`${server.config.base}${DATA_DIRECTORY}`, sirv(data, { dev: true }));
        },
        writeBundle({ dir }) {
          if (!dir) {
            throw new Error('A standalone build needs an output directory');
          }
          const { name, summary } = publishBenchmark(data, join(dir, DATA_DIRECTORY));
          const index = join(dir, 'index.html');
          writeSiteIndexes(dir, readFileSync(index, 'utf8'), site.name ?? name, { ...summary, ...site.description });
          copyFileSync(index, join(dir, '404.html'));
        },
      },
    ],
  };
}
