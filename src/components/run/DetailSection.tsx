import type { ReactNode } from 'react';
import { HintedHeading } from '../../ui/content';
import styles from './DetailSection.module.css';

/** A part of a run's tab: its title with the ⓘ that explains it, a fact about it at the end, and what it shows. */
export function DetailSection({ title, about, aside, children }: { title: string; about?: ReactNode; aside?: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <header className={styles.sectionHead}><HintedHeading rank="h3" className="t-label" title={title} about={about} />{aside && <span className="t-micro c-faint">{aside}</span>}</header>
      {children}
    </section>
  );
}
