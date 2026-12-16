import remarkFrontmatter from 'remark-frontmatter';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { parseDocument } from 'yaml';
import { ReportFrontmatter } from './reportFrontmatter';

const parser = unified().use(remarkParse).use(remarkFrontmatter);
const fields = ['title', 'date', 'summary', 'models', 'benchmarks'] as const;
export type HeaderIssue = { field: (typeof fields)[number] | 'header' | 'yaml'; line: number; value?: string };

/** Locate a problem in the original source, including the opening YAML delimiter. */
export function readReportHeader(source: string, knownBenchmark: (id: string) => boolean) {
  const header = parser.parse(source).children[0];
  if (header?.type !== 'yaml') {
    return { issue: { field: 'header', line: 1 } satisfies HeaderIssue };
  }
  const document = parseDocument(header.value);
  if (document.errors.length) {
    return { issue: { field: 'yaml', line: (document.errors[0].linePos?.[0].line ?? 1) + 1 } satisfies HeaderIssue };
  }
  const parsed = ReportFrontmatter.safeParse(document.toJS());
  const unknown = parsed.success ? parsed.data.benchmarks.find(id => !knownBenchmark(id)) : undefined;
  if (parsed.success && unknown === undefined) {
    return { data: parsed.data };
  }
  const name = parsed.success ? 'benchmarks' : parsed.error.issues[0].path[0];
  const field = fields.find(key => key === name) ?? 'header';
  const index = header.value.split('\n').findIndex(line => line.startsWith(`${field}:`));
  return { issue: { field, line: index === -1 ? 2 : index + 2, value: unknown } satisfies HeaderIssue };
}
