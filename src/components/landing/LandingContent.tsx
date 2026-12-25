import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { HintedHeading } from '../../ui/content';
import { CopyButton } from '../../ui/controls';
import { Citation } from '../citation/Citation';
import styles from './LandingSections.module.css';

/** Editorial blocks have no dependency on the layout or its scroll animation. */
export function Institutions({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section>
      <h2 className={styles.eyebrow}>{t('landing.institutions')}</h2>
      <div className={clsx(styles.logos, 't-micro c-faint')}>{children}</div>
    </section>
  );
}

export function News({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section>
      <h2 className={styles.eyebrow}>{t('landing.news')}</h2>
      <ul className={styles.updates}>{children}</ul>
    </section>
  );
}

export function Update({ date, kind, source, children }: { date: string; kind: string; source: string; children: ReactNode }) {
  return (
    <li>
      <time className="t-numeric c-faint" dateTime={date}>{date}</time>
      <span className="t-micro c-muted">{kind}</span>
      <p>{children}<small className="t-micro c-faint">{source}</small></p>
    </li>
  );
}

export function Team({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section>
      <h2 className={styles.eyebrow}>{t('landing.team')}</h2>
      <div className={styles.team}>{children}</div>
    </section>
  );
}

export function Member({ initial, name, role }: { initial: string; name: string; role: string }) {
  return (
    <div className={styles.member}>
      <span className={clsx(styles.avatar, 'c-faint')}>{initial}</span>
      <strong className="t-label">{name}</strong>
      <small className="t-micro c-faint">{role}</small>
    </div>
  );
}

export function Paper({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div>
      <HintedHeading rank="h3" className="t-heading" title={t('landing.citeTitle')} about={t('landing.citeBody')} />
      <Citation>{children}</Citation>
    </div>
  );
}

export function ContactDetails({ email }: { email: string }) {
  const { t } = useTranslation();
  return (
    <div>
      <HintedHeading rank="h3" className="t-heading" title={t('site.contact')} about={t('landing.contactBody')} />
      <span className={styles.email}>{email}</span>
      <CopyButton label={t('landing.copyEmail')} text={() => email} />
    </div>
  );
}
