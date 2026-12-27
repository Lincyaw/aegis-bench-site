import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { navHeight, readingLine } from '../../ui/media';
import { SectionLinks, type PageSection, type PageSections } from '../../ui/navigation';
import styles from './SectionBar.module.css';

/**
 * The document's sections under the head, with the one being read marked. Once the bar scrolls under the nav, the
 * floating nav carries the sections instead.
 */
export function SectionBar({ sections, handToNav }: { sections: PageSection[]; handToNav: (sections: PageSections | null) => void }) {
  const { t } = useTranslation();
  const bar = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(sections[0]?.id ?? '');
  const [scrolledPast, setScrolledPast] = useState(false);
  useEffect(() => {
    const headings = sections.map(section => {
      const heading = document.getElementById(section.id);
      if (!heading) {
        throw new Error(`The document has no heading #${section.id}`);
      }
      return heading;
    });
    // The last heading of a short section may never reach the reading line.
    const update = () => {
      const atEnd = scrollY > 0 && Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight;
      const line = readingLine() + 1;
      const heading = atEnd ? headings.at(-1) : headings.findLast(item => item.getBoundingClientRect().top <= line);
      setCurrent(heading?.id ?? sections[0]?.id ?? '');
    };
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => {
      observer.disconnect();
      removeEventListener('scroll', update);
      removeEventListener('resize', update);
    };
  }, [sections]);
  useEffect(() => {
    const barElement = bar.current;
    if (!barElement) {
      throw new Error('The section bar observes itself before it has rendered');
    }
    const top = navHeight();
    const observer = new IntersectionObserver(([entry]) => setScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < top), { rootMargin: `-${top}px 0px 0px 0px` });
    observer.observe(barElement);
    return () => observer.disconnect();
  }, []);
  useEffect(() => handToNav(scrolledPast ? { sections, current } : null), [handToNav, scrolledPast, sections, current]);
  useEffect(() => () => handToNav(null), [handToNav]);
  return (
    <nav ref={bar} className={styles.sectionBar} aria-label={t('site.pageSections')}>
      <SectionLinks sections={sections} current={current} className="page" />
    </nav>
  );
}
