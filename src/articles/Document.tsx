import type { MDXComponents, MDXContent } from 'mdx/types';
import { Article } from './Article';
import { DOCUMENTS } from './library';
import { Presentation } from './presentationBlock';

/**
 * An editorial document of the site rendered with the site's blocks. A page adds the blocks that need its data, such as
 * a benchmark's leaderboard, through `blocks`.
 */
export function Document({ path, blocks }: { path: string; blocks?: MDXComponents }) {
  return <DocumentBody Content={DOCUMENTS[path]} blocks={blocks} />;
}

/** Any compiled document with the site's blocks, such as a draft being previewed, set as the site sets its documents. */
export function DocumentBody({ Content, blocks }: { Content: MDXContent; blocks?: MDXComponents }) {
  return <Article Content={Content} blocks={{ Presentation, ...blocks }} />;
}
