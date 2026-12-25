import type { MDXComponents, MDXContent } from 'mdx/types';
import type { ReactNode } from 'react';
import { Citation } from '../components/citation/Citation';
import { About, Callout, DocumentLink, Fact, Facts, Faq, Flow, Question, Sample, Step, Version, Versions } from './blocks';
import styles from './blocks.module.css';

interface ArticleProps {
  Content: MDXContent;
  blocks?: MDXComponents;
}

/** A full-page MDX layout can use the same blocks without inheriting article typography. */
export function ArticleContent({ Content, blocks }: ArticleProps) {
  return <Content components={{ a: DocumentLink, About, Callout, Citation, Fact, Facts, Faq, Flow, Question, Sample, Step, Version, Versions, ...blocks }} />;
}

export function ArticleLayout({ children }: { children: ReactNode }) {
  return <article className={styles.document}>{children}</article>;
}

export function Article(props: ArticleProps) {
  return <ArticleLayout><ArticleContent {...props} /></ArticleLayout>;
}
