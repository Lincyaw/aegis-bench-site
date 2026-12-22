import type { MDXComponents, MDXContent } from 'mdx/types';
import { Citation } from '../components/citation/Citation';
import { About, Callout, DocumentLink, Fact, Facts, Faq, Flow, Question, Sample, Step, Version, Versions } from './blocks';
import styles from './blocks.module.css';

/** A compiled document can supply its own components without importing the catalogue's document library. */
export function Article({ Content, blocks }: { Content: MDXContent; blocks?: MDXComponents }) {
  return (
    <article className={styles.document}>
      <Content components={{ a: DocumentLink, About, Callout, Citation, Fact, Facts, Faq, Flow, Question, Sample, Step, Version, Versions, ...blocks }} />
    </article>
  );
}
