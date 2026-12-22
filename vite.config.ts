import { presmium } from '@lincyaw/presmium/vite';
import mdx from '@mdx-js/rollup';
import rehypeExtractToc from '@stefanprobst/rehype-extract-toc';
import rehypeExportToc from '@stefanprobst/rehype-extract-toc/mdx';
import react from '@vitejs/plugin-react';
import { cpSync } from 'node:fs';
import rehypeSlug from 'rehype-slug';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import sirv from 'sirv';
import { defineConfig, type Plugin } from 'vite';
import { writeBenchmarkPages } from './scripts/benchmarkPages';
import { MOCK_ORIGIN } from './scripts/mockAddress';
import { API_ROOT } from './src/api/server';
import { DATA_DIRECTORY } from './src/mocks/records';

// A page opened outside a secure context cannot run the mock service worker; its API requests reach the server that
// served it, which forwards them to `npm run mock`.
const apiForwarding = { [API_ROOT]: MOCK_ORIGIN };

// Editorial documents under content/ compile to React components: .mdx with the site's blocks, .md as plain Markdown.
// Each also exports its frontmatter and its headings with their anchors, as `tableOfContents`.
const documents = mdx({
  remarkPlugins: [remarkGfm, remarkFrontmatter, remarkMdxFrontmatter],
  rehypePlugins: [rehypeSlug, rehypeExtractToc, rehypeExportToc],
});
const compileDocument = documents.transform;
if (typeof compileDocument !== 'function') {
  throw new Error('@mdx-js/rollup compiles in a transform function');
}

/**
 * The data directory stays where it is rather than in every build, which a real benchmark's tens of gigabytes would
 * make slow: the build copies public/ without it, and the preview server answers its files from public/ itself. A
 * static host that has no such server, as GitHub Pages, gets the directory copied into the build by its deployment.
 */
const dataInPlace: Plugin = {
  name: 'data-in-place',
  writeBundle(options) {
    const outDir = options.dir;
    if (outDir === undefined) {
      throw new Error('the build writes into no directory');
    }
    cpSync('public', outDir, { recursive: true, filter: source => source !== `public/${DATA_DIRECTORY}` });
    writeBenchmarkPages(outDir);
  },
  configurePreviewServer(server) {
    server.middlewares.use(`${server.config.base}${DATA_DIRECTORY}`, sirv(`public/${DATA_DIRECTORY}`, { dev: true }));
  },
};

export default defineConfig({
  plugins: [
    {
      ...documents,
      enforce: 'pre',
      // @mdx-js/rollup drops an id's query before its filter, so it would also compile a document imported ?raw for its text.
      transform(value, id) {
        return id.endsWith('?raw') ? null : compileDocument.call(this, value, id);
      },
    },
    react({ include: /\.(mdx|md|tsx|ts|jsx|js)$/ }),
    dataInPlace,
    // The Presmium documents under content/, published at <base>presmium/ and listed in virtual:presmium/documents.
    presmium({ root: 'content' }),
  ],
  build: { copyPublicDir: false },
  server: { proxy: apiForwarding },
  preview: { proxy: apiForwarding },
});
